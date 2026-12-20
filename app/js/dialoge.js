/* MX Check – Dialoge und Exporte (Prüflisten, Stunden, Ordner/Zip) */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Dialoge ----------
// Feedback-Fenster liegt in einem eigenen <dialog>, damit es auch über einem offenen Fenster aufgeht (1.1.1).
// Die Start-HTML bleibt bei Updates unverändert, deshalb wird das Element hier bei Bedarf angelegt.
function fbDialogEl() { let d = $('#fbDialog'); if (!d) { d = document.createElement('dialog'); d.id = 'fbDialog'; document.body.appendChild(d); } return d; }
// Solange ein Fenster offen ist, ist der Feedback-Knopf im Kopf gesperrt – darum ein eigener Knopf im Fenster.
const DLG_FB = '<button type="button" class="btn klein fb dlgfb" data-a="feedback" title="Fehler melden oder Verbesserung vorschlagen (mit Bild dieses Fensters)">Feedback</button>';
function dialog(html, onOk, el) {
  const dlg = el || $('#dialog'); dlg.innerHTML = '<form method="dialog">' + (el ? '' : DLG_FB) + html + '</form>';
  dlg.onclose = function () { const w = dlg.returnValue; if (w === 'ok' || (onOk && ((w === 'mail' && onOk.mitMail) || (onOk.werte && onOk.werte.indexOf(w) >= 0)))) Promise.resolve(onOk(dlg, w)).catch(function (e) { console.error(e); toast(e.message, 'fehler'); }); };
  dlg.returnValue = ''; dlg.showModal();
  const f = dlg.querySelector('input:not([type=hidden])'); if (f) f.focus();
}
// Vorschlag für eine neue Zentrale: erste fehlt → HZ1, sonst nächste freie UZ-Nummer
function rolleVorschlag(kid) {
  const zs = kid ? zentralenVon(kid) : [];
  if (!zs.some(function (z) { const a = rolleArt(z); return a === 'HZ' || a === 'EZ'; })) return { art: 'HZ', nr: '1' };
  for (let i = 1; i <= 99; i++) { if (!zs.some(function (z) { return rolleArt(z) === 'UZ' && +rolleNr(z) === i; })) return { art: 'UZ', nr: String(i) }; }
  return { art: 'SO', nr: '' };
}
// Rolle + Nummer (+ Kürzel bei Sonstige). Mit `bind` direkt an die Zentrale gebunden, sonst Dialogfelder dRolle/dRolleNr/dKuerzel
function rollenFelder(art, nr, kuerzel, bind) {
  const so = art === 'SO';
  return '<div class="rollenfelder">' + feld('Rolle', sel(bind ? bind + 'rolleArt' : '', art, ROLLEN_AUSWAHL, null, bind ? '' : 'id="dRolle"')) +
    '<label class="feld rnr"' + (so ? ' hidden' : '') + '><span>Nummer</span><input ' + (bind ? 'data-b="' + bind + 'rolleNr"' : 'id="dRolleNr"') + ' value="' + h(nr) + '" inputmode="numeric" style="width:70px"></label>' +
    '<label class="feld rkz"' + (so ? '' : ' hidden') + '><span>Kürzel</span><input ' + (bind ? 'data-b="' + bind + 'kuerzel"' : 'id="dKuerzel"') + ' value="' + h(kuerzel || '') + '" placeholder="z. B. GLZ1" style="width:110px"></label></div>';
}
// Rolle aus dem Report: FMZ 6000 nennt Einzel-/Haupt-/Unterzentrale + Zentralennummer, FMZ 5000 nur bei Hauptzentralen eindeutig
function rolleAusReport(res) {
  const p = (res && res.projekt) || {}; const zn = String(p.zentralennummer || '').trim(); const nr = /^\d+$/.test(zn) && +zn > 0 ? String(+zn) : '1';
  if (res && res.typ === '6000') { const t = String(p.zentralentyp || ''); if (/^Einzel/i.test(t)) return { art: 'EZ', nr: nr }; if (/^Haupt/i.test(t)) return { art: 'HZ', nr: nr }; if (/^Unter/i.test(t)) return { art: 'UZ', nr: nr }; return null; }
  if (/^Hauptzentrale/i.test(String(p.projekttyp || ''))) return { art: 'HZ', nr: nr };
  return null;
}
function zentraleFormular(mitKunde, kid) {
  return (mitKunde ? feld('Kundenname', '<input id="dKName">') + '<div class="raster2">' + feld('Straße', '<input id="dKStr">') + feld('PLZ', '<input id="dKPlz">') + feld('Ort', '<input id="dKOrt">') + '</div><h4>Erste Brandmeldezentrale (optional)</h4>' : '') +
    feld('Technischer Platz', '<input id="dTP" placeholder="6-012345-678-90">') +
    rollenFelder(rolleVorschlag(kid).art, rolleVorschlag(kid).nr, '') +
    feld('Bezeichnung', '<input id="dName" placeholder="z. B. Gaslöschung, Halle 3">') +
    feld('Projektreport (PDF) für den Aufbau – optional (FMZ 5000 oder FMZ 6000)', '<input type="file" id="dPdf" accept=".pdf">') +
    '<p class="hinweis">Steht im Report die Rolle (FMZ 6000: Einzel-/Haupt-/Unterzentrale, FMZ 5000: Hauptzentrale), wird sie samt Zentralennummer übernommen.</p>' +
    (mitKunde ? '<p class="hinweis">Ohne Kundennamen werden Name und Adresse aus dem Report übernommen.</p>' : '');
}
document.addEventListener('change', function (e) {
  if (!e.target || e.target.id !== 'dRolle') return; const box = e.target.closest('.rollenfelder'); const so = e.target.value === 'SO';
  box.querySelector('.rnr').hidden = so; box.querySelector('.rkz').hidden = !so;
});
function dialogRolle() { const r = $('#dRolle'); return r ? { art: r.value, nr: ($('#dRolleNr') || {}).value, kuerzel: ($('#dKuerzel') || {}).value } : null; }
async function zentraleAnlegen(kid, tp, name, file, res, rolle) {
  tp = tpNorm(tp);
  if (tp && !TP_RE.test(tp) && !confirm('„' + tp + '“ sieht nicht wie ein Technischer Platz aus (6-012345-678-90 oder 6-012345-678-90-001). Trotzdem verwenden?')) return null;
  const dop = tpVergeben(tp); if (dop) { toast('Technischer Platz ' + tp + ' gibt es schon bei ' + kundeName(dop.kundeId) + '.', 'fehler'); return null; }
  if (file && !res) res = await reportLesen(file);
  const k = finde('kunden', kid);
  const vor = rolle || rolleVorschlag(kid); const ausReport = rolleAusReport(res);
  const z = { id: uid(), kundeId: kid, tp: tp, rolle: '', kuerzel: '', name: name || '', objekt: k ? k.name : '', installationsort: k ? [k.strasse, kundeOrt(k)].filter(Boolean).join(', ') : '', zentrale: '', notiz: '', melder: [], gwAnzahl: {}, pruefjahre: {}, geaendert: Date.now() };
  if (ausReport) rolleSetzen(z, ausReport.art, ausReport.nr, ''); else rolleSetzen(z, vor.art, vor.nr, vor.kuerzel);
  D.anlagen.push(z);
  if (res) reportAnwenden(z, res, file); else touch(z);
  return z;
}

// ---------- Exporte ----------
function prueflistenDaten(z, jahr) {
  const pj = pruefjahr(z, jahr); const quartale = {};
  [1, 2, 3, 4].forEach(function (q) { quartale[q] = Object.assign({}, pj.quartale[q] || {}); });
  const zeilen = z.melder.map(function (r) {
    const hk = pj.haken[r.id] || {}; const nmText = [1, 2, 3, 4].filter(function (n) { return hk[n] === 'nm'; }).map(function (n) { const g = (pj.nmGrund || {})[r.id + '_' + n]; return n + 'Q nicht prüfbar' + (g ? ': ' + g : ''); }).join('; ');
    const bem = [pj.bem[r.id] || r.bemerkung || '', nmText].filter(Boolean).join(' · ');
    return Object.assign({}, r, { q: hk, bemerkung: bem });
  });
  return { info: { objekt: z.objekt || kundeName(z.kundeId), tp: tpTeile(z.tp), tpText: z.tp, installationsort: z.installationsort, zentrale: z.zentrale }, quartale: quartale, zeilen: zeilen };
}
function stundenDaten(auftraege, titel) {
  const a0 = auftraege[0] || {};
  const pos = auftraege.map(function (a) { const z = finde('anlagen', a.zentraleId) || {}; return { id: a.id, zentrale: istHauptauftrag(a) ? (z.name || a.art || '') : (a.art || '') + (z.name ? ' – ' + z.name : ''), anlage: z.installationsort || z.objekt || '', anlagennummer: z.tp || '', auftragsnummer: a.auftragsnummer || '', vorgabe: a.richtzeit }; });
  const zeiten = []; auftraege.forEach(function (a) { a.zeiten.forEach(function (z) { zeiten.push(Object.assign({}, z, { positionId: a.id })); }); });
  const maIds = []; zeiten.forEach(function (z) { if (maIds.indexOf(z.mitarbeiterId) < 0) maIds.push(z.mitarbeiterId); });
  const mas = alle('mitarbeiter').filter(function (m) { return maIds.indexOf(m.id) >= 0; }).map(function (m) { return { id: m.id, name: m.name }; });
  const beginn = auftraege.map(function (a) { return a.beginn; }).filter(Boolean).sort()[0] || '';
  const ende = auftraege.map(function (a) { return a.ende || a.beginn; }).filter(Boolean).sort().slice(-1)[0] || beginn;
  const tage = arbeitstage(beginn, ende); zeiten.forEach(function (z) { if (tage.indexOf(z.datum) < 0) tage.push(z.datum); }); tage.sort();
  return { objekt: kundeName(a0.kundeId), art: titel || a0.art, beginn: beginn, ende: ende, positionen: pos, mitarbeiter: mas, zeiten: zeiten, tage: tage };
}
// Ordner-/Dateinamen: Leerzeichen und Umlaute bleiben, nur in Windows verbotene Zeichen werden ersetzt
function ordnerName(s, ersatz) { const t = String(s || '').replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 100); return t || ersatz; }
function prueflistenName(z, jahr) { return ordnerName(zKuerzel(z), 'Zentrale') + '_Melderprüfliste_' + jahr; }
// 1.3.0: Export der Prüfung in fester Ordnerstruktur je Kunde und Zentrale, Dateiname Kürzel_Melderprüfliste_Jahr (.xlsx + .pdf).
// Zentralen ohne Melder werden übersprungen. Die Stundenberechnung gehört nicht dazu (eigener Knopf).
async function pruefungDateien(p) {
  const files = []; const jahr = String(p.jahr); const k = finde('kunden', p.kundeId) || {};
  const basisPfad = [ordnerName(k.ort, 'Ohne Ort'), ordnerName(k.name, 'Ohne Kundenname')];
  const ohne = [];
  for (const z of zentralenVon(p.kundeId)) {
    if (!z.melder.length) { ohne.push(zKuerzel(z)); continue; }
    const d = prueflistenDaten(z, jahr); const n = prueflistenName(z, jahr);
    const pfad = basisPfad.concat([ordnerName(z.tp, 'Ohne TP ' + ordnerName(zKuerzel(z), '')), '01_Melderprüfliste']);
    files.push({ pfad: pfad, name: n + '.xlsx', blob: await MXExport.prueflisteXlsx(d.info, d.quartale, d.zeilen) });
    files.push({ pfad: pfad, name: n + '.pdf', blob: MXExport.prueflistePdf(d.info, d.quartale, d.zeilen) });
  }
  return { basis: dateiname(kundeName(p.kundeId) + '_' + p.art + '_Q' + p.quartal + '_' + jahr), files: files, ohneMelder: ohne };
}
async function stundenPruefungBlob(p) {
  const ag = auftraegeDerPruefung(p); const au = ag.haupt.concat(ag.zusatz); if (!au.length) return null;
  return { name: dateiname('Stundenberechnung_' + kundeName(p.kundeId) + '_' + p.art + '_Q' + p.quartal + '_' + p.jahr) + '.xlsx', blob: await MXExport.stundenXlsx(stundenDaten(au, p.art + ' Q' + p.quartal + '/' + p.jahr)) };
}
