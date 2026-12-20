/* MX Check – Versionen: Was ist neu, Versionsverlauf, Online-Update-Prüfung, Update einspielen */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Versionen: Was ist neu, Versionsverlauf, Update ----------
const CHANGELOG = Array.isArray(CFG('CHANGELOG')) ? CFG('CHANGELOG') : [];
const GEPLANT = Array.isArray(CFG('GEPLANT')) ? CFG('GEPLANT') : [];
const NEU_KEY = 'mxflow-zuletzt-gesehen' + PROFIL;
function versionNr(v) { return String(v || '').replace(/^\D+/, '').trim(); }
// neuer = weiter oben im Changelog (funktioniert auch, wenn die Nummer später neu beginnt); sonst Zahlenvergleich
function versionVergleich(a, b) {
  a = versionNr(a); b = versionNr(b); if (a === b) return 0;
  const ia = CHANGELOG.findIndex(function (c) { return c.version === a; }), ib = CHANGELOG.findIndex(function (c) { return c.version === b; });
  if (ia >= 0 && ib >= 0) return ia < ib ? 1 : -1;
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1; }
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
  const neu = CHANGELOG.filter(function (c) { return versionVergleich(c.version, vorher) > 0 && versionVergleich(c.version, VERSION) <= 0; });
  if (!neu.length) return;
  dialog('<h3>Was ist neu in ' + VERSION_TEXT + '?</h3><div class="clbox">' + changelogHtml(neu) + '</div><p class="hinweis">Alle Änderungen und was als Nächstes geplant ist: unter „Einstellungen“ (Zahnrad oben rechts) → Programm.</p><div class="leiste"><button class="btn primaer" value="abbr">Alles klar</button></div>', function () {});
}
function versionsKarte() {
  return '<div class="karte"><h3>Versionsverlauf <small>' + VERSION_TEXT + '</small></h3>' +
    '<h4>Geplant</h4>' + geplantHtml() + '<p class="hinweis">Nur die nächsten Schritte, ohne Gewähr.</p>' +
    '<details><summary>Alle Änderungen anzeigen (' + CHANGELOG.length + ' Versionen)</summary><div class="clbox">' + changelogHtml(CHANGELOG) + '</div></details>' +
    updateKarteHtml() +
    '<h4>Update einspielen</h4><p>Neue Version als Zip-Datei (z. B. <i>MX-Check_v1.1.0.zip</i>) auswählen. Ersetzt werden nur die Programmdateien. Daten, Feedback, mitarbeiter.js und die Startdatei bleiben, das bisherige Programm wird vorher in „daten/sicherungen“ gesichert.</p>' +
    (ordnerHandle ? '<div class="leiste"><label class="btn">Update einspielen …<input type="file" accept=".zip" hidden data-updatezip></label></div>' : '<p class="warn">Dafür zuerst unter „<a href="#/daten">Daten</a>“ → Programmordner den Programmordner wählen.</p>') + '</div>';
}

// ---------- Online-Update-Prüfung (GitHub, öffentliches Repo SaschOr/mx-check) ----------
// Beim Start (nur mit Internet) wird die neueste Version abgefragt. Ohne Internet passiert nichts.
const UPDATE_API = 'https://api.github.com/repos/SaschOr/mx-check/releases/latest';
const UPDATE_SEITE = 'https://github.com/SaschOr/mx-check/releases/latest';
const UPD_KEY = 'mxcheck-update-ausgeblendet' + PROFIL;
let updateInfo = null; // {version, url, zip, notizen, datum} oder {fehler}
async function updatePruefen(manuell) {
  if (!window.fetch || (location.protocol !== 'file:' && location.protocol !== 'https:' && location.protocol !== 'http:')) return null;
  try {
    const ctl = window.AbortController ? new AbortController() : null; const t = ctl ? setTimeout(function () { ctl.abort(); }, 8000) : null;
    const r = await fetch(UPDATE_API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', signal: ctl ? ctl.signal : undefined });
    if (t) clearTimeout(t);
    if (!r.ok) throw new Error('GitHub antwortet mit ' + r.status);
    const j = await r.json(); const v = versionNr(j.tag_name || j.name || '');
    if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error('Unbekannte Versionsangabe');
    const zip = (j.assets || []).find(function (a) { return /\.zip$/i.test(a.name); });
    updateInfo = { version: v, url: j.html_url || UPDATE_SEITE, zip: zip ? zip.browser_download_url : '', zipName: zip ? zip.name : '', notizen: j.body || '', datum: j.published_at || '' };
  } catch (e) { updateInfo = { fehler: e.name === 'AbortError' ? 'Zeitüberschreitung' : (e.message || 'keine Verbindung') }; }
  updateInfo.geprueft = new Date();
  updateBandZeigen(manuell);
  if (D && /^#\/(daten|einstellungen)/.test(location.hash)) neuZeichnen();
  return updateInfo;
}
function updateNeuer() { return !!(updateInfo && updateInfo.version && versionVergleich(updateInfo.version, VERSION) > 0); }
function updateBandZeigen(manuell) {
  let band = document.getElementById('updateBand');
  let weg = null; try { weg = localStorage.getItem(UPD_KEY); } catch (e) { /* egal */ }
  if (!updateNeuer() || (!manuell && weg === updateInfo.version)) { if (band) band.remove(); return; }
  if (!band) band = bandAnlegen('updateBand');
  band.innerHTML = '<b>' + NAME + ' ' + h(updateInfo.version) + ' ist da</b> <span>(hier läuft ' + h(VERSION) + ')</span>' +
    (updateInfo.zip ? '<a class="btn klein primaer" href="' + h(updateInfo.zip) + '" target="_blank" rel="noopener">Herunterladen</a>' : '') +
    '<a class="btn klein" href="' + h(updateInfo.url) + '" target="_blank" rel="noopener">Was ist neu?</a>' +
    // 1.3.0: Zip direkt aus dem Band einspielen (vorher nur über Einstellungen)
    '<label class="btn klein" id="updateBandZip" title="Heruntergeladene Zip-Datei wählen – ersetzt nur die Programmdateien, Daten bleiben">Update einspielen …<input type="file" accept=".zip" hidden data-updatezip></label>' +
    '<span class="hinweis">Erst herunterladen, dann „Update einspielen“ und die Zip-Datei wählen.</span>' +
    '<button type="button" class="btn klein dezent" id="updateBandZu" title="Erst wieder bei der nächsten neuen Version anzeigen">Ausblenden</button>';
  band.querySelector('#updateBandZip').addEventListener('click', function (e) {
    if (ordnerHandle) return; e.preventDefault();
    toast('Für das Update braucht MX Check den Programmordner: bitte zuerst unter „Daten“ → Programmordner wählen.', 'fehler');
  });
  band.querySelector('#updateBandZu').onclick = function () { try { localStorage.setItem(UPD_KEY, updateInfo.version); } catch (e) { /* egal */ } band.remove(); };
}
function updateKarteHtml() {
  let t;
  if (!updateInfo) t = '<p class="hinweis">Noch nicht geprüft.</p>';
  else if (updateInfo.fehler) t = '<p class="hinweis">Prüfung nicht möglich (' + h(updateInfo.fehler) + '). Ohne Internet ist das normal.</p>';
  else if (updateNeuer()) t = '<p class="warn"><b>Version ' + h(updateInfo.version) + ' ist verfügbar.</b> ' + (updateInfo.zip ? '<a href="' + h(updateInfo.zip) + '" target="_blank" rel="noopener">' + h(updateInfo.zipName || 'Zip herunterladen') + '</a> · ' : '') + '<a href="' + h(updateInfo.url) + '" target="_blank" rel="noopener">Seite der Version</a><br>Herunterladen und dann hier unten mit „Update einspielen …“ die Zip-Datei wählen.</p>';
  else t = '<p>Du hast die neueste Version (' + h(VERSION) + ').</p>';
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
  if (!el) { el = document.createElement('div'); el.id = 'updFenster'; el.className = 'updfenster'; el.innerHTML = '<div class="updbox"><h3></h3><p class="updwarn"></p><div class="balken breit"><i></i></div><p class="updtext"></p><div class="leiste"></div></div>'; document.body.appendChild(el); }
  if (titel) $('h3', el).textContent = titel;
  $('.updwarn', el).textContent = fertig ? 'Das Update ist abgeschlossen.' : 'Bitte den Browser NICHT schließen und nicht neu laden, bis das Update fertig ist.';
  $('.updwarn', el).classList.toggle('ok', !!fertig);
  if (text != null) $('.updtext', el).textContent = text;
  if (prozent != null) $('.balken i', el).style.width = prozent + '%';
  $('.leiste', el).innerHTML = fertig ? '<button class="btn primaer" id="updNeuLaden">Jetzt neu laden</button>' : '';
  const b = $('#updNeuLaden'); if (b) b.onclick = function () { location.reload(); };
}
async function updateEinspielen(file) {
  if (!ordnerHandle) return toast('Bitte zuerst den Programmordner wählen.', 'fehler');
  if ((await ordnerHandle.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await ordnerHandle.requestPermission({ mode: 'readwrite' })) !== 'granted') return toast('Kein Schreibzugriff auf den Programmordner.', 'fehler');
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
  updateLaeuft = true; updFenster('Update auf Version ' + neuV + ' läuft …', 'Daten werden gespeichert …', 0);
  try {
  await jetztSpeichern();
  updFenster(null, 'Sicherung des bisherigen Programms wird erstellt …', 5);
  // 1) Sicherung des bisherigen Programms
  const alt = new JSZip();
  async function sichern(dir, pfad) { for await (const e of dir.values()) { if (e.kind === 'file') alt.file(pfad + e.name, await e.getFile()); else await sichern(e, pfad + e.name + '/'); } }
  await sichern(await ordnerHandle.getDirectoryHandle('app'), 'app/');
  for (const n of ['Anleitung.txt', 'Changelog.txt', STARTDATEI]) { try { alt.file(n, await (await ordnerHandle.getFileHandle(n)).getFile()); } catch (e) { /* fehlt */ } }
  const sd = await (await unterordner('daten')).getDirectoryHandle('sicherungen', { create: true });
  const sichName = 'programm_v' + VERSION + '_' + zeitstempel() + '.zip';
  await dateiSchreiben(sd, sichName, await alt.generateAsync({ type: 'blob' }));
  const gesamt = Object.keys(zip.files).filter(function (n) { const e = zip.files[n]; if (e.dir || n.indexOf(praefix) !== 0) return false; const rel = n.slice(praefix.length); return /^app\//.test(rel) || rel === 'Anleitung.txt' || rel === 'Changelog.txt'; }).length;
  updFenster(null, 'Sicherung fertig. Neue Programmdateien werden geschrieben …', 20);
  // 2) neue Programmdateien schreiben
  let anzahl = 0;
  async function schreiben(rel, inhalt) {
    const teile = rel.split('/'); let dir = ordnerHandle;
    for (let i = 0; i < teile.length - 1; i++) dir = await dir.getDirectoryHandle(teile[i], { create: true });
    await dateiSchreiben(dir, teile[teile.length - 1], inhalt); anzahl++;
    if (gesamt) updFenster(null, 'Neue Programmdateien: ' + Math.min(anzahl, gesamt) + ' von ' + gesamt, 20 + Math.round(Math.min(anzahl, gesamt) / gesamt * 80));
  }
  for (const n of Object.keys(zip.files)) {
    const e = zip.files[n]; if (e.dir || n.indexOf(praefix) !== 0) continue;
    const rel = n.slice(praefix.length);
    if (/^app\//.test(rel) || rel === 'Anleitung.txt' || rel === 'Changelog.txt') await schreiben(rel, await e.async('blob'));
    else if (rel === 'mitarbeiter.js') { let da = true; try { await ordnerHandle.getFileHandle('mitarbeiter.js'); } catch (x) { da = false; } if (!da) await schreiben(rel, await e.async('blob')); }
  }
  updateLaeuft = false;
  updFenster('Update auf Version ' + neuV + ' fertig', anzahl + ' Dateien geschrieben. Sicherung des alten Programms: daten/sicherungen/' + sichName, 100, true);
  } catch (err) { updateLaeuft = false; updFenster(null); throw err; }
}
