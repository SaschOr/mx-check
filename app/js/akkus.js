/* MX Check – Akkus (1.9.0): Energieversorgungen je Zentrale, Messwerte in der Prüfung, Akkutausch, Akku-Blatt */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Daten ----------
// zentrale.versorgungen = [{ id, name, bestimmung, stoergruppe, ah, einbau (MM/JJJJ), einbauT, netzteil, soll (30 | 72), bemerkung,
//   einbau = Herstellungsdatum der Akkus (bis 1.11.0 das Einbaudatum); der Name im Datensatz bleibt, damit ältere Versionen ihn weiter lesen
//   messungen: [{ id, pruefungId, datum, ir, ia, ah, geaendert }],   Ruhe-/Alarmstrom in mA; ah = Kapazität bei der Messung; ohne pruefungId = im
//              Fenster „Bearbeiten“ eingetragen; ir und ia leer = zurückgenommen
//   tausche:   [{ id, datum, altEinbau, altAh, neuEinbau, neuAh, geaendert, weg }],   weg = rückgängig gemacht
//   angelegt, geaendert, geloescht }]
// Die eigene Versorgung der Zentrale hat immer die id „zentrale“ und steht erst in den Daten, wenn etwas eingetragen ist: So gibt es sie
// auch bei Zentralen aus älteren Versionen, und zwei PCs legen sie nie doppelt an. Der Abgleich steht in daten.js (versorgungenZusammen).
const AKKU_JAHRE = 4, AKKU_SOLL = [30, 72], VERS_ZENTRALE = 'zentrale';
function versNeu(id, name) { return { id: id, name: name, bestimmung: '', stoergruppe: '', ah: '', einbau: '', einbauT: 0, netzteil: '', soll: 30, bemerkung: '', messungen: [], tausche: [], angelegt: 0, geaendert: 0 }; }
function versorgungen(z) {
  const l = ((z && z.versorgungen) || []).filter(function (v) { return !v.geloescht; });
  return l.some(function (v) { return v.id === VERS_ZENTRALE; }) ? l : [versNeu(VERS_ZENTRALE, 'Zentrale')].concat(l);
}
// zum Ändern: legt die Versorgung der Zentrale beim ersten Eintrag an
function versHolen(z, id) {
  const l = z.versorgungen = z.versorgungen || []; let v = l.find(function (x) { return x.id === id && !x.geloescht; });
  if (!v && id === VERS_ZENTRALE) { v = l.find(function (x) { return x.id === id; }); if (v) delete v.geloescht; else { v = versNeu(id, 'Zentrale'); l.unshift(v); } }
  return v || null;
}
function versNaechsterName(z) { const da = versorgungen(z).map(function (v) { return normText(v.name); }); let n = 1; while (da.indexOf('usv ' + n) >= 0) n++; return 'USV ' + n; }
// Steht irgendetwas drin? Nur dann gibt es ein Akku-Blatt
function versAusgefuellt(v) { return v.id !== VERS_ZENTRALE || !!(v.ah || v.einbau || v.netzteil || v.bemerkung || v.stoergruppe || v.bestimmung || !(v.messungen || []).every(messungLeer)); }
function akkuDatenDa(zs) { return zs.some(function (z) { return versorgungen(z).some(versAusgefuellt); }); }
function versTitel(z, v) { return zKurztitel(z) + ', ' + v.name; }
function akkuText(ah) { return ah ? '2 × 12 V ' + zahlKurz(ah) + ' Ah' : ''; }
// 40 → „40“, 7.2 → „7,2“ · Eingabe „7,2“ oder „7.2“ → 7.2, null = keine Zahl
function zahlKurz(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }
function zahlLesen(t) { t = String(t == null ? '' : t).trim().replace(/\s*(ah|ma)$/i, ''); if (!t) return ''; return /^\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : null; }
function einbauText(d) { return zwei(d.mon) + '/' + d.jahr; }
function einbauAus(iso) { return iso.slice(5, 7) + '/' + iso.slice(0, 4); }

// ---------- Messwerte ----------
// Ein leeres Feld übernimmt den letzten Wert, darum gilt je Strom die neueste Messung, in der er steht.
// ohne = Messung der gerade offenen Prüfung (für den grauen Vorgabewert)
function versWert(v, feld, ohne) {
  let m = null; (v.messungen || []).forEach(function (x) { if (x === ohne || x[feld] === '' || x[feld] == null) return; if (!m || x.datum > m.datum || (x.datum === m.datum && (x.geaendert || 0) > (m.geaendert || 0))) m = x; });
  return m ? { wert: m[feld], datum: m.datum } : null;
}
// Eintrag aus dem Fenster „Bearbeiten“. Gibt es vom selben Tag schon eine Messung, wird sie berichtigt; die einer abgeschlossenen Prüfung bleibt stehen.
// Liegt das Datum vor einem Akkutausch, gehört die damalige Kapazität dazu.
function messungEintragen(v, am, ir, ia) {
  const l = v.messungen = v.messungen || [], t = l.reduce(function (n, x) { return x.datum === am ? Math.max(n, (x.geaendert || 0) + 1) : n; }, Date.now()); // gilt vor allen vom selben Tag
  let m = l.filter(function (x) { const p = x.pruefungId && finde('pruefungen', x.pruefungId); return x.datum === am && !messungLeer(x) && !(p && eingefroren(p)); }).sort(function (a, b) { return (b.geaendert || 0) - (a.geaendert || 0); })[0];
  if (!m) { const x = (v.tausche || []).filter(function (y) { return !y.weg && y.datum > am; }).sort(function (a, b) { return a.datum.localeCompare(b.datum); })[0]; m = { id: uid(), pruefungId: '', datum: am, ir: '', ia: '', ah: x ? x.altAh : v.ah, geaendert: 0 }; l.push(m); }
  if (ir !== '') m.ir = ir; if (ia !== '') m.ia = ia; if (!m.ah) m.ah = v.ah; m.geaendert = t;
}
// Überbrückungszeit wie im Protokoll: (Kapazität − Alarmstrom × 0,5 h) ÷ Ruhestrom, Ströme in Ampere
function brueckeStd(ah, ir, ia) { return Math.max(0, (ah - ia / 1000 * 0.5) / (ir / 1000)); }
function versBruecke(v) {
  const ir = versWert(v, 'ir'), ia = versWert(v, 'ia'), ah = Number(v.ah) || 0, soll = Number(v.soll) || 30, e = { soll: soll, std: null, text: '', reicht: null };
  if (!ir || !ia || !ir.wert) e.text = !ir && !ia ? 'noch nicht gemessen' : !ir || !ir.wert ? 'Ruhestrom fehlt' : 'Alarmstrom fehlt'; else if (!ah) e.text = 'Kapazität fehlt';
  else { e.std = brueckeStd(ah, ir.wert, ia.wert); e.reicht = e.std >= soll; if (!e.reicht) e.noetig = Math.ceil((soll * ir.wert / 1000 + ia.wert / 2000) * 10 - 1e-9) / 10; }
  return e;
}
function brueckeHtml(v) {
  const b = versBruecke(v); if (b.std == null) return '<span class="wmarke offen">' + b.text + '</span><small>Soll ' + b.soll + ' h</small>';
  return '<span class="wmarke ' + (b.reicht ? 'gut">' + ICONS.haken : 'schlecht">' + ICONS.warnung) + zahl(b.std) + ' h</span><small>' + (b.reicht ? 'Soll ' : 'reicht nicht, Soll ') + b.soll + ' h</small>';
}
function akkuFrist(v) { return fristInfo(v.einbau, AKKU_JAHRE * 12); }
function versName(v) { return '<b>' + h(v.name) + '</b>' + (v.bestimmung ? '<small>' + h(v.bestimmung) + '</small>' : ''); }
function akkuTauschKnopf(z, v) { const t = akkuFrist(v); return '<button type="button" class="btn klein' + (t && t.status === 'ueber' ? ' anlegen' : '') + '" data-a="akkuTausch" data-id="' + z.id + '" data-vers="' + v.id + '">Akkus getauscht …</button>'; }

// ---------- Zentrale: Energieversorgung ----------
function versorgungBereich(z) {
  const l = versorgungen(z), strom = function (v, f) { const w = versWert(v, f); return '<td class="r nowrap">' + (w ? zahlKurz(w.wert) + ' mA<small>' + de(w.datum) + '</small>' : '–') + '</td>'; };
  return '<h3>Energieversorgung <small>' + mehrzahl(l.length, 'Versorgung', 'Versorgungen') + '</small> ' + frage('akkus') + '</h3><div class="leiste"><button class="btn anlegen" data-a="versNeu" data-id="' + z.id + '">+ USV hinzufügen</button></div>' +
    '<div class="breitwrap"><table class="liste avz"><thead><tr><th>Versorgung</th><th>Akkus</th><th>Herstellung</th><th>Tausch bis</th><th>Störgruppe</th><th>Netzteil</th><th class="r">Ruhestrom</th><th class="r">Alarmstrom</th><th>Überbrückung</th><th></th></tr></thead><tbody>' +
    l.map(function (v) {
      return '<tr><td>' + versName(v) + (v.bemerkung ? '<small>' + h(v.bemerkung) + '</small>' : '') + '</td><td class="nowrap">' + (akkuText(v.ah) || '–') + '</td><td>' + (h(v.einbau) || '–') + '</td><td>' + (fristMarke(akkuFrist(v)) || '–') + '</td><td>' + (h(v.stoergruppe) || '–') + '</td><td>' + (h(v.netzteil) || '–') + '</td>' + strom(v, 'ir') + strom(v, 'ia') + '<td class="nowrap">' + brueckeHtml(v) + '</td>' +
        '<td class="r"><span class="wahlgr"><button class="btn klein" data-a="versBearbeiten" data-id="' + z.id + '" data-vers="' + v.id + '">Bearbeiten</button>' + akkuTauschKnopf(z, v) + '</span></td></tr>';
    }).join('') + '</tbody></table></div><p class="hinweis">Ruhe- und Alarmstrom trägst du in der Prüfung unter „Akkus“ ein oder hier unter „Bearbeiten“.</p>';
}
// Netzteile, die bei Zentralen desselben Typs schon eingetragen sind (keine mitgelieferte Liste)
function netzteilVorschlaege(z) {
  const typ = normText(z.zentrale), n = {}; alle('anlagen').forEach(function (x) { if (normText(x.zentrale) === typ) versorgungen(x).forEach(function (v) { const t = String(v.netzteil || '').trim(); if (t) n[t] = (n[t] || 0) + 1; }); });
  return Object.keys(n).sort(function (a, b) { return n[b] - n[a] || a.localeCompare(b, 'de'); });
}
function versVerlauf(z, v) {
  const l = [], t = (v.tausche || []).filter(function (x) { return !x.weg; });
  (v.messungen || []).forEach(function (m) {
    const w = [m.ir !== '' && m.ir != null ? zahlKurz(m.ir) + ' mA Ruhe' : '', m.ia !== '' && m.ia != null ? zahlKurz(m.ia) + ' mA Alarm' : ''].filter(Boolean); if (!w.length) return;
    if (w.length === 2 && m.ah && m.ir) w.push(zahl(brueckeStd(m.ah, m.ir, m.ia)) + ' h'); l.push([m.datum, de(m.datum), 'Gemessen: ' + w.join(', '), m.pruefungId ? '' : m.id]);
  });
  t.forEach(function (x) { l.push([x.datum, de(x.datum), 'Akkus getauscht: ' + (akkuText(x.neuAh) || 'Kapazität nicht eingetragen') + (x.altEinbau ? ' (vorher ' + [akkuText(x.altAh), 'Herstellung ' + x.altEinbau].filter(Boolean).join(', ') + ')' : '')]); });
  l.sort(function (a, b) { return b[0].localeCompare(a[0]); });
  return l.length ? '<h4>Verlauf</h4><ul class="verl">' + l.map(function (x) { return '<li><span>' + h(x[1]) + '</span><span>' + h(x[2]) + (x[3] ? ' <button type="button" class="btn klein dezent" data-a="messungWeg" data-id="' + z.id + '" data-vers="' + v.id + '" data-m="' + x[3] + '" aria-label="Messung vom ' + x[1] + ' entfernen">entfernen …</button>' : '') + '</span></li>'; }).join('') + '</ul>' + (t.length ? '<div class="leiste"><button type="button" class="btn klein" data-a="akkuTauschZurueck" data-id="' + z.id + '" data-vers="' + v.id + '">Letzten Tausch rückgängig …</button></div>' : '') : '';
}
function versDialog(z, v, neu) {
  const eigen = v.id === VERS_ZENTRALE, ir = versWert(v, 'ir'), ia = versWert(v, 'ia'), grau = function (x) { return x ? zahlKurz(x.wert) : ''; }, bis = function (t) { const f = fristInfo(t, AKKU_JAHRE * 12); return f ? f.text : ''; };
  dialog('<div class="dlgmittel"></div><h3>' + h(neu ? 'USV hinzufügen' : v.name) + ' <small class="hinweis">' + h(zKurztitel(z)) + '</small></h3><div class="raster3">' +
    feld('Name', '<input id="vsName" value="' + h(v.name) + '">') + feld('Bestimmung (optional)', '<input id="vsBest" value="' + h(v.bestimmung) + '"' + (eigen ? '' : ' placeholder="z. B. Alarmmittel"') + '>') + feld('Störgruppe (auch mit Meldpunkt)', '<input id="vsStg" value="' + h(v.stoergruppe) + '" placeholder="z. B. 136 oder 136/1">') +
    feld('Kapazität je Akku', '<span class="suf"><input id="vsAh" inputmode="decimal" value="' + (v.ah ? zahlKurz(v.ah) : '') + '"> Ah</span>') + feld('Herstellungsdatum', '<input id="vsEinbau" value="' + h(v.einbau) + '" placeholder="MM/JJJJ">') + feld('Tausch bis', '<input id="vsBis" value="' + bis(v.einbau) + '" disabled>') +
    feld('Netzteil', '<input id="vsNetz" list="vsNetzListe" value="' + h(v.netzteil) + '">') + feld('Art.-Nr. Akku', '<input id="vsArt" value="' + h(artikelNr(akkuArtikel(v.ah))) + '" placeholder="selbst eintragen">') +
    feld('Soll Überbrückung', '<select id="vsSoll">' + AKKU_SOLL.map(function (n) { return '<option value="' + n + '"' + (n === (Number(v.soll) || 30) ? ' selected' : '') + '>' + n + ' h' + (n === 30 ? ' (Vorauswahl)' : '') + '</option>'; }).join('') + '</select>') +
    feld('Ruhestrom', '<span class="suf grau"><input id="vsIr" inputmode="decimal" autocomplete="off" placeholder="' + grau(ir) + '"> mA</span>') + feld('Alarmstrom', '<span class="suf grau"><input id="vsIa" inputmode="decimal" autocomplete="off" placeholder="' + grau(ia) + '"> mA</span>') + feld('Gemessen am', '<input type="date" id="vsAm" value="' + heute() + '" max="' + heute() + '">') + '</div>' +
    '<p class="hinweis" id="vsMess" aria-live="polite"></p>' +
    '<datalist id="vsNetzListe">' + netzteilVorschlaege(z).map(function (t) { return '<option value="' + h(t) + '">'; }).join('') + '</datalist>' + feld('Bemerkung', '<input id="vsBem" value="' + h(v.bemerkung) + '">') +
    '<p class="hinweis">Das Herstellungsdatum steht auf dem Akku, ab dann zählen die ' + AKKU_JAHRE + ' Jahre. Netzteil schlägt vor, was bei anderen Zentralen' + (z.zentrale ? ' vom Typ ' + h(z.zentrale) : ' ohne Typ') + ' schon eingetragen ist. Die Art.-Nr. gilt für alle Akkus mit dieser Kapazität, auch bei anderen Kunden.</p>' + (neu ? '' : versVerlauf(z, v)) +
    dlgLeiste(neu ? 'Anlegen' : 'Speichern') + (neu || eigen ? '' : '<div class="gefahr"><button type="button" class="btn loeschen" data-a="versLoeschen" data-id="' + z.id + '" data-vers="' + v.id + '">USV löschen</button></div>'),
  Object.assign(function (dlg, w, e) {
    if (neu) { z.versorgungen = z.versorgungen || []; z.versorgungen.push(v); v.angelegt = Date.now(); } else v = versHolen(z, v.id); if (!v) return;
    const t = Date.now(); if (e.einbau !== v.einbau || e.ah !== v.ah) v.einbauT = t;
    const art = e.art, m = e.mess; delete e.art; delete e.mess; Object.assign(v, e, { geaendert: t }); if (m) messungEintragen(v, m.am, m.ir, m.ia); if (e.ah) artikelNrSetzen(akkuArtikel(e.ah), art);
    touch(z); neuZeichnen(); toast(versTitel(z, v) + (neu ? ' angelegt.' : ' gespeichert.'), 'ok');
  }, { fehlertitel: 'Bitte prüfen', pruefen: function () {
    const w = function (id) { return $('#' + id).value.trim(); }, ah = zahlLesen(w('vsAh')), d = einbauDatum(w('vsEinbau'));
    if (!w('vsName')) throw new Error('Bitte einen Namen eintragen, z. B. „USV 1“.');
    if (ah === null || ah === 0) throw new Error('Die Kapazität bitte als Zahl eintragen, z. B. 26 oder 7,2.');
    if (w('vsEinbau') && !d) throw new Error('Das Herstellungsdatum bitte als MM/JJJJ eintragen, z. B. 09/2025.');
    const ir = zahlLesen(w('vsIr')), ia = zahlLesen(w('vsIa')); if (ir === null || ia === null || ir > 99999 || ia > 99999) throw new Error('Die Ströme bitte nur als Zahl in mA eintragen, z. B. 750.');
    return { mess: ir === '' && ia === '' ? null : { ir: ir, ia: ia, am: datumPruefen(w('vsAm'), 'Bitte eintragen, wann gemessen wurde.', 'Das Messdatum liegt in der Zukunft.') }, name: w('vsName'), bestimmung: w('vsBest'), stoergruppe: w('vsStg'), ah: ah, einbau: d ? einbauText(d) : '', netzteil: w('vsNetz'), soll: Number(w('vsSoll')), bemerkung: w('vsBem'), art: w('vsArt') };
  } }));
  $('#vsEinbau').addEventListener('input', function () { $('#vsBis').value = bis(this.value); });
  // Sagt vorher, was gilt: leer = letzter Wert, älteres Datum = nur für den Verlauf
  const zeigen = function () {
    const am = $('#vsAm').value, w = [['#vsIr', ir], ['#vsIa', ia]], neuer = w.filter(function (x) { return $(x[0]).value.trim() && x[1] && am && am < x[1].datum; }).map(function (x) { return x[1].datum; }).sort().pop();
    $('#vsMess').textContent = neuer ? 'Es gilt weiter die neuere Messung vom ' + de(neuer) + '. Dieser Wert steht dann nur im Verlauf.' : ir || ia ? 'Grau steht der letzte Wert, gemessen ' + ohneDoppelte([ir, ia].filter(Boolean).map(function (x) { return de(x.datum); })).join(' und ') + '. Leere Felder ändern nichts.' : 'Die Ströme sind noch nicht gemessen. Du kannst sie auch später in der Prüfung eintragen.';
  };
  ['#vsIr', '#vsIa', '#vsAm'].forEach(function (s) { $(s).addEventListener('input', zeigen); }); zeigen();
  // Andere Kapazität = anderer Akku: die Art.-Nr. dazu vorschlagen, solange niemand selbst etwas eingetippt hat
  let getippt = false; $('#vsArt').addEventListener('input', function () { getippt = true; });
  $('#vsAh').addEventListener('input', function () { const ah = zahlLesen(this.value); if (!getippt) $('#vsArt').value = ah ? artikelNr(akkuArtikel(ah)) : ''; });
}
AKT.versNeu = function (b) { const z = finde('anlagen', b.dataset.id); versDialog(z, versNeu(uid(), versNaechsterName(z)), true); };
AKT.versBearbeiten = function (b) { const z = finde('anlagen', b.dataset.id), v = z && versorgungen(z).find(function (x) { return x.id === b.dataset.vers; }); if (v) versDialog(z, v); };
// Fenster schließen, bevor sich im selben Fenster eine Rückfrage öffnet. „close“ meldet der Browser erst später: Ohne das Warten
// hielte die Rückfrage es für ihre eigene Antwort.
function dlgZu() { const d = $('#dialog'); d.onclose = null; return d.open ? new Promise(function (fertig) { d.addEventListener('close', fertig, { once: true }); d.close(); }) : Promise.resolve(); }
AKT.messungWeg = async function (b) {
  const z = finde('anlagen', b.dataset.id), v = versHolen(z, b.dataset.vers), m = v && (v.messungen || []).find(function (x) { return x.id === b.dataset.m; }); await dlgZu(); if (!m) return;
  const w = await nachfragen('<h3>Messung entfernen?</h3><p><b>' + h(versTitel(z, v)) + '</b>, gemessen ' + de(m.datum) + '</p><p>Danach gilt wieder die Messung davor.</p>' + dlgLeiste('Entfernen'));
  if (w !== 'ok') return; const y = versHolen(z, v.id), n = y && (y.messungen || []).find(function (q) { return q.id === m.id; }); if (!n) return neuZeichnen(); // neu holen, siehe versLoeschen
  n.ir = ''; n.ia = ''; n.geaendert = y.geaendert = Date.now(); touch(z); neuZeichnen(); toast('Messung entfernt: ' + versTitel(z, v), 'ok');
};
AKT.versLoeschen = async function (b) {
  const z = finde('anlagen', b.dataset.id), v = versHolen(z, b.dataset.vers); await dlgZu(); if (!v) return;
  const w = await nachfragen('<h3>' + h(v.name) + ' löschen?</h3><p>' + h(versTitel(z, v)) + (v.bestimmung ? ' (' + h(v.bestimmung) + ')' : '') + '</p><p class="hinweis">Damit sind auch die Messwerte und der Verlauf dieser Versorgung weg. Abgeschlossene Prüfungen behalten ihren Stand.</p><div class="leiste"><button class="btn loeschen" value="ok">USV löschen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>');
  // Neu holen: Kam bei offener Rückfrage eine Änderung eines Kollegen an, ist v nicht mehr der gespeicherte Eintrag
  if (w !== 'ok') return; const y = versHolen(z, v.id); if (!y) return neuZeichnen(); y.geloescht = true; y.geaendert = Date.now(); touch(z); neuZeichnen(); toast(versTitel(z, v) + ' gelöscht.');
};

// ---------- Akkutausch ----------
function tauschDatum(id) { return datumPruefen($('#' + id).value, 'Bitte eintragen, wann getauscht wurde.', 'Das Datum liegt in der Zukunft. Bitte den Tausch erst danach eintragen.'); }
function datumPruefen(d, leer, zukunft) {
  if (!d) throw new Error(leer); if (d > heute()) throw new Error(zukunft);
  if (d < '1990-01-01') throw new Error('Bitte das Datum prüfen.'); return d;
}
AKT.akkuTausch = function (b) {
  const z = finde('anlagen', b.dataset.id), v = z && versorgungen(z).find(function (x) { return x.id === b.dataset.vers; }); if (!v) return; const f = akkuFrist(v);
  const bis = function (t) { const x = fristInfo(t, AKKU_JAHRE * 12); return x ? x.text : ''; };
  dialog('<div class="dlgmittel"></div><h3>Akkus getauscht</h3><p><b>' + h(versTitel(z, v)) + '</b> <span class="hinweis">' + h(v.bestimmung) + '</span></p><p>Bisher: ' + h([akkuText(v.ah), v.einbau ? 'Herstellung ' + v.einbau : ''].filter(Boolean).join(', ') || 'nichts eingetragen') + ' ' + (f ? '<span class="tausch ' + f.status + '">' + fristSymbol(f) + 'Tausch bis ' + f.text + '</span>' : '') + '</p>' +
    '<div class="raster2">' + feld('Getauscht am', '<input type="date" id="atAm" value="' + heute() + '" max="' + heute() + '">') + feld('Kapazität je Akku', '<span class="suf"><input id="atAh" inputmode="decimal" value="' + (v.ah ? zahlKurz(v.ah) : '') + '"> Ah</span>') + feld('Herstellungsdatum der neuen Akkus', '<input id="atHerst" autocomplete="off" placeholder="MM/JJJJ">') + feld('Tausch bis (neu)', '<input id="atBis" disabled>') + '</div>' +
    '<p class="hinweis">Das Herstellungsdatum steht auf dem Akku. Das alte bleibt im Verlauf. Ruhe- und Alarmstrom bleiben stehen, bis neu gemessen wird.</p>' + dlgLeiste('Tausch eintragen'),
  Object.assign(function (dlg, w, e) {
    const x = versHolen(z, v.id), t = Date.now(); if (!x) return;
    x.tausche = (x.tausche || []).concat({ id: uid(), datum: e.am, altEinbau: x.einbau || '', altAh: x.ah || '', neuEinbau: e.herst, neuAh: e.ah, geaendert: t });
    x.einbau = e.herst; x.ah = e.ah; x.einbauT = t; x.geaendert = t; touch(z); neuZeichnen(); toast('Akkutausch eingetragen: ' + versTitel(z, x), 'ok');
  }, { fehlertitel: 'Bitte prüfen', pruefen: function () { const am = tauschDatum('atAm'), ah = zahlLesen($('#atAh').value); if (!ah) throw new Error('Die Kapazität bitte als Zahl eintragen, z. B. 26 oder 7,2.');
    const d = einbauDatum($('#atHerst').value.trim()); if (!d) throw new Error('Bitte das Herstellungsdatum der neuen Akkus als MM/JJJJ eintragen, z. B. 09/2025. Es steht auf dem Akku.');
    if (d.jahr + '-' + zwei(d.mon) > am.slice(0, 7)) throw new Error('Das Herstellungsdatum liegt nach dem Tausch. Bitte beide Daten prüfen.');
    return { am: am, ah: ah, herst: einbauText(d) }; } }));
  $('#atHerst').addEventListener('input', function () { $('#atBis').value = bis(this.value); });
};
function letzterAkkuTausch(v) { return v && (v.tausche || []).filter(function (y) { return !y.weg; }).sort(function (a, c) { return (c.geaendert || 0) - (a.geaendert || 0); })[0]; }
AKT.akkuTauschZurueck = async function (b) {
  const z = finde('anlagen', b.dataset.id); let v = versHolen(z, b.dataset.vers), x = letzterAkkuTausch(v); await dlgZu(); if (!x) return;
  // Wurde das Herstellungsdatum danach von Hand geändert, bleibt es stehen
  let gleich = v.einbau === x.neuEinbau; const w = await nachfragen('<h3>Letzten Tausch rückgängig machen?</h3><p><b>' + h(versTitel(z, v)) + '</b>, eingetragen für ' + de(x.datum) + '</p><p>' + (gleich ? 'Danach gilt wieder: ' + h([akkuText(x.altAh), x.altEinbau ? 'Herstellung ' + x.altEinbau : 'ohne Herstellungsdatum'].filter(Boolean).join(', ')) + '.' : 'Das Herstellungsdatum wurde inzwischen von Hand geändert und bleibt bei ' + h(v.einbau || 'leer') + '.') + ' Der Eintrag verschwindet aus dem Verlauf.</p>' + dlgLeiste('Rückgängig machen'));
  if (w !== 'ok') return; const t = Date.now(), id = x.id; v = versHolen(z, v.id); x = letzterAkkuTausch(v); if (!x || x.id !== id) return neuZeichnen(); // neu holen, siehe versLoeschen
  gleich = v.einbau === x.neuEinbau; x.weg = true; x.geaendert = t;
  if (gleich) { v.einbau = x.altEinbau; v.ah = x.altAh; v.einbauT = t; } v.geaendert = t; touch(z); neuZeichnen(); toast('Akkutausch rückgängig gemacht: ' + versTitel(z, v), 'ok');
};

// ---------- Prüfung: Messwerte ----------
// Abgeschlossene Prüfungen zeigen den eingefrorenen Stand, alle anderen die heutigen Versorgungen (auch wieder geöffnete)
function akkuZentralen(p) { return eingefroren(p) ? pruefungZentralen(p) : pruefungZentralen(p).map(function (z) { return finde('anlagen', z.id) || z; }).filter(function (z) { return !z.geloescht || z.standVon; }); }
function versMessung(v, pid) { return (v.messungen || []).find(function (m) { return m.pruefungId === pid; }) || null; }
function messungLeer(m) { return !m || ((m.ir === '' || m.ir == null) && (m.ia === '' || m.ia == null)); }
function akkuPruefStand(p) { let n = 0, g = 0; akkuZentralen(p).forEach(function (z) { versorgungen(z).forEach(function (v) { n++; if (!messungLeer(versMessung(v, p.id))) g++; }); }); return { n: n, gemessen: g }; }
function akkuPruefText(p) { const x = akkuPruefStand(p); return x.n ? x.gemessen + ' von ' + x.n + ' neu gemessen' : ''; }
function akkuPruefBereich(p) {
  const zu = eingefroren(p), zs = akkuZentralen(p); if (!zs.length) return '<p class="leer">Dieser Kunde hat noch keine Zentrale.</p>';
  if (zu && !akkuDatenDa(zs)) return '<p class="leer">Beim Abschließen waren keine Akkus eingetragen.</p>';
  return '<div class="breitwrap"><table class="liste avz"><thead><tr><th>Versorgung</th><th>Akkus</th><th>Tausch bis</th><th>Ruhestrom</th><th>Alarmstrom</th><th>Überbrückung</th><th></th></tr></thead><tbody>' + zs.map(function (z) {
    return '<tr class="zkopf"><td colspan="7"><a href="#/zentrale/' + z.id + '">' + h(zKurztitel(z)) + '</a></td></tr>' + versorgungen(z).map(function (v) {
      const m = versMessung(v, p.id), strom = function (f, name) {
        const w = m && m[f] !== '' && m[f] != null ? m[f] : null, alt = versWert(v, f, m), neuer = !zu && w != null && alt && (alt.datum > m.datum || (alt.datum === m.datum && versWert(v, f).wert !== w)), info = w != null ? 'gemessen ' + de(m.datum) + (neuer ? ', es gilt ' + zahlKurz(alt.wert) + ' mA vom ' + de(alt.datum) : '') : alt ? (zu ? '' : 'übernommen, ') + 'gemessen ' + de(alt.datum) : 'noch kein Wert';
        return '<td>' + (zu ? '<span class="nowrap">' + (w != null ? zahlKurz(w) + ' mA' : alt ? zahlKurz(alt.wert) + ' mA' : '–') + '</span>' : '<span class="mess"><input inputmode="decimal" autocomplete="off" data-mess="' + [p.id, z.id, v.id, f].join(':') + '" value="' + (w != null ? zahlKurz(w) : '') + '" placeholder="' + (alt ? zahlKurz(alt.wert) : '') + '" aria-label="' + h(name + ' ' + versTitel(z, v) + ' in Milliampere') + '"> mA</span>') + '<small>' + info + '</small></td>';
      };
      return '<tr><td>' + versName(v) + '</td><td class="nowrap">' + (akkuText(v.ah) || '–') + (v.einbau ? '<small>Herstellung ' + h(v.einbau) + '</small>' : '') + '</td><td>' + (fristMarke(akkuFrist(v)) || '–') + '</td>' + strom('ir', 'Ruhestrom') + strom('ia', 'Alarmstrom') + '<td class="nowrap">' + brueckeHtml(v) + '</td>' +
        '<td class="r">' + (zu ? '' : '<span class="wahlgr">' + (v.ah ? '' : '<button class="btn klein" data-a="versBearbeiten" data-id="' + z.id + '" data-vers="' + v.id + '">Akkus eintragen …</button>') + akkuTauschKnopf(z, v) + '</span>') + '</td></tr>';
    }).join('');
  }).join('') + '</tbody></table></div>' + (zu ? '' : '<p class="hinweis">Leere Felder übernehmen den letzten Wert (grau). Erst wenn etwas eingetragen wird, gilt es als neu gemessen.</p>');
}
// Nachgetragen wird oft erst im Büro: Als Messdatum zählt heute, aber höchstens das Ende der Prüfung
function messDatum(p) { const h0 = heute(); return p.ende && p.ende < h0 ? p.ende : h0; }
function messwertSetzen(el) {
  const t = el.dataset.mess.split(':'), p = finde('pruefungen', t[0]), z = finde('anlagen', t[1]), w = zahlLesen(el.value); if (!p || !z || eingefroren(p)) return neuZeichnen();
  if (w === null || w > 99999) { el.classList.add('fehlerfeld'); el.title = 'Bitte nur eine Zahl in mA eintragen, z. B. 750'; return; }
  const v = versHolen(z, t[2]); if (!v) return neuZeichnen(); v.messungen = v.messungen || []; let m = versMessung(v, p.id);
  if (!m) { if (w === '') return messwerteZeigen(p, el); m = { id: 'p-' + p.id, pruefungId: p.id, datum: messDatum(p), ir: '', ia: '', ah: '', geaendert: 0 }; v.messungen.push(m); }
  m[t[3]] = w; m.ah = v.ah; m.geaendert = Date.now(); touch(z); messwerteZeigen(p, el);
}
// Nach einer Eingabe nur die Werte daneben erneuern: Die Felder bleiben stehen, so springt die Tab-Taste weiter und ein Klick auf einen Knopf geht nicht verloren
function messwerteZeigen(p, el) {
  const b = $('#main [data-bereich="pruefung:akkus"]'), neu = document.createElement('div'); if (!b) return neuZeichnen(); neu.innerHTML = akkuPruefBereich(p);
  const a = $$('tbody td', b), n = $$('tbody td', neu); if (a.length !== n.length) return neuZeichnen();
  el.classList.remove('fehlerfeld'); el.title = '';
  a.forEach(function (td, i) {
    const x = $('input', td), y = $('input', n[i]); if (!x) { if (!$('button, a', td) && td.innerHTML !== n[i].innerHTML) td.innerHTML = n[i].innerHTML; return; }
    x.placeholder = y.placeholder; if (x === el) x.value = y.value; $('small', td).textContent = $('small', n[i]).textContent;
  });
  const x = akkuPruefStand(p), kopf = $('h3 small', b), zahl = $('.ktabs [data-tab="akkus"] .anz'); if (kopf) kopf.textContent = akkuPruefText(p); if (zahl) zahl.textContent = x.gemessen + '/' + x.n;
}

// ---------- Kundenblatt: Akkus und Fristen ----------
function akkuKundenBereich(kid) {
  const l = fristenVon(kid), n = fristenZahl(l), ohne = melderOhneDatum(kid), da = akkuDatenDa(zentralenVon(kid));
  return '<p class="fristzeile">' + (n.ueber ? '<span class="tausch ueber">' + ICONS.warnung + mehrzahl(n.ueber, 'Teil', 'Teile') + ' überfällig</span>' : '') + (n.bald ? '<span class="tausch bald">' + ICONS.uhr + n.bald + ' in 12 Monaten fällig</span>' : '') +
    (!n.ueber && !n.bald ? '<span class="hinweis">Nichts überfällig oder in den nächsten 12 Monaten fällig.</span> ' : '') + '<button class="btn klein dezent" data-a="fristenZeigen" data-id="' + kid + '">Fälligkeiten zeigen</button></p>' + (ohne ? ohneDatumHinweis(ohne) : '') +
    '<div class="leiste"><button class="btn" data-a="akkuBlatt" data-art="xlsx" data-id="' + kid + '"' + (da ? '' : ' disabled') + '>Akku-Blatt (Excel)</button><button class="btn" data-a="akkuBlatt" data-art="pdf" data-id="' + kid + '"' + (da ? '' : ' disabled') + '>Akku-Blatt (PDF)</button><button class="btn" data-a="bestellliste" data-id="' + kid + '">Bestellliste</button></div>' +
    (da ? '' : '<p class="hinweis">Für das Akku-Blatt fehlen noch die Akkus. Trag sie in der Zentrale unter „Energieversorgung“ ein.</p>');
}
// Übersicht aller Zentralen und USV eines Kunden. p = abgeschlossene Prüfung: mit ihrem eingefrorenen Stand
function akkuBlattDaten(kid, p) {
  const k = finde('kunden', kid) || {}, fest = p && eingefroren(p), zs = fest ? pruefungZentralen(p) : zentralenVon(kid);
  return { kunde: k.name || '', adresse: [k.strasse, kundeOrt(k)].filter(Boolean).join(', '), stand: fest ? iso(new Date(p.stand.am)) : heute(), da: akkuDatenDa(zs), zentralen: zs.map(function (z) {
    return { titel: zKurztitel(z), tp: z.tp || '', zeilen: versorgungen(z).map(function (v) {
      const ir = versWert(v, 'ir'), ia = versWert(v, 'ia'), d = einbauDatum(v.einbau), f = akkuFrist(v), b = versBruecke(v), am = [ir, ia].filter(Boolean).map(function (x) { return x.datum; }).sort()[0] || '';
      return { einsatz: v.id === VERS_ZENTRALE && v.name === 'Zentrale' ? 'FMZ' : v.name, ort: v.bestimmung || z.name || '', ah: Number(v.ah) || null, einbau: d ? d.jahr + '-' + zwei(d.mon) + '-01' : '', einbauText: v.einbau || '', bis: f ? f.text : '', bisStatus: f ? f.status : '', stoergruppe: v.stoergruppe || '', netzteil: v.netzteil || '', ir: ir ? ir.wert : null, ia: ia ? ia.wert : null, am: am, std: b.std, stdText: b.text, reicht: b.reicht, soll: b.soll, bemerkung: v.bemerkung || '' };
    }) };
  }) };
}
AKT.akkuBlatt = async function (b) {
  const d = akkuBlattDaten(b.dataset.id), pdf = b.dataset.art === 'pdf'; if (!d.da) return toast('Bei diesem Kunden sind noch keine Akkus eingetragen.', 'hinweis');
  const name = dateiname('Akku-Blatt_' + d.kunde + '_' + heute()) + (pdf ? '.pdf' : '.xlsx'); download(pdf ? MXExport.akkuBlattPdf(d) : await MXExport.akkuBlattXlsx(d), name); toast('Akku-Blatt gespeichert: ' + name, 'ok');
};
