/* MX Check – Feedback */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Feedback ----------
const FB_KEY = 'feedbackdatei' + PROFIL;
function fbDateiname(name, version) { return 'MX-Check-Feedback_' + String(name || 'ohne-Name').trim().replace(/[\\\/:*?"<>|]+/g, '').replace(/\s+/g, '-') + '_v' + String(version || VERSION).replace(/^\D+/, '') + '.txt'; }
function feedbackText(name, version) {
  const liste = alle('feedback').filter(function (f) { return name == null || ((f.name || '') === name && (f.version || '') === version); });
  return 'MX Check – Feedback' + (name != null ? ' von ' + name + ' · ' + version : '') + (CFG('TEST') ? ' (Testversion)' : '') + '\r\n' + '='.repeat(40) + '\r\n\r\n' + liste.sort(function (a, b) { return a.zeit.localeCompare(b.zeit); }).map(function (f, i) {
    return '#' + (i + 1) + ' ' + f.art + ' · ' + f.zeitText + (f.erledigt ? ' · ERLEDIGT' : '') + '\r\nVon: ' + (f.name || '–') + ' · ' + (f.version || '') + (f.browser ? ' · ' + f.browser : '') + '\r\nSeite: ' + f.seite + ' (' + f.ansicht + ')\r\n' + f.text.replace(/\n/g, '\r\n') + '\r\n';
  }).join('\r\n');
}
async function feedbackDateiSchreiben(neuWaehlen, f) {
  if (f && ordnerHandle && !neuWaehlen) {
    const fd = await unterordner('feedback'); const n = fbDateiname(f.name, f.version);
    await dateiSchreiben(fd, n, new Blob(['\ufeff' + feedbackText(f.name || '', f.version || '')], { type: 'text/plain' })); return 'feedback/' + n;
  }
  if (!window.showSaveFilePicker) return false;
  let hd = neuWaehlen ? null : await kvGet(FB_KEY).catch(function () { return null; });
  if (hd && (await hd.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await hd.requestPermission({ mode: 'readwrite' })) !== 'granted') hd = null;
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
function fbBildname(f) { const z = new Date(f.zeit); const p = function (n) { return ('0' + n).slice(-2); }; return fbDateiname(f.name, f.version).replace(/\.txt$/, '') + '_' + z.getFullYear() + '-' + p(z.getMonth() + 1) + '-' + p(z.getDate()) + '_' + p(z.getHours()) + p(z.getMinutes()) + p(z.getSeconds()) + '.png'; }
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
function fbMailText(f, bildHinweis, ganz) {
  let t = 'Art: ' + f.art + '\r\nVon: ' + (f.name || '–') + '\r\nVersion: ' + (f.version || VERSION_TEXT) + (f.browser ? '\r\nBrowser: ' + f.browser : '') + '\r\nZeit: ' + f.zeitText + '\r\nSeite: ' + (f.seite || '–') + ' (' + (f.ansicht || '') + ')\r\n\r\n' + f.text.replace(/\r?\n/g, '\r\n');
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
async function seitenfoto() {
  if (!window.html2canvas) return null;
  // Offenes Fenster (z. B. „Prüfen nicht möglich“) mit aufs Bild: html2canvas kennt die oberste Ebene von <dialog> nicht,
  // darum wird es in der Kopie an seiner sichtbaren Stelle normal platziert (1.1.1).
  const dl = $('#dialog'); const dr = dl && dl.open ? dl.getBoundingClientRect() : null;
  try {
    const c = await window.html2canvas(document.body, { x: window.scrollX, y: window.scrollY, width: window.innerWidth, height: window.innerHeight, windowWidth: document.documentElement.clientWidth, scale: Math.min(window.devicePixelRatio || 1, 1.5), logging: false, backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff',
      ignoreElements: function (el) { return el.id === 'fbDialog' || (el.classList && el.classList.contains('dlgfb')) || (el.classList && el.classList.contains('toast')); },
      onclone: function (doc) {
        const kd = doc.getElementById('dialog');
        if (kd && dr) { kd.style.cssText += ';position:absolute;margin:0;inset:auto;left:' + (dr.left + window.scrollX) + 'px;top:' + (dr.top + window.scrollY) + 'px;width:' + dr.width + 'px;height:' + dr.height + 'px;max-height:none;box-shadow:0 0 0 4000px rgba(0,0,0,.35);z-index:9999'; }
        // html2canvas kennt <details> nicht: eingeklappte Inhalte ausblenden
        doc.querySelectorAll('details').forEach(function (d) { const offen = d.hasAttribute('open'); Array.from(d.children).forEach(function (c) { if (c.tagName === 'SUMMARY') { c.style.display = 'block'; c.style.listStyle = 'none'; c.textContent = (offen ? '▾ ' : '▸ ') + c.textContent; } else if (!offen) c.style.display = 'none'; }); });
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
function feedbackKarte() {
  const fbAlle = alle('feedback').sort(function (a, b) { return b.zeit.localeCompare(a.zeit); });
  const nErl = fbAlle.filter(function (f) { return f.erledigt; }).length;
  const fb = ui.fbErledigte ? fbAlle : fbAlle.filter(function (f) { return !f.erledigt; });
  return '<div class="karte"><h3>Feedback <small>(' + (fbAlle.length - nErl) + ' offen' + (nErl ? ', ' + nErl + ' erledigt' : '') + ')</small></h3>' +
    (nErl ? '<label class="chk"><input type="checkbox" data-filterchk="fbErledigte"' + (ui.fbErledigte ? ' checked' : '') + '> Erledigte anzeigen</label>' : '') +
    (fb.length ? '<table class="liste"><thead><tr><th>Zeit</th><th>Von</th><th>Art</th><th>Seite</th><th>Text</th><th>Erledigt</th><th></th></tr></thead><tbody>' + fb.map(function (f) {
      return '<tr><td class="nowrap">' + h(f.zeitText) + '<br><small>' + h(f.version || '') + (f.browser ? '<br>' + h(f.browser) : '') + '</small></td><td>' + h(f.name || '–') + '</td><td>' + h(f.art) + '</td><td>' + h(f.seite) + '</td><td style="white-space:pre-wrap">' + h(f.text) + (f.bild ? '<br><small>Bild: ' + h(f.bild) + '</small>' : '') + '</td><td><input type="checkbox" data-b="feedback:' + f.id + ':erledigt"' + (f.erledigt ? ' checked' : '') + '></td><td class="nowrap"><button class="btn klein" data-a="feedbackEml" data-id="' + f.id + '" title="Outlook-Entwurf an ' + FB_MAIL + ' (mit Bild als Anhang)">Outlook</button> <button class="btn klein dezent" data-a="feedbackMail" data-id="' + f.id + '" title="Per E-Mail-Link an ' + FB_MAIL + ' (Bild mit Strg+V einfügen)">E-Mail</button></td></tr>'; }).join('') + '</tbody></table>' : (fbAlle.length ? '<p class="leer">Alles erledigt.</p>' : '<p class="leer">Noch kein Feedback. Oben rechts auf „Feedback“ klicken.</p>')) +
    '<div class="leiste"><button class="btn" data-a="feedbackDatei">Feedback-Datei speichern / neu wählen …</button><button class="btn dezent" data-a="feedbackDownload">Als Textdatei herunterladen</button></div></div>';
}
AKT.feedback = function () {
  const offen = $('#dialog') && $('#dialog').open ? $('#dialog h3') : null; // 1.1.1: Feedback auch aus einem offenen Fenster
  const titel = (($('#main h2') ? $('#main h2').textContent : '') + (offen ? ' › Fenster „' + offen.textContent + '“' : '')).replace(/\s+/g, ' ').trim();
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
    try { localStorage.setItem('mxflow-fbname', name); } catch (e) { /* ignorieren */ }
    const mitBild = $('#fbMitBild') ? $('#fbMitBild').checked : false; const b = mitBild ? bild : null;
    const inAblage = wert === 'mail' && b ? await bildInZwischenablage(b) : false;
    const jetzt = new Date();
    const fbNeu = { id: uid(), zeit: jetzt.toISOString(), zeitText: de(iso(jetzt)) + ' ' + ('0' + jetzt.getHours()).slice(-2) + ':' + ('0' + jetzt.getMinutes()).slice(-2), art: $('#fbArt').value, name: name, version: VERSION_TEXT, browser: browserInfo(), text: text, seite: titel, ansicht: location.hash, erledigt: false, geaendert: Date.now() };
    const ort = wert === 'eml' && !ordnerHandle ? null : await fbBildSpeichern(fbNeu, b); if (ort) fbNeu.bild = ort; // ohne Programmordner steckt das Bild nur im Outlook-Anhang
    D.feedback.push(fbNeu); speichern();
    let n = null; try { n = await feedbackDateiSchreiben(false, fbNeu); } catch (e) { /* Datei optional */ }
    if (wert === 'eml') { try { await jetztSpeichern(); } catch (e) { /* ignorieren */ } const en = await fbEmlOeffnen(fbNeu, b); emlHinweis(en); }
    else if (wert === 'mail') { try { await jetztSpeichern(); } catch (e) { /* ignorieren */ } fbMailOeffnen(fbNeu, fbBildHinweis(ort, inAblage)); toast('Feedback gespeichert, E-Mail wird geöffnet' + (inAblage ? ' – Bild mit Strg+V einfügen' : ''), 'ok'); }
    else toast('Danke! Feedback gespeichert' + (n ? ' (auch in ' + n + ')' : '') + (ort ? ', Bild: ' + ort : ''), 'ok');
  };
  onOk.werte = ['mail', 'eml'];
  dialog('<h3>Feedback / Fehler melden</h3><p class="hinweis">Seite: <b>' + h(titel || location.hash) + '</b> – wird automatisch mit Datum, Uhrzeit und Browser (' + h(browserInfo()) + ') gespeichert.</p>' +
    '<div class="fbadresse">Feedback-Adresse: <b id="fbAdr">' + FB_MAIL + '</b> <button type="button" class="btn klein dezent" id="fbAdrKopieren">Adresse kopieren</button><br><small>Feedback kann auch von jedem anderen Gerät (z. B. Handy) direkt an diese Adresse geschickt werden.</small></div>' +
    feld('Dein Name (für Rückfragen)', '<input id="fbName" value="' + h(localStorage.getItem('mxflow-fbname') || '') + '" placeholder="Vor- und Nachname">') +
    feld('Art', '<select id="fbArt"><option>Fehler</option><option>Verbesserung</option><option>Frage</option></select>') +
    feld('Was ist dir aufgefallen?', '<textarea id="fbText" rows="5" placeholder="Was hast du gemacht, was ist passiert, was hättest du erwartet?"></textarea>') +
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
  setTimeout(function () { const t = $('#fbName') && !$('#fbName').value ? $('#fbName') : $('#fbText'); if (t) t.focus(); }, 50);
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
    const dir = await window.showDirectoryPicker({ id: 'mxflow-programm', mode: 'readwrite' });
    if ((await dir.requestPermission({ mode: 'readwrite' })) !== 'granted') return;
    const dd = await dir.getDirectoryHandle('daten', { create: true }); await dir.getDirectoryHandle('feedback', { create: true });
    const fh = await datendateiImOrdner(dd);
    const vorher = ordnerHandle; ordnerHandle = dir; await kvSet(ORDNER_KEY, dir); await kvSet(ORDNER_GLOBAL, dir); if (vorher) await kvSet(ORDNER_GLOBAL + '_vorher', vorher);
    if (fh && (await fh.getFile()).size > 0) { if (!confirm('Im Ordner „' + dir.name + '“ gibt es schon Daten. Zu diesen Daten wechseln? (Die aktuellen Daten bleiben an ihrem alten Ort erhalten.)')) { ordnerHandle = vorher; return; } await jetztSpeichern(); return dateiLaden(fh); }
    await jetztSpeichern(); const neu = await dateiSchreiben(dd, DATEINAME, JSON.stringify(D)); fileHandle = neu; modus = 'datei'; await kvSet(HANDLE_KEY, neu); await jetztSpeichern(); neuZeichnen();
    toast('Daten in „' + dir.name + '/daten“ übernommen. Ab jetzt wird dort gespeichert.', 'ok');
  } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'fehler'); }
};
AKT.feedbackDownload = function () { download(new Blob(['\ufeff' + feedbackText()], { type: 'text/plain' }), 'MX-Check-Feedback_' + heute() + '.txt'); };
