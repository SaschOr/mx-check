/* MX Check – Datenmodell: Umstellung älterer Datendateien, Prüfstand, Papierkorb-Grundlagen, Abgleich zweier Datenstände */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Daten vereinheitlichen + Umstellungen älterer Datendateien ----------
// Läuft bei jedem Laden und bei jedem Import (auch für alte Sicherungen/Exporte). Alle Schritte sind harmlos, wenn die
// Daten schon aktuell sind – deshalb bleiben sie dauerhaft drin. Übersicht (Version, in der die Umstellung kam):
//   MX FLOW 1       Aufträge mit mehreren Anlagen („positionen“) → je Zentrale ein Auftrag
//   MX FLOW 2.x     Technischer Platz als Objekt → Text „6-…“; PLZ im Ort → eigenes Feld; Ansprechpartner → Liste „kontakte“
//   1.0.4           doppelte Mitarbeiter zusammenführen (mitarbeiterEntdoppeln)
//   1.1.0           Export-Erinnerung: Zählbeginn setzen, wenn noch nie exportiert
//   1.3.0           Rolle HZ/UZ/EZ/Sonstige + Nummer (rolleNormalisieren); Grenzwertlinien mit Loop/„GW“ (gwZeilenNachziehen)
//   1.4.0           Mitarbeiter: Vor-/Nachname getrennt (maNamenNormalisieren); Papierkorb: Löschdatum + Aufräumen nach 30 Tagen
//   1.6.2           Verweise zusammengeführter Kunden nachziehen (verweiseAnwenden), falls eine ältere Version alte Daten dazugeholt hat
//   1.7.0           Planung gehört zur Prüfung; Krank, Urlaub und Schulung entfallen (planungUmstellen)
// o.planLassen: Krank, Urlaub und Schulung noch nicht löschen, weil die Sicherung davor nicht geklappt hat
function normalisieren(d, o) {
  KOLLEKTIONEN.forEach(function (k) { d[k] = d[k] || []; });
  d.meta = d.meta || {};
  // 1.1.0: Datum des letzten Exports steht in der Datendatei (übersteht Updates). Fehlt es, zählt die Erinnerung ab jetzt.
  if (!d.meta.letzterExport && !d.meta.exportZaehlungAb) d.meta.exportZaehlungAb = new Date().toISOString();
  d.kunden.forEach(function (k) {
    // MX FLOW 2.x: PLZ aus dem Ort lösen, Ansprechpartner als Liste
    if (!k.plz && k.ort) { const m = String(k.ort).trim().match(/^(\d{4,5})\s+(.+)$/); if (m) { k.plz = m[1]; k.ort = m[2]; } }
    if (!Array.isArray(k.kontakte)) { k.kontakte = (k.ansprechpartner || k.telefon) ? [{ id: 'k1', name: k.ansprechpartner || '', funktion: '', telefon: k.telefon || '', email: '' }] : []; }
  });
  d.anlagen.forEach(function (a) {
    a.melder = a.melder || []; a.gwAnzahl = a.gwAnzahl || {}; a.pruefjahre = a.pruefjahre || {};
    // MX FLOW 2.x: Technischer Platz als Text; 1.3.0: Rolle und GW-Zeilen
    if (a.tp && typeof a.tp === 'object') { const t = a.tp; a.tp = t.nr ? ('6-' + t.nr + (t.bereich && t.bereich !== '--' ? t.bereich : '') + (t.suffix || '') + (t.extra || '')) : ''; }
    a.tp = a.tp || '';
    rolleNormalisieren(a);
    gwZeilenNachziehen(a);
    // 1.6.0: FMZ 6000 nach Gruppe/Melder wie die FMZ 5000 (bis 1.5.1 in Loop-Reihenfolge des Reports). Eingefrorene Stände bleiben, wie sie sind.
    if (a.report && a.report.typ === '6000') a.melder = MXReport.nachGruppe(a.melder);
  });
  const neu = [];
  d.auftraege.forEach(function (a) {
    if (Array.isArray(a.positionen)) { // Version 1: ein Auftrag mit mehreren Anlagen -> je Anlage ein Auftrag
      const pos = a.positionen; delete a.positionen;
      if (pos.length) {
        pos.forEach(function (p, i) {
          const zs = (a.zeiten || []).filter(function (z) { return z.positionId === p.id; });
          const mas = []; zs.forEach(function (z) { if (mas.indexOf(z.mitarbeiterId) < 0) mas.push(z.mitarbeiterId); });
          neu.push({ id: i === 0 ? a.id : uid(), kundeId: a.kundeId, zentraleId: p.anlageId, pruefungId: '', auftragsnummer: p.auftragsnummer || '', art: /Wartung/.test(a.art || '') ? 'Wartung' : (/Inspektion/.test(a.art || '') ? 'Inspektion' : 'Sonstiges'), richtzeit: p.vorgabe || '', beginn: a.beginn || '', ende: a.ende || '', status: a.status || 'geplant', notiz: a.notiz || '', mitarbeiter: mas, zeiten: zs.map(function (z) { return { id: z.id, datum: z.datum, mitarbeiterId: z.mitarbeiterId, von: z.von, bis: z.bis, pauseMin: z.pauseMin || 0, std: z.std, notiz: z.notiz || '' }; }), geaendert: Date.now(), geloescht: a.geloescht });
        });
        return;
      }
    }
    a.mitarbeiter = a.mitarbeiter || []; a.zeiten = a.zeiten || [];
    a.zeiten.forEach(function (z) { if (z.std && z.von && z.bis && !zeitGueltig(z)) z.std = 0; }); // 1.8.1: unmögliche Uhrzeiten (99:99) zählen nicht mit
    neu.push(a);
  });
  d.auftraege = neu;
  d.meta.version = 2;
  mitarbeiterEntdoppeln(d); // 1.0.4
  d.mitarbeiter.forEach(maNamenNormalisieren); // 1.4.0
  papierkorbAufraeumen(d); // 1.4.0
  verweiseAnwenden(d, verweiseSammeln(d)); // 1.6.2
  planungUmstellen(d, o && o.planLassen); // 1.7.0
  // 1.5.0: schon abgeschlossene Prüfungen mit ihrem jetzigen Stand einfrieren (vorher legt dateiLaden die Update-Sicherung an)
  d.pruefungen.forEach(function (p) { if (p.status === 'abgeschlossen' && !p.stand && !p.geloescht && !p.entfernt) { p.stand = standErzeugen(d, p); p.stand.migriert = true; } });
  return d;
}
// ---------- Planung (1.7.0) ----------
// Einträge in `planung` gehören seit 1.7.0 zu einer Prüfung:
//   { id, pruefungId, mitarbeiterId, datum, kat: 'geplant' }          Kollege ist an dem Tag eingeplant
//   { id, pruefungId, datum, bis, kat: 'bes', was, text }             Besonderheit: was steht an (freier Text), text = Bemerkung
//   (1.7.0-vorab.1 hatte statt `was` feste Arten in `art`, siehe BES_ALT)
// Bis 1.6.2 hingen sie am Mitarbeiter und höchstens an einem Auftrag, mit Kategorien wie Krank oder Urlaub.
const BES_SCHNELL = { VdS: 'VdS', 'TÜV': 'TÜV', Ansteuerungen: 'AN', Alarmprobe: 'AP' }; // Schnellauswahl mit Kürzel für schmale Spalten
const BES_ALT = { vds: 'VdS', tuev: 'TÜV', sv: 'Sachverständiger', anst: 'Ansteuerungen', alarm: 'Alarmprobe' };
const PLAN_ALT = { auftrag: 'Auftrag', tuev: 'TÜV', buero: 'Büro', sonst: 'Sonstiges' };
const PLAN_PERSOENLICH = ['krank', 'urlaub', 'schulung'];
function planPersoenlich(d) { return ((d && d.planung) || []).some(function (e) { return PLAN_PERSOENLICH.indexOf(e.kat) >= 0; }); }
// Inhalt weg, nur der Lösch-Vermerk bleibt: sonst käme der Eintrag mit dem nächsten Import einer älteren Datei zurück
function planLoeschVermerk(e) { const t = (e.geaendert || 0) + 1; Object.keys(e).forEach(function (f) { if (f !== 'id') delete e[f]; }); e.geloescht = true; e.geaendert = t; }
// Der Zeitstempel wächst nur um 1: Der umgestellte Eintrag gilt vor seiner alten Fassung, aber nicht vor späteren Änderungen
// auf einem anderen Rechner, auch wenn dieselbe alte Datei noch einmal importiert wird.
function planungUmstellen(d, persoenlichLassen) {
  const pr = {}, au = {}, da = {}; d.pruefungen.forEach(function (p) { pr[p.id] = p; }); d.auftraege.forEach(function (a) { au[a.id] = a; });
  const schluessel = function (e) { return [e.pruefungId, e.datum, e.bis || '', e.was, e.text || ''].join('|'); };
  d.planung.forEach(function (e) { // „Sonstiges“ mit Bemerkung: die Bemerkung sagt, was ansteht
    if (e.kat !== 'bes' || !e.art) return; const t = String(e.text || '').trim(), n = BES_ALT[e.art];
    e.was = n || t || 'Sonstiges'; e.text = n ? t : ''; delete e.art; e.geaendert = (e.geaendert || 0) + 1;
  });
  d.planung.forEach(function (e) { if (e.kat === 'bes' && !e.geloescht) da[schluessel(e)] = true; });
  d.planung.slice().sort(function (x, y) { return String(x.id).localeCompare(String(y.id)); }).forEach(function (e) {
    if (PLAN_PERSOENLICH.indexOf(e.kat) >= 0) { if (!persoenlichLassen) planLoeschVermerk(e); return; }
    if (e.pruefungId) { if (e.kat && pr[e.pruefungId] && pr[e.pruefungId].entfernt) planLoeschVermerk(e); return; }
    const p = !e.geloescht && PLAN_ALT[e.kat] && e.auftragId && au[e.auftragId] && pr[au[e.auftragId].pruefungId];
    if (!p || p.entfernt) return; // ohne Prüfung: bleibt in den Daten, wird aber nicht angezeigt
    const text = String(e.text || '').trim(), kat = e.kat;
    delete e.auftragId; delete e.text; e.pruefungId = p.id; e.geaendert = (e.geaendert || 0) + 1;
    if (kat === 'auftrag') { e.kat = 'geplant'; return; }
    delete e.mitarbeiterId; e.kat = 'bes'; e.was = kat === 'tuev' ? 'TÜV' : text || PLAN_ALT[kat]; e.text = kat === 'tuev' && text !== 'TÜV' ? text : '';
    const s = schluessel(e); if (da[s]) planLoeschVermerk(e); else da[s] = true; // bei mehreren Kollegen eingetragen: nur einmal
  });
}
// ---------- Prüfstand einfrieren (1.5.0) ----------
// Beim Abschließen („Prüfung abschließen“, nur von Hand) bekommt die Prüfung ihren eigenen Stand: je Zentrale die
// Melderliste, die Prüfliste des Jahres (Haken, n.m.-Gründe, Bemerkungen, Kopf der Quartale) und die Kopfdaten der
// Zentrale. Ansicht und Export der Prüfung nutzen danach nur noch diesen Stand – ein neuer Report oder geänderte Melder
// verändern alte Prüfungen nicht mehr. Abgeschlossen = schreibgeschützt. „Wieder öffnen“: Standard = eingefrorener
// Melderstand bleibt, nur Haken/Kopf korrigieren (Änderungen gehen in den Stand UND in die Prüfliste der Zentrale);
// wahlweise aktuellen Aufbau übernehmen (Stand wird verworfen, die Haken stehen ohnehin je Melder in der Zentrale).
// Aufbau: p.stand = { am, migriert?, wiederGeoeffnet?, zentralen: [{ id, kopf: {…}, melder: […], pj: {…} }] }
// Ältere Versionen kennen `stand` nicht und lassen das Feld unverändert stehen.
const STAND_KOPF = ['kundeId', 'tp', 'name', 'rolle', 'rolleArt', 'rolleNr', 'kuerzel', 'zentrale', 'objekt', 'installationsort', 'gwAnzahl', 'gwListe', 'reportName', 'reportDatum']; // dazu die Listen aus ZENTRALE_LISTEN
function kopie(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
function standErzeugen(d, p) {
  const jahr = String(p.jahr);
  const zs = (d.anlagen || []).filter(function (z) { return z.kundeId === p.kundeId && !z.geloescht; });
  return { am: new Date().toISOString(), zentralen: zs.map(function (z) {
    const kopf = {}; STAND_KOPF.concat(ZENTRALE_LISTEN.map(function (l) { return l.feld; })).forEach(function (f) { if (z[f] !== undefined) kopf[f] = kopie(z[f]); });
    // Kopf auch in der Prüfliste der Zentrale vorbelegen (wie bisher beim Öffnen), damit spätere Quartale ihn im Export zeigen
    z.pruefjahre = z.pruefjahre || {}; let lj = z.pruefjahre[jahr];
    if (!lj && (z.melder || []).length) lj = z.pruefjahre[jahr] = { quartale: {}, haken: {}, bem: {} };
    if (lj) { lj.quartale = lj.quartale || {}; lj.haken = lj.haken || {}; lj.bem = lj.bem || {}; kopfVorbelegen(d, p, z, lj); }
    const pj = kopie(lj || {}); if (!lj) kopfVorbelegen(d, p, z, pj);
    [1, 2, 3, 4].forEach(function (q) { geprueftFestschreiben(d, z, pj, jahr, q); }); if (lj) geprueftFestschreiben(d, z, lj, jahr, p.quartal);
    return { id: z.id, kopf: kopf, melder: kopie(z.melder || []), pj: pj };
  }) };
}
// Kopf der Prüfliste (Quartalsspalte) aus Prüfung und Auftrag vorbelegen, nur leere Felder (bis 1.4.3 beim Öffnen der
// Prüfliste; 1.5.0 auch beim Einfrieren, damit ein abgeschlossener Stand den Kopf mitbringt). „Geprüft durch“ siehe geprueftFuer
function kopfVorbelegen(d, p, z, pj) {
  const q = p.quartal; pj.quartale = pj.quartale || {}; const k = pj.quartale[q] = pj.quartale[q] || {}; const jahr = String(p.jahr);
  const a = (d.auftraege || []).find(function (x) { return !x.geloescht && x.pruefungId === p.id && x.zentraleId === z.id && (x.art === 'Inspektion' || x.art === 'Wartung'); });
  if (!k.jahr) k.jahr = jahr;
  if (!k.quartal) k.quartal = String(q);
  const beg = p.beginn || (a && a.beginn), end = p.ende || (a && a.ende);
  if (!k.zeitraum && beg) k.zeitraum = de(beg).slice(0, 6) + (end && end !== beg ? '–' + de(end).slice(0, 6) : '');
  if (!k.arbeitsauftrag && a && a.auftragsnummer) k.arbeitsauftrag = a.auftragsnummer;
}
// Kopf für Excel und PDF: Wurde die Prüfliste in einer offenen Prüfung noch nie geöffnet, sind die Felder noch leer. Hier auf einer
// Kopie vorbelegt, der Export ändert keine Daten. Prüfungen mit eigenem Stand haben ihren Kopf schon.
function kopfFuerExport(d, z, pj, jahr) {
  const k = { quartale: kopie(pj.quartale || {}) }; if (z.standVon) return k.quartale;
  (d.pruefungen || []).forEach(function (p) { if (!p.geloescht && !p.stand && p.kundeId === z.kundeId && String(p.jahr) === String(jahr)) kopfVorbelegen(d, p, z, k); });
  return k.quartale;
}
// ---------- „Geprüft durch“ aus den gebuchten Stunden (1.7.2) ----------
// Solange die Prüfung offen ist, wird das Feld nicht gespeichert, sondern bei jeder Anzeige und jedem Export aus den Zeiten der
// Aufträge (Inspektion/Wartung) dieser Zentrale gebildet. Neue Buchungen, auch importierte, stehen dadurch von selbst drin.
// Ein gespeicherter Text gilt als Handeingabe und bleibt, auch der von älteren Versionen vorbelegte. Leeren schaltet zurück.
// Beim Abschließen wird der Text festgeschrieben, dazu geprueftInfo = { text, auto, kurz } (kurz = Kürzel für den Export).
// geprueftInfo zählt nur, solange `text` zum Feld passt: Ändert eine ältere Version das Feld, ist es wieder eine Handeingabe.
function maPersonen(d) { // ohne zusammengeführte Doppelte; Gelöschte nur, wenn es den Namen nicht noch einmal gibt
  const l = (d.mitarbeiter || []).filter(function (m) { return !m.zusammengefuehrtMit && normText(m.name); });
  return l.filter(function (m) { return !m.geloescht || !l.some(function (x) { return !x.geloescht && normText(x.name) === normText(m.name); }); });
}
// Schreibweisen von kurz nach lang: Muster, S. Muster, Sascha Muster
function maSchreibweisen(m) { const v = String(m.vorname || '').trim(), n = String(m.nachname || '').trim() || String(m.name).trim(); return [n].concat(v ? [v[0] + '. ' + n, v + ' ' + n] : []); }
function maMitNamen(personen, text) { const t = normText(text); return personen.filter(function (m) { return maSchreibweisen(m).some(function (x) { return normText(x) === t; }); }); }
function geprueftAusBuchungen(d, pruefungen, zid) {
  const da = {}; (d.auftraege || []).forEach(function (a) {
    if (a.geloescht || a.zentraleId !== zid || (a.art !== 'Inspektion' && a.art !== 'Wartung') || !pruefungen.some(function (p) { return p.id === a.pruefungId; })) return;
    (a.zeiten || []).forEach(function (t) { if (Number(t.std) > 0) da[t.mitarbeiterId] = true; });
  });
  const personen = maPersonen(d), namen = [];
  (d.mitarbeiter || []).forEach(function (m) {
    if (!da[m.id] || !normText(m.name)) return; const s = maSchreibweisen(m); // so kurz wie eindeutig
    const n = s.find(function (x) { return maMitNamen(personen, x).length < 2; }) || s[s.length - 1]; if (namen.indexOf(n) < 0) namen.push(n);
  });
  return namen.sort(function (a, b) { return a.localeCompare(b, 'de'); }).join(', ');
}
// Namen durch Kürzel ersetzen. Wer nicht eindeutig in der Mitarbeiterliste steht oder kein eindeutiges Kürzel hat, bleibt ausgeschrieben
function geprueftKurz(d, text) {
  const personen = maPersonen(d); let n = 0;
  const teile = String(text || '').split(/\s*[,;\/&+\n]\s*|\s+und\s+/i).filter(Boolean).map(function (t) {
    const m = maMitNamen(personen, t), k = m.length === 1 ? maKuerzel(m[0]) : '';
    if (k.length < 2 || personen.some(function (x) { return x !== m[0] && normText(maKuerzel(x)) === normText(k); })) return t;
    n++; return k;
  });
  return n ? teile.join(', ') : '';
}
// Rückgabe { text, kurz, auto, fest, pruefung }: auto = kommt aus den Buchungen, fest = gehört zu einer abgeschlossenen Prüfung,
// pruefung = es gibt eine offene Prüfung, aus deren Buchungen sich das Feld füllen kann
function geprueftFuer(d, z, pj, jahr, q) {
  const k = (pj.quartale || {})[q] || {}, text = k.geprueft || '', info = k.geprueftInfo && k.geprueftInfo.text === text ? k.geprueftInfo : {};
  const prs = (d.pruefungen || []).filter(function (p) { return !p.geloescht && (z.standVon ? p.id === z.standVon : p.kundeId === z.kundeId) && String(p.jahr) === String(jahr) && +p.quartal === +q; });
  if (prs.some(eingefroren) || (z.standVon && !prs.length)) return { text: text, kurz: info.kurz || '', auto: false, fest: true };
  const auto = prs.length > 0 && (!text || !!info.auto), t = auto ? geprueftAusBuchungen(d, prs, z.id) : text;
  return { text: t, kurz: geprueftKurz(d, t), auto: auto, fest: false, pruefung: prs.length > 0 };
}
// Text für Strg+P, nach derselben Regel wie in Excel und PDF: ab drei Namen als Kürzel
function geprueftDruck(g) { return MXExport.geprueftText({ geprueft: g.text, geprueftKurz: g.kurz }); }
function geprueftFestschreiben(d, z, pj, jahr, q) {
  const g = geprueftFuer(d, z, pj, jahr, q), k = (pj.quartale || {})[q]; if (g.fest || (!g.text && !(k && k.geprueft))) return;
  pj.quartale = pj.quartale || {}; Object.assign(pj.quartale[q] = k || {}, { geprueft: g.text, geprueftInfo: { text: g.text, auto: g.auto, kurz: g.kurz } });
}
function eingefroren(p) { return !!(p && p.stand && p.status === 'abgeschlossen'); }
function standEintrag(p, zid) { return p && p.stand && Array.isArray(p.stand.zentralen) ? p.stand.zentralen.find(function (e) { return e.id === zid; }) || null : null; }
// Zentrale so, wie sie im Stand der Prüfung steht (Melder + Prüfliste des Jahres zeigen direkt in den Stand)
function standZentrale(p, e) {
  const live = finde('anlagen', e.id) || {};
  const z = Object.assign({}, live, e.kopf || {}, { id: e.id, melder: e.melder = e.melder || [], pruefjahre: {}, geloescht: false, standVon: p.id });
  ZENTRALE_LISTEN.forEach(function (l) { z[l.feld] = (e.kopf || {})[l.feld] || []; });
  const pj = e.pj = e.pj || {}; pj.quartale = pj.quartale || {}; pj.haken = pj.haken || {}; pj.bem = pj.bem || {};
  z.gwAnzahl = z.gwAnzahl || {}; z.pruefjahre[String(p.jahr)] = pj;
  return z;
}
function zSortierung(a, b) { return (rollenRang(a) - rollenRang(b)) || tpNorm(a.tp).localeCompare(tpNorm(b.tp)); }
// Zentralen einer Prüfung: mit eigenem Stand die eingefrorenen, sonst die heutigen des Kunden
function pruefungZentralen(p) { return p && p.stand && Array.isArray(p.stand.zentralen) ? p.stand.zentralen.map(function (e) { return standZentrale(p, e); }).sort(zSortierung) : zentralenVon(p.kundeId); }
// Prüfung mit eigenem Stand, zu der das Quartal dieser Zentrale gehört (dort ist das Quartal in der Prüfliste der Zentrale gesperrt)
function standPruefungFuer(z, jahr, q) { return alle('pruefungen').find(function (p) { return p.kundeId === z.kundeId && String(p.jahr) === String(jahr) && +p.quartal === +q && standEintrag(p, z.id); }) || null; }
// Unterschied Stand ↔ heutiger Aufbau (für „Wieder öffnen“ → aktuellen Aufbau übernehmen)
function standVergleich(p) {
  const heute = zentralenVon(p.kundeId); const erg = { dazu: 0, weg: 0, zDazu: [], zWeg: [], zeilen: [] };
  heute.forEach(function (z) {
    const e = standEintrag(p, z.id); if (!e) { erg.zDazu.push(z); erg.dazu += z.melder.length; return; }
    const alt = {}; e.melder.forEach(function (r) { alt[r.id] = true; }); const neu = {}; z.melder.forEach(function (r) { neu[r.id] = true; });
    const d = z.melder.filter(function (r) { return !alt[r.id]; }).length, w = e.melder.filter(function (r) { return !neu[r.id]; }).length;
    erg.dazu += d; erg.weg += w; if (d || w) erg.zeilen.push({ z: z, dazu: d, weg: w });
  });
  p.stand.zentralen.forEach(function (e) { if (!heute.some(function (z) { return z.id === e.id; })) { erg.zWeg.push(standZentrale(p, e)); erg.weg += e.melder.length; } });
  return erg;
}

// ---------- Prüflisten-Haken einzeln abgleichen (1.5.0) ----------
// Bisher gewann beim Import die ganze Zentrale des neueren Stands – haben zwei Kollegen in derselben Prüfliste gehakt,
// gingen die Haken des einen verloren. Jetzt wird jeder Eintrag einzeln abgeglichen (wie die Zeiten seit 1.0.3):
// Haken/n.m. je Melder und Quartal, Bemerkung je Melder, jedes Kopffeld je Quartal. Jede Änderung bekommt einen
// Zeitstempel in pj.stempel ('h|melderId|q', 'b|melderId', 'k|q|feld'); gelöschte Haken behalten ihren Stempel.
// Bei unterschiedlichen Einträgen gilt der neuere. Ohne Stempel (ältere Versionen) bleibt ein gesetzter Haken vor einem
// leeren, und sind beide gesetzt, gilt der Stand der zuletzt geänderten Zentrale.
function stempeln(pj, key, t) { pj.stempel = pj.stempel || {}; pj.stempel[key] = t || Date.now(); }
function leerWert(v) { return v == null || v === '' || v === false; }
function pjZusammen(a, b, bNeuer, abw, ctx) {
  if (!a || !b) return kopie(a || b);
  const n = bNeuer ? b : a;
  const erg = kopie(n); erg.quartale = {}; erg.haken = {}; erg.bem = {}; erg.nmGrund = {}; erg.stempel = {};
  const sa = a.stempel || {}, sb = b.stempel || {};
  const wahl = function (key, va, vb) {
    const ta = sa[key] || 0, tb = sb[key] || 0; const t = Math.max(ta, tb); if (t) erg.stempel[key] = t;
    const la = leerWert(va), lb = leerWert(vb);
    if (va === vb || (la && lb)) return { s: tb > ta ? 'b' : 'a', konflikt: false };
    let s; if (ta !== tb) s = ta > tb ? 'a' : 'b'; else if (la !== lb) s = la ? 'b' : 'a'; else s = bNeuer ? 'b' : 'a';
    return { s: s, konflikt: (!la && !lb) || (la && !!ta) || (lb && !!tb) };
  };
  const schluessel = function (feld, praefix, tiefe) {
    const k = {};
    [a, b].forEach(function (x) { const o = x[feld] || {}; Object.keys(o).forEach(function (r) { if (tiefe) Object.keys(o[r] || {}).forEach(function (q) { k[r + '|' + q] = 1; }); else k[r] = 1; }); });
    Object.keys(sa).concat(Object.keys(sb)).forEach(function (s) { if (s.indexOf(praefix) === 0) k[s.slice(praefix.length)] = 1; });
    return Object.keys(k);
  };
  // Haken / n.m. je Melder und Quartal (leere Melder-Einträge bleiben stehen, damit unveränderte Zentralen gleich bleiben)
  [a, b].forEach(function (x) { Object.keys(x.haken || {}).forEach(function (r) { erg.haken[r] = erg.haken[r] || {}; }); });
  schluessel('haken', 'h|', true).forEach(function (k) {
    const i = k.lastIndexOf('|'); const r = k.slice(0, i), q = k.slice(i + 1);
    const va = ((a.haken || {})[r] || {})[q], vb = ((b.haken || {})[r] || {})[q];
    const w = wahl('h|' + k, va, vb); const x = w.s === 'a' ? a : b, y = w.s === 'a' ? b : a; const v = w.s === 'a' ? va : vb;
    if (!leerWert(v)) {
      (erg.haken[r] = erg.haken[r] || {})[q] = v;
      const g = (x.nmGrund || {})[r + '_' + q] || (va === vb ? (y.nmGrund || {})[r + '_' + q] : '');
      if (v === 'nm' && g) erg.nmGrund[r + '_' + q] = g;
    }
    if (w.konflikt && abw) abw.push(Object.assign({ melderId: r, quartal: +q, hier: leerWert(va) ? '' : va, import: leerWert(vb) ? '' : vb, gilt: leerWert(v) ? '' : v }, ctx));
  });
  // Bemerkung je Melder
  schluessel('bem', 'b|', false).forEach(function (r) {
    const va = (a.bem || {})[r], vb = (b.bem || {})[r]; const w = wahl('b|' + r, va, vb); const v = w.s === 'a' ? va : vb;
    if (!leerWert(v)) erg.bem[r] = v;
  });
  // Kopf der Quartale (Jahr, Quartal, Zeitraum, Arbeitsauftrag, Geprüft durch …) je Feld
  const kk = {};
  [a, b].forEach(function (x) { Object.keys(x.quartale || {}).forEach(function (q) { Object.keys(x.quartale[q] || {}).forEach(function (f) { kk[q + '|' + f] = 1; }); }); });
  Object.keys(sa).concat(Object.keys(sb)).forEach(function (s) { if (s.indexOf('k|') === 0) kk[s.slice(2)] = 1; });
  Object.keys(kk).forEach(function (k) {
    const i = k.indexOf('|'); const q = k.slice(0, i), f = k.slice(i + 1);
    const va = ((a.quartale || {})[q] || {})[f], vb = ((b.quartale || {})[q] || {})[f]; const w = wahl('k|' + k, va, vb); const v = w.s === 'a' ? va : vb;
    erg.quartale[q] = erg.quartale[q] || {}; if (v != null) erg.quartale[q][f] = v;
  });
  if (!Object.keys(erg.nmGrund).length && !a.nmGrund && !b.nmGrund) delete erg.nmGrund;
  // Reihenfolge wie auf dieser Seite (a), sonst sähe ein zweiter Import derselben Datei wie eine Änderung aus
  const st = {}; Object.keys(sa).concat(Object.keys(erg.stempel)).forEach(function (k) { if (erg.stempel[k]) st[k] = erg.stempel[k]; }); erg.stempel = st;
  if (!Object.keys(erg.stempel).length) delete erg.stempel;
  return erg;
}
// Von Hand zusammenführen (Kunden, Prüfungen, Papierkorb, „Aufbau übernehmen“): gesetzt vor leer; sind beide gesetzt und verschieden,
// gilt die gewählte Seite. wegGilt = true/false oder je Teil, z. B. { haken: true }. Entschiedenes bekommt vorher den Zeitstempel t, den
// Rest macht pjZusammen wie beim Import. Ohne den Zeitstempel brächte ein Import alter Daten die verworfene Seite zurück.
function pjWert(pj, key) {
  const x = key.slice(2), i = x.lastIndexOf('|');
  return key[0] === 'b' ? (pj.bem || {})[x] : key[0] === 'h' ? ((pj.haken || {})[x.slice(0, i)] || {})[x.slice(i + 1)] : ((pj.quartale || {})[x.slice(0, x.indexOf('|'))] || {})[x.slice(x.indexOf('|') + 1)];
}
function pjVereinen(ziel, weg, wegGilt, t) {
  const a = kopie(ziel || {}), b = kopie(weg || {}), keys = {}, gilt = typeof wegGilt === 'object' ? wegGilt : { haken: wegGilt, bem: wegGilt, quartale: wegGilt };
  [a, b].forEach(function (x) {
    ['haken', 'bem', 'quartale', 'stempel'].forEach(function (f) { x[f] = x[f] || {}; });
    Object.keys(x.haken).forEach(function (r) { Object.keys(x.haken[r] || {}).forEach(function (q) { keys['h|' + r + '|' + q] = 'haken'; }); });
    Object.keys(x.bem).forEach(function (r) { keys['b|' + r] = 'bem'; });
    Object.keys(x.quartale).forEach(function (q) { Object.keys(x.quartale[q] || {}).forEach(function (f) { keys['k|' + q + '|' + f] = 'quartale'; }); });
    Object.keys(x.stempel).forEach(function (k) { keys[k] = keys[k] || { h: 'haken', b: 'bem', k: 'quartale' }[k[0]]; });
  });
  const grund = function (x, key) { const i = key.lastIndexOf('|'); return (x.nmGrund || {})[key.slice(2, i) + '_' + key.slice(i + 1)] || ''; };
  Object.keys(keys).forEach(function (key) {
    const va = pjWert(a, key), vb = pjWert(b, key), la = leerWert(va), lb = leerWert(vb), ta = a.stempel[key] || 0, tb = b.stempel[key] || 0; if (la && lb) return;
    if (lb) { if (tb > ta) a.stempel[key] = t; return; } // ein gelöschter Eintrag (nur Zeitstempel) entfernt keinen vorhandenen
    if (la) { if (ta > tb) b.stempel[key] = t; return; }
    const ga = va === 'nm' && vb === 'nm' ? grund(a, key) : '', gb = ga && grund(b, key);
    if (va === vb && (!gb || ga === gb)) return;
    (gilt[keys[key]] ? b : a).stempel[key] = t;
  });
  return pjZusammen(a, b, false);
}
// ---------- Stammdaten je Feld abgleichen (1.9.1) ----------
// Bis 1.9.0 galt der zuletzt geänderte Datensatz als Ganzes: Ein Haken verdrängte so den neuen Report eines Kollegen, eine neue
// Telefonnummer die neue Adresse. Jetzt merkt sich jeder Kunde, jede Zentrale und jede Prüfung in feldT, wann welches Feld zuletzt
// geändert wurde ({ name: Zeit, … }), ebenso jede Melderzeile und jeder Ansprechpartner. Je Feld gilt das jüngere. Steht auf beiden
// Seiten kein oder derselbe Zeitstempel (Daten bis 1.9.0), gilt wie bisher der zuletzt geänderte Datensatz.
// Dazu gibt es Sammelzeiten in feldT: `aufbau` für die Melderliste samt Report (AUFBAU_FELDER), `report` für das Einlesen eines
// Reports, `status` für Abschließen und Wieder öffnen (siehe statusZeit), `geloescht` für Löschen und Wiederherstellen.
// Neue Zeilen und Ansprechpartner tragen dazuT, entfernte stehen in zeilenWeg / kontakteWeg (id → Zeit).
const AUFBAU_FELDER = ['melder', 'gwAnzahl', 'gwListe', 'report', 'reportName', 'reportDatum'];
const FELD_SAMMEL = ['aufbau', 'report', 'status', 'geloescht'];
function feldStempel(rec, felder, t) { const s = rec.feldT = rec.feldT || {}; [].concat(felder).forEach(function (f) { s[f] = t || Date.now(); }); }
function feldZeit(rec, f) { return (rec.feldT || {})[f] || 0; }
// Merkt sich einen Datensatz vor einer größeren Änderung. Der Aufruf des Ergebnisses stempelt, was sich geändert hat
function stempelMerken(rec) {
  const ohne = ['id', 'kundeId', 'geaendert', 'geloescht', 'geloeschtAm', 'geloeschtMit', 'feldT', 'zeilenWeg', 'kontakte', 'kontakteWeg', 'nichtGleich', 'pruefjahre'].concat(ZENTRALE_LISTEN.map(function (l) { return l.feld; }));
  const bild = function () { const o = {}; Object.keys(rec).forEach(function (f) { if (ohne.indexOf(f) < 0) o[f] = JSON.stringify(rec[f]); }); return o; }, vor = bild();
  return function (t) {
    const nach = bild(); Object.keys(Object.assign({}, vor, nach)).forEach(function (f) {
      if (vor[f] === nach[f]) return;
      feldStempel(rec, f === 'stand' ? 'status' : f === 'report' ? ['report', 'aufbau'] : AUFBAU_FELDER.indexOf(f) >= 0 ? 'aufbau' : f, t);
    });
  };
}
// Kopie von `neuer`, dazu alle Felder, die in `andere` später geändert wurden (ohne solche Felder `neuer` selbst)
function felderZusammen(neuer, andere) {
  const s = Object.keys(andere.feldT || {}).filter(function (f) { return andere.feldT[f] > feldZeit(neuer, f); }); if (!s.length) return neuer;
  const erg = Object.assign({}, neuer, { feldT: Object.assign({}, neuer.feldT) });
  s.forEach(function (f) { erg.feldT[f] = andere.feldT[f]; if (FELD_SAMMEL.indexOf(f) >= 0) return; if (andere[f] === undefined) delete erg[f]; else erg[f] = andere[f]; });
  return erg;
}
function spaetereZeiten(a, b) { const e = Object.assign({}, a); Object.keys(b || {}).forEach(function (k) { if (!(e[k] >= b[k])) e[k] = b[k]; }); return e; }
// Liste mit ids (Melderzeilen, Ansprechpartner): Es gilt die Liste `gilt`. Gleiche Einträge vereint zeile(r, x), aus der anderen Liste
// kommt dazu, was dazu(r) erlaubt, und was weg(r) meldet, fällt heraus. Doppelte ids zählen der Reihe nach.
function listeZusammen(gilt, andere, zeile, dazu, weg) {
  const mitNr = function (l) { const n = {}; return (l || []).map(function (r) { n[r.id] = (n[r.id] || 0) + 1; return [r.id + '#' + n[r.id], r]; }); }, m = {}, da = {}, al = mitNr(andere);
  al.forEach(function (x) { m[x[0]] = x[1]; });
  return mitNr(gilt).map(function (x) { da[x[0]] = true; return m[x[0]] ? zeile(x[1], m[x[0]]) : x[1]; })
    .concat(al.filter(function (x) { return !da[x[0]] && dazu(x[1]); }).map(function (x) { return x[1]; })).filter(function (r) { return !weg(r); });
}
function anlageZusammen(lok, fr, abw) {
  const neuer = (fr.geaendert || 0) > (lok.geaendert || 0) ? fr : lok, andere = neuer === fr ? lok : fr;
  if (neuer.entfernt || neuer.zusammengefuehrtMit) return neuer;
  const erg = Object.assign({}, andere.entfernt ? neuer : felderZusammen(neuer, andere)); erg.pruefjahre = {};
  const pa = lok.pruefjahre || {}, pb = fr.pruefjahre || {};
  Object.keys(pa).concat(Object.keys(pb)).forEach(function (j) {
    if (erg.pruefjahre[j]) return;
    erg.pruefjahre[j] = pjZusammen(pa[j], pb[j], neuer === fr, abw, { zentraleId: lok.id, kundeId: neuer.kundeId, jahr: j });
  });
  ZENTRALE_LISTEN.forEach(function (l) { if (lok[l.feld] || fr[l.feld]) erg[l.feld] = l.zusammen(lok[l.feld], fr[l.feld]); });
  if (!andere.entfernt) aufbauZusammen(erg, neuer, andere);
  erg.geaendert = Math.max(lok.geaendert || 0, fr.geaendert || 0);
  return erg;
}
// Melderliste und Report: Der später eingelesene Report gilt, bei demselben Report die spätere Änderung an der Liste. Einzelne Angaben,
// Einbaudaten und von Hand angelegte Zeilen der anderen Seite kommen dazu.
function aufbauZusammen(erg, neuer, andere) {
  const f = ['report', 'aufbau'].find(function (x) { return feldZeit(neuer, x) !== feldZeit(andere, x); }), g = f && feldZeit(andere, f) > feldZeit(neuer, f) ? andere : neuer, a = g === neuer ? andere : neuer;
  if (g !== neuer) AUFBAU_FELDER.forEach(function (x) { if (g[x] === undefined) delete erg[x]; else erg[x] = g[x]; });
  if (f) { erg.feldT = Object.assign({}, erg.feldT); ['report', 'aufbau'].forEach(function (x) { if (feldZeit(g, x)) erg.feldT[x] = feldZeit(g, x); else delete erg.feldT[x]; }); }
  if (g.zeilenWeg || a.zeilenWeg) erg.zeilenWeg = spaetereZeiten(neuer.zeilenWeg, andere.zeilenWeg);
  const weg = erg.zeilenWeg || {}, report = feldZeit(g, 'report');
  erg.melder = listeZusammen(g.melder, a.melder, zeileZusammen, function (r) { return r.art === 'manuell' && r.dazuT; }, function (r) { return weg[r.id] > Math.max(r.dazuT || 0, r.art === 'manuell' ? 0 : report); });
}
// Melderzeile: später geänderte Angaben, ein später gesetztes Einbaudatum und eingetragene Tausche der anderen Seite kommen dazu
function zeileZusammen(r, x) {
  const e = felderZusammen(r, x); if (!x.einbauT && !x.tausche) return e; const n = Object.assign({}, e);
  if ((x.einbauT || 0) > (r.einbauT || 0)) { n.einbau = x.einbau; n.einbauT = x.einbauT; }
  if (x.tausche || r.tausche) n.tausche = eintraegeZusammen(r.tausche, x.tausche); return n;
}
// Wann wurde zuletzt abgeschlossen oder wieder geöffnet? Auch aus dem Stand abgelesen: Versionen bis 1.9.0 setzen keinen eigenen Zeitstempel
function statusZeit(p) {
  const s = p.stand || {}, z = eingefroren(p) ? (s.migriert ? '' : s.am) : s.wiederGeoeffnet;
  return Math.max(feldZeit(p, 'status'), (z && Date.parse(z)) || 0);
}
// 1.9.1: Eine abgeschlossene Prüfung geht nur über „Wieder öffnen“ auf, nicht mehr durch eine spätere Notiz auf einem anderen PC
function pruefungRecZusammen(lok, fr) {
  const neuer = (fr.geaendert || 0) > (lok.geaendert || 0) ? fr : lok, andere = neuer === fr ? lok : fr;
  if (neuer.entfernt || andere.entfernt || neuer.zusammengefuehrtMit) return neuer;
  const erg = Object.assign({}, felderZusammen(neuer, andere)), g = statusZeit(andere) > statusZeit(neuer) ? andere : neuer, a = g === neuer ? andere : neuer;
  erg.status = g.status; if (g.stand) erg.stand = g.stand; else delete erg.stand;
  // auf beiden Seiten wieder geöffnet: Korrekturen im Stand einzeln abgleichen
  if (g.stand && a.stand && !eingefroren(g) && !eingefroren(a) && statusZeit(g) === statusZeit(a)) erg.stand = Object.assign({}, g.stand, { zentralen: g.stand.zentralen.map(function (e) {
    const x = standEintrag(a, e.id), l = standEintrag(lok, e.id), f = standEintrag(fr, e.id); return x ? Object.assign({}, e, { pj: pjZusammen(l.pj, f.pj, neuer === fr) }) : e;
  }) });
  if (lok.nichtGleich || fr.nichtGleich) erg.nichtGleich = ohneDoppelte((neuer.nichtGleich || []).concat(andere.nichtGleich || []));
  return erg;
}
// ---------- Listen an der Zentrale (1.9.1) ----------
// Alles, was als Liste mit eigenen ids an einer Zentrale hängt, steht hier einmal. Import, Einfrieren, Zusammenführen und das Umhängen von
// Messwerten gehen diese Tabelle durch. Eine neue Liste braucht nur eine Zeile:
//   feld       Name an der Zentrale (kommt auch in den eingefrorenen Stand)
//   zusammen   (hier, Import) → Liste: zwei Stände derselben Zentrale abgleichen
//   vereinen   (ziel, weg, t): zwei Zentralen werden eine
//   messwerte  Einträge haben messungen: [{ id, pruefungId, … }], die mit ihrer Prüfung umziehen
const ZENTRALE_LISTEN = [
  { feld: 'versorgungen', zusammen: versorgungenZusammen, vereinen: versorgungenVereinen, messwerte: true },
  { feld: 'amx', zusammen: function (a, b) { return amxZusammen(a, b); }, vereinen: function (z, w, t) { amxVereinen(z, w, t); }, messwerte: true } // amx.js wird erst später geladen
];
function listenVereinen(ziel, weg, t) { ZENTRALE_LISTEN.forEach(function (l) { l.vereinen(ziel, weg, t); }); }
// ---------- Akkus und Einbaudaten einzeln abgleichen (1.9.0) ----------
// Wie die Haken: Trägt einer Messwerte ein und ein anderer tauscht Akkus oder Melder, bleibt beides. Je Versorgung gelten die
// zuletzt geänderten Angaben, Einbau und Kapazität gehen nach ihrem eigenen Zeitstempel einbauT. Messungen und Tausche werden
// über ihre id vereint. Bei gleichem Zeitstempel entscheidet der Inhalt, damit beide Rechner dasselbe Ergebnis haben.
function juenger(a, b, feld) { const x = a[feld] || 0, y = b[feld] || 0; return x !== y ? (x > y ? a : b) : JSON.stringify(b) > JSON.stringify(a) ? b : a; }
function eintraegeZusammen(a, b) {
  const m = {}; (a || []).concat(b || []).forEach(function (x) { m[x.id] = m[x.id] ? juenger(m[x.id], x, 'geaendert') : x; });
  return Object.keys(m).map(function (k) { return m[k]; }).sort(function (x, y) { return String(x.datum).localeCompare(String(y.datum)) || (x.id < y.id ? -1 : 1); });
}
function versorgungenZusammen(a, b) {
  const m = {}; (a || []).forEach(function (v) { m[v.id] = v; });
  (b || []).forEach(function (v) {
    const x = m[v.id]; if (!x) { m[v.id] = v; return; } const e = juenger(x, v, 'einbauT');
    m[v.id] = Object.assign({}, juenger(x, v, 'geaendert'), { einbau: e.einbau, ah: e.ah, einbauT: e.einbauT || 0, messungen: eintraegeZusammen(x.messungen, v.messungen), tausche: eintraegeZusammen(x.tausche, v.tausche) });
  });
  const rang = function (v) { return v.id === VERS_ZENTRALE ? 0 : 1; };
  return Object.keys(m).map(function (k) { return m[k]; }).sort(function (x, y) { return rang(x) - rang(y) || (x.angelegt || 0) - (y.angelegt || 0) || (x.id < y.id ? -1 : 1); });
}
// Zwei Zentralen werden eine (Kunden zusammenführen, Wiederherstellen): „Zentrale“ gehört zu „Zentrale“, USV mit gleichem Namen
// zusammen, alle übrigen kommen dazu. Bei gemeinsamen gelten die Angaben von `ziel`, Leeres wird ergänzt.
function versorgungenVereinen(ziel, weg, t) {
  (weg.versorgungen || []).forEach(function (v) {
    if (v.geloescht) return; const l = ziel.versorgungen = ziel.versorgungen || [];
    const x = l.find(function (y) { return !y.geloescht && (v.id === VERS_ZENTRALE || y.id === VERS_ZENTRALE ? y.id === v.id : y.id === v.id || normText(y.name) === normText(v.name)); });
    if (!x) { const alt = l.findIndex(function (y) { return y.id === v.id; }), c = Object.assign(kopie(v), { geaendert: t }); if (alt >= 0) l[alt] = c; else l.push(c); return; }
    if (!x.einbau && !x.ah) { x.einbau = v.einbau; x.ah = v.ah; }
    ['bestimmung', 'stoergruppe', 'netzteil', 'bemerkung'].forEach(function (f) { if (!x[f] && v[f]) x[f] = v[f]; });
    x.messungen = eintraegeZusammen(v.messungen, x.messungen); x.tausche = eintraegeZusammen(v.tausche, x.tausche); x.geaendert = t; x.einbauT = t;
    if (x.id !== v.id) l.push({ id: v.id, name: v.name, geloescht: true, geaendert: t }); // sonst brächte ein alter Export die USV doppelt zurück
  });
}
// Messwerte gehören zu einer Prüfung. Wird sie mit einer anderen vereint, ziehen sie mit um
function messungenUmhaengen(z, neueId) {
  let n = 0; ZENTRALE_LISTEN.forEach(function (l) { if (l.messwerte) (z[l.feld] || []).forEach(function (v) {
    let hier = 0; (v.messungen || []).forEach(function (m) { const id = neueId(m.pruefungId); if (id && id !== m.pruefungId) { m.pruefungId = id; m.id = 'p-' + id; hier++; } });
    if (hier) { v.messungen = eintraegeZusammen(v.messungen, []); n += hier; }
  }); }); return n;
}
// Einstellungen je Meldertyp und eigene Artikelnummern stehen in meta und gelten für alle; je Eintrag der neuere
const META_LISTEN = ['meldertypen', 'artikel'];
function metaZusammen(fremd) {
  let n = 0; META_LISTEN.forEach(function (f) { const b = (fremd || {})[f] || {}; Object.keys(b).forEach(function (k) { const a = D.meta[f] = D.meta[f] || {}; if (!a[k] || (juenger(a[k], b[k], 't') === b[k] && JSON.stringify(a[k]) !== JSON.stringify(b[k]))) { a[k] = b[k]; n++; } }); });
  return n;
}
function metaFehlt(fremd) { return META_LISTEN.some(function (f) { const a = D.meta[f] || {}, b = (fremd || {})[f] || {}; return Object.keys(a).some(function (k) { return JSON.stringify(a[k]) !== JSON.stringify(b[k]); }); }); }
// 1.4.0: Vor- und Nachname getrennt, dazu ein Kürzel. `name` (Vor- + Nachname) wird weiter mitgeschrieben, damit ältere
// Versionen und der Abgleich ihn kennen. Passt `name` nicht mehr zu Vor-/Nachname (z. B. in einer älteren Version
// geändert), wird neu am letzten Leerzeichen getrennt; ein einzelnes Wort gilt als Nachname.
function maNameAus(m) { return [m.vorname, m.nachname].map(function (x) { return String(x || '').trim(); }).filter(Boolean).join(' '); }
function maNamenNormalisieren(m) {
  const n = String(m.name || '').trim().replace(/\s+/g, ' ');
  if ((m.vorname != null || m.nachname != null) && maNameAus(m) === n) return false;
  const i = n.lastIndexOf(' '); m.vorname = i > 0 ? n.slice(0, i) : ''; m.nachname = i > 0 ? n.slice(i + 1) : n; if (m.kuerzel == null) m.kuerzel = '';
  return true;
}
// Kürzel: eingetragen oder Initialen (Sascha Muster → SM), nur zur Anzeige
function maInitialen(m) { return ((String(m.vorname || '').trim()[0] || '') + (String(m.nachname || '').trim()[0] || '')).toUpperCase(); }
function maKuerzel(m) { return m ? (String(m.kuerzel || '').trim() || maInitialen(m)) : ''; }
// ---------- Papierkorb (1.4.0) ----------
// Gelöschtes bleibt 30 Tage ab Löschdatum wiederherstellbar (`geloeschtAm`, reist mit jedem Export; ein Export setzt die
// Frist nicht zurück). Danach wird nur der Inhalt entfernt – der Lösch-Vermerk (id, geloescht, Löschdatum, Name) bleibt,
// sonst würde ein alter Export eines Kollegen den Eintrag beim Import zurückholen. Was eine ältere Version gelöscht hat
// (ohne Löschdatum), bekommt beim ersten Laden das heutige Datum und ist damit ebenfalls 30 Tage wiederherstellbar.
const PAPIERKORB_TAGE = 30;
const PK_ARTEN = ['kunden', 'anlagen', 'pruefungen', 'auftraege'];
// was nach 30 Tagen vom Datensatz bleibt (genug für Anzeige von Verweisen, z. B. alter Auftrag auf gelöschte Zentrale)
const PK_REST = { kunden: ['name'], anlagen: ['kundeId', 'tp', 'name', 'rolle', 'rolleArt', 'rolleNr', 'kuerzel'], pruefungen: ['kundeId', 'jahr', 'quartal', 'art', 'turnus'], auftraege: ['kundeId', 'zentraleId', 'pruefungId', 'auftragsnummer', 'art'] };
function pkAblauf(rec) { return rec.geloeschtAm ? new Date(new Date(rec.geloeschtAm).getTime() + PAPIERKORB_TAGE * 864e5) : null; }
function papierkorbAufraeumen(d) {
  const jetzt = new Date().toISOString(); let n = 0;
  PK_ARTEN.concat(['mitarbeiter']).forEach(function (k) { (d[k] || []).forEach(function (r) {
    if (!r.geloescht) { if (r.geloeschtAm) { delete r.geloeschtAm; delete r.geloeschtMit; } return; }
    if (!r.geloeschtAm && !r.entfernt && !r.zusammengefuehrtMit) {
      r.geloeschtAm = jetzt;
      // ältere Version hat den Kunden samt allem gelöscht: beim Wiederherstellen des Kunden mit zurückholen
      if (k !== 'kunden' && k !== 'mitarbeiter' && r.kundeId && !r.geloeschtMit && (d.kunden || []).some(function (x) { return x.id === r.kundeId && x.geloescht; })) r.geloeschtMit = r.kundeId;
    }
    if (k === 'mitarbeiter' || !r.geloeschtAm || pkAblauf(r) > new Date()) return;
    // auch bei schon entfernten: ein Import kann Inhalt (z. B. Zeiten) wieder angehängt haben
    Object.keys(r).forEach(function (f) { if (['id', 'geloescht', 'geloeschtAm', 'geloeschtMit', 'geaendert', 'zusammengefuehrtMit', 'entfernt'].concat(PK_REST[k]).indexOf(f) < 0) delete r[f]; });
    if (!r.entfernt) { r.entfernt = true; n++; }
  }); });
  return n;
}
// Einträge, die zusammen mit dem Kunden kid gelöscht wurden und noch wiederherstellbar sind
function mitGeloescht(k, kid) { return D[k].filter(function (x) { return x.geloescht && x.geloeschtMit === kid && !x.entfernt; }); }
// 1.3.0: Grenzwertlinien in der Prüfliste mit Loop = Liniennummer und Adresse „GW“ (bisher leer). Nur leere Felder werden gefüllt.
function gwZeilenNachziehen(z) {
  if (!z.report || !Array.isArray(z.report.grenzwertLinien)) return;
  const linie = {}; z.report.grenzwertLinien.forEach(function (g) { if (linie[g.gruppe] == null) linie[g.gruppe] = g.linie; });
  z.melder.forEach(function (r) {
    if (r.art !== 'grenzwert' || (r.loop !== '' && r.loop != null) || (r.adresse !== '' && r.adresse != null)) return;
    const l = linie[String(r.gruppe)]; if (l == null) return; r.loop = /^\d+$/.test(String(l)) ? Number(l) : l; r.adresse = 'GW';
  });
}
// Verweis eines von Hand zusammengeführten Namens (1.5.1), sonst undefined
function maAlias(name) { const k = normText(name); return D.mitarbeiter.find(function (x) { return x.zusammengefuehrtMit && x.zusammenVonHand && normText(x.name) === k; }); }
// Doppelte Mitarbeiter zusammenführen (1.0.4): Jede neu angelegte Datendatei bekommt die Kollegen aus mitarbeiter.js mit
// eigenen IDs. Beim Import einer Datei eines anderen PCs kamen so alle Kollegen doppelt. Gleicher Name = gleiche Person:
// behalten wird immer die kleinste ID (auf jedem PC gleich), die anderen werden als `zusammengefuehrtMit` markiert und
// alle Verweise (Aufträge, Zeiten, Prüfungen, Planung) umgeschrieben.
function mitarbeiterEntdoppeln(d) {
  const map = {}; const gruppen = {};
  // 1.5.1: Von Hand zusammengeführte Namen (z. B. ein Tippfehler) bleiben ein Verweis auf den richtigen Mitarbeiter.
  // Bringt ein Import denselben Namen mit einer anderen ID (Datendatei eines Kollegen), landet er automatisch dort.
  const alias = {};
  d.mitarbeiter.forEach(function (m) { if (m.zusammengefuehrtMit && m.zusammenVonHand) { const k = normText(m.name); if (k) alias[k] = m.zusammengefuehrtMit; } });
  const aliasZiel = function (id) { const ids = {}; d.mitarbeiter.forEach(function (x) { if (x.zusammengefuehrtMit) ids[x.id] = x.zusammengefuehrtMit; }); let n = 0; while (ids[id] && n++ < 20) id = ids[id]; return id; };
  d.mitarbeiter.forEach(function (m) {
    if (m.zusammengefuehrtMit || m.geloescht) return; const k = normText(m.name); if (!k || !alias[k]) return;
    const z = aliasZiel(alias[k]); if (z === m.id) return;
    m.geloescht = true; m.zusammengefuehrtMit = z; m.zusammenVonHand = true; m.geaendert = Date.now();
  });
  d.mitarbeiter.forEach(function (m) {
    if (m.zusammengefuehrtMit) { map[m.id] = m.zusammengefuehrtMit; return; }
    if (m.geloescht) return; const k = normText(m.name); if (!k) return;
    (gruppen[k] = gruppen[k] || []).push(m);
  });
  Object.keys(gruppen).forEach(function (k) {
    const g = gruppen[k]; if (g.length < 2) return;
    g.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    const keep = g[0];
    g.slice(1).forEach(function (m) { map[m.id] = keep.id; m.geloescht = true; m.zusammengefuehrtMit = keep.id; m.geaendert = Date.now(); });
  });
  if (!Object.keys(map).length) return 0;
  const ziel = function (id) { let n = 0; while (map[id] && map[id] !== id && n++ < 20) id = map[id]; return id; };
  const liste = function (arr) { return ohneDoppelte((arr || []).map(ziel)); };
  let n = 0;
  d.auftraege.forEach(function (a) {
    const vorher = JSON.stringify([a.mitarbeiter, a.zeiten.map(function (z) { return z.mitarbeiterId; })]);
    a.mitarbeiter = liste(a.mitarbeiter);
    a.zeiten.forEach(function (z) { z.mitarbeiterId = ziel(z.mitarbeiterId); });
    // gleicher Tag + gleiche Person jetzt doppelt? Der neuere Eintrag bleibt.
    const proTag = {};
    a.zeiten.forEach(function (z, i) { const k = z.datum + '|' + z.mitarbeiterId; const alt = proTag[k]; if (alt == null || (z.geaendert || 0) >= (a.zeiten[alt].geaendert || 0)) proTag[k] = i; });
    const rest = a.zeiten.filter(function (z, i) { return proTag[z.datum + '|' + z.mitarbeiterId] === i; });
    if (rest.length !== a.zeiten.length) { a.zeitenGeloescht = a.zeitenGeloescht || {}; a.zeiten.forEach(function (z) { if (rest.indexOf(z) < 0) a.zeitenGeloescht[z.id] = Date.now(); }); a.zeiten = rest; }
    if (JSON.stringify([a.mitarbeiter, a.zeiten.map(function (z) { return z.mitarbeiterId; })]) !== vorher) n++;
  });
  (d.pruefungen || []).forEach(function (p) { if (p.mitarbeiter) p.mitarbeiter = liste(p.mitarbeiter); });
  (d.planung || []).forEach(function (p) { if (p.mitarbeiterId) p.mitarbeiterId = ziel(p.mitarbeiterId); });
  return n;
}
// ---------- Zusammengeführte Kunden: Verweise (1.6.2) ----------
// Werden zwei Kunden zusammengeführt (aktionen.js), bleiben der doppelte Kunde und alles, was dabei mit einem Gleichen
// vereint wurde (Zentrale, Prüfung, Auftrag), als Verweis stehen: geloescht + zusammengefuehrtMit + zusammenVonHand +
// zusammenAm, bei Zentralen dazu die Zuordnung der Melderzeilen (melderZuordnung / melderZuordnungZiel: alte → neue Zeilen-ID).
// Beim Import bringen verweiseSammeln + verweiseAnwenden BEIDE Seiten vor dem Abgleich auf denselben Stand. So landen Haken,
// Zeiten und neue Einträge aus alten Dateien beim richtigen Kunden, egal welcher der beiden Rechner schon zusammengeführt hat.
const VERWEIS_ARTEN = ['kunden', 'anlagen', 'pruefungen', 'auftraege'];
function istVerweis(r) { return !!(r && r.geloescht && r.zusammengefuehrtMit && r.zusammenVonHand); }
function verweiseSammeln(d, d2) {
  const V = { zeilen: {} };
  VERWEIS_ARTEN.forEach(function (k) {
    const m = V[k] = {}, l = d[k].concat(d2 ? d2[k] : []).filter(istVerweis);
    // Haben zwei Rechner entgegengesetzt zusammengeführt (A→B und B→A), gilt die spätere Entscheidung
    l.sort(function (a, b) { return String(b.zusammenAm).localeCompare(String(a.zusammenAm)) || (a.id < b.id ? -1 : 1); }).forEach(function (r) {
      if (m[r.id] || verweisZiel(V, k, r.zusammengefuehrtMit) === r.id) return;
      m[r.id] = r.zusammengefuehrtMit;
      if (r.melderZuordnung) V.zeilen[r.id] = Object.assign({}, V.zeilen[r.id], r.melderZuordnung);
      if (r.melderZuordnungZiel) V.zeilen[r.zusammengefuehrtMit] = Object.assign({}, V.zeilen[r.zusammengefuehrtMit], r.melderZuordnungZiel);
    });
  });
  return V;
}
function verweisZiel(V, k, id) { while (V[k][id]) id = V[k][id]; return id; }
// Prüfliste eines Jahres auf neue Zeilen-IDs umschreiben (neue Kopie)
function pjUmschluesseln(pj, zuordnung) {
  const e = kopie(pj || {}), um = function (r) { return Object.prototype.hasOwnProperty.call(zuordnung, r) ? zuordnung[r] : r; };
  const neu = function (feld, schluessel, zusammen) { if (!e[feld]) return; const o = {}; Object.keys(e[feld]).forEach(function (k) { const n = schluessel(k); o[n] = zusammen && o[n] ? Object.assign({}, e[feld][k], o[n]) : e[feld][k]; }); e[feld] = o; };
  neu('haken', um, true); neu('bem', um);
  neu('nmGrund', function (k) { const i = k.lastIndexOf('_'); return um(k.slice(0, i)) + k.slice(i); });
  neu('stempel', function (k) { if (k.indexOf('b|') === 0) return 'b|' + um(k.slice(2)); if (k.indexOf('h|') !== 0) return k; const i = k.lastIndexOf('|'); return 'h|' + um(k.slice(2, i)) + k.slice(i); });
  return e;
}
function zeilenUmschluesseln(melder, zuordnung) { return (melder || []).map(function (r) { return zuordnung[r.id] ? Object.assign({}, r, { id: zuordnung[r.id] }) : r; }); }
function zentraleUmschluesseln(V, z, id) { // Zeilen-IDs entlang der Verweise id → … → Ziel
  const schritt = function (von) { const m = V.zeilen[von]; if (!m) return; z.melder = zeilenUmschluesseln(z.melder, m); if (z.pj) z.pj = pjUmschluesseln(z.pj, m); if (z.pruefjahre) { const p = {}; Object.keys(z.pruefjahre).forEach(function (j) { p[j] = pjUmschluesseln(z.pruefjahre[j], m); }); z.pruefjahre = p; } };
  schritt(id); while (V.anlagen[id]) { id = V.anlagen[id]; schritt(id); }
  return id;
}
// Vor dem Vereinen mit dem Ziel: Entscheidungen beim Zusammenführen gehen vor, auch wenn das Feld hier einen Zeitstempel hat
function ohneFeldzeiten(r) { delete r.feldT; delete r.zeilenWeg; (r.melder || []).forEach(function (m) { delete m.feldT; delete m.dazuT; }); return r; }
// Datenstand d auf die Verweise V bringen. d2 = Gegenseite beim Import; t = Zeitstempel für geänderte Datensätze (nur beim
// Zusammenführen selbst, beim Import bleibt geaendert unverändert). Rückgabe: Anzahl der Änderungen
function verweiseAnwenden(d, V, d2, t) {
  if (!VERWEIS_ARTEN.some(function (k) { return Object.keys(V[k]).length; })) return 0;
  let n = 0;
  // überstimmter Verweis (entgegengesetzt zusammengeführt): hier entfernen, es gilt der Eintrag der Gegenseite
  if (d2) VERWEIS_ARTEN.forEach(function (k) { const vor = d[k].length; d[k] = d[k].filter(function (r) { return !istVerweis(r) || V[k][r.id] || !d2[k].some(function (x) { return x.id === r.id && !istVerweis(x); }); }); n += vor - d[k].length; });
  const um = function (r, feld, k) { const z = r[feld] && verweisZiel(V, k, r[feld]); if (!z || z === r[feld]) return; r[feld] = z; n++; if (t) r.geaendert = t; };
  // noch nicht zusammengeführte Zentralen und Aufträge der alten Daten: Inhalt zum Ziel, dessen Stammdaten gelten (geaendert 0)
  const zumZiel = function (k, vorbereiten, zusammen) {
    d[k].slice().forEach(function (r) {
      if (!V[k][r.id] || r.geloescht) return;
      const c = vorbereiten(ohneFeldzeiten(kopie(r))); c.id = verweisZiel(V, k, r.id); c.geaendert = 0; n++;
      const i = d[k].findIndex(function (x) { return x.id === c.id; });
      if (i < 0) d[k].push(c); else d[k][i] = zusammen(d[k][i], c);
    });
  };
  d.anlagen.forEach(function (z) { if (V.zeilen[z.id] && !V.anlagen[z.id] && !z.geloescht) zentraleUmschluesseln(V, z, z.id); });
  zumZiel('anlagen', function (c) { zentraleUmschluesseln(V, c, c.id); return c; }, anlageZusammen);
  zumZiel('auftraege', function (c) { (c.zeiten || []).forEach(function (z) { z.geaendert = z.geaendert || c.geaendert || 0; }); return c; }, auftragZusammen);
  d.anlagen.forEach(function (z) { um(z, 'kundeId', 'kunden'); const m = messungenUmhaengen(z, function (id) { return verweisZiel(V, 'pruefungen', id); }); n += m; if (m && t) z.geaendert = t; });
  d.pruefungen.forEach(function (p) {
    um(p, 'kundeId', 'kunden'); um(p, 'teamVorschlag', 'pruefungen');
    ((p.stand || {}).zentralen || []).forEach(function (e) {
      const id = zentraleUmschluesseln(V, e, e.id); if (id !== e.id) { e.id = id; n++; if (t) p.geaendert = t; }
      if (e.kopf && e.kopf.kundeId) e.kopf.kundeId = verweisZiel(V, 'kunden', e.kopf.kundeId);
    });
  });
  d.auftraege.forEach(function (a) { um(a, 'kundeId', 'kunden'); um(a, 'zentraleId', 'anlagen'); um(a, 'pruefungId', 'pruefungen'); });
  d.planung.forEach(function (p) { um(p, 'auftragId', 'auftraege'); um(p, 'pruefungId', 'pruefungen'); });
  return n;
}
// ---------- Import: zwei Datenstände zusammenführen ----------
// Zeiten eines Auftrags einzeln abgleichen (1.0.3): tragen zwei Kollegen auf verschiedenen PCs Zeiten in denselben Auftrag ein,
// bleiben beim Import beide erhalten. Gelöschte Zeiten merkt sich der Auftrag in `zeitenGeloescht` (id -> Zeitpunkt).
function auftragZusammen(lok, fr) {
  const neuer = (fr.geaendert || 0) > (lok.geaendert || 0) ? fr : lok;
  if (neuer.entfernt) return neuer;
  const erg = Object.assign({}, neuer);
  const tomb = Object.assign({}, lok.zeitenGeloescht || {});
  Object.keys(fr.zeitenGeloescht || {}).forEach(function (k) { const v = fr.zeitenGeloescht[k]; if (!tomb[k] || v > tomb[k]) tomb[k] = v; });
  const byId = {};
  [lok, fr].forEach(function (a) { (a.zeiten || []).forEach(function (z) {
    const g = z.geaendert || a.geaendert || 0; const alt = byId[z.id];
    if (!alt || g > alt.g || (g === alt.g && a === neuer)) byId[z.id] = { z: z, g: g };
  }); });
  let liste = Object.keys(byId).map(function (k) { return byId[k]; }).filter(function (x) { return !(tomb[x.z.id] && tomb[x.z.id] >= x.g); });
  // gleicher Tag + gleicher Mitarbeiter doppelt (auf zwei PCs getrennt erfasst): der neuere Eintrag gilt
  const proTag = {};
  liste.forEach(function (x) { const k = x.z.datum + '|' + x.z.mitarbeiterId; const alt = proTag[k]; if (!alt || x.g > alt.g || (x.g === alt.g && x.z.id > alt.z.id)) proTag[k] = x; });
  liste = liste.filter(function (x) { const ok = proTag[x.z.datum + '|' + x.z.mitarbeiterId] === x; if (!ok) tomb[x.z.id] = Math.max(tomb[x.z.id] || 0, x.g); return ok; });
  const reihenfolge = (lok.zeiten || []).map(function (z) { return z.id; });
  liste.sort(function (x, y) { const a = reihenfolge.indexOf(x.z.id), b = reihenfolge.indexOf(y.z.id); if (a >= 0 && b >= 0) return a - b; if (a >= 0) return -1; if (b >= 0) return 1; return (x.z.datum || '').localeCompare(y.z.datum || ''); });
  erg.zeiten = liste.map(function (x) { return x.z; });
  erg.mitarbeiter = ohneDoppelte((lok.mitarbeiter || []).concat(fr.mitarbeiter || []));
  if (Object.keys(tomb).length) erg.zeitenGeloescht = tomb; else delete erg.zeitenGeloescht;
  if (lok.zuordnungNein || fr.zuordnungNein) erg.zuordnungNein = true; // 1.2.0: „So lassen“ gilt auf allen Rechnern
  erg.geaendert = Math.max(lok.geaendert || 0, fr.geaendert || 0);
  return erg;
}
// 1.5.1: Mitarbeiter beim Import: ein Zusammenführen-Verweis bleibt immer erhalten (auch wenn der andere Rechner den
// Eintrag später noch geändert hat), „Ist nicht dieselbe Person“ gilt von beiden Seiten.
function maRecZusammen(lok, fr) {
  // Rang: von Hand zusammengeführt > automatisch zusammengeführt (gleicher Name) > normal; bei gleichem Rang der neuere
  const rang = function (m) { return m.zusammengefuehrtMit ? (m.zusammenVonHand ? 2 : 1) : 0; };
  const rl = rang(lok), rf = rang(fr);
  const erg = Object.assign({}, rl > rf ? lok : rf > rl ? fr : (fr.geaendert || 0) > (lok.geaendert || 0) ? fr : lok);
  const ng = ohneDoppelte((lok.nichtGleich || []).concat(fr.nichtGleich || []));
  if (ng.length) erg.nichtGleich = ng; else delete erg.nichtGleich;
  erg.geaendert = Math.max(lok.geaendert || 0, fr.geaendert || 0);
  return erg;
}
// 1.6.2: Kunde beim Import: der neuere gilt, „Sind verschiedene Kunden“ gilt von beiden Seiten
// 1.9.1: Felder und Ansprechpartner einzeln
function kundeRecZusammen(lok, fr) {
  const neuer = (fr.geaendert || 0) > (lok.geaendert || 0) ? fr : lok, andere = neuer === fr ? lok : fr, ng = ohneDoppelte((neuer.nichtGleich || []).concat(andere.nichtGleich || []));
  let erg = neuer; const setzen = function (f, v) { if (JSON.stringify(erg[f]) !== JSON.stringify(v)) erg = Object.assign({}, erg, { [f]: v }); };
  if (!neuer.entfernt && !andere.entfernt && !neuer.zusammengefuehrtMit) {
    erg = felderZusammen(neuer, andere); if (lok.kontakteWeg || fr.kontakteWeg) setzen('kontakteWeg', spaetereZeiten(neuer.kontakteWeg, andere.kontakteWeg));
    const weg = erg.kontakteWeg || {}; setzen('kontakte', listeZusammen(neuer.kontakte, andere.kontakte, felderZusammen, function (c) { return c.dazuT; }, function (c) { return weg[c.id] > (c.dazuT || 0); }));
  }
  if (ng.length) setzen('nichtGleich', ng); return erg;
}
// 1.9.1: Einer löscht den Kunden, ein anderer arbeitet danach (oder ohne davon zu wissen) dort weiter. Dann wäre die Zentrale nirgends
// mehr zu finden. Der Kunde kommt deshalb samt allem, was mit ihm gelöscht wurde, zurück und bekommt mit wiederDa einen Hinweis.
// Alle Zeiten kommen aus den Daten selbst, damit jeder PC auf dasselbe Ergebnis kommt.
function geloeschteKundenHolen(inhalt, bearbeitet) {
  let n = 0; const arten = ['anlagen', 'pruefungen', 'auftraege'], je = {};
  arten.forEach(function (a) { D[a].forEach(function (r) { if (r.kundeId) ((je[r.kundeId] = je[r.kundeId] || {})[a] = je[r.kundeId][a] || []).push(r); }); });
  D.kunden.forEach(function (k) {
    if (k.zusammengefuehrtMit || !(k.geloescht || bearbeitet[k.id])) return;
    const von = function (a) { return (je[k.id] || {})[a] || []; }, da = arten.map(function (a) { return von(a).filter(function (r) { return !r.geloescht; }).sort(function (x, y) { return (y.geaendert || 0) - (x.geaendert || 0) || (x.id < y.id ? -1 : 1); })[0]; });
    if (k.geloescht && !da.some(Boolean)) return;
    const mit = arten.reduce(function (l, a) { return l.concat(von(a).filter(function (r) { return r.geloescht && r.geloeschtMit === k.id && (!r.entfernt || inhalt[r.id]); })); }, []);
    const t = Math.max.apply(null, [k].concat(da.filter(Boolean), mit).map(function (r) { return r.geaendert || 0; })) + 1;
    const was = bearbeitet[k.id] ? 'an den Kundendaten' : da[0] ? 'an der Zentrale ' + zKurztitel(da[0]) : da[1] ? 'an der ' + pruefungTitel(da[1]) : 'am Auftrag ' + auftragNr(da[2]);
    const zurueck = function (r) { if (r.entfernt) Object.assign(r, inhalt[r.id]); r.geloescht = false; ['geloeschtAm', 'geloeschtMit', 'entfernt'].forEach(function (f) { delete r[f]; }); r.geaendert = t; };
    zurueck(k); k.kontakte = k.kontakte || []; feldStempel(k, ['geloescht', 'wiederDa'], t); k.wiederDa = { am: new Date(t).toISOString(), was: was }; n++;
    mit.forEach(zurueck);
  });
  return n;
}
// 1.8.0: Datensatz an Ort und Stelle ersetzen. Wer ihn gerade in der Hand hat (offenes Fenster), arbeitet dann mit dem neuen Stand
// weiter statt mit einer Kopie, die niemand mehr speichert.
function recErsetzen(k, i, neu) { const alt = D[k][i]; if (alt === neu) return; Object.keys(alt).forEach(function (x) { delete alt[x]; }); Object.assign(alt, neu); }
const REC_ZUSAMMEN = { kunden: kundeRecZusammen, anlagen: anlageZusammen, pruefungen: pruefungRecZusammen, auftraege: auftragZusammen, mitarbeiter: maRecZusammen };
function zusammenfuehren(fremd) {
  fremd = normalisieren(fremd); const stat = { neu: 0, aktualisiert: 0, abweichungen: [] };
  const V = verweiseSammeln(D, fremd), D0 = { }; VERWEIS_ARTEN.forEach(function (k) { D0[k] = D[k]; }); // 1.6.2: zusammengeführte Kunden
  stat.aktualisiert += verweiseAnwenden(D, V, fremd); verweiseAnwenden(fremd, V, D0);
  const inhalt = {}, bearbeitet = {}; // Inhalt von Datensätzen, die nur eine Seite schon endgültig entfernt hat; Kunden, die nach dem Löschen noch bearbeitet wurden
  KOLLEKTIONEN.forEach(function (k) { fremd[k].forEach(function (r) {
    const i = D[k].findIndex(function (x) { return x.id === r.id; }), lok = D[k][i];
    if (i < 0) { D[k].push(r); stat.neu++; return; }
    if (VERWEIS_ARTEN.indexOf(k) >= 0 && istVerweis(lok) !== istVerweis(r)) { if (istVerweis(r)) { recErsetzen(k, i, r); stat.aktualisiert++; } return; } // ein Verweis bleibt immer erhalten
    const erg = REC_ZUSAMMEN[k] ? REC_ZUSAMMEN[k](lok, r, stat.abweichungen) : (r.geaendert || 0) > (lok.geaendert || 0) ? r : lok;
    if (PK_ARTEN.indexOf(k) >= 0 && !lok.entfernt !== !r.entfernt) inhalt[r.id] = Object.assign({}, lok.entfernt ? r : lok);
    if (k === 'kunden' && !lok.geloescht !== !r.geloescht) {
      const tot = lok.geloescht ? lok : r, lebt = tot === lok ? r : lok;
      if (!erg.geloescht && feldZeit(lebt, 'geloescht') <= feldZeit(tot, 'geloescht') && !tot.zusammengefuehrtMit) bearbeitet[r.id] = true;
    }
    if (erg !== lok && JSON.stringify(erg) !== JSON.stringify(lok)) { recErsetzen(k, i, erg); stat.aktualisiert++; }
  }); });
  stat.wiederDa = geloeschteKundenHolen(inhalt, bearbeitet);
  if (metaZusammen(fremd.meta)) stat.aktualisiert++;
  typenVergessen();
  const vorM = D.mitarbeiter.filter(function (m) { return !m.geloescht; }).length;
  mitarbeiterEntdoppeln(D);
  const weg = vorM - D.mitarbeiter.filter(function (m) { return !m.geloescht; }).length;
  if (weg) { stat.aktualisiert++; stat.maZusammen = weg; }
  return stat;
}
function zeitSetzen(a, i, e) { e.geaendert = Date.now(); if (i >= 0) a.zeiten[i] = e; else a.zeiten.push(e); }
function zeitEntfernen(a, i) { const z = a.zeiten[i]; if (!z) return; a.zeitenGeloescht = a.zeitenGeloescht || {}; a.zeitenGeloescht[z.id] = Date.now(); a.zeiten.splice(i, 1); }
