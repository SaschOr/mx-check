/* MX Check – Planung, Mitarbeiter, Aufträge-Übersicht, Daten, Einstellungen */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// Planung
function planungsRaster(mo, wochen, kompakt, maListe) {
  const tage = []; for (let w = 0; w < wochen; w++) for (let i = 0; i < 5; i++) { const d = new Date(mo); d.setDate(d.getDate() + w * 7 + i); tage.push(iso(d)); }
  const pl = alle('planung');
  let html = '<div class="tabwrap"><table class="planung' + (kompakt ? ' kompakt' : '') + '"><thead><tr><th></th>';
  tage.forEach(function (d, i) { const dt = parseIso(d); html += '<th class="' + (i % 5 === 0 ? 'wstart' : '') + (d === heute() ? ' heute' : '') + '">' + (i % 5 === 0 ? '<small>KW ' + kw(dt) + '</small><br>' : '') + WT[dt.getDay()] + ' ' + de(d).slice(0, 6) + '</th>'; });
  html += '</tr></thead><tbody>';
  (maListe || aktiveMA()).forEach(function (m) {
    html += '<tr><th>' + h(m.name) + '</th>';
    tage.forEach(function (d, i) {
      const e = pl.filter(function (p) { return p.mitarbeiterId === m.id && p.datum === d; });
      html += '<td class="' + (i % 5 === 0 ? 'wstart' : '') + (d === heute() ? ' heute' : '') + '" data-a="planZelle" data-ma="' + m.id + '" data-d="' + d + '">' + e.map(function (p) { return '<div class="pe k-' + (p.kat || 'sonst') + '" title="' + h(p.text) + '">' + h(p.text || KATEGORIEN[p.kat]) + '</div>'; }).join('') + '</td>';
    });
    html += '</tr>';
  });
  return html + '</tbody></table></div>';
}
function pruefungPlanung(p, team) {
  const st = ui.prPlan[p.id] || (p.beginn ? parseIso(p.beginn) : new Date());
  const mo = montag(st);
  let w = ui.planWochen || 2;
  if (p.beginn && p.ende && !ui.planWochenGesetzt) w = Math.min(6, Math.max(1, Math.ceil((parseIso(p.ende) - montag(parseIso(p.beginn))) / 864e5 / 7 + 0.01)));
  const inhalt = '<div class="leiste noprint"><button class="btn" data-a="prPlanWoche" data-id="' + p.id + '" data-v="-7">← Woche</button><button class="btn" data-a="prPlanWoche" data-id="' + p.id + '" data-v="0">' + (p.beginn ? 'Beginn' : 'Heute') + '</button><button class="btn" data-a="prPlanWoche" data-id="' + p.id + '" data-v="7">Woche →</button>' +
    [1, 2, 4].map(function (n) { return '<button class="btn ' + (w === n ? 'aktivbtn' : 'dezent') + '" data-a="planWochen" data-v="' + n + '">' + n + ' Wo.</button>'; }).join('') + '<button class="btn" data-a="drucken">Drucken / PDF</button></div>' +
    (team.length ? '' : '<p class="hinweis">Noch kein Team ausgewählt, deshalb werden alle Mitarbeiter gezeigt.</p>') +
    '<p class="hinweis noprint">Auf ein Feld klicken, um einen Eintrag hinzuzufügen oder zu ändern (z. B. TÜV, Urlaub). Legende: ' + Object.keys(KATEGORIEN).map(function (k) { return '<span class="pe k-' + k + ' inline">' + KATEGORIEN[k] + '</span>'; }).join(' ') + '</p>' +
    planungsRaster(mo, w, false, team.length ? team : null);
  return p.art === 'Wartung' ? '<h3>Planung <small>ab KW ' + kw(mo) + '</small></h3>' + inhalt :
    '<details class="karte"' + (ui.prPlanOffen ? ' open' : '') + ' data-prplan><summary><b>Planung</b> anzeigen</summary>' + inhalt + '</details>';
}
VIEWS.planung = function (start) {
  const mo = montag(start ? parseIso(start) : new Date()); const w = ui.planWochen || 2;
  const vor = new Date(mo); vor.setDate(vor.getDate() - 7); const nach = new Date(mo); nach.setDate(nach.getDate() + 7);
  return '<h2>Planung <small>ab KW ' + kw(mo) + '</small></h2><div class="leiste noprint"><a class="btn" href="#/planung/' + iso(vor) + '">← Woche</a><a class="btn" href="#/planung">Heute</a><a class="btn" href="#/planung/' + iso(nach) + '">Woche →</a>' +
    [1, 2, 4].map(function (n) { return '<button class="btn ' + (w === n ? 'aktivbtn' : 'dezent') + '" data-a="planWochen" data-v="' + n + '">' + n + ' Wo.</button>'; }).join('') + '<button class="btn" data-a="drucken">Drucken / PDF</button></div>' +
    '<p class="hinweis noprint">Auf ein Feld klicken, um einen Eintrag hinzuzufügen oder zu ändern. Legende: ' + Object.keys(KATEGORIEN).map(function (k) { return '<span class="pe k-' + k + ' inline">' + KATEGORIEN[k] + '</span>'; }).join(' ') + '</p>' + planungsRaster(mo, w, false);
};
VIEWS.mitarbeiter = function () {
  return '<h2>Mitarbeiter <small>Gesamtstamm</small></h2><div class="leiste"><button class="btn primaer" data-a="maNeu">+ Mitarbeiter</button></div><table class="liste eingabe"><thead><tr><th>Name</th><th>Aktiv</th><th></th></tr></thead><tbody>' +
    maSortiert().map(function (m) {
      return '<tr><td>' + inp('ma:' + m.id + ':name', m.name) + '</td><td><input type="checkbox" data-b="ma:' + m.id + ':aktiv"' + (m.aktiv !== false ? ' checked' : '') + '></td><td><button class="x" data-a="maWeg" data-id="' + m.id + '">×</button></td></tr>';
    }).join('') + '</tbody></table><p class="hinweis">Das ist der Gesamtstamm aller Kollegen. Wer bei einer Wartung oder Inspektion dabei ist, wählst du direkt in der jeweiligen Prüfung aus (Team). „Aktiv“ nur bei Kollegen abwählen, die ganz ausgeschieden sind; ihre Zeiten bleiben erhalten.</p>';
};
VIEWS.auftraege = function () {
  const list = alle('auftraege').filter(function (a) { return a.status !== 'abgeschlossen'; }).sort(function (a, b) { return (a.beginn || '').localeCompare(b.beginn || ''); });
  return '<h2>Offene Aufträge (alle Kunden)</h2>' + auftragsTabelle(list, false);
};
VIEWS.daten = function () {
  return '<h2>Daten & Abgleich <small>' + VERSION_TEXT + ' · Versionsverlauf, Update und Sicherungen: <a href="#/einstellungen">Einstellungen</a></small></h2><div class="karte"><h3>Datendatei</h3>' +
    (modus === 'datei' ? '<p>Verbunden mit <b>' + h(fileHandle.name) + '</b>. Jede Änderung wird sofort dort gespeichert.</p>' : '<p class="warn">Zurzeit ist keine Datendatei verbunden. Die Daten liegen nur in diesem Browser.</p>') +
    (fsOk ? '<div class="leiste"><button class="btn" data-a="dateiWechseln">Andere Datendatei öffnen …</button><button class="btn" data-a="dateiSpeichernUnter">Aktuelle Daten als neue Datendatei speichern …</button></div>' : '') + '</div>' +
    (window.showDirectoryPicker ? '<div class="karte"><h3>Programmordner</h3>' + (ordnerHandle ? '<p>Verbunden mit <b>' + h(ordnerHandle.name) + '</b>. Daten liegen in „daten“, Feedback in „feedback“, Sicherungskopien in „daten/sicherungen“.</p>' : '<p class="warn">Kein Programmordner verbunden. Empfohlen: einmal den Ordner wählen, in dem „MX Check starten.html“ liegt. Die aktuellen Daten werden dorthin übernommen.</p>') +
      '<div class="leiste"><button class="btn' + (ordnerHandle ? '' : ' primaer') + '" data-a="ordnerVerbinden">' + (ordnerHandle ? 'Anderen Programmordner wählen …' : 'Programmordner wählen …') + '</button></div></div>' : '') +
    '<div class="karte"><h3>Abgleich zwischen PCs</h3><p><b>Exportieren</b> erzeugt eine Kopie aller Daten (Dateiname mit Datum und Uhrzeit, Ort frei wählbar). <b>Importieren</b> führt eine solche Kopie mit den Daten hier zusammen: Neue Einträge kommen dazu, bei gleichen Einträgen gewinnt der zuletzt geänderte.</p><p class="hinweis">' + exportText() + (D.meta.letzterExport ? ' (' + new Date(D.meta.letzterExport).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + ')' : '') + '</p>' +
    '<div class="leiste"><button class="btn primaer" data-a="datenExport">Daten exportieren</button><label class="btn">Daten importieren …<input type="file" accept=".json" hidden data-datenimport></label></div></div>' +
    feedbackKarte() +
    '<div class="karte"><h3>Statistik</h3><p>' + alle('kunden').length + ' Kunden · ' + alle('anlagen').length + ' Zentralen · ' + alle('pruefungen').length + ' Prüfungen · ' + alle('auftraege').length + ' Aufträge · ' + alle('mitarbeiter').length + ' Mitarbeiter · zuletzt gespeichert ' + (D.meta.gespeichert ? new Date(D.meta.gespeichert).toLocaleString('de-DE') : '–') + '</p></div>';
};

VIEWS.einstellungen = function () {
  const w = designWahl();
  const radios = function (name, werte, akt) { return Object.keys(werte).map(function (k) { return '<label class="chk blockchk"><input type="radio" name="' + name + '" value="' + k + '" data-einst="' + name + '"' + (k === akt ? ' checked' : '') + '> ' + (typeof werte[k] === 'string' ? werte[k] : werte[k].t) + '</label>'; }).join(''); };
  const st = EXPORT_HINWEIS[einst('exportHinweis')] || EXPORT_HINWEIS.woche;
  return '<h2>Einstellungen <small>' + VERSION_TEXT + '</small></h2>' +
    '<div class="karte"><h3>Darstellung</h3><p class="hinweis">Gilt nur auf diesem PC. Auch über das Symbol oben rechts umschaltbar. Exporte und Ausdrucke bleiben immer hell.</p>' +
    '<div class="designwahl">' + Object.keys(DESIGNS).map(function (k) { return '<label class="designopt' + (k === w ? ' aktiv' : '') + '"><input type="radio" name="design" value="' + k + '" data-einst="design"' + (k === w ? ' checked' : '') + '>' + ICONS[k] + '<span>' + DESIGNS[k] + '</span></label>'; }).join('') + '</div></div>' +
    '<div class="karte"><h3>Sicherung</h3>' +
    '<label class="chk blockchk"><input type="checkbox" data-einst="sicherungAn"' + (einst('sicherungAn') ? ' checked' : '') + '> Täglich automatisch sichern (beim ersten Öffnen des Tages)</label>' +
    feld('Anzahl täglicher Sicherungen, die aufbewahrt werden', '<input type="number" min="1" max="365" style="width:90px" data-einst="sicherungAnzahl" value="' + h(einst('sicherungAnzahl')) + '">') +
    (ordnerHandle ? '<p class="hinweis">Sicherungen liegen im Programmordner „' + h(ordnerHandle.name) + '“ unter „daten/sicherungen“. Ältere tägliche Sicherungen werden automatisch gelöscht, andere Sicherungen (vor Updates, „Jetzt sichern“) bleiben.</p><div id="sicherungInfo" class="hinweis"></div>' : '<p class="warn">Automatische Sicherungen brauchen den Programmordner (unter „Daten“ → Programmordner). Ohne ihn lädt „Jetzt sichern“ eine Kopie in den Download-Ordner.</p>') +
    '<div class="leiste"><button class="btn primaer" data-a="jetztSichern">Jetzt sichern</button></div></div>' +
    '<div class="karte"><h3>Export-Erinnerung</h3><p>Erinnert daran, die Daten regelmäßig zu exportieren (Abgleich mit anderen PCs und Kopie außerhalb des Sticks). ' + h(exportText()) + '.</p>' +
    radios('exportHinweis', EXPORT_HINWEIS, einst('exportHinweis')) +
    (st.stufen ? '<p class="hinweis">Ab ' + st.stufen[0] + ' Tagen ein dezenter Hinweis (für den Tag ausblendbar), ab ' + st.stufen[1] + ' Tagen ein gelbes Band, ab ' + st.stufen[2] + ' Tagen ein rotes Band, das erst nach einem Export verschwindet.</p>' : '<p class="hinweis">Keine Erinnerung. Der letzte Export steht trotzdem oben rechts im Kopf.</p>') + '</div>' +
    '<div class="karte"><h3>Programm</h3><p class="hinweis">Versionsverlauf, Online-Update und „Update einspielen“.</p></div>' + versionsKarte();
};
async function sicherungInfoZeigen() {
  const el = $('#sicherungInfo'); if (!el || !ordnerHandle) return;
  try { const l = await sicherungenListe(); const t = l.filter(function (n) { return /_taeglich_/.test(n); }); el.textContent = l.length ? l.length + ' Sicherungen im Ordner, davon ' + t.length + ' tägliche. Neueste: ' + l[0] : 'Noch keine Sicherung im Ordner.'; } catch (e) { el.textContent = ''; }
}
AKT.jetztSichern = async function () {
  await jetztSpeichern(); const txt = JSON.stringify(D);
  if (ordnerHandle) { const n = await sicherungAnlegen(txt, 'manuell'); if (n) { toast('Gesichert: daten/sicherungen/' + n, 'ok'); return sicherungInfoZeigen(); } toast('Sicherung im Programmordner nicht möglich, lade stattdessen herunter.', 'fehler'); }
  const n2 = DATEINAME.replace(/\.json$/i, '') + '_sicherung_' + zeitstempel() + '.json'; download(new Blob([txt], { type: 'application/json' }), n2); toast('Sicherung heruntergeladen: ' + n2, 'ok');
};
document.addEventListener('change', function (e) {
  const el = e.target; if (!el.dataset || !el.dataset.einst || el.closest('dialog')) return;
  const k = el.dataset.einst;
  if (k === 'design') return designSetzen(el.value);
  if (!D) return;
  if (k === 'sicherungAn') { einstSetzen(k, el.checked); if (el.checked) taeglicheSicherung(true).then(sicherungInfoZeigen); return; }
  if (k === 'sicherungAnzahl') { const n = Math.max(1, Math.min(365, Math.round(+el.value) || 10)); el.value = n; einstSetzen(k, n); taeglicheSicherung(true).then(sicherungInfoZeigen); toast('Es werden die letzten ' + n + ' täglichen Sicherungen aufbewahrt.', 'ok'); return; }
  if (k === 'exportHinweis') { einstSetzen(k, el.value); exportBandZeigen(); neuZeichnen(); }
});
