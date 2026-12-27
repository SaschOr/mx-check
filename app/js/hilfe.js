/* MX Check – Hilfe (1.8.0): Fenster mit Themen und Suche, kleine Fragezeichen, Hinweis im Hauptmenü */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

const HILFE = window.MXCHECK_HILFE || []; // hilfetexte.js, dieselben Texte wie in Anleitung und Spickzettel (PDF)
const DOWNLOAD = 'https://github.com/SaschOr/mx-check/releases/';
// „latest“ meint auf GitHub nur freigegebene Versionen, darum hat eine Vorabversion ihre eigenen Adressen
const HILFE_DATEIEN = DOWNLOAD + (istVorab(VERSION) ? 'download/v' + VERSION : 'latest/download') + '/';
const HILFE_LINKS = { anleitung: HILFE_DATEIEN + 'MX-Check_Anleitung.pdf', spickzettel: HILFE_DATEIEN + 'MX-Check_Spickzettel.pdf',
  uebung: DOWNLOAD + 'download/' + (istVorab(VERSION) ? 'uebung-vorab' : 'uebung') + '/MX-Check_Uebungsordner.zip' };
const hilfeThema = function (id) { return HILFE.find(function (t) { return t.id === id; }); };

// ---------- Texte in HTML ----------
function hilfeText(s) { return h(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/__(.+?)__/g, '<b>$1</b>'); }
function hilfeTeil(t) {
  const li = function (l) { return l.map(function (x) { return '<li>' + hilfeText(x) + '</li>'; }).join(''); };
  return (t.s ? '<ol>' + li(t.s) + '</ol>' : '') + (t.liste ? '<ul>' + li(t.liste) + '</ul>' : '') +
    (t.pfade || []).map(function (p) { return '<p class="hpfad"><b>' + h(p[0]) + ':</b> <code>' + h(p[1]).replace(/\\/g, '\\<wbr>') + '</code></p>'; }).join('') + (t.nach ? '<p>' + hilfeText(t.nach) + '</p>' : '');
}
function hilfeInhalt(t, mehrAuf) {
  return (t.satz ? '<p class="hsatz">' + hilfeText(t.satz) + '</p>' : '') + (t.id === 'uebung' ? uebungHilfeHtml() : '') +
    (t.s ? hilfeTeil({ s: t.s }) : '') + (t.absaetze || []).map(function (a) { return '<p>' + hilfeText(a) + '</p>'; }).join('') + (t.liste ? hilfeTeil({ liste: t.liste }) : '') +
    (t.teile || []).map(function (x) { return '<h4>' + h(x.titel) + '</h4>' + (x.satz ? '<p>' + hilfeText(x.satz) + '</p>' : '') + hilfeTeil(x); }).join('') +
    (t.fragen || []).map(function (q) { return '<h4>' + h(q[0]) + '</h4><p>' + hilfeText(q[1]) + '</p>' + hilfeTeil({ liste: q[2], nach: q[3] }); }).join('') +
    (t.aufgaben || []).map(function (a, i) { return '<div class="aufgabe"><b class="anr">' + (i + 1) + '</b><div><h4>' + h(a[0]) + '</h4><p>' + hilfeText(a[1]) + '</p><p class="ziel">Geschafft, wenn: ' + hilfeText(a[2]) + '</p></div></div>'; }).join('') +
    (t.warn ? '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> ' + hilfeText(t.warn) + '</div>' : '') + (t.gut ? '<div class="hinweisbox">' + hilfeText(t.gut) + '</div>' : '') +
    (t.mehr ? '<details class="hmehr"' + (mehrAuf ? ' open' : '') + '><summary>Gut zu wissen</summary>' + t.mehr.map(function (a) { return '<p>' + hilfeText(a) + '</p>'; }).join('') + '</details>' : '') + // vor dem Bild, darunter ging es unter
    (t.bild ? '<figure class="hbild" data-bild="' + t.bild + '" hidden><img alt="' + h(t.bildText || t.titel) + '"><figcaption>' + h(t.bildText || '') + '</figcaption></figure>' : '');
}
// Die Bilder werden erst beim ersten Öffnen geladen, damit der Start schnell bleibt. Sie stehen als Text in einer Datei, sonst
// ließe sich kein Bild der Seite für das Feedback machen (der Browser sperrt fremde Bilddateien bei file://).
let hilfeBilderDa = null;
function hilfeBilder() {
  if (!hilfeBilderDa) hilfeBilderDa = new Promise(function (res) { const s = document.createElement('script'); s.src = 'app/js/hilfebilder.js'; s.onload = s.onerror = function () { res(window.MXCHECK_BILDER || {}); }; document.head.appendChild(s); });
  return hilfeBilderDa;
}
function hilfeBildZeigen(el) {
  const f = el.querySelector('.hbild'); if (!f) return;
  hilfeBilder().then(function (b) { const u = b[f.dataset.bild]; if (u) { f.querySelector('img').src = u; f.hidden = false; } });
}

// ---------- Fenster ----------
let hilfeWahl = '';
// passendes Thema zur Seite, auf der man gerade ist; ui.tab: offener Tab auf Kundenblatt und Prüfung, z. B. „pruefung:akkus“
function hilfeZurSeite() {
  const t = location.hash.replace(/^#\/?/, '').split('/'), gibt = function (s) { return HILFE.find(function (x) { return (x.seiten || []).indexOf(s) >= 0; }); };
  const x = gibt(ui.tab) || gibt(t.slice(0, 2).join('/')) || gibt(t[0]); return x ? x.id : istUebung() ? 'uebung' : 'rundgang';
}
function hilfeFenster() {
  let d = document.getElementById('hilfeDialog'); if (d) return d;
  d = document.createElement('dialog'); d.id = 'hilfeDialog'; d.setAttribute('aria-labelledby', 'hilfeTitel'); document.body.appendChild(d);
  d.innerHTML = '<div class="hkopf"><h3 id="hilfeTitel">Hilfe</h3><input type="search" id="hilfeSuche" placeholder="In der Hilfe suchen …" aria-label="In der Hilfe suchen"><button type="button" class="btn klein" data-a="feedback">Feedback</button><button type="button" class="btn klein" data-a="hilfeZu">Schließen</button></div>' +
    '<div class="hmitte"><nav class="hlinks" aria-label="Themen"></nav><article class="hrechts" tabindex="-1"></article></div>' +
    '<div class="hfuss"><a href="' + HILFE_LINKS.anleitung + '" target="_blank" rel="noopener">Ausführliche Anleitung (PDF)</a><a href="' + HILFE_LINKS.spickzettel + '" target="_blank" rel="noopener">Spickzettel (PDF, 1 Seite)</a><span class="hinweis">Zum Herunterladen ist eine Internetverbindung nötig.</span></div>';
  d.querySelector('#hilfeSuche').oninput = function () { hilfeListe(); };
  d.querySelector('#hilfeSuche').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); const a = d.querySelector('.hlinks button'); if (a) hilfeZeigen(a.dataset.id); } };
  d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('a[href^="#/"]')) d.close(); });
  return d;
}
// Gesucht wird auch in „Gut zu wissen“. Steht der Treffer nur dort, ist dieser Teil gleich aufgeklappt.
function hilfeTrifft(t, f, mitMehr) { return filterPasst([JSON.stringify([t.titel, t.satz, t.absaetze, t.s, t.teile, t.liste, t.fragen, t.aufgaben, t.gut, t.warn, mitMehr ? t.mehr : '']).replace(/\*\*|__/g, '').replace(/\\\\/g, '\\')], f); }
function hilfeSuchtext() { return hilfeFenster().querySelector('#hilfeSuche').value.trim().toLowerCase(); }
function hilfeListe() {
  const d = hilfeFenster(), f = hilfeSuchtext();
  const l = HILFE.filter(function (t) { return !f || hilfeTrifft(t, f, true); }), gruppen = [];
  l.forEach(function (t) { if (gruppen.indexOf(t.gruppe) < 0) gruppen.push(t.gruppe); });
  d.querySelector('.hlinks').innerHTML = l.length ? gruppen.map(function (g) { return '<h4>' + h(g) + '</h4>' + l.filter(function (t) { return t.gruppe === g; }).map(function (t) { return '<button type="button" data-a="hilfeThema" data-id="' + t.id + '">' + h(t.titel) + '</button>'; }).join(''); }).join('') :
    '<p class="hinweis">Dazu steht hier noch nichts. Schick die Frage gern über „Feedback“, Art „Frage“.</p>';
  if (l.length && !l.some(function (t) { return t.id === hilfeWahl; })) return hilfeZeigen(l[0].id, true);
  const m = f && d.querySelector('.hmehr'), t = hilfeThema(hilfeWahl); if (m && t && !hilfeTrifft(t, f)) m.open = true;
  hilfeMarkieren();
}
function hilfeMarkieren() {
  $$('.hlinks button', hilfeFenster()).forEach(function (b) { const an = b.dataset.id === hilfeWahl; b.classList.toggle('an', an); if (an) { b.setAttribute('aria-current', 'true'); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); } else b.removeAttribute('aria-current'); });
}
function hilfeZeigen(id, fokusLassen) {
  const t = hilfeThema(id) || HILFE[0]; if (!t) return; hilfeWahl = t.id; const f = hilfeSuchtext(), r = hilfeFenster().querySelector('.hrechts');
  r.innerHTML = '<h2>' + h(t.titel) + '</h2>' + hilfeInhalt(t, !!f && !hilfeTrifft(t, f)); r.scrollTop = 0; hilfeBildZeigen(r); hilfeMarkieren(); if (!fokusLassen) r.focus({ preventScroll: true });
}
function hilfeOeffnen(id) {
  const d = hilfeFenster(); d.querySelector('#hilfeSuche').value = ''; hilfeWahl = hilfeThema(id) ? id : hilfeZurSeite();
  d.querySelector('[data-a="feedback"]').hidden = !D; // im Startfenster gibt es noch keine Daten
  if (!d.open) d.showModal(); hilfeListe(); hilfeZeigen(hilfeWahl);
}
AKT.hilfe = function (b) { tippZu(); hilfeOeffnen(b && b.dataset.id); };
AKT.hilfeThema = function (b) { hilfeZeigen(b.dataset.id); };
AKT.hilfeZu = function () { hilfeFenster().close(); };
function hilfeKnopf() {
  const fb = document.getElementById('fbKnopf'); if (!fb || document.getElementById('hilfeKnopf')) return;
  const b = document.createElement('button'); b.type = 'button'; b.id = 'hilfeKnopf'; b.className = 'btn klein'; b.dataset.a = 'hilfe'; b.textContent = 'Hilfe'; b.title = 'Hilfe zu dieser Seite'; fb.parentNode.insertBefore(b, fb); kopfAnpassen();
}
document.addEventListener('DOMContentLoaded', hilfeKnopf);

// ---------- Kleines „?“ neben einem Knopf: ein, zwei Sätze und der Weg in die Hilfe ----------
function frage(id) { const t = hilfeThema(id); return t ? '<button type="button" class="frage" data-a="frage" data-id="' + id + '" title="Kurz erklärt" aria-label="Kurz erklärt: ' + h(t.titel) + '">?</button>' : ''; }
function tippZu() { const t = document.getElementById('tipp'); if (t) t.remove(); }
AKT.frage = function (b) {
  const da = document.getElementById('tipp'); if (da && da.dataset.id === b.dataset.id) return tippZu(); tippZu();
  const t = hilfeThema(b.dataset.id), el = document.createElement('div'); if (!t.tipp || !el.showPopover) return hilfeOeffnen(t.id); // ältere Browser: gleich die Hilfe
  el.id = 'tipp'; el.dataset.id = t.id; el.setAttribute('popover', 'manual'); el.setAttribute('role', 'note');
  el.innerHTML = '<p>' + hilfeText(t.tipp + (t.id === 'start' && CFG('UEBUNG') ? ' Der Ordner heißt „MX Check Uebung“.' : '')) + '</p><button type="button" class="btn klein" data-a="hilfe" data-id="' + t.id + '">Mehr dazu in der Hilfe</button>';
  (b.closest('dialog') || document.body).appendChild(el); el.showPopover();
  const r = b.getBoundingClientRect(), z = +getComputedStyle(document.documentElement).getPropertyValue('--zoom') || 1, w = window.innerWidth / z, u = window.innerHeight / z;
  el.style.left = Math.max(8, Math.min(r.left / z - 16, w - el.offsetWidth - 8)) + 'px';
  el.style.top = (r.bottom / z + 8 + el.offsetHeight > u ? Math.max(8, r.top / z - 8 - el.offsetHeight) : r.bottom / z + 8) + 'px';
};
document.addEventListener('click', function (e) { if (!e.target.closest('#tipp,.frage')) tippZu(); }, true);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.getElementById('tipp')) { tippZu(); e.preventDefault(); e.stopPropagation(); } }, true);
window.addEventListener('scroll', function () { tippZu(); }, { passive: true });
window.addEventListener('hashchange', tippZu);

// ---------- Hinweis im Hauptmenü ----------
// Kommt bei jedem Programmstart wieder, bis jemand „Nicht mehr anzeigen“ wählt (gemerkt je PC, gilt für alle Programmordner dort)
const HILFE_HINWEIS_KEY = 'mxcheck-hilfehinweis-weg';
let hilfeHinweisZu = false;
function hilfeHinweisHtml() {
  if (hilfeHinweisZu || istUebung() || lsLesen(HILFE_HINWEIS_KEY)) return '';
  return '<div class="hinweisbox" id="hilfeHinweis"><b>Neu: Hilfe und Übungsordner</b><p>Oben unter „Hilfe“ stehen alle Abläufe Schritt für Schritt, dazu häufige Fragen und eine Anleitung als PDF. Im Übungsordner probierst du alles mit erfundenen Kunden aus.</p>' +
    '<div class="leiste"><button class="btn klein" data-a="hilfeHinweis" data-v="oeffnen">Hilfe öffnen</button><button class="btn klein" data-a="hilfeHinweis" data-v="spaeter" title="Kommt beim nächsten Programmstart wieder">Später</button><button class="btn klein dezent" data-a="hilfeHinweis" data-v="nie">Nicht mehr anzeigen</button></div></div>';
}
AKT.hilfeHinweis = function (b) {
  hilfeHinweisZu = true; if (b.dataset.v === 'nie') lsSchreiben(HILFE_HINWEIS_KEY, '1');
  neuZeichnen(); if (b.dataset.v === 'oeffnen') hilfeOeffnen('rundgang');
};
