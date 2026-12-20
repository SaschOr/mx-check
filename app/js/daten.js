/* MX Check – Daten vereinheitlichen + Umstellungen älterer Datendateien, Abgleich (Import), Export-Erinnerung, tägliche Sicherung */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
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
function normalisieren(d) {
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
    neu.push(a);
  });
  d.auftraege = neu;
  d.meta.version = 2;
  mitarbeiterEntdoppeln(d); // 1.0.4
  return d;
}
// 1.3.0: Grenzwertlinien in der Prüfliste mit Loop = Liniennummer und Adresse „GW“ (bisher leer). Nur leere Felder werden gefüllt.
function gwZeilenNachziehen(z) {
  if (!z.report || !Array.isArray(z.report.grenzwertLinien)) return;
  const linie = {}; z.report.grenzwertLinien.forEach(function (g) { if (linie[g.gruppe] == null) linie[g.gruppe] = g.linie; });
  z.melder.forEach(function (r) {
    if (r.art !== 'grenzwert' || (r.loop !== '' && r.loop != null) || (r.adresse !== '' && r.adresse != null)) return;
    const l = linie[String(r.gruppe)]; if (l == null) return; r.loop = /^\d+$/.test(String(l)) ? Number(l) : l; r.adresse = 'GW';
  });
}
// Doppelte Mitarbeiter zusammenführen (1.0.4): Jede neu angelegte Datendatei bekommt die Kollegen aus mitarbeiter.js mit
// eigenen IDs. Beim Import einer Datei eines anderen PCs kamen so alle Kollegen doppelt. Gleicher Name = gleiche Person:
// behalten wird immer die kleinste ID (auf jedem PC gleich), die anderen werden als `zusammengefuehrtMit` markiert und
// alle Verweise (Aufträge, Zeiten, Prüfungen, Planung) umgeschrieben.
function maSchluessel(n) { return String(n || '').trim().toLowerCase().replace(/\s+/g, ' '); }
function mitarbeiterEntdoppeln(d) {
  const map = {}; const gruppen = {};
  d.mitarbeiter.forEach(function (m) {
    if (m.zusammengefuehrtMit) { map[m.id] = m.zusammengefuehrtMit; return; }
    if (m.geloescht) return; const k = maSchluessel(m.name); if (!k) return;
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
  const liste = function (arr) { return (arr || []).map(ziel).filter(function (x, i, a) { return a.indexOf(x) === i; }); };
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
// Programmordner: einmal pro PC wählen, darin Unterordner "daten" und "feedback"
const ORDNER_KEY = 'ordner' + PROFIL;
const ORDNER_GLOBAL = 'ordner_zuletzt' + (CFG('TEST') ? '_test' : '');
let ordnerHandle = null;
function zeitstempel() { const d = new Date(); return iso(d) + '_' + ('0' + d.getHours()).slice(-2) + ('0' + d.getMinutes()).slice(-2); }
async function unterordner(name) { return ordnerHandle.getDirectoryHandle(name, { create: true }); }
async function dateiSchreiben(dirHd, name, text) { const fh = await dirHd.getFileHandle(name, { create: true }); const w = await fh.createWritable(); await w.write(text); await w.close(); return fh; }
async function sicherungAnlegen(txt, grund) {
  if (!ordnerHandle || !txt || !txt.trim()) return null;
  try { const dd = await unterordner('daten'); const sd = await dd.getDirectoryHandle('sicherungen', { create: true }); const n = DATEINAME.replace(/\.json$/i, '') + '_' + grund + '_' + zeitstempel() + '.json'; await dateiSchreiben(sd, n, txt); return n; } catch (e) { console.error(e); return null; }
}
async function dateiLaden(handle) {
  const txt = await (await handle.getFile()).text();
  let roh = null; try { roh = txt.trim() ? JSON.parse(txt) : null; } catch (e) { throw new Error('Die Datei „' + handle.name + '“ ist keine gültige MX-Check-Datendatei.'); }
  // Datendatei aus einer anderen Programmversion: vor der Umstellung eine Sicherungskopie anlegen
  let sich = null;
  if (roh && (roh.meta || {}).appVersion !== VERSION) sich = await sicherungAnlegen(txt, 'vor-v' + VERSION);
  const vorherV = roh ? (roh.meta || {}).appVersion : null;
  D = normalisieren(roh || leer()); D.meta.appVersion = VERSION; fileHandle = handle; modus = 'datei';
  await kvSet(HANDLE_KEY, handle);
  await jetztSpeichern();
  $('#start').hidden = true; route(); toast('Datendatei „' + handle.name + '“ verbunden' + (sich ? ' (Sicherung der alten Version angelegt)' : ''));
  wasIstNeu(vorherV); exportBandZeigen(); taeglicheSicherung(false);
}
async function istProgrammordner(dir) {
  try { await dir.getFileHandle(STARTDATEI); return true; } catch (e) { return false; }
}
// Datendatei im Ordner "daten" (null, wenn es noch keine gibt)
async function datendateiImOrdner(dd) {
  try { return await dd.getFileHandle(DATEINAME); } catch (e) { return null; }
}
async function ordnerVorhanden(dir) { try { for await (const k of dir.keys()) { break; } return true; } catch (e) { return e.name !== 'NotFoundError'; } }
async function ordnerOeffnen(dir, quelle) {
  if ((await dir.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await dir.requestPermission({ mode: 'readwrite' })) !== 'granted') return toast('Zugriff auf den Ordner wurde nicht erlaubt.', 'fehler');
  if (!(await istProgrammordner(dir)) && !confirm('Im Ordner „' + dir.name + '“ liegt keine Startdatei („MX Check starten.html“). Trotzdem als Programmordner verwenden?')) return;
  ordnerHandle = dir; await kvSet(ORDNER_KEY, dir); await kvSet(ORDNER_GLOBAL, dir);
  const dd = await unterordner('daten'); await unterordner('feedback');
  const fh = await datendateiImOrdner(dd);
  if (fh) return dateiLaden(fh);
  // Noch keine Datendatei im Ordner: vorhandene Daten anbieten
  const optionen = [];
  if (quelle && quelle.text) optionen.push({ t: quelle.titel, text: quelle.text });
  // alle bekannten Datendateien und Ordner auf diesem PC (auch aus anderen Programmordnern/Versionen)
  const keys = await kvKeys().catch(function () { return []; });
  const gesehen = [];
  const schonDa = async function (hd) { for (let i = 0; i < gesehen.length; i++) { if (await gesehen[i].isSameEntry(hd).catch(function () { return false; })) return true; } gesehen.push(hd); return false; };
  const handleKeys = [HANDLE_KEY].concat(keys.filter(function (k) { return /^handle/.test(k) && k !== HANDLE_KEY; }));
  for (const k of handleKeys) { const hd = await kvGet(k).catch(function () { return null; }); if (hd && !(await schonDa(hd))) optionen.push({ t: 'Datendatei „' + hd.name + '“' + (k === HANDLE_KEY ? ' (zuletzt hier verwendet)' : (/test/i.test(hd.name) ? ' (Testversion)' : '')), hd: hd }); }
  const ordnerKeys = [ORDNER_GLOBAL + '_vorher', ORDNER_GLOBAL].concat(keys.filter(function (k) { return /^ordner/.test(k); }));
  for (const k of ordnerKeys) { const od = await kvGet(k).catch(function () { return null; }); if (od && !(await od.isSameEntry(dir).catch(function () { return false; })) && !(await schonDa(od))) optionen.push({ t: 'Daten aus Programmordner „' + od.name + '“', ordner: od }); }
  const lsKeys = [LS_KEY].concat(Object.keys(localStorage).filter(function (k) { return /^mxflow-daten-sicherung/.test(k) && k !== LS_KEY; }));
  lsKeys.forEach(function (k) { const t = localStorage.getItem(k); if (t) optionen.push({ t: 'Gespeicherter Stand im Browser' + (k === LS_KEY ? '' : ' (andere Programmkopie)'), text: t }); });
  const neuAnlegen = async function (text) { const neu = await dateiSchreiben(dd, DATEINAME, text || ''); await dateiLaden(neu); };
  if (!optionen.length) return neuAnlegen('');
  const radio = function (o, i) { return '<label class="chk blockchk"><input type="radio" name="dUeb" value="' + i + '"' + (i === 0 ? ' checked' : '') + '> ' + (i === 0 ? '<b>' + h(o.t) + '</b> (empfohlen)' : h(o.t)) + '</label>'; };
  dialog('<h3>Daten übernehmen?</h3><p>Im Ordner „' + h(dir.name) + '“ gibt es noch keine Datendatei. Sollen vorhandene Daten übernommen werden? Das Original bleibt unverändert.</p>' +
    radio(optionen[0], 0) +
    '<label class="chk blockchk"><input type="radio" name="dUeb" value="leer"> Leer beginnen' + (START_MA.length ? ' (nur die ' + START_MA.length + ' Kollegen aus mitarbeiter.js im Mitarbeiterstamm)' : '') + '</label>' +
    (optionen.length > 1 ? '<details class="weitere"><summary>Andere Daten wählen (' + (optionen.length - 1) + ')</summary>' + optionen.slice(1).map(function (o, i) { return radio(o, i + 1); }).join('') + '</details>' : '') +
    '<div class="leiste"><button class="btn primaer" value="ok">Weiter</button></div>', async function () {
    const v = (document.querySelector('input[name="dUeb"]:checked') || {}).value;
    if (v === 'leer' || v == null) return neuAnlegen('');
    const o = optionen[+v]; let text = o.text || '';
    if (o.hd) { if ((await o.hd.queryPermission({ mode: 'read' })) !== 'granted' && (await o.hd.requestPermission({ mode: 'read' })) !== 'granted') return toast('Kein Zugriff auf die alte Datei. Bitte erneut versuchen.', 'fehler'); text = await (await o.hd.getFile()).text(); }
    if (o.ordner) {
      if ((await o.ordner.requestPermission({ mode: 'read' })) !== 'granted') return toast('Kein Zugriff auf den alten Ordner.', 'fehler');
      const od = await o.ordner.getDirectoryHandle('daten'); let f = null;
      for await (const eintrag of od.values()) { if (eintrag.kind === 'file' && /\.json$/i.test(eintrag.name) && (!f || eintrag.name === DATEINAME)) f = eintrag; }
      if (!f) return toast('Im alten Ordner wurde keine Datendatei gefunden.', 'fehler'); text = await (await f.getFile()).text();
    }
    await neuAnlegen(text); toast('Daten übernommen. Das Original wurde nicht verändert.', 'ok');
  });
}
async function ordnerWaehlen(quelle) {
  const alt = await kvGet(ORDNER_GLOBAL).catch(function () { return null; });
  const dir = await window.showDirectoryPicker({ id: 'mxflow-programm', mode: 'readwrite' });
  if (alt && !(await alt.isSameEntry(dir).catch(function () { return false; }))) await kvSet(ORDNER_GLOBAL + '_vorher', alt);
  return ordnerOeffnen(dir, quelle);
}
async function startDialog() {
  const box = $('#start'); box.hidden = false;
  const letzter = fsOk ? await kvGet(HANDLE_KEY).catch(function () { return null; }) : null;
  let ordner = fsOk && window.showDirectoryPicker ? await kvGet(ORDNER_KEY).catch(function () { return null; }) : null;
  let ordnerWeg = '';
  if (ordner && !(await ordnerVorhanden(ordner))) { ordnerWeg = ordner.name; ordner = null; } // umbenannt oder verschoben
  const lokal = localStorage.getItem(LS_KEY);
  box.innerHTML = '<div class="startbox"><h1><span class="logo">MX</span> Check</h1><p class="hinweis">' + VERSION_TEXT + '</p>' +
    (ordnerWeg ? '<p class="warn">Der bisherige Programmordner „' + h(ordnerWeg) + '“ wurde nicht mehr gefunden (umbenannt oder verschoben). Bitte den Ordner einmal neu wählen – die Daten darin werden automatisch übernommen.</p>' : '') +
    (fsOk && window.showDirectoryPicker ? (ordner ? '<button class="btn gross primaer" data-s="ordner">Starten<br><small>Programmordner „' + h(ordner.name) + '“</small></button>' :
      '<p>Wähle einmalig den <b>MX-Check-Programmordner</b> (der Ordner, in dem „MX Check starten.html“ liegt). Daten und Feedback werden dann automatisch in den Unterordnern „daten“ und „feedback“ gespeichert.</p>' +
      '<button class="btn gross primaer" data-s="ordnerNeu">Programmordner wählen …</button>') +
      '<details class="weitere"><summary>Weitere Möglichkeiten</summary>' +
      (ordner ? '<button class="btn gross" data-s="ordnerNeu">Anderen Programmordner wählen …</button>' : '') +
      (letzter ? '<button class="btn gross" data-s="letzte">Zuletzt verwendete Datendatei direkt öffnen<br><small>' + h(letzter.name) + '</small></button>' : '') +
      '<button class="btn gross" data-s="oeffnen">Andere Datendatei öffnen …</button>' :
      '<p class="warn">Dieser Browser kann nicht direkt auf Dateien schreiben. Bitte MX Check mit <b>Microsoft Edge</b> oder <b>Google Chrome</b> öffnen.</p><details class="weitere" open><summary>Weitere Möglichkeiten</summary>') +
    '<button class="btn gross dezent" data-s="lokal">Ohne Datendatei arbeiten (nur dieser PC)' + (lokal ? '<br><small>letzter Stand im Browser vorhanden</small>' : '') + '</button></details></div>';
  box.onclick = async function (e) {
    const b = e.target.closest('[data-s]'); if (!b) return;
    try {
      if (b.dataset.s === 'ordner') { await ordnerOeffnen(ordner); }
      else if (b.dataset.s === 'ordnerNeu') { await ordnerWaehlen(); }
      else if (b.dataset.s === 'letzte') { if (await letzter.requestPermission({ mode: 'readwrite' }) !== 'granted') return toast('Zugriff wurde nicht erlaubt.', 'fehler'); await dateiLaden(letzter); }
      else if (b.dataset.s === 'oeffnen') { const [hd] = await window.showOpenFilePicker({ types: JSON_TYP }); if (await hd.requestPermission({ mode: 'readwrite' }) !== 'granted') return; await dateiLaden(hd); }
      else if (b.dataset.s === 'lokal') { const roh = lokal ? JSON.parse(lokal) : null; D = normalisieren(roh || leer()); modus = 'lokal'; fileHandle = null; jetztSpeichern(); box.hidden = true; route(); wasIstNeu(roh && (roh.meta || {}).appVersion); exportBandZeigen(); }
    } catch (err) { if (err.name !== 'AbortError') { console.error(err); toast('Fehler: ' + err.message, 'fehler'); } }
  };
}
function statusAnzeigen() {
  const el = $('#status'); if (!el) return;
  if (modus === 'datei') el.innerHTML = (dirty ? '<span class="punkt gelb"></span>speichert …' : '<span class="punkt gruen"></span>gespeichert') + ' · ' + h(fileHandle.name);
  else if (modus === 'lokal') el.innerHTML = '<span class="punkt rot"></span>nur in diesem Browser · <a href="#/daten">Datendatei verbinden</a>';
  if (D && modus) el.innerHTML += '<br><a href="#/daten" class="exportinfo" title="Daten exportieren (Abgleich/Sicherung)">' + exportText() + '</a>';
}
// Hinweisband direkt unter dem Kopf (Export-Erinnerung, Update)
function bandAnlegen(id) {
  const band = document.createElement('div'); band.id = id; const hd = document.querySelector('header');
  if (hd && hd.parentNode) hd.parentNode.insertBefore(band, hd.nextSibling); else document.body.prepend(band);
  return band;
}
// ---------- Export-Erinnerung (1.1.0) ----------
const EXPORT_HINWEIS = { woche: { t: 'Wöchentlich', stufen: [7, 14, 30] }, monat: { t: 'Monatlich', stufen: [30, 45, 60] }, aus: { t: 'Aus', stufen: null } };
const EXP_WEG_KEY = 'mxcheck-exporthinweis-weg' + PROFIL;
function einst(k) { const e = (D && D.meta.einstellungen) || {}; const std = { sicherungAn: true, sicherungAnzahl: 10, exportHinweis: 'woche' }; return e[k] !== undefined ? e[k] : std[k]; }
function einstSetzen(k, v) { D.meta.einstellungen = D.meta.einstellungen || {}; D.meta.einstellungen[k] = v; speichern(); }
function exportTage() {
  const ab = D.meta.letzterExport || D.meta.exportZaehlungAb; if (!ab) return 0;
  const a = new Date(ab); a.setHours(0, 0, 0, 0); const j = new Date(); j.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((j - a) / 86400000));
}
function exportText() {
  if (!D.meta.letzterExport) return 'Noch kein Export' + (exportTage() ? ' (seit ' + exportTage() + (exportTage() === 1 ? ' Tag' : ' Tagen') + ')' : '');
  const t = exportTage(); return 'Letzter Export: ' + (t === 0 ? 'heute' : t === 1 ? 'gestern' : 'vor ' + t + ' Tagen');
}
function exportStufe() { const st = (EXPORT_HINWEIS[einst('exportHinweis')] || EXPORT_HINWEIS.woche).stufen; if (!st || !D) return 0; const t = exportTage(); return t >= st[2] ? 3 : t >= st[1] ? 2 : t >= st[0] ? 1 : 0; }
function exportBandZeigen() {
  let band = document.getElementById('exportBand');
  const stufe = D && modus ? exportStufe() : 0;
  let weg = null; try { weg = localStorage.getItem(EXP_WEG_KEY); } catch (e) { /* egal */ }
  if (!stufe || (stufe === 1 && weg === heute())) { if (band) band.remove(); return; }
  if (!band) band = bandAnlegen('exportBand');
  band.className = 'stufe' + stufe;
  const t = exportTage();
  band.innerHTML = (stufe === 1 ? '<span>Tipp: ' : '<b>') + (D.meta.letzterExport ? 'Seit ' + t + ' Tagen keine Daten exportiert.' : 'Noch kein Export dieser Daten (seit ' + t + ' Tagen).') + (stufe === 1 ? '</span>' : '</b>') +
    '<span class="hinweis">' + (stufe === 3 ? 'Bitte jetzt exportieren – der Export ist die Kopie für den Abgleich und falls der Stick verloren geht.' : 'Ein Export sichert die Daten und dient zum Abgleich mit anderen PCs.') + '</span>' +
    '<button type="button" class="btn klein primaer" id="exportBandJetzt">Jetzt exportieren</button>' +
    (stufe === 1 ? '<button type="button" class="btn klein dezent" id="exportBandZu" title="Heute nicht mehr anzeigen">Heute ausblenden</button>' : '');
  band.querySelector('#exportBandJetzt').onclick = function () { Promise.resolve(AKT.datenExport()).catch(function (e) { toast('Fehler: ' + e.message, 'fehler'); }); };
  const zu = band.querySelector('#exportBandZu'); if (zu) zu.onclick = function () { try { localStorage.setItem(EXP_WEG_KEY, heute()); } catch (e) { /* egal */ } band.remove(); };
}
// ---------- Tägliche Sicherung (1.1.0) ----------
// Beim ersten Öffnen des Tages eine Kopie der Datendatei nach daten/sicherungen; die letzten N (Einstellung, Std. 10) bleiben.
let sicherungGeprueft = 0;
async function sicherungsOrdner() { const dd = await unterordner('daten'); return dd.getDirectoryHandle('sicherungen', { create: true }); }
async function sicherungenListe() {
  if (!ordnerHandle) return [];
  const sd = await sicherungsOrdner(); const l = [];
  for await (const e of sd.values()) { if (e.kind === 'file' && /\.json$/i.test(e.name)) { let t = 0; try { t = (await e.getFile()).lastModified; } catch (x) { /* egal */ } l.push({ n: e.name, t: t }); } }
  return l.sort(function (a, b) { return b.t - a.t || b.n.localeCompare(a.n); }).map(function (x) { return x.n; }); // neueste zuerst
}
async function taeglicheSicherung(erzwingen) {
  if (!D || !ordnerHandle || modus !== 'datei') return null;
  if (!erzwingen && (!einst('sicherungAn') || Date.now() - sicherungGeprueft < 3600000)) return null;
  sicherungGeprueft = Date.now();
  try {
    const praefix = DATEINAME.replace(/\.json$/i, '') + '_taeglich_';
    const liste = (await sicherungenListe()).filter(function (n) { return n.indexOf(praefix) === 0; });
    let neu = null;
    if (!liste.some(function (n) { return n.indexOf(praefix + heute()) === 0; })) { neu = await sicherungAnlegen(JSON.stringify(D), 'taeglich'); if (neu) liste.unshift(neu); }
    const anzahl = Math.max(1, +einst('sicherungAnzahl') || 10);
    if (liste.length > anzahl) { const sd = await sicherungsOrdner(); for (const n of liste.slice(anzahl)) { try { await sd.removeEntry(n); } catch (e) { console.warn(e); } } }
    return neu;
  } catch (e) { console.warn('Tägliche Sicherung nicht möglich', e); return null; }
}
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { taeglicheSicherung(false); exportBandZeigen(); } });
// Zeiten eines Auftrags einzeln abgleichen (1.0.3): tragen zwei Kollegen auf verschiedenen PCs Zeiten in denselben Auftrag ein,
// bleiben beim Import beide erhalten. Gelöschte Zeiten merkt sich der Auftrag in `zeitenGeloescht` (id -> Zeitpunkt).
function auftragZusammen(lok, fr) {
  const neuer = (fr.geaendert || 0) > (lok.geaendert || 0) ? fr : lok;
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
  erg.mitarbeiter = (lok.mitarbeiter || []).concat(fr.mitarbeiter || []).filter(function (m, i, arr) { return arr.indexOf(m) === i; });
  if (Object.keys(tomb).length) erg.zeitenGeloescht = tomb; else delete erg.zeitenGeloescht;
  if (lok.zuordnungNein || fr.zuordnungNein) erg.zuordnungNein = true; // 1.2.0: „So lassen“ gilt auf allen Rechnern
  erg.geaendert = Math.max(lok.geaendert || 0, fr.geaendert || 0);
  return erg;
}
function zusammenfuehren(fremd) {
  fremd = normalisieren(fremd); const stat = { neu: 0, aktualisiert: 0 };
  KOLLEKTIONEN.forEach(function (k) { fremd[k].forEach(function (r) {
    const i = D[k].findIndex(function (x) { return x.id === r.id; });
    if (i < 0) { D[k].push(r); stat.neu++; }
    else if (k === 'auftraege') { const erg = auftragZusammen(D[k][i], r); if (JSON.stringify(erg) !== JSON.stringify(D[k][i])) { D[k][i] = erg; stat.aktualisiert++; } }
    else if ((r.geaendert || 0) > (D[k][i].geaendert || 0)) { D[k][i] = r; stat.aktualisiert++; }
  }); });
  const vorM = D.mitarbeiter.filter(function (m) { return !m.geloescht; }).length;
  mitarbeiterEntdoppeln(D);
  const weg = vorM - D.mitarbeiter.filter(function (m) { return !m.geloescht; }).length;
  if (weg) { stat.aktualisiert++; stat.maZusammen = weg; }
  return stat;
}
function zeitSetzen(a, i, e) { e.geaendert = Date.now(); if (i >= 0) a.zeiten[i] = e; else a.zeiten.push(e); }
function zeitEntfernen(a, i) { const z = a.zeiten[i]; if (!z) return; a.zeitenGeloescht = a.zeitenGeloescht || {}; a.zeitenGeloescht[z.id] = Date.now(); a.zeiten.splice(i, 1); }
