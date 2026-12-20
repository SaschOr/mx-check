/* MX Check – Projektreport einlesen */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Projektreport ----------
// Fortschritt beim Lesen (FMZ-6000-Reports haben oft mehrere hundert Seiten)
function lesenFenster(name, text, prozent) {
  let el = $('#lesenFenster');
  if (text == null) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'lesenFenster'; el.className = 'updfenster'; el.innerHTML = '<div class="updbox"><h3>Projektreport wird gelesen …</h3><p class="hinweis"></p><div class="balken breit"><i></i></div><p class="updtext"></p></div>'; document.body.appendChild(el); }
  $('.hinweis', el).textContent = name || ''; $('.updtext', el).textContent = text; $('.balken i', el).style.width = (prozent || 0) + '%';
}
async function pdfSeiten(file) {
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; const pages = []; let defekt = 0; const kaputt = [];
  for (let i = 1; i <= doc.numPages; i++) {
    if (i === 1 || i % 10 === 0 || i === doc.numPages) { lesenFenster(file.name, 'Seite ' + i + ' von ' + doc.numPages, Math.round(i / doc.numPages * 100)); await new Promise(function (r) { setTimeout(r, 0); }); }
    // einzelne beschädigte Seiten (kommt bei Schaltplan-Seiten am Ende vor) überspringen statt den ganzen Import abzubrechen
    try { const pg = await doc.getPage(i); pages.push(MXReport.itemsToLines((await pg.getTextContent()).items)); } catch (e) { pages.push([]); defekt++; kaputt.push(i); }
  }
  pages.defekt = defekt; pages.kaputt = kaputt;
  return pages;
}
// Kaputte Seiten nur hinter den Schaltplänen (FMZ-6000-Reports enden damit) → kein Melder fehlt, nur milder Hinweis (1.3.1)
function nurSchaltplanAmEnde(pages) {
  const k = pages.kaputt || []; if (!k.length) return false;
  const erste = Math.min.apply(null, k); if (erste <= 1 || k.length !== pages.length - erste + 1) return false; // nur ein zusammenhängender Block bis zur letzten Seite
  const vorher = pages[erste - 2] || []; return vorher.some(function (l) { return /^Schaltplan\b/.test(String(l.text || '').trim()); });
}
async function reportLesen(file) {
  let res;
  try { const pages = await pdfSeiten(file); res = MXReport.parseReport(pages); if (pages.defekt) { if (nurSchaltplanAmEnde(pages)) res.hinweis = pages.defekt + ' beschädigte Schaltplan-Seite(n) am Ende des PDFs übersprungen – Melderdaten vollständig.'; else res.warnungen.push(pages.defekt + ' Seite(n) des PDFs ließen sich nicht lesen und wurden übersprungen.'); } }
  finally { lesenFenster(); }
  if (!res.loopMelder.length && !res.grenzwertLinien.length) throw new Error('Im PDF wurden keine Melder gefunden. Ist es eine Projektdokumentation einer FMZ 5000 oder FMZ 6000?' + (res.typ === '5000' && res.warnungen.length ? ' ' + res.warnungen.join(' ') : ''));
  return res;
}
function zeilenId(r) {
  switch (r.art) {
    case 'loop': return 'L-' + r.modul + '-' + r.loop + '-' + r.adresse;
    case 'grenzwert': return 'G-' + r.gruppe + '-' + r.melder;
    case 'steuer': return 'S-' + r.stgrp + '-' + r.modul + '-' + r.typ;
    case 'aktor': return 'A-' + r.modul + '-' + r.loop + '-' + r.adresse + '-' + r.stgrp;
    case 'relais': return 'R-' + r.modul + '-' + r.relais;
    default: return 'M-' + uid();
  }
}
function melderNeuAufbauen(z) {
  const alt = {}; z.melder.forEach(function (r) { alt[r.id] = r; });
  const neu = MXReport.toRows(z.report, z.gwAnzahl).map(function (r) {
    r.id = zeilenId(r); const o = alt[r.id];
    // „4  3“ o. ä. als Ort stammt aus einem Lesefehler bis 1.2.4 (Zahlenspalten am Zeilenende) – nicht übernehmen
    if (o) ['einbau', 'ebene', 'bemerkung', 'relais', 'stgrp', 'typ', 'ort'].forEach(function (k) { if (o[k] !== '' && o[k] != null && !(k === 'ort' && /^\d+\s+\d+$/.test(String(o[k]).trim()))) r[k] = o[k]; });
    return r;
  });
  z.melder = neu.concat(z.melder.filter(function (r) { return r.art === 'manuell'; }));
}
function reportAnwenden(z, res, file) {
  z.report = { typ: res.typ || '5000', loopMelder: res.loopMelder, grenzwertLinien: res.grenzwertLinien, steuerLinien: res.steuerLinien, aktoren: res.aktoren, relais: res.relais, gruppenTexte: res.gruppenTexte, projekt: res.projekt };
  z.gwListe = res.grenzwertLinien; z.reportName = file.name; z.reportDatum = heute();
  if (!z.name && res.projekt.anlage) z.name = res.projekt.anlage;
  if (!z.zentrale) z.zentrale = res.typ === '6000' ? 'FMZ 6000' : 'FMZ 5000'; // von Hand gewählter Typ bleibt
  if (!z.installationsort) z.installationsort = [res.projekt.strasse, res.projekt.ort].filter(Boolean).join(', ');
  melderNeuAufbauen(z); touch(z);
  toast((res.typ === '6000' ? 'FMZ 6000: ' : '') + res.loopMelder.length + ' Loop-Melder, ' + res.grenzwertLinien.length + ' Grenzwertlinien, ' + (res.steuerLinien.length + res.aktoren.length) + ' Steuergruppen/Aktoren übernommen.' + (res.hinweis ? ' ' + res.hinweis : ''), 'ok');
  if (res.warnungen && res.warnungen.length) reportWarnungen(res.warnungen, file);
}
// Was der Report-Import nicht lesen konnte, muss sichtbar sein – sonst fehlen Melder unbemerkt in der Prüfliste (1.2.5)
function reportWarnungen(w, file) {
  setTimeout(function () {
    dialog('<h3>Hinweis zum Report-Import</h3><p class="hinweis">' + h(file && file.name || '') + '</p>' +
      w.map(function (x) { return '<p class="warn">' + h(x) + '</p>'; }).join('') +
      '<p class="hinweis">Bitte die Melderliste mit dem Report vergleichen und fehlende Melder mit „+ Zeile“ ergänzen. Gern den Report per Feedback schicken, damit der Import verbessert werden kann.</p>' +
      '<div class="leiste"><button class="btn primaer" value="ok">Verstanden</button></div>', function () {});
  }, 50);
}
function tpVergeben(tp, ausser) { tp = tpNorm(tp); return tp && alle('anlagen').find(function (z) { return z.id !== ausser && tpNorm(z.tp) === tp; }); }
