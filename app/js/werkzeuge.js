/* MX Check – Versionen und Update, Feedback, Projektreport einlesen, Dialoge, Exporte */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Versionen: Was ist neu, Versionsverlauf, Update ----------
const CHANGELOG = Array.isArray(CFG('CHANGELOG')) ? CFG('CHANGELOG') : [];
const GEPLANT = Array.isArray(CFG('GEPLANT')) ? CFG('GEPLANT') : [];
const NEU_KEY = 'mxflow-zuletzt-gesehen' + PROFIL;
function versionNr(v) { return String(v || '').replace(/^\D+/, '').trim(); }
// Vorabversionen (1.4.0): 1.4.0-vorab.1 < 1.4.0-vorab.2 < 1.4.0 (Freigabe) < 1.4.1
const VERSION_RE = /^\d+\.\d+\.\d+(-vorab\.\d+)?$/;
function versionTeile(v) { const m = versionNr(v).match(/^(\d+)\.(\d+)(?:\.(\d+))?(?:-vorab\.(\d+))?/); return m ? [+m[1], +m[2], +(m[3] || 0), m[4] != null ? +m[4] : Infinity] : [0, 0, 0, Infinity]; }
function istVorab(v) { return /-vorab\./.test(String(v || '')); }
// neuer = weiter oben im Changelog (funktioniert auch, wenn die Nummer später neu beginnt); sonst Zahlenvergleich
function versionVergleich(a, b) {
  a = versionNr(a); b = versionNr(b); if (a === b) return 0;
  const ia = CHANGELOG.findIndex(function (c) { return c.version === a; }), ib = CHANGELOG.findIndex(function (c) { return c.version === b; });
  if (ia >= 0 && ib >= 0) return ia < ib ? 1 : -1;
  const pa = versionTeile(a), pb = versionTeile(b);
  for (let i = 0; i < 4; i++) { if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1; }
  return 0;
}
function changelogHtml(eintraege) {
  return eintraege.map(function (c) {
    let html = '<div class="clversion"><h4>' + h(c.titel) + '</h4>', liste = false;
    (c.bloecke || []).forEach(function (b) {
      if (b.t === 'li') { if (!liste) { html += '<ul>'; liste = true; } html += '<li>' + h(b.x) + '</li>'; return; }
      if (liste) { html += '</ul>'; liste = false; }
      html += b.t === 'h' ? '<p class="clkopf">' + h(b.x) + '</p>' : '<p>' + h(b.x) + '</p>';
    });
    return html + (liste ? '</ul>' : '') + '</div>';
  }).join('');
}
function geplantHtml() { return GEPLANT.length ? '<ul>' + GEPLANT.map(function (g) { return '<li>' + h(g) + '</li>'; }).join('') + '</ul>' : '<p class="leer">Zurzeit nichts eingetragen.</p>'; }
function wasIstNeu(vorherAusDaten) {
  let vorher = null; try { vorher = localStorage.getItem(NEU_KEY); localStorage.setItem(NEU_KEY, VERSION); } catch (e) { return; }
  vorher = vorher || vorherAusDaten; if (!vorher || versionVergleich(vorher, VERSION) >= 0) return;
  const neu = CHANGELOG.filter(function (c) { return versionVergleich(c.version, vorher) > 0 && versionVergleich(c.version, VERSION_BASIS) <= 0; });
  if (!neu.length) return;
  dialog('<h3>Was ist neu in ' + VERSION_TEXT + '?</h3><div class="clbox">' + changelogHtml(neu) + '</div><p class="hinweis">Alle Änderungen und was als Nächstes geplant ist: unter „Einstellungen“ (Zahnrad oben rechts) → Version &amp; Update.</p><div class="leiste"><button class="btn primaer" value="abbr">Alles klar</button></div>', function () {});
}
// 1.4.0: „Version & Update“ als eigene Karte (vorher Rahmen im Rahmen unter „Programm“), Versionsverlauf als zweite Karte
const UPDATE_KANAELE = { stabil: { t: 'Stabil', x: 'nur freigegebene Versionen (empfohlen)' }, vorab: { t: 'Vorabversionen', x: 'auch Vorabversionen zum Testen, bevor sie freigegeben sind' } };
function versionsKarte() {
  const kanal = einst('updateKanal');
  return '<div class="karte"><h3>Version &amp; Update</h3><p>Hier läuft <b>' + h(VERSION_TEXT) + '</b>' + (istVorab(VERSION) ? ' <span class="tag vorab">Vorabversion</span>' : '') + '.</p>' +
    '<h4>Update-Kanal <small class="hinweis">gilt für diesen Programmordner</small></h4>' +
    Object.keys(UPDATE_KANAELE).map(function (k) { return '<label class="chk blockchk"><input type="radio" name="updateKanal" value="' + k + '" data-einst="updateKanal"' + (k === kanal ? ' checked' : '') + '> <b>' + UPDATE_KANAELE[k].t + '</b> – ' + UPDATE_KANAELE[k].x + '</label>'; }).join('') +
    (kanal === 'vorab' ? '<div class="hinweisbox"><b>Hinweis zu Vorabversionen:</b> Sie sind noch nicht freigegeben und können Fehler enthalten. Vor dem Einspielen am besten die Daten exportieren. Zurück auf „Stabil“ wirkt erst ab der nächsten freigegebenen Version, die neuer ist als die eingespielte – ein Zurückspielen auf eine ältere Version wird nicht empfohlen.</div>' : '') +
    updateKarteHtml() +
    '<h4>Update einspielen</h4><p>Neue Version als Zip-Datei (z. B. <i>MX-Check_v' + h(VERSION) + '.zip</i>) auswählen. Ersetzt werden nur die Programmdateien. Daten, Einstellungen, Feedback, mitarbeiter.js und die Startdatei bleiben, das bisherige Programm wird vorher in „daten/sicherungen/programm“ gesichert (die letzten 5 bleiben).</p>' +
    (ordnerHandle ? '<div class="leiste"><label class="btn">Update einspielen …<input type="file" accept=".zip" hidden data-updatezip></label></div>' : '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Dafür zuerst unter „<a href="#/einstellungen/ordner">Programmordner</a>“ den Programmordner wählen.</div>') + '</div>' +
    '<div class="karte"><h3>Versionsverlauf</h3><h4>Geplant</h4>' + geplantHtml() + '<p class="hinweis">Nur die nächsten Schritte, ohne Gewähr.</p>' +
    '<details><summary>Alle Änderungen anzeigen (' + CHANGELOG.length + ' Versionen)</summary><div class="clbox">' + changelogHtml(CHANGELOG) + '</div></details></div>';
}

// ---------- Online-Update-Prüfung (GitHub, öffentliches Repo SaschOr/mx-check) ----------
// Beim Start (nur mit Internet) wird die neueste Version abgefragt. Ohne Internet passiert nichts.
const UPDATE_API = 'https://api.github.com/repos/SaschOr/mx-check/releases/latest';
const UPDATE_API_ALLE = 'https://api.github.com/repos/SaschOr/mx-check/releases?per_page=30'; // Kanal „Vorabversionen“ (1.4.0)
const UPDATE_SEITE = 'https://github.com/SaschOr/mx-check/releases/latest';
const UPD_KEY = 'mxcheck-update-ausgeblendet' + PROFIL;
let updateInfo = null; // {version, vorab, url, zip, zipName} oder {fehler}
async function updatePruefen(manuell) {
  if (!window.fetch || (location.protocol !== 'file:' && location.protocol !== 'https:' && location.protocol !== 'http:')) return null;
  try {
    const ctl = window.AbortController ? new AbortController() : null; const t = ctl ? setTimeout(function () { ctl.abort(); }, 8000) : null;
    const vorab = einst('updateKanal') === 'vorab';
    const r = await fetch(vorab ? UPDATE_API_ALLE : UPDATE_API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', signal: ctl ? ctl.signal : undefined });
    if (t) clearTimeout(t);
    if (!r.ok) throw new Error('GitHub antwortet mit ' + r.status);
    let j = await r.json();
    // Vorabversionen: höchste Version aller veröffentlichten Releases (freigegebene und Vorabversionen)
    if (vorab) j = (Array.isArray(j) ? j : []).filter(function (x) { return !x.draft && VERSION_RE.test(versionNr(x.tag_name || '')); }).sort(function (x, y) { return versionVergleich(y.tag_name, x.tag_name); })[0] || {};
    const v = versionNr(j.tag_name || j.name || '');
    if (!VERSION_RE.test(v)) throw new Error('Unbekannte Versionsangabe');
    const zip = (j.assets || []).find(function (a) { return /\.zip$/i.test(a.name); });
    updateInfo = { version: v, vorab: !!j.prerelease || istVorab(v), url: j.html_url || UPDATE_SEITE, zip: zip ? zip.browser_download_url : '', zipName: zip ? zip.name : '' };
  } catch (e) { updateInfo = { fehler: e.name === 'AbortError' ? 'Zeitüberschreitung' : (e.message || 'keine Verbindung') }; }
  updateInfo.geprueft = new Date();
  updateBandZeigen(manuell);
  if (D && /^#\/(daten|einstellungen)/.test(location.hash)) neuZeichnen();
  return updateInfo;
}
function updateNeuer() { return !!(updateInfo && updateInfo.version && versionVergleich(updateInfo.version, VERSION) > 0); }
// Knopf „Update einspielen …“ im Band und in „Version & Update“
function updateZipKnopf(klasse) { return '<label class="' + klasse + '" data-updknopf title="Heruntergeladene Zip-Datei wählen – ersetzt nur die Programmdateien, Daten bleiben">Update einspielen …<input type="file" accept=".zip" hidden data-updatezip></label>'; }
document.addEventListener('click', function (e) {
  if (ordnerHandle || !e.target.closest || !e.target.closest('[data-updknopf]')) return; e.preventDefault();
  toast('Für das Update braucht MX Check den Programmordner: bitte zuerst unter Einstellungen → Programmordner wählen.', 'fehler');
});
function updateBandZeigen(manuell) {
  infoGlocke();
  let band = document.getElementById('updateBand');
  const weg = lsLesen(UPD_KEY);
  if (!updateNeuer() || istUebung() || (!manuell && weg === updateInfo.version)) { if (band) band.remove(); return; }
  if (!band) { band = bandAnlegen('updateBand'); band.className = 'noprint'; }
  band.innerHTML = '<b>' + NAME + ' ' + h(updateInfo.version) + (updateInfo.vorab ? ' (Vorabversion)' : '') + ' ist da</b> <span>(hier läuft ' + h(VERSION) + ')</span>' +
    (updateInfo.zip ? '<a class="btn klein primaer" href="' + h(updateInfo.zip) + '" target="_blank" rel="noopener">Herunterladen</a>' : '') +
    '<a class="btn klein" href="' + h(updateInfo.url) + '" target="_blank" rel="noopener">Was ist neu?</a>' +
    // 1.3.0: Zip direkt aus dem Band einspielen (vorher nur über Einstellungen)
    updateZipKnopf('btn klein') +
    '<span class="hinweis">Erst herunterladen, dann „Update einspielen“ und die Zip-Datei wählen.</span>' +
    '<button type="button" class="btn klein dezent" id="updateBandZu" title="Erst wieder bei der nächsten neuen Version anzeigen">Ausblenden</button>';
  band.querySelector('#updateBandZu').onclick = function () { lsSchreiben(UPD_KEY, updateInfo.version); band.remove(); };
}
function updateKarteHtml() {
  let t;
  if (!updateInfo) t = '<p class="hinweis">Noch nicht geprüft.</p>';
  else if (updateInfo.fehler) t = '<p class="hinweis">Prüfung nicht möglich (' + h(updateInfo.fehler) + '). Ohne Internet ist das normal.</p>';
  else if (updateNeuer()) t = '<div class="hinweisbox"><b>Version ' + h(updateInfo.version) + (updateInfo.vorab ? ' (Vorabversion)' : '') + ' ist verfügbar.</b> Erst herunterladen, dann „Update einspielen …“ klicken und die Zip-Datei wählen.' +
    '<div class="leiste">' + (updateInfo.zip ? '<a class="btn primaer" href="' + h(updateInfo.zip) + '" target="_blank" rel="noopener" title="' + h(updateInfo.zipName) + '">Herunterladen</a>' : '') + updateZipKnopf('btn') + '<a href="' + h(updateInfo.url) + '" target="_blank" rel="noopener">Seite der Version</a></div></div>';
  else t = '<p>Du hast die neueste ' + (einst('updateKanal') === 'vorab' ? 'Version (Vorabversionen eingeschlossen)' : 'freigegebene Version') + ' (' + h(VERSION) + ').</p>';
  return '<h4>Online nach Updates suchen</h4>' + t + '<div class="leiste"><button class="btn" data-a="updatePruefen">Jetzt prüfen</button>' + (updateInfo && updateInfo.geprueft ? '<small class="hinweis">zuletzt geprüft ' + updateInfo.geprueft.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + '</small>' : '') + '</div>';
}
AKT.updatePruefen = async function () { toast('Suche nach Updates …'); const i = await updatePruefen(true); if (i && i.fehler) toast('Update-Prüfung nicht möglich: ' + i.fehler, 'fehler'); else if (!updateNeuer()) toast('Du hast die neueste Version.', 'ok'); };
document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { updatePruefen(false); }, 1500); });
// Fortschrittsfenster beim Update (1.0.3). Während des Updates warnt der Browser beim Schließen.
let updateLaeuft = false;
window.addEventListener('beforeunload', function (e) { if (updateLaeuft) { e.preventDefault(); e.returnValue = ''; } });
function updFenster(titel, text, prozent, fertig) {
  let el = $('#updFenster');
  if (titel === null && text === undefined) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'updFenster'; el.className = 'updfenster'; el.innerHTML = '<div class="updbox"><h3></h3><div class="hinweisbox pruefen updwarn"></div><div class="balken breit"><i></i></div><p class="updtext"></p><p class="updhinweis" role="status"></p><div class="leiste"></div></div>'; document.body.appendChild(el); }
  if (titel) $('h3', el).textContent = titel;
  $('.updwarn', el).textContent = fertig ? 'Das Update ist abgeschlossen.' : 'Bitte den Browser NICHT schließen und nicht neu laden, bis das Update fertig ist.';
  $('.updwarn', el).classList.toggle('ok', !!fertig); $('.updwarn', el).classList.toggle('pruefen', !fertig);
  $('.updhinweis', el).hidden = !!fertig;
  if (text != null) $('.updtext', el).textContent = text;
  if (prozent != null) $('.balken i', el).style.width = prozent + '%';
  $('.leiste', el).innerHTML = fertig ? '<button class="btn primaer" id="updNeuLaden">Jetzt neu laden</button>' : '';
  const b = $('#updNeuLaden'); if (b) b.onclick = function () { location.reload(); };
}
async function updateEinspielen(file) {
  if (!ordnerHandle) return toast('Bitte zuerst den Programmordner wählen.', 'fehler');
  if (!(await zugriffErlaubt(ordnerHandle, 'readwrite'))) return toast('Kein Schreibzugriff auf den Programmordner.', 'fehler');
  const zip = await JSZip.loadAsync(file);
  const appEintrag = Object.keys(zip.files).find(function (n) { return /(^|\/)app\/js\/app\.js$/.test(n); });
  if (!appEintrag) return toast('Das ist kein MX-Check-Paket (app/js/app.js fehlt).', 'fehler');
  const praefix = appEintrag.slice(0, appEintrag.length - 'app/js/app.js'.length);
  const neuJs = await zip.file(appEintrag).async('string');
  const m = neuJs.match(/const VERSION = '([^']+)'/); const neuV = m ? m[1] : '?';
  // Reihenfolge der Versionen aus dem Changelog des NEUEN Pakets (neueste zuerst), sonst Zahlenvergleich
  const neuCl = zip.file(praefix + 'app/js/changelog.js') ? await zip.file(praefix + 'app/js/changelog.js').async('string') : '';
  const neuListe = (neuCl.match(/"version": "[^"]+"/g) || []).map(function (x) { return x.slice(12, -1); });
  function istAelter(v) { const a = neuListe.indexOf(versionNr(v)), b = neuListe.indexOf(VERSION); if (a >= 0 && b >= 0) return a > b; return versionVergleich(v, VERSION) < 0; }
  if (!zip.file(praefix + 'app/start.js')) return toast('Dieses Paket ist zu alt für das Update-Verfahren.', 'fehler');
  // Läuft dieses Programm wirklich aus dem gewählten Ordner?
  let ordnerV = null; try { const t = await (await (await (await (await ordnerHandle.getDirectoryHandle('app')).getDirectoryHandle('js')).getFileHandle('app.js')).getFile()).text(); const mm = t.match(/const VERSION = '([^']+)'/); ordnerV = mm && mm[1]; } catch (e) { ordnerV = null; }
  let frage = 'Update von Version ' + VERSION + ' auf Version ' + neuV + ' einspielen?\n\nErsetzt werden die Programmdateien (Ordner „app“, Anleitung, Changelog) im Ordner „' + ordnerHandle.name + '“. Daten, Feedback, mitarbeiter.js und die Startdatei bleiben unverändert.';
  if (neuV === VERSION) frage = 'Die Zip-Datei enthält dieselbe Version (' + neuV + '). Trotzdem neu einspielen?';
  else if (neuV !== '?' && istAelter(neuV)) frage = 'Achtung: Version ' + neuV + ' ist ÄLTER als die laufende Version ' + VERSION + '. Trotzdem einspielen?';
  if (ordnerV && ordnerV !== VERSION) frage += '\n\nHinweis: Im gewählten Ordner liegt Version ' + ordnerV + ', hier läuft ' + VERSION + '. Ist das der richtige Programmordner?';
  if (!confirm(frage)) return;
  const beginn = performance.now(); const warte = updWarteHinweis();
  updateLaeuft = true; updFenster('Update auf Version ' + neuV + ' läuft …', 'Daten werden gespeichert …', 0);
  try {
  await jetztSpeichern();
  // 1) Sicherung des bisherigen Programms: meist schon nach dem Start angelegt (programmSicherungVorab), hier wird sie
  // Datei für Datei mit dem Programmordner verglichen. Fehlt sie oder passt sie nicht, entsteht sie jetzt neu.
  updFenster(null, 'Sicherung des bisherigen Programms wird geprüft …', 5);
  if (programmSicherungLaeuft) await warte.auf('sicherung', programmSicherungLaeuft);
  const bisher = await programmLesen();
  let sichName = await programmSicherungSuchen(bisher);
  if (!sichName) { updFenster(null, 'Sicherung des bisherigen Programms wird erstellt …', 8); sichName = await warte.auf('sicherung', programmSichern(bisher)); }
  // 2) nur Dateien schreiben, deren Inhalt sich unterscheidet (Edge hält einzelne neue Dateien rund 10 s zur Prüfung fest)
  updFenster(null, 'Sicherung fertig. Programmdateien werden verglichen …', 20);
  const neu = []; let gesamt = 0;
  for (const n of Object.keys(zip.files)) {
    const e = zip.files[n]; if (e.dir || n.indexOf(praefix) !== 0) continue;
    const rel = n.slice(praefix.length);
    if (/^app\//.test(rel) || rel === 'Anleitung.txt' || rel === 'Changelog.txt') {
      gesamt++; const inhalt = await e.async('uint8array');
      if (!bisher[rel] || !gleicheBytes(bisher[rel], inhalt)) neu.push({ rel: rel, inhalt: inhalt });
    } else if (rel === 'mitarbeiter.js') { let da = true; try { await ordnerHandle.getFileHandle(rel); } catch (x) { da = false; } if (!da) { gesamt++; neu.push({ rel: rel, inhalt: await e.async('uint8array') }); } }
  }
  await programmSchreiben(neu, warte, function (n) { updFenster(null, 'Neue Programmdateien: ' + n + ' von ' + neu.length, 20 + Math.round(n / neu.length * 80)); });
  const sek = Math.round((performance.now() - beginn) / 1000);
  updateLaeuft = false; warte.ende();
  updFenster('Update auf Version ' + neuV + ' fertig', 'Fertig in ' + (sek < 1 ? 'weniger als 1 Sekunde' : sek === 1 ? '1 Sekunde' : sek + ' Sekunden') + ', ' + neu.length + ' von ' + gesamt + ' Dateien geändert.\nSicherung des alten Programms: daten/sicherungen/programm/' + sichName, 100, true);
  } catch (err) { updateLaeuft = false; warte.ende(); updFenster(null); throw err; }
}
// Hinweis im Update-Fenster, sobald eine Datei länger als 3 Sekunden braucht (der Browser prüft neue Programmdateien)
function updWarteHinweis() {
  const offen = new Map();
  const zeigen = function () {
    let n = 0; offen.forEach(function (seit) { if (performance.now() - seit > 3000) n++; });
    const el = $('#updFenster .updhinweis'); const t = !n ? '' : 'Der Browser prüft gerade ' + (n === 1 ? 'die Datei' : n + ' Dateien') + ', bitte warten.';
    if (el && el.textContent !== t) el.textContent = t;
  };
  const uhr = setInterval(zeigen, 500);
  return {
    auf: async function (name, arbeit) { offen.set(name, performance.now()); try { return await arbeit; } finally { offen.delete(name); zeigen(); } },
    ende: function () { clearInterval(uhr); offen.clear(); zeigen(); }
  };
}
function gleicheBytes(a, b) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
async function bytesLesen(hd) { return new Uint8Array(await (await hd.getFile()).arrayBuffer()); }
// Programmdateien im Programmordner: { Pfad: Inhalt }
async function programmLesen() {
  const o = {};
  async function lesen(dir, pfad) { for await (const e of dir.values()) { if (e.kind === 'file') o[pfad + e.name] = await bytesLesen(e); else await lesen(e, pfad + e.name + '/'); } }
  await lesen(await ordnerHandle.getDirectoryHandle('app'), 'app/');
  for (const n of ['Anleitung.txt', 'Changelog.txt', STARTDATEI]) { try { o[n] = await bytesLesen(await ordnerHandle.getFileHandle(n)); } catch (e) { if (e.name !== 'NotFoundError') throw e; } }
  return o;
}
// Sicherungen der laufenden Programmversion, neueste zuerst
async function programmSicherungenDa(dir) {
  const l = []; for await (const e of dir.values()) { if (e.kind === 'file' && e.name.indexOf('programm_v' + VERSION + '_') === 0 && /\.zip$/i.test(e.name)) l.push(e); }
  return l.sort(function (a, b) { return sichZeit(b.name) - sichZeit(a.name); });
}
// Name der Sicherung, die genau diesen Programmdateien entspricht, sonst null
async function programmSicherungSuchen(dateien) {
  const soll = Object.keys(dateien);
  for (const hd of await programmSicherungenDa(await sichOrdner('programm'))) {
    try {
      const z = await JSZip.loadAsync(await hd.getFile()); const ist = Object.keys(z.files).filter(function (n) { return !z.files[n].dir; });
      let passt = ist.length === soll.length;
      for (const n of soll) { if (!passt) break; passt = !!z.file(n) && gleicheBytes(await z.file(n).async('uint8array'), dateien[n]); }
      if (passt) return hd.name;
    } catch (e) { console.warn('Programm-Sicherung nicht lesbar: ' + hd.name, e); }
  }
  return null;
}
// 1.4.1: in daten/sicherungen/programm, nach dem Schreiben geprüft; es bleiben die letzten 5
async function programmSichern(dateien) {
  const alt = new JSZip(); Object.keys(dateien).forEach(function (n) { alt.file(n, dateien[n]); });
  const sd = await sichOrdner('programm'); const name = 'programm_v' + VERSION + '_' + sichZeitstempel() + '.zip';
  await sichSchreiben(sd, name, await alt.generateAsync({ type: 'blob' }));
  try { await sichAufraeumen('programm', sd); } catch (e) { console.warn(e); }
  return name;
}
// 1.7.1: Sicherung des Programms schon nach dem ersten Start einer Version im Hintergrund anlegen, damit ein Update nicht
// darauf warten muss. Klappt das nicht, bleibt es still: Das Update legt sie dann selbst an.
let programmSicherungLaeuft = null;
function programmSicherungVorab() {
  if (programmSicherungLaeuft || updateLaeuft || !ordnerHandle) return programmSicherungLaeuft;
  programmSicherungLaeuft = (async function () {
    try {
      const js = await (await ordnerHandle.getDirectoryHandle('app')).getDirectoryHandle('js');
      const m = (await (await (await js.getFileHandle('app.js')).getFile()).text()).match(/const VERSION = '([^']+)'/);
      if (!m || m[1] !== VERSION) return null; // anderer Ordner oder gerade aktualisiert
      const sd = await sichOrdner('programm');
      for (const hd of await programmSicherungenDa(sd)) {
        if ((await hd.getFile()).size) return hd.name;
        if (Date.now() - sichZeit(hd.name) > 600000) await sd.removeEntry(hd.name); // leerer Rest: Browser beim Schreiben geschlossen
      }
      return await programmSichern(await programmLesen());
    } catch (e) { console.warn('Programm-Sicherung im Hintergrund nicht möglich', e); return null; }
  })().finally(function () { programmSicherungLaeuft = null; });
  return programmSicherungLaeuft;
}
// Mehrere Dateien gleichzeitig schreiben, damit sich Wartezeiten überlappen. Jede Datei wird zurückgelesen; was nicht
// klappt, wird danach einzeln noch einmal versucht.
async function programmSchreiben(liste, warte, fortschritt) {
  const ordner = { '': ordnerHandle }; let fertig = 0;
  for (const x of liste) {
    const teile = x.rel.split('/'); x.name = teile.pop(); x.ordner = teile.join('/'); let pfad = '';
    for (const t of teile) { const oben = ordner[pfad]; pfad = pfad ? pfad + '/' + t : t; if (!ordner[pfad]) ordner[pfad] = await oben.getDirectoryHandle(t, { create: true }); }
  }
  const schreiben = async function (x) {
    await warte.auf(x.rel, dateiSchreiben(ordner[x.ordner], x.name, x.inhalt));
    if (!gleicheBytes(await bytesLesen(await ordner[x.ordner].getFileHandle(x.name)), x.inhalt)) throw new Error('Inhalt weicht ab');
    fortschritt(++fertig);
  };
  const offen = liste.slice(), nochmal = [], fehlt = [];
  if (liste.length) fortschritt(0);
  await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map(async function () { while (offen.length) { const x = offen.shift(); try { await schreiben(x); } catch (e) { console.warn(x.rel, e); nochmal.push(x); } } }));
  for (const x of nochmal) { try { await schreiben(x); } catch (e) { console.error(x.rel, e); fehlt.push(x.rel); } }
  if (fehlt.length) throw new Error('Update unvollständig, nicht geschrieben: ' + fehlt.join(', ') + '. Bitte MX Check nicht neu laden und das Update noch einmal einspielen.');
}

// ---------- Feedback ----------
const FB_KEY = 'feedbackdatei' + PROFIL;
function fbDateiname(name, version) { return 'MX-Check-Feedback_' + String(name || 'ohne-Name').trim().replace(/[\\\/:*?"<>|]+/g, '').replace(/\s+/g, '-') + '_v' + String(version || VERSION).replace(/^\D+/, '') + '.txt'; }
function feedbackText(name, version) {
  const liste = alle('feedback').filter(function (f) { return name == null || ((f.name || '') === name && (f.version || '') === version); });
  return 'MX Check – Feedback' + (name != null ? ' von ' + name + ' · ' + version : '') + (CFG('TEST') ? ' (Testversion)' : '') + '\r\n' + '='.repeat(40) + '\r\n\r\n' + liste.sort(function (a, b) { return a.zeit.localeCompare(b.zeit); }).map(function (f, i) {
    return '#' + (i + 1) + ' ' + f.art + ' · ' + f.zeitText + (fbStand(f) === 'neu' ? '' : ' · ' + fbStandText(f).toUpperCase()) + '\r\nVon: ' + (f.name || '–') + ' · ' + (f.version || '') + (f.browser ? ' · ' + f.browser : '') + (f.darstellung ? '\r\nDarstellung: ' + f.darstellung : '') + '\r\nSeite: ' + f.seite + ' (' + f.ansicht + ')\r\n' + f.text.replace(/\n/g, '\r\n') + '\r\n';
  }).join('\r\n');
}
async function feedbackDateiSchreiben(neuWaehlen, f) {
  if (f && ordnerHandle && !neuWaehlen) {
    const fd = await unterordner('feedback'); const n = fbDateiname(f.name, f.version);
    await dateiSchreiben(fd, n, new Blob(['\ufeff' + feedbackText(f.name || '', f.version || '')], { type: 'text/plain' })); return 'feedback/' + n;
  }
  if (!window.showSaveFilePicker) return false;
  let hd = neuWaehlen ? null : await kvGet(FB_KEY).catch(function () { return null; });
  if (hd && !(await zugriffErlaubt(hd, 'readwrite'))) hd = null;
  if (!hd) {
    const opt = { suggestedName: f ? fbDateiname(f.name, f.version) : 'MX-Check-Feedback.txt', types: [{ description: 'Textdatei', accept: { 'text/plain': ['.txt'] } }] };
    if (fileHandle) opt.startIn = fileHandle;
    hd = await window.showSaveFilePicker(opt);
  }
  const w = await hd.createWritable(); await w.write(new Blob(['\ufeff' + feedbackText()], { type: 'text/plain' })); await w.close();
  try { await kvSet(FB_KEY, hd); } catch (e) { /* ignorieren */ }
  return hd.name;
}

const FB_MAIL = 'mxcheck.feedback@gmail.com';
function fbBetreff(f) { return '[MX Check ' + String(f.version || VERSION).replace(/^\D+/, '') + (CFG('TEST') ? ' Test' : '') + '] ' + (f.art || 'Feedback') + ' – ' + (f.name || 'ohne Name'); }
function fbBildname(f) { const z = new Date(f.zeit); return fbDateiname(f.name, f.version).replace(/\.txt$/, '') + '_' + z.getFullYear() + '-' + zwei(z.getMonth() + 1) + '-' + zwei(z.getDate()) + '_' + zwei(z.getHours()) + zwei(z.getMinutes()) + zwei(z.getSeconds()) + '.png'; }
function browserInfo() {
  const ua = navigator.userAgent || ''; let m, b = 'unbekannter Browser';
  if ((m = ua.match(/Edg\/(\d+)/))) b = 'Edge ' + m[1];
  else if ((m = ua.match(/OPR\/(\d+)/))) b = 'Opera ' + m[1];
  else if ((m = ua.match(/Firefox\/(\d+)/))) b = 'Firefox ' + m[1];
  else if ((m = ua.match(/Chrome\/(\d+)/))) b = 'Chrome ' + m[1];
  else if ((m = ua.match(/Version\/(\d+).*Safari/))) b = 'Safari ' + m[1];
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'unbekannt';
  return b + ' / ' + os;
}
// 1.6.0: Wie sah es beim Absender aus? Zoom = Browser-Zoom mal Windows-Skalierung (der Browser nennt nur beides zusammen).
function darstellungInfo() {
  return [document.documentElement.classList.contains('dunkel') ? 'Dunkel' : 'Hell', 'Schriftgröße ' + SCHRIFTEN[schriftWahl()].t, 'Fenster ' + window.innerWidth + 'x' + window.innerHeight, 'Zoom ' + Math.round((window.devicePixelRatio || 1) * 100) + ' % (Browser und Windows)'].join(' · ');
}
function fbMailText(f, bildHinweis, ganz) {
  let t = 'Art: ' + f.art + '\r\nVon: ' + (f.name || '–') + '\r\nVersion: ' + (f.version || VERSION_TEXT) + (f.browser ? '\r\nBrowser: ' + f.browser : '') + (f.darstellung ? '\r\nDarstellung: ' + f.darstellung : '') + '\r\nZeit: ' + f.zeitText + '\r\nSeite: ' + (f.seite || '–') + ' (' + (f.ansicht || '') + ')\r\n\r\n' + f.text.replace(/\r?\n/g, '\r\n');
  if (!ganz && t.length > 1500) t = t.slice(0, 1500) + '\r\n[… gekürzt, vollständiger Text in der Feedback-Datei]';
  if (bildHinweis) t += '\r\n\r\n' + bildHinweis;
  return t;
}
function fbMailOeffnen(f, bildHinweis) {
  const a = document.createElement('a');
  a.href = 'mailto:' + FB_MAIL + '?subject=' + encodeURIComponent(fbBetreff(f)) + '&body=' + encodeURIComponent(fbMailText(f, bildHinweis));
  document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500);
}
// Outlook-Entwurf (1.1.0): .eml mit „X-Unsent: 1“ öffnet Outlook als neue, noch nicht gesendete Mail – mit Bild als Anhang.
function b64Utf8(t) { return btoa(unescape(encodeURIComponent(t))); }
function b64Zeilen(b) { return b.replace(/.{1,76}/g, '$&\r\n'); }
function blobB64(blob) { return new Promise(function (res, rej) { const r = new FileReader(); r.onload = function () { res(String(r.result).replace(/^data:[^,]*,/, '')); }; r.onerror = rej; r.readAsDataURL(blob); }); }
async function fbEml(f, bild, bildName) {
  const grenze = 'mxcheck-' + uid();
  let t = 'X-Unsent: 1\r\nTo: ' + FB_MAIL + '\r\nSubject: =?UTF-8?B?' + b64Utf8(fbBetreff(f)) + '?=\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="' + grenze + '"\r\n\r\n' +
    '--' + grenze + '\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n' + b64Zeilen(b64Utf8(fbMailText(f, bild ? 'Bildschirmfoto: im Anhang (' + bildName + ')' : '', true))) + '\r\n';
  if (bild) t += '--' + grenze + '\r\nContent-Type: image/png; name="' + bildName + '"\r\nContent-Disposition: attachment; filename="' + bildName + '"\r\nContent-Transfer-Encoding: base64\r\n\r\n' + b64Zeilen(await blobB64(bild)) + '\r\n';
  return t + '--' + grenze + '--\r\n';
}
async function fbEmlOeffnen(f, bild) {
  const bn = bild ? fbBildname(f) : '';
  const n = 'MX-Check-Feedback_' + dateiname(f.art || 'Feedback') + '_' + dateiname(f.name || '') + '.eml';
  download(new Blob([await fbEml(f, bild, bn)], { type: 'message/rfc822' }), n);
  return n;
}
async function bildInZwischenablage(blob) {
  try { if (!blob || !navigator.clipboard || !window.ClipboardItem) return false; await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); return true; } catch (e) { console.warn(e); return false; }
}
// das oberste offene Fenster (die Hilfe kann über einem anderen liegen)
function offenesFenster() { return ['hilfeDialog', 'dialog'].map(function (id) { return document.getElementById(id); }).find(function (d) { return d && d.open; }) || null; }
async function seitenfoto() {
  if (!window.html2canvas) return null;
  // Offenes Fenster (z. B. „Prüfen nicht möglich“) mit aufs Bild: html2canvas kennt die oberste Ebene von <dialog> nicht,
  // darum wird es in der Kopie an seiner sichtbaren Stelle normal platziert (1.1.1).
  const dl = offenesFenster(); const dr = dl ? dl.getBoundingClientRect() : null;
  try {
    const c = await window.html2canvas(document.body, { x: window.scrollX, y: window.scrollY, width: window.innerWidth, height: window.innerHeight, windowWidth: document.documentElement.clientWidth, scale: Math.min(window.devicePixelRatio || 1, 1.5), logging: false, backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff',
      ignoreElements: function (el) { return el.id === 'fbDialog' || (el.classList && el.classList.contains('dlgfb')) || (el.classList && el.classList.contains('toast')); },
      onclone: function (doc) {
        const kd = dl && doc.getElementById(dl.id);
        if (kd) { kd.style.cssText += ';position:absolute;margin:0;inset:auto;left:' + (dr.left + window.scrollX) + 'px;top:' + (dr.top + window.scrollY) + 'px;width:' + dr.width + 'px;height:' + dr.height + 'px;max-height:none;box-shadow:0 0 0 4000px rgba(0,0,0,.35);z-index:9999'; }
        // html2canvas kennt <details> nicht: eingeklappte Inhalte ausblenden
        doc.querySelectorAll('details').forEach(function (d) { const offen = d.hasAttribute('open'); Array.from(d.children).forEach(function (c) { if (c.tagName === 'SUMMARY') { c.style.display = 'block'; c.style.listStyle = 'none'; } else if (!offen) c.style.display = 'none'; }); });
      } });
    return await new Promise(function (res) { c.toBlob(res, 'image/png'); });
  } catch (e) { console.warn('Seitenfoto nicht möglich', e); return null; }
}
async function fbBildSpeichern(f, blob) {
  if (!blob) return null; const n = fbBildname(f);
  if (ordnerHandle) { try { await dateiSchreiben(await unterordner('feedback'), n, blob); return 'feedback/' + n; } catch (e) { console.warn(e); } }
  download(blob, n); return n + ' (Downloads)';
}
async function fbBildLaden(f) {
  if (!f.bild || !ordnerHandle || !/^feedback\//.test(f.bild)) return null;
  try { const fh = await (await unterordner('feedback')).getFileHandle(f.bild.replace(/^feedback\//, '')); return await fh.getFile(); } catch (e) { return null; }
}
function fbBildHinweis(ort, inAblage) {
  if (!ort) return '';
  return 'Bildschirmfoto: ' + ort + (inAblage ? '\r\nDas Bild ist in der Zwischenablage – bitte hier mit Strg+V einfügen oder die Datei anhängen.' : '\r\nBitte die Bilddatei an diese Mail anhängen.');
}
function emlHinweis(n) { toast('Outlook-Mail erstellt: „' + n + '“ – im Download-Bereich anklicken, dann in Outlook auf Senden.', 'ok'); }
// 1.8.0: Stand je Rückmeldung. `erledigt` bleibt für ältere Versionen dabei; hat eine ältere Version das Kästchen geändert, gilt das.
const FB_STAENDE = { neu: 'Neu', geplant: 'Geplant', erledigt: 'Erledigt', abgelehnt: 'Abgelehnt' };
const FB_SYMBOL = { neu: 'kreis', geplant: 'uhr', erledigt: 'haken', abgelehnt: 'strich' };
function fbStand(f) { const s = FB_STAENDE[f.stand] ? f.stand : 'neu', fertig = s === 'erledigt' || s === 'abgelehnt'; return fertig === !!f.erledigt ? s : f.erledigt ? 'erledigt' : 'neu'; }
function fbStandSetzen(f, s) { f.stand = s; f.erledigt = s === 'erledigt' || s === 'abgelehnt'; }
function fbStandText(f) { const s = fbStand(f), v = String(f.standVersion || '').trim(); return s + (v && (s === 'geplant' || s === 'erledigt') ? ' in ' + v : ''); }
// Eigene Rückmeldungen: über den Benutzer, bei älteren über den eingetragenen Namen. Ohne gewählten Namen zählt der zuletzt im Feedback eingetippte.
function fbMeins(f) {
  const b = benutzer(); if (!b) return !f.benutzerId && normText(f.name) === normText(lsLesen('mxflow-fbname') || ''); if (f.benutzerId === b.id) return true;
  const m = benutzerMa(b); if (m && f.maId) return f.maId === m.id || (finde('mitarbeiter', f.maId) || {}).zusammengefuehrtMit === m.id;
  return normText(f.name) === normText(benutzerName(b));
}
AKT.fbFilter = function (b) { ui.fbStand = b.dataset.v; neuZeichnen(); };
function feedbackKarte() {
  const dev = !!bEinst('entwickler'); // Entwicklermodus: alle Rückmeldungen, Stand setzen
  const liste = alle('feedback').filter(function (f) { return dev || fbMeins(f); }).sort(function (a, b) { return b.zeit.localeCompare(a.zeit); });
  const zahl = {}; liste.forEach(function (f) { const s = fbStand(f); zahl[s] = (zahl[s] || 0) + 1; });
  // 1.8.0: Vorauswahl „Offen“ (neu und geplant), damit Erledigtes nicht immer mit in der Liste steht
  zahl.offen = (zahl.neu || 0) + (zahl.geplant || 0);
  const wahl = !dev || ui.fbStand === '' ? '' : zahl[ui.fbStand] ? ui.fbStand : 'offen', fb = !wahl ? liste : liste.filter(function (f) { const s = fbStand(f); return wahl === 'offen' ? s === 'neu' || s === 'geplant' : s === wahl; });
  const knopf = function (v, t, n) { return '<button class="btn klein' + (v === wahl ? ' aktivbtn' : '') + '" data-a="fbFilter" data-v="' + v + '" aria-pressed="' + (v === wahl) + '"' + (n ? '' : ' disabled') + '>' + t + ' ' + n + '</button>'; };
  const stand = function (f) {
    const s = fbStand(f); if (!dev) return '<span class="tag fb-' + s + '">' + ICONS[FB_SYMBOL[s]] + h(fbStandText(f)) + '</span>';
    return '<select data-fbstand="' + f.id + '" aria-label="Stand">' + Object.keys(FB_STAENDE).map(function (k) { return '<option value="' + k + '"' + (k === s ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select>' +
      (s === 'geplant' || s === 'erledigt' ? ' <input class="fbversion" data-b="feedback:' + f.id + ':standVersion" value="' + h(f.standVersion || '') + '" placeholder="Version" aria-label="Version" title="Version, zum Beispiel 1.9.0 (optional)">' : '');
  };
  return '<div class="karte" id="fbKarte"><h3>' + (dev ? 'Feedback von allen' : 'Mein Feedback') + ' <small>(' + liste.length + ')</small></h3>' +
    (dev ? '<div class="leiste">' + knopf('offen', 'Offen', zahl.offen) + knopf('', 'Alle', liste.length) + Object.keys(FB_STAENDE).map(function (k) { return knopf(k, FB_STAENDE[k], zahl[k] || 0); }).join('') + '<span class="hinweis">Entwicklermodus, abschalten unter <a href="#/einstellungen/benutzer">Einstellungen</a>.</span></div>' : '') +
    (fb.length ? '<div class="breitwrap"><table class="liste"><thead><tr><th>Zeit</th>' + (dev ? '<th>Von</th>' : '') + '<th>Art</th><th>Seite</th><th>Text</th><th>Stand</th><th></th></tr></thead><tbody>' + fb.map(function (f) {
      return '<tr><td class="nowrap">' + h(f.zeitText) + '<br><small>' + h(f.version || '') + (dev && f.browser ? '<br>' + h(f.browser) : '') + '</small></td>' + (dev ? '<td>' + h(f.name || '–') + '</td>' : '') + '<td>' + h(f.art) + '</td><td>' + h(f.seite) + (dev && f.darstellung ? '<br><small>' + h(f.darstellung) + '</small>' : '') + '</td><td style="white-space:pre-wrap">' + h(f.text) + (f.bild ? '<br><small>Bild: ' + h(f.bild) + '</small>' : '') + '</td><td class="nowrap">' + stand(f) + '</td><td class="nowrap"><button class="btn klein" data-a="feedbackEml" data-id="' + f.id + '" title="Outlook-Entwurf an ' + FB_MAIL + ' (mit Bild als Anhang)">Outlook</button> <button class="btn klein dezent" data-a="feedbackMail" data-id="' + f.id + '" title="Per E-Mail-Link an ' + FB_MAIL + ' (Bild mit Strg+V einfügen)">E-Mail</button></td></tr>'; }).join('') + '</tbody></table></div>' :
      '<p class="leer">' + (dev ? (liste.length ? 'Kein offenes Feedback.' : 'Noch kein Feedback.') : 'Noch kein Feedback von dir. Oben rechts auf „Feedback“ klicken.') + '</p>') +
    (dev ? '<div class="leiste"><button class="btn" data-a="feedbackDatei">Feedback-Datei speichern / neu wählen …</button><button class="btn dezent" data-a="feedbackDownload">Als Textdatei herunterladen</button></div>' : '') + '</div>';
}
AKT.feedback = function (b) {
  const technik = b && b.dataset && b.dataset.fehler ? 'Fehlermeldung: ' + b.dataset.fehler + ' (' + location.hash + ')' : ''; // von der Fehlerseite (1.7.0)
  const fenster = offenesFenster(), offen = fenster && (fenster.id === 'hilfeDialog' ? fenster.querySelector('.hrechts h2, .hstart h4') : fenster.querySelector('h3')); // 1.1.1: Feedback auch aus einem offenen Fenster
  // nur die Überschrift, ohne den kleinen Zusatz dahinter
  const kurz = function (el) { if (!el) return ''; const k = el.cloneNode(true); $$('small,.tag,button', k).forEach(function (x) { x.remove(); }); return k.textContent; };
  const titel = ((istUebung() ? 'Übung: ' : '') + kurz($('#main h2')) + (offen ? ' › ' + (fenster.id === 'hilfeDialog' ? 'Hilfe' : 'Fenster') + ' „' + kurz(offen) + '“' : '')).replace(/\s+/g, ' ').trim();
  let bild = null, bildUrl = null, bildArt = 'seite'; const fotoProm = seitenfoto();
  function bildZeigen() {
    const box = $('#fbBildBox'); if (!box) return;
    if (bildUrl) URL.revokeObjectURL(bildUrl); bildUrl = bild ? URL.createObjectURL(bild) : null;
    box.innerHTML = bild ? '<img src="' + bildUrl + '" alt="Bildschirmfoto" class="fbbild"><div class="leiste"><small>' + (bildArt === 'seite' ? 'Bild der aktuellen Seite' : 'Eigenes Bild') + '</small><button type="button" class="btn klein dezent" id="fbBildWeg">Bild entfernen</button></div>' : '<p class="hinweis">Kein Bild angehängt.</p>';
    const w = $('#fbBildWeg'); if (w) w.onclick = function () { bild = null; bildZeigen(); };
  }
  function eigenesBild(b) { if (!b) return; bild = b; bildArt = 'eigen'; bildZeigen(); toast('Bild übernommen', 'ok'); }
  const onOk = async function (dlg, wert) {
    const text = $('#fbText').value.trim(); if (!text) return toast('Kein Text eingegeben, nichts gespeichert.', 'fehler');
    const name = $('#fbName').value.trim(); if (!name) return toast('Bitte deinen Namen eintragen, damit Rückfragen möglich sind. Nichts gespeichert.', 'fehler');
    lsSchreiben('mxflow-fbname', name);
    const mitBild = $('#fbMitBild') ? $('#fbMitBild').checked : false; const b = mitBild ? bild : null;
    const inAblage = wert === 'mail' && b ? await bildInZwischenablage(b) : false;
    const jetzt = new Date();
    const fbNeu = { id: uid(), zeit: jetzt.toISOString(), zeitText: de(iso(jetzt)) + ' ' + zwei(jetzt.getHours()) + ':' + zwei(jetzt.getMinutes()), art: $('#fbArt').value, name: name, version: VERSION_TEXT, browser: browserInfo(), darstellung: darstellungInfo(), text: text, seite: titel, ansicht: location.hash, stand: 'neu', erledigt: false, geaendert: Date.now() };
    const ort = wert === 'eml' && !ordnerHandle ? null : await fbBildSpeichern(fbNeu, b); if (ort) fbNeu.bild = ort; // ohne Programmordner steckt das Bild nur im Outlook-Anhang
    { const b2 = benutzer(), m = benutzerMa(b2); if (b2 && normText(name) === normText(benutzerName(b2))) { fbNeu.benutzerId = b2.id; if (m) fbNeu.maId = m.id; } } // unter anderem Namen geschickt: gehört dem
    D.feedback.push(fbNeu); speichern(); if (/^#\/daten/.test(location.hash)) neuZeichnen();
    let n = null; try { n = await feedbackDateiSchreiben(false, fbNeu); } catch (e) { /* Datei optional */ }
    if (wert === 'eml') { try { await jetztSpeichern(); } catch (e) { /* ignorieren */ } const en = await fbEmlOeffnen(fbNeu, b); emlHinweis(en); }
    else if (wert === 'mail') { try { await jetztSpeichern(); } catch (e) { /* ignorieren */ } fbMailOeffnen(fbNeu, fbBildHinweis(ort, inAblage)); toast('Feedback gespeichert, E-Mail wird geöffnet' + (inAblage ? ' – Bild mit Strg+V einfügen' : ''), 'ok'); }
    else toast('Danke! Feedback gespeichert' + (n ? ' (auch in ' + n + ')' : '') + (ort ? ', Bild: ' + ort : ''), 'ok');
  };
  onOk.werte = ['mail', 'eml'];
  dialog('<h3>Feedback / Fehler melden</h3><p class="hinweis">Seite: <b>' + h(titel || location.hash) + '</b> – wird automatisch mit Datum, Uhrzeit, Browser (' + h(browserInfo()) + ') und Darstellung (' + h(darstellungInfo()) + ') gespeichert.</p>' +
    '<div class="fbadresse">Feedback-Adresse: <b id="fbAdr">' + FB_MAIL + '</b> <button type="button" class="btn klein dezent" id="fbAdrKopieren">Adresse kopieren</button><br><small>Feedback kann auch von jedem anderen Gerät (z. B. Handy) direkt an diese Adresse geschickt werden.</small></div>' +
    feld('Dein Name (für Rückfragen)', '<input id="fbName" value="' + h((benutzer() && !istUebung() ? benutzerName(benutzer()) : '') || lsLesen('mxflow-fbname') || '') + '" placeholder="Vor- und Nachname">') +
    feld('Art', '<select id="fbArt"><option>Fehler</option><option>Verbesserung</option><option>Frage</option><option>Sonstiges</option></select>') +
    feld('Was ist dir aufgefallen?', '<textarea id="fbText" rows="5" placeholder="Was hast du gemacht, was ist passiert, was hättest du erwartet?">' + (technik ? '\n\n' + h(technik) : '') + '</textarea>') +
    '<div class="fbbildbereich"><label class="chk"><input type="checkbox" id="fbMitBild" checked> Bildschirmfoto anhängen</label>' +
    '<div id="fbBildBox"><p class="hinweis">Bild der aktuellen Seite wird erstellt …</p></div>' +
    '<p class="hinweis">Eigenes Bild: mit <b>Windows + Umschalt + S</b> einen Ausschnitt aufnehmen und hier mit <b>Strg + V</b> einfügen – oder <label class="link"><input type="file" id="fbBildDatei" accept="image/*" hidden><u>Bilddatei wählen</u></label>.</p></div>' +
    '<div class="leiste"><button class="btn primaer" value="eml" title="Speichert das Feedback und erstellt einen fertigen Outlook-Entwurf an ' + FB_MAIL + ' – Bildschirmfoto als Anhang">Speichern &amp; Outlook-Mail erstellen</button><button class="btn" value="mail" title="Öffnet das Standard-Mailprogramm. Das Bild liegt in der Zwischenablage und muss mit Strg+V eingefügt werden.">Per E-Mail-Link</button><button class="btn" value="ok">Nur speichern</button><button class="btn dezent" value="abbr">Abbrechen</button></div>' +
    '<p class="hinweis klein">Outlook-Mail: Die Datei (.eml) erscheint im Download-Bereich des Browsers – anklicken, Outlook öffnet die fertige Mail mit Bild im Anhang. E-Mail-Link: Bild ist in der Zwischenablage, in der Mail mit <b>Strg + V</b> einfügen.</p>', onOk, fbDialogEl());
  const dlg = fbDialogEl();
  const kb = $('#fbAdrKopieren'); if (kb) kb.onclick = function () {
    const ok = function () { toast('Adresse kopiert: ' + FB_MAIL, 'ok'); };
    const alt = function () { const r = document.createRange(); r.selectNodeContents($('#fbAdr')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); ok(); } catch (e) { toast('Adresse markiert – mit Strg+C kopieren'); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(FB_MAIL).then(ok, alt); else alt();
  };
  dlg.onpaste = function (e) { const it = Array.from((e.clipboardData || {}).items || []).find(function (i) { return i.type.indexOf('image/') === 0; }); if (it) { e.preventDefault(); eigenesBild(it.getAsFile()); } };
  const fi = $('#fbBildDatei'); if (fi) fi.onchange = function () { if (fi.files[0]) eigenesBild(fi.files[0]); };
  fotoProm.then(function (b) { if (!bild && b) { bild = b; bildArt = 'seite'; } if ($('#fbBildBox')) bildZeigen(); });
  setTimeout(function () { const t = $('#fbName') && !$('#fbName').value ? $('#fbName') : $('#fbText'); if (t) { t.focus(); if (technik && t.id === 'fbText') t.setSelectionRange(0, 0); } }, 50);
};
AKT.feedbackEml = async function (b) {
  const f = finde('feedback', b.dataset.id); if (!f) return;
  const datei = await fbBildLaden(f); const n = await fbEmlOeffnen(f, datei ? new Blob([await datei.arrayBuffer()], { type: 'image/png' }) : null); emlHinweis(n);
};
AKT.feedbackMail = async function (b) {
  const f = finde('feedback', b.dataset.id); if (!f) return;
  const datei = await fbBildLaden(f); const inAblage = datei ? await bildInZwischenablage(new Blob([await datei.arrayBuffer()], { type: 'image/png' })) : false;
  fbMailOeffnen(f, fbBildHinweis(f.bild, inAblage));
};
AKT.feedbackDatei = async function () { try { const n = await feedbackDateiSchreiben(true); toast('Gespeichert in ' + n, 'ok'); } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'fehler'); } };
AKT.ordnerVerbinden = async function () {
  try {
    const dir = await window.showDirectoryPicker({ id: 'mxflow-programm', mode: 'readwrite' }), p = await ordnerPruefen(dir);
    if (p !== 'ok') return p ? AKT.ordnerVerbinden() : undefined;
    if (ordnerHandle && modus === 'datei' && !dateiWegSeit && !VERB.weg && await ordnerHandle.isSameEntry(dir)) return toast('„' + dir.name + '“ ist schon dein Programmordner.');
    const text = await ordnerDaten(dir), vorher = ordnerHandle; let dort = null;
    if (text.trim()) {
      try { dort = JSON.parse(text); } catch (e) { return toast('Die Datendatei im Ordner „' + dir.name + '“ ist beschädigt. Es wurde nichts geändert.', 'fehler'); }
      const n = (dort.kunden || []).filter(function (k) { return !k.geloescht; }).length, lokal = modus === 'lokal' && alle('kunden').length > 0;
      const w = await nachfragen('<h3>Zu den Daten in diesem Ordner wechseln?</h3><p>Im Ordner <b>„' + h(dir.name) + '“</b> gibt es schon Daten: ' + mehrzahl(n, 'Kunde', 'Kunden') + ((dort.meta || {}).gespeichert ? ', zuletzt gespeichert am ' + h(datumZeit(dort.meta.gespeichert)) : '') + '.</p><p>' +
        (lokal ? 'Dein jetziger Stand aus dem Browser wird dort vorher als Sicherung abgelegt. Du findest ihn danach unter Einstellungen, „Sicherungen“.' : 'Deine jetzigen Daten bleiben an ihrem bisherigen Ort erhalten.') + '</p>' + dlgLeiste('Wechseln'));
      if (w !== 'ok') return;
      await jetztSpeichern();
      if (lokal) { const stand = JSON.stringify(D); ordnerHandle = dir; if (!(await sicherungAnlegen(stand, 'vor-wiederherstellen'))) { ordnerHandle = vorher; return toast('Abgebrochen: Der jetzige Stand konnte nicht gesichert werden. Nichts wurde verändert.', 'fehler'); } }
    }
    if (!dort && istUebung() && !CFG('UEBUNG')) return toast('Hier sind gerade Übungsdaten geöffnet. Bitte MX Check neu laden (F5) und den Ordner dann im Startfenster wählen.', 'fehler');
    await ordnerMerken(dir); const dd = await unterordner('daten'); await unterordner('feedback'); await esAusOrdner();
    if (dort) return await dateiLaden(await datendateiImOrdner(dd));
    await jetztSpeichern(); const neu = await dateiSchreiben(dd, DATEINAME, JSON.stringify(D)); fileHandle = neu; modus = 'datei'; await kvSet(HANDLE_KEY, neu); await jetztSpeichern(); offenStarten(); neuZeichnen();
    toast('Daten in „' + dir.name + '/daten“ übernommen. Ab jetzt wird dort gespeichert.', 'ok');
  } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'fehler'); }
};
AKT.feedbackDownload = function () { download(new Blob(['\ufeff' + feedbackText()], { type: 'text/plain' }), 'MX-Check-Feedback_' + heute() + '.txt'); };

// ---------- Projektreport ----------
// Fortschritt beim Lesen (FMZ-6000-Reports haben oft mehrere hundert Seiten)
function lesenFenster(name, text, prozent) {
  let el = $('#lesenFenster');
  if (text == null) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'lesenFenster'; el.className = 'updfenster'; el.innerHTML = '<div class="updbox"><h3>Projektreport wird gelesen …</h3><p class="hinweis"></p><div class="balken breit"><i></i></div><p class="updtext"></p></div>'; ($('#dialog[open]') || document.body).appendChild(el); }
  $('.hinweis', el).textContent = name || ''; $('.updtext', el).textContent = text; $('.balken i', el).style.width = (prozent || 0) + '%';
}
async function pdfSeiten(file) {
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; const pages = []; let defekt = 0, gedreht = 0; const kaputt = [];
  for (let i = 1; i <= doc.numPages; i++) {
    if (i === 1 || i % 10 === 0 || i === doc.numPages) { lesenFenster(file.name, 'Seite ' + i + ' von ' + doc.numPages, Math.round(i / doc.numPages * 100)); await new Promise(function (r) { setTimeout(r, 0); }); }
    // einzelne beschädigte Seiten (kommt bei Schaltplan-Seiten am Ende vor) überspringen statt den ganzen Import abzubrechen
    try { const items = (await (await doc.getPage(i)).getTextContent()).items; pages.push(MXReport.itemsToLines(items)); if (MXReport.seiteGedreht(items)) gedreht++; } catch (e) { pages.push([]); defekt++; kaputt.push(i); }
  }
  pages.defekt = defekt; pages.kaputt = kaputt; pages.gedreht = gedreht;
  return pages;
}
// Kaputte Seiten nur hinter den Schaltplänen (FMZ-6000-Reports enden damit) → kein Melder fehlt, nur milder Hinweis (1.3.1)
function nurSchaltplanAmEnde(pages) {
  const k = pages.kaputt || []; if (!k.length) return false;
  const erste = Math.min.apply(null, k); if (erste <= 1 || k.length !== pages.length - erste + 1) return false; // nur ein zusammenhängender Block bis zur letzten Seite
  const vorher = pages[erste - 2] || []; return vorher.some(function (l) { return /^Schaltplan\b/.test(String(l.text || '').trim()); });
}
// Der genaue Klickweg steht in der Hilfe, darum bekommt die Meldung dort, wo sie erscheint, einen Knopf „Anleitung öffnen“
function reportFehler(text) { const e = new Error(text); e.hilfe = 'report'; return e; }
async function reportLesen(file) {
  let res, gedruckt = false;
  try { const pages = await pdfSeiten(file); res = MXReport.parseReport(pages); gedruckt = MXReport.istGedruckt(pages); if (pages.defekt) { if (nurSchaltplanAmEnde(pages)) res.hinweis = pages.defekt + ' beschädigte Schaltplan-Seite(n) am Ende des PDFs übersprungen – Melderdaten vollständig.'; else res.warnungen.push(pages.defekt + ' Seite(n) des PDFs ließen sich nicht lesen und wurden übersprungen.'); } }
  finally { lesenFenster(); }
  if (!res.loopMelder.length && gedruckt) throw reportFehler('Dieser Report wurde offenbar über einen PDF-Drucker erzeugt. MX Check kann ihn nicht lesen. Bitte den Report direkt in der Software der Zentrale als PDF speichern.');
  if (!res.loopMelder.length && !res.grenzwertLinien.length) throw reportFehler('Im PDF wurden keine Melder gefunden. Ist es eine Projektdokumentation einer FMZ 5000 oder FMZ 6000?' + (res.typ === '5000' && res.warnungen.length ? ' ' + res.warnungen.join(' ') : ''));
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
    if (z.zeilenWeg && z.zeilenWeg[r.id]) r.dazuT = Date.now(); // war entfernt, der Report bringt sie zurück
    if (o) ['einbau', 'einbauT', 'tausche', 'feldT', 'dazuT', 'ebene', 'bemerkung', 'relais', 'stgrp', 'typ', 'ort'].forEach(function (k) { if (o[k] !== '' && o[k] != null && !(k === 'ort' && /^\d+\s+\d+$/.test(String(o[k]).trim()))) r[k] = o[k]; });
    return r;
  });
  z.melder = neu.concat(z.melder.filter(function (r) { return r.art === 'manuell'; }));
}
function reportAnwenden(z, res, file) {
  const st = stempelMerken(z);
  z.report = { typ: res.typ || '5000', loopMelder: res.loopMelder, grenzwertLinien: res.grenzwertLinien, steuerLinien: res.steuerLinien, aktoren: res.aktoren, relais: res.relais, gruppenTexte: res.gruppenTexte, projekt: res.projekt };
  z.gwListe = res.grenzwertLinien; z.reportName = file.name; z.reportDatum = heute();
  if (!z.name && res.projekt.anlage) z.name = res.projekt.anlage;
  if (!z.zentrale) z.zentrale = res.typ === '6000' ? 'FMZ 6000' : 'FMZ 5000'; // von Hand gewählter Typ bleibt
  if (!z.installationsort) z.installationsort = [res.projekt.strasse, res.projekt.ort].filter(Boolean).join(', ');
  melderNeuAufbauen(z); st(); feldStempel(z, ['report', 'aufbau']); touch(z);
  toast((res.typ === '6000' ? 'FMZ 6000: ' : '') + res.loopMelder.length + ' Loop-Melder, ' + res.grenzwertLinien.length + ' Grenzwertlinien, ' + (res.steuerLinien.length + res.aktoren.length) + ' Steuergruppen/Aktoren übernommen.' + (res.hinweis ? ' ' + res.hinweis : ''), 'ok');
  setTimeout(async function () {
    if ($('#dialog').open) return; if (res.warnungen && res.warnungen.length) await reportWarnungen(res.warnungen, file);
    await loeschFrage(z.id);
  }, 50);
}
// Was der Report-Import nicht lesen konnte, muss sichtbar sein – sonst fehlen Melder unbemerkt in der Prüfliste (1.2.5)
function reportWarnungen(w, file) {
  return nachfragen('<h3>Hinweis zum Report-Import</h3><p class="hinweis">' + h(file && file.name || '') + '</p>' +
    w.map(function (x) { return '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> ' + h(x) + '</div>'; }).join('') +
    '<p class="hinweis">Bitte die Melderliste mit dem Report vergleichen und fehlende Melder mit „+ Zeile“ ergänzen. Gern den Report per Feedback schicken, damit der Import verbessert werden kann.</p>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Verstanden</button></div>');
}
function tpVergeben(tp, ausser) { tp = tpNorm(tp); return tp && alle('anlagen').find(function (z) { return z.id !== ausser && tpNorm(z.tp) === tp; }); }

// ---------- Dialoge ----------
// Feedback-Fenster liegt in einem eigenen <dialog>, damit es auch über einem offenen Fenster aufgeht (1.1.1).
// Die Start-HTML bleibt bei Updates unverändert, deshalb wird das Element hier bei Bedarf angelegt.
function fbDialogEl() { let d = $('#fbDialog'); if (!d) { d = document.createElement('dialog'); d.id = 'fbDialog'; document.body.appendChild(d); } return d; }
// Solange ein Fenster offen ist, ist der Feedback-Knopf im Kopf gesperrt – darum ein eigener Knopf im Fenster
// (1.6.0: dezent, unten rechts neben den Knöpfen; vorher stand er oben, sah aus wie „Löschen“ und bekam den Fokus).
const DLG_FB = '<button type="button" class="btn klein dezent dlgfb" data-a="feedback" title="Fehler melden oder Verbesserung vorschlagen (mit Bild dieses Fensters)">Feedback</button>';
function dialog(html, onOk, el) {
  const dlg = el || $('#dialog'); dlg.innerHTML = '<form method="dialog">' + html + '</form>'; if (!el) dlgFeedback(dlg);
  dlg.oncancel = null; dlg.onsubmit = onOk && onOk.pruefen ? function (e) { dlgPruefen(dlg, e, onOk); } : null; dlg.ergebnis = null;
  dlg.onclose = function () { const w = dlg.returnValue; if (w === 'ok' || (onOk && onOk.werte && onOk.werte.indexOf(w) >= 0)) Promise.resolve(onOk(dlg, w, dlg.ergebnis)).catch(function (e) { console.error(e); toast(e.message, 'fehler'); }); };
  dlg.returnValue = ''; dlg.showModal();
  dlgFokus(dlg);
}
// onOk.pruefen (1.8.0) läuft vor dem Schließen, bei „ok“ und bei den Knöpfen in onOk.geprueft. Scheitert es, bleibt das Fenster mit allen Eingaben offen und zeigt den Grund.
async function dlgPruefen(dlg, e, onOk) {
  const w = e.submitter ? e.submitter.value : ''; if (w !== 'ok' && (onOk.geprueft || []).indexOf(w) < 0) return;
  e.preventDefault(); if (dlg.dataset.prueft) return;
  const form = dlg.firstChild, noch = function () { return dlg.open && dlg.firstChild === form; }, alt = $('.dlgfehler', dlg); if (alt) alt.remove();
  dlg.dataset.prueft = '1';
  try { const x = await onOk.pruefen(dlg); if (noch()) { dlg.ergebnis = x; dlg.close(w); } } catch (err) {
    console.error(err); if (!noch()) return;
    const box = document.createElement('div'); box.className = 'hinweisbox dringend dlgfehler'; box.setAttribute('role', 'alert');
    box.innerHTML = '<b>' + h(onOk.fehlertitel || 'Das hat nicht geklappt') + '</b><p>' + h(err.message) + '</p>' + (err.hilfe ? '<button type="button" class="btn klein" data-a="hilfe" data-id="' + err.hilfe + '">Anleitung öffnen</button>' : '');
    const l = $$('.leiste', dlg).pop(); l.parentNode.insertBefore(box, l); l.scrollIntoView({ block: 'nearest' });
  } finally { delete dlg.dataset.prueft; }
}
// übliche Knopfzeile eines Fensters: Hauptaktion + Abbrechen
function dlgLeiste(text) { return '<div class="leiste"><button class="btn primaer" value="ok">' + text + '</button><button class="btn dezent" value="abbr">Abbrechen</button></div>'; }
function dlgFeedback(dlg) {
  if (!D) return; // im Startfenster gibt es noch keine Daten, in denen Feedback liegen könnte
  let l = $$('.leiste', dlg).pop();
  if (!l || !l.querySelector('button[value]')) { l = document.createElement('div'); l.className = 'dlgfuss'; dlg.firstChild.appendChild(l); }
  l.insertAdjacentHTML('beforeend', DLG_FB);
}
// 1.6.0: Fokus beim Öffnen = erstes Eingabefeld, sonst die Hauptaktion (Enter löst sie aus); beim Löschen „Abbrechen“
function dlgFokus(dlg) {
  const f = dlg.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([hidden]),textarea') ||
    (dlg.querySelector('.btn.loeschen') && dlg.querySelector('button[value="abbr"]')) || dlg.querySelector('.btn.primaer') || dlg.querySelector('button[value]');
  if (f) f.focus({ preventScroll: true }); dlg.scrollTop = 0; // 1.6.2: hohe Fenster beginnen oben, auch wenn der Hauptknopf unten den Fokus hat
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
  return (mitKunde ? feld('Kundenname', '<input id="dKName">') + '<div class="raster2">' + feld('Straße', '<input id="dKStr">') + feld('PLZ', '<input id="dKPlz">') + feld('Ort', '<input id="dKOrt">') + '</div>' + feld('Prüfungen im Jahr', turnusWahl('', '', 'id="dKTurnus"')) + '<h4>Erste Brandmeldezentrale (optional)</h4>' : '') +
    feld('Technischer Platz', '<input id="dTP" placeholder="6-012345-678-90">') +
    rollenFelder(rolleVorschlag(kid).art, rolleVorschlag(kid).nr, '') +
    feld('Bezeichnung', '<input id="dName" placeholder="z. B. Gaslöschung, Halle 3">') +
    feld('Projektreport (PDF) für den Aufbau – optional (FMZ 5000 oder FMZ 6000)', '<span class="mitfrage"><input type="file" id="dPdf" accept=".pdf">' + frage('report') + '</span>') +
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
  const pj = pruefjahr(z, jahr); const quartale = {}, kopf = kopfFuerExport(D, z, pj, jahr);
  [1, 2, 3, 4].forEach(function (q) { const g = geprueftFuer(D, z, pj, jahr, q); quartale[q] = Object.assign({}, kopf[q] || {}, { geprueft: g.text, geprueftKurz: g.kurz }); });
  const zeilen = z.melder.map(function (r) {
    const hk = pj.haken[r.id] || {};
    const bem = [pj.bem[r.id] || r.bemerkung || '', nmText(pj, r.id)].filter(Boolean).join(' · ');
    return Object.assign({}, r, { q: hk, bemerkung: bem });
  });
  return { info: { objekt: z.objekt || kundeName(z.kundeId), tp: tpTeile(z.tp), tpText: z.tp, installationsort: z.installationsort, zentrale: z.zentrale, fuss: [String(kundeName(z.kundeId) || '').slice(0, 90), zKuerzel(z), 'Melderprüfliste ' + jahr].filter(Boolean).join(' · ') }, quartale: quartale, zeilen: zeilen };
}
function stundenDaten(auftraege, titel) {
  const a0 = auftraege[0] || {}, wo = function (z) { return !z.id ? '' : Array.from(new Set([zKuerzel(z), z.name].filter(Boolean))).join(' · '); }; // „UZ1 · Rollenlager“
  const pos = auftraege.map(function (a) { const z = finde('anlagen', a.zentraleId) || {}; return { id: a.id, zentrale: istHauptauftrag(a) ? (wo(z) || aufArt(a) || '') : (a.art || '') + (wo(z) ? ' – ' + wo(z) : ''), anlage: z.installationsort || z.objekt || '', anlagennummer: z.tp || '', auftragsnummer: a.auftragsnummer || '', vorgabe: a.richtzeit }; });
  const zeiten = []; auftraege.forEach(function (a) { a.zeiten.forEach(function (z) { zeiten.push(Object.assign({}, z, { positionId: a.id })); }); });
  const maIds = []; zeiten.forEach(function (z) { if (maIds.indexOf(z.mitarbeiterId) < 0) maIds.push(z.mitarbeiterId); });
  // auch gelöschte Mitarbeiter, sonst fehlten ihre Stunden in den Summen
  const mas = D.mitarbeiter.filter(function (m) { return maIds.indexOf(m.id) >= 0; }).map(function (m) { return { id: m.id, name: m.name || 'Unbekannt' }; });
  maIds.forEach(function (id) { if (!mas.some(function (m) { return m.id === id; })) mas.push({ id: id, name: 'Unbekannt' }); });
  const beginn = auftraege.map(function (a) { return a.beginn; }).filter(Boolean).sort()[0] || '';
  const ende = auftraege.map(function (a) { return a.ende || a.beginn; }).filter(Boolean).sort().slice(-1)[0] || beginn;
  const tage = arbeitstage(beginn, ende); zeiten.forEach(function (z) { if (tage.indexOf(z.datum) < 0) tage.push(z.datum); }); tage.sort();
  return { objekt: kundeName(a0.kundeId), art: titel || aufArt(a0), beginn: beginn, ende: ende, positionen: pos, mitarbeiter: mas, zeiten: zeiten, tage: tage };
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
  for (const z of pruefungZentralen(p)) { // 1.5.0: mit eigenem Stand die eingefrorenen Zentralen
    const pfad = basisPfad.concat([ordnerName(z.tp, 'Ohne TP ' + ordnerName(zKuerzel(z), '')), '01_Melderprüfliste']);
    (await amxDateien(z)).forEach(function (x) { files.push({ pfad: pfad, name: x.name, blob: x.blob }); }); // 1.10.0: Betriebsbuch je AMX
    if (!z.melder.length) { ohne.push(zKuerzel(z)); continue; }
    const d = prueflistenDaten(z, jahr); const n = prueflistenName(z, jahr);
    files.push({ pfad: pfad, name: n + '.xlsx', blob: await MXExport.prueflisteXlsx(d.info, d.quartale, d.zeilen) });
    files.push({ pfad: pfad, name: n + '.pdf', blob: MXExport.prueflistePdf(d.info, d.quartale, d.zeilen) });
  }
  // 1.9.0: Akku-Blatt einmal je Kunde, neben den Ordnern der Zentralen
  const akku = akkuBlattDaten(p.kundeId, p), an = 'Akku-Blatt_' + jahr;
  if (akku.da) { files.push({ pfad: basisPfad, name: an + '.xlsx', blob: await MXExport.akkuBlattXlsx(akku) }); files.push({ pfad: basisPfad, name: an + '.pdf', blob: MXExport.akkuBlattPdf(akku) }); }
  return { basis: dateiname(kundeName(p.kundeId) + '_' + prArt(p) + '_Q' + p.quartal + '_' + jahr), files: files, ohneMelder: ohne };
}
async function stundenPruefungBlob(p) {
  const au = auftraegeDerPruefung(p).alle; if (!au.length) return null;
  return { name: dateiname('Stundenberechnung_' + kundeName(p.kundeId) + '_' + prArt(p) + '_Q' + p.quartal + '_' + p.jahr) + '.xlsx', blob: await MXExport.stundenXlsx(stundenDaten(au, pruefungKurz(p))) };
}

// ---------- Benutzer: Wer arbeitet an diesem PC? (1.4.0) ----------
// Optional und ohne Passwort: der Name dient nur dazu, Exporte zuzuordnen (im Dateinamen steht das Kürzel).
// Bewusst KEIN „zuletzt geändert von“ an den Daten.
const NAME_ZWECK = 'Damit Exporte eindeutig zugeordnet werden können und der Datenaustausch sauber läuft.';
const DISCLAIMER = 'MX Check speichert alle Daten nur lokal. Trotz täglicher Sicherung gibt es keine Garantie gegen Datenverlust. Bitte exportiere deine Daten regelmäßig und bewahre sie an einem sicheren Ort auf.';
// passender Eintrag der Mitarbeiterliste (über die ID, sonst über den Namen – IDs können je Datendatei verschieden sein)
function benutzerMa(b) {
  if (!b || !D) return null;
  let m = b.maId ? finde('mitarbeiter', b.maId) : null; if (m && m.zusammengefuehrtMit) m = finde('mitarbeiter', m.zusammengefuehrtMit);
  if (m && !m.geloescht) return m;
  const k = normText(maNameAus(b));
  return alle('mitarbeiter').find(function (x) { return normText(x.name) === k; }) || null;
}
function benutzerName(b) { const m = benutzerMa(b); return m ? m.name : maNameAus(b); }
function benutzerKuerzel(b) { if (!b) return ''; const m = benutzerMa(b); return m ? maKuerzel(m) : (String(b.kuerzel || '').trim() || maInitialen(b)); }
function kopfBenutzer() {
  const k = $('#benutzerKnopf'); if (!k) return; const b = benutzer();
  k.innerHTML = ICONS.person + '<span>' + h(b ? benutzerName(b) : 'Wer bist du?') + '</span>';
  k.title = b ? 'Angemeldet als ' + benutzerName(b) + ' (Kürzel ' + benutzerKuerzel(b) + ') – klicken, um den Benutzer zu wechseln' : 'Noch kein Name gewählt – klicken';
  k.classList.toggle('ohne', !b); k.hidden = !D;
}
// Auswahl: bekannte Benutzer dieses Programmordners, Mitarbeiterliste, eintippen (mitOhne: zusätzlich „ohne Namen“)
function namensWahlHtml(mitBekannten, mitOhne) {
  const b = benutzer(); const bek = mitBekannten ? ES.benutzer.slice().sort(function (x, y) { return benutzerName(x).localeCompare(benutzerName(y), 'de'); }) : [];
  const bekMa = bek.map(function (x) { const m = benutzerMa(x); return m && m.id; });
  const mas = D ? aktiveMA().filter(function (m) { return bekMa.indexOf(m.id) < 0; }) : [];
  const opt = function (v, t, an) { return '<option value="' + h(v) + '"' + (an ? ' selected' : '') + '>' + h(t) + '</option>'; };
  return feld('Name', '<select id="nwMa"><option value="">– bitte wählen –</option>' +
    (bek.length ? '<optgroup label="Hier schon angemeldet">' + bek.map(function (x) { return opt('b:' + x.id, benutzerName(x) + ' (' + benutzerKuerzel(x) + ')', b && b.id === x.id); }).join('') + '</optgroup>' : '') +
    (mas.length ? '<optgroup label="Mitarbeiterliste">' + mas.map(function (m) { return opt(m.id, m.name); }).join('') + '</optgroup>' : '') +
    '<optgroup label="Sonstiges">' + opt('__neu', 'Name nicht in der Liste – eintippen …') + (mitOhne ? opt('__ohne', '– ohne Namen arbeiten –', !b) : '') + '</optgroup></select>') +
    '<div id="nwNeu" hidden><div class="rasterklein">' + feld('Vorname', '<input id="nwV">') + feld('Nachname', '<input id="nwN">') + feld('Kürzel', '<input id="nwK" placeholder="z. B. SM" style="width:90px">') + '</div>' +
    (D ? '<label class="chk blockchk"><input type="checkbox" id="nwAufnehmen" checked> Auch in die Mitarbeiterliste aufnehmen</label>' : '') + '</div>';
}
document.addEventListener('change', function (e) {
  if (!e.target || e.target.id !== 'nwMa') return; const n = $('#nwNeu'); if (!n) return;
  n.hidden = e.target.value !== '__neu'; if (!n.hidden) $('#nwV').focus();
});
document.addEventListener('input', function (e) { // Kürzel-Vorschlag aus den Initialen
  if (!e.target || (e.target.id !== 'nwV' && e.target.id !== 'nwN')) return; const k = $('#nwK'); if (k) k.placeholder = maInitialen({ vorname: $('#nwV').value, nachname: $('#nwN').value }) || 'z. B. SM';
});
// Ergebnis der Auswahl: null (nichts gewählt), {ohne}, {benutzerId}, {maId} oder {vorname, nachname, kuerzel, aufnehmen}
function namensWahlLesen() {
  const v = ($('#nwMa') || {}).value; if (!v) return null;
  if (v === '__ohne') return { ohne: true };
  if (v.indexOf('b:') === 0) return { benutzerId: v.slice(2) };
  if (v !== '__neu') return { maId: v };
  const vn = $('#nwV').value.trim(), nn = $('#nwN').value.trim(); if (!vn && !nn) return null;
  return { vorname: vn, nachname: nn, kuerzel: $('#nwK').value.trim(), aufnehmen: $('#nwAufnehmen') ? $('#nwAufnehmen').checked : false };
}
function benutzerSetzen(w) {
  if (!w) return null;
  ES.aktuellVon = geraet(); // 1.8.0: an welchem PC der Name gewählt wurde
  if (w.ohne) { ES.aktuell = ''; ES.spaeter = true; esSpeichern(); designAnwenden(); kopfBenutzer(); benutzerGewechselt(); return null; }
  let b = w.benutzerId ? ES.benutzer.find(function (x) { return x.id === w.benutzerId; }) : null;
  if (!b) {
    let maId = w.maId || '';
    if (!maId && w.aufnehmen && D) {
      const key = normText(maNameAus(w));
      let m = alle('mitarbeiter').find(function (x) { return normText(x.name) === key; });
      if (!m) { const ali = maAlias(key); if (ali) { m = finde('mitarbeiter', ali.zusammengefuehrtMit); if (m && m.geloescht) m = null; } } // 1.5.1: zusammengeführter Name
      if (!m) { m = { id: uid(), vorname: w.vorname, nachname: w.nachname, kuerzel: w.kuerzel || '', aktiv: true, geaendert: Date.now() }; m.name = maNameAus(m); D.mitarbeiter.push(m); speichern(); }
      maId = m.id;
    }
    const m = maId ? finde('mitarbeiter', maId) : null;
    const dt = m ? { maId: m.id, vorname: m.vorname || '', nachname: m.nachname || '', kuerzel: m.kuerzel || '' } : { maId: '', vorname: w.vorname || '', nachname: w.nachname || '', kuerzel: w.kuerzel || '' };
    const key = normText(maNameAus(dt));
    b = ES.benutzer.find(function (x) { return (dt.maId && x.maId === dt.maId) || normText(maNameAus(x)) === key; });
    // neuer Benutzer übernimmt die bisherige Darstellung dieses PCs
    if (!b) { b = { id: uid(), design: ES.gast.design, exportHinweis: ES.gast.exportHinweis, bereiche: kopie(ES.gast.bereiche) }; ES.benutzer.push(b); }
    Object.assign(b, dt); b.geaendert = Date.now();
  }
  ES.aktuell = b.id; ES.spaeter = false; esSpeichern(); designAnwenden(); kopfBenutzer();
  benutzerGewechselt();
  return b;
}
// Seiten, die von Benutzer-Einstellungen abhängen (Einstellungen, gemerkte Klapptexte), gleich neu zeigen
function benutzerGewechselt() { if (D && /^#\/(menu|daten|einstellungen|kunde|pruefung|pruefliste|stunden)/.test(location.hash || '#/menu')) neuZeichnen(); offenBlick(); }
// Erstes Öffnen (auch nach dem Update auf 1.4.0): Name + Hinweis zur Datensicherung, danach „Was ist neu“
function hinweisVerstanden() { const b = benutzer(); return b ? !!b.hinweisVerstanden : !!ES.verstandenOhneName; }
function nachDemStart(vorherV) {
  if (esEntdoppeln(ES)) esSpeichern(); // erst jetzt ist die Mitarbeiterliste bekannt
  kopfBenutzer();
  const weiter = function () { setTimeout(function () { wasIstNeu(vorherV); }, 30); };
  if ((benutzer() || ES.spaeter) && hinweisVerstanden()) return weiter();
  ersterStartDialog(weiter);
}
function ersterStartDialog(danach) {
  const b = benutzer();
  const onOk = function (dlg, wert) {
    const jetzt = new Date().toISOString();
    if (wert === 'spaeter') { ES.spaeter = true; ES.verstandenOhneName = jetzt; esSpeichern(); }
    else { const nb = b ? benutzer() : benutzerSetzen(namensWahlLesen()); if (nb) { nb.hinweisVerstanden = jetzt; nb.geaendert = Date.now(); } else { ES.spaeter = true; ES.verstandenOhneName = jetzt; } esSpeichern(); kopfBenutzer(); }
    if (danach) danach();
  };
  onOk.werte = ['spaeter'];
  dialog('<h3>Willkommen bei MX Check</h3>' +
    (b ? '<p>Angemeldet als <b>' + h(benutzerName(b)) + '</b>.</p>' :
      '<h4>Wer arbeitet an diesem PC?</h4><p class="hinweis">' + NAME_ZWECK + ' Im Dateinamen eines Exports steht nur dein Kürzel. Die Angabe ist optional und lässt sich jederzeit oben rechts ändern.</p>' + namensWahlHtml(true, false)) +
    '<h4>Wichtiger Hinweis zu deinen Daten</h4><div class="hinweisbox">' + DISCLAIMER + '</div>' +
    '<label class="chk blockchk verstanden"><input type="checkbox" id="esVerstanden"> <b>Verstanden</b></label>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Weiter</button>' + (b ? '' : '<button class="btn dezent" value="spaeter">Name später angeben</button>') + '</div>', onOk);
  const dlg = $('#dialog');
  dlg.oncancel = function (e) { e.preventDefault(); }; // nur mit „Verstanden“ schließen
  dlg.onsubmit = function (e) {
    const wert = e.submitter ? e.submitter.value : 'ok';
    if (!$('#esVerstanden').checked) { e.preventDefault(); $('.verstanden').classList.add('fehlt'); meldung.haken = toast('Bitte den Hinweis mit „Verstanden“ bestätigen.', 'fehler'); return; }
    if (wert === 'ok' && !b && !namensWahlLesen()) { e.preventDefault(); meldung.name = toast('Bitte einen Namen wählen oder „Name später angeben“.', 'fehler'); return; }
    erledigt('haken'); erledigt('name');
  };
  // Ist das Fehlende nachgeholt, verschwindet die rote Meldung von selbst
  const meldung = {}, erledigt = function (k) { if (meldung[k]) meldung[k].schliessen(); delete meldung[k]; };
  dlg.firstChild.oninput = dlg.firstChild.onchange = function () {
    if ($('#esVerstanden').checked) { erledigt('haken'); $('.verstanden').classList.remove('fehlt'); }
    if (!b && namensWahlLesen()) erledigt('name');
  };
}
function benutzerWechselnDialog() {
  const b = benutzer();
  dialog('<h3>Benutzer wechseln</h3><p class="hinweis">Jeder Benutzer hat eigene Einstellungen (Darstellung, Export-Erinnerung). Es gibt kein Passwort: der Name dient nur dazu, Exporte zuzuordnen.</p>' +
    (b ? '<p>Zurzeit angemeldet: <b>' + h(benutzerName(b)) + '</b> (' + h(benutzerKuerzel(b)) + ')</p>' : '<p>Zurzeit ohne Namen.</p>') + namensWahlHtml(true, true) +
    dlgLeiste('Übernehmen'), function () {
    const w = namensWahlLesen(); if (!w) return;
    const nb = benutzerSetzen(w); toast(nb ? 'Angemeldet als ' + benutzerName(nb) : 'Ohne Namen angemeldet', 'ok');
    if (nb && !hinweisVerstanden()) setTimeout(function () { ersterStartDialog(); }, 30);
  });
}
// Kürzel für Dateinamen (leer ohne Benutzer)
function exportKuerzel() { const b = benutzer(); return b ? dateiname(benutzerKuerzel(b)) : ''; }
