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
  const da = t.id === 'uebung' && uebungHier(); // im Übungsordner selbst: kein Herunterladen, dafür der Stand der Aufgaben
  return (t.satz ? '<p class="hsatz">' + hilfeText(t.satz) + '</p>' : '') + (t.id === 'uebung' ? uebungHilfeHtml() : '') + (da ? '<p>' + hilfeText(t.drin) + '</p>' : '') +
    (t.s ? hilfeTeil({ s: t.s }) : '') + (t.absaetze || []).map(function (a) { return '<p>' + hilfeText(a) + '</p>'; }).join('') + (t.liste ? hilfeTeil({ liste: t.liste }) : '') +
    (da ? [] : t.teile || []).map(function (x) { return '<h4>' + h(x.titel) + '</h4>' + (x.satz ? '<p>' + hilfeText(x.satz) + '</p>' : '') + hilfeTeil(x); }).join('') +
    (t.fragen || []).map(function (q) { return '<h4>' + h(q[0]) + '</h4><p>' + hilfeText(q[1]) + '</p>' + hilfeTeil({ liste: q[2], nach: q[3] }); }).join('') +
    (t.aufgaben ? da ? aufgabenHtml(t) : '<details class="hmehr"' + (mehrAuf ? ' open' : '') + '><summary>Die ' + zahlWort(t.aufgaben.length) + ' Aufgaben ansehen</summary>' + aufgabenHtml(t) + '</details>' : '') +
    (t.warn ? '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> ' + hilfeText(t.warn) + '</div>' : '') + (t.gut ? '<div class="hinweisbox">' + hilfeText(t.gut) + '</div>' : '') +
    (t.mehr ? '<details class="hmehr"' + (mehrAuf ? ' open' : '') + '><summary>Gut zu wissen</summary>' + t.mehr.map(function (a) { return '<p>' + hilfeText(a) + '</p>'; }).join('') + '</details>' : '') + // vor dem Bild, darunter ging es unter
    (t.bild ? '<figure class="hbild" data-bild="' + t.bild + '" hidden><img alt="' + h(t.bildText || t.titel) + '"><figcaption>' + h(t.bildText || '') + '</figcaption></figure>' : '');
}
function zahlWort(n) { return ['null', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'][n] || String(n); }
// Eine Aufgabe: nummerierte Schritte, darunter abgesetzt das Ziel (auch für die Leiste in uebung.js)
function aufgabeText(a) { return '<ol class="schritte">' + a[1].map(function (s) { return '<li>' + hilfeText(s) + '</li>'; }).join('') + '</ol><p class="ziel"><b>Geschafft, wenn:</b> ' + hilfeText(a[2]) + '</p>'; }
function aufgabenHtml(t) {
  const ok = uebungHier() ? uebStand().ok : {};
  return t.aufgaben.map(function (a, i) { return '<div class="aufgabe"><b class="anr' + (ok[i] ? ' fertig" title="geschafft' : '') + '">' + (ok[i] ? ICONS.haken : i + 1) + '</b><div><h4>' + h(a[0]) + '</h4>' + aufgabeText(a) + '</div></div>'; }).join('');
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
// 1.10.1: „Hilfe“ öffnet die Startseite (passendes Thema, Übungsordner, acht Kacheln). Links stehen die Themen in denselben acht Gruppen, offen ist
// immer nur eine. Die kleinen „?“ und „Mehr dazu“ führen weiter direkt zu ihrem Thema.
const HILFE_GRUPPEN = window.MXCHECK_HILFEGRUPPEN || [], UEB_MARKE = '<span class="hmarke">ÜBUNG</span>';
let hilfeWahl = '', hilfeGruppe = ''; // offenes Thema (leer = Startseite), aufgeklappte Gruppe in der Liste
function hilfeTitel(t) { return t.id === 'uebung' && uebungHier() ? 'Übungsaufgaben' : t.titel; }
// passendes Thema zur Seite, auf der man gerade ist; ui.tab: offener Tab, z. B. „pruefung:akkus“
function hilfeZurSeite() {
  if (!D) return 'start'; // Startfenster
  const t = location.hash.replace(/^#\/?/, '').split('/'), gibt = function (s) { return HILFE.find(function (x) { return (x.seiten || []).indexOf(s) >= 0; }); };
  const x = gibt(ui.tab) || gibt(ui.tab.replace(':', '/')) || gibt(t.slice(0, 2).join('/')) || gibt(t[0]); return x ? x.id : 'rundgang';
}
function hilfeFenster() {
  let d = document.getElementById('hilfeDialog'); if (d) return d;
  d = document.createElement('dialog'); d.id = 'hilfeDialog'; d.setAttribute('aria-labelledby', 'hilfeTitel'); document.body.appendChild(d);
  d.innerHTML = '<div class="hkopf"><h3 id="hilfeTitel">Hilfe</h3><input type="search" id="hilfeSuche" placeholder="In der Hilfe suchen …" aria-label="In der Hilfe suchen"><button type="button" class="btn klein" data-a="feedback">Feedback</button><button type="button" class="btn klein" data-a="hilfeZu">Schließen</button></div>' +
    '<div class="hmitte"><div class="hstart" tabindex="-1"></div><nav class="hlinks" aria-label="Themen"></nav><article class="hrechts" tabindex="-1"></article></div>' +
    '<div class="hfuss"><a href="' + HILFE_LINKS.anleitung + '" target="_blank" rel="noopener">Ausführliche Anleitung (PDF)</a><a href="' + HILFE_LINKS.spickzettel + '" target="_blank" rel="noopener">Spickzettel (PDF, 1 Seite)</a><span class="hinweis">Zum Herunterladen ist eine Internetverbindung nötig.</span></div>';
  d.querySelector('#hilfeSuche').oninput = function () { hilfeListe(); };
  d.querySelector('#hilfeSuche').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); const a = d.querySelector('.hlinks [data-id]'); if (a && hilfeSuchtext()) hilfeZeigen(a.dataset.id); } };
  d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('a[href^="#/"]')) d.close(); });
  return d;
}
// Gesucht wird auch in „Gut zu wissen“ und in den Übungsaufgaben. Steht der Treffer nur dort, ist dieser Teil gleich aufgeklappt.
function hilfeTrifft(t, f, mitMehr) { return filterPasst([JSON.stringify([t.titel, t.satz, t.absaetze, t.s, t.teile, t.liste, t.fragen, t.gut, t.warn, mitMehr ? [t.mehr, t.aufgaben] : '']).replace(/\*\*|__/g, '').replace(/\\\\/g, '\\')], f); }
function hilfeSuchtext() { return hilfeFenster().querySelector('#hilfeSuche').value.trim().toLowerCase(); }
function hilfeListe() {
  const d = hilfeFenster(), f = hilfeSuchtext(), l = HILFE.filter(function (t) { return !f || hilfeTrifft(t, f, true); }), nav = d.querySelector('.hlinks');
  const eintrag = function (t, cls) { return '<button type="button" data-a="hilfeThema" data-id="' + t.id + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + h(hilfeTitel(t)) + (t.id === 'uebung' ? UEB_MARKE : '') + '</button>'; };
  const ausGruppe = function (g) { return l.filter(function (t) { return t.gruppe === g; }); };
  if (f) nav.innerHTML = l.length ? HILFE_GRUPPEN.map(function (g) { const x = ausGruppe(g[0]); return x.length ? '<h4>' + h(g[0]) + '</h4>' + x.map(function (t) { return eintrag(t); }).join('') : ''; }).join('') + l.filter(function (t) { return t.id === 'uebung'; }).map(function (t) { return '<hr>' + eintrag(t, 'fest'); }).join('') :
    '<p class="hinweis">Dazu steht hier noch nichts. Schick die Frage gern über „Feedback“, Art „Frage“.</p>';
  else nav.innerHTML = '<button type="button" class="fest" data-a="hilfeStart">Übersicht</button>' + eintrag(hilfeThema('uebung'), 'fest') + '<hr>' + HILFE_GRUPPEN.map(function (g) {
    const auf = g[0] === hilfeGruppe; return '<button type="button" class="gr" data-a="hilfeGruppe" data-g="' + h(g[0]) + '" aria-expanded="' + auf + '">' + h(g[0]) + WINKEL + '</button>' + (auf ? ausGruppe(g[0]).map(function (t) { return eintrag(t, 'kind'); }).join('') : ''); }).join('');
  if (f && l.length && !l.some(function (t) { return t.id === hilfeWahl; })) return hilfeZeigen(l[0].id, true);
  hilfeSeite(!hilfeWahl && !f); const m = f && d.querySelector('.hmehr'), t = hilfeThema(hilfeWahl); if (m && t && !hilfeTrifft(t, f)) m.open = true;
  hilfeMarkieren();
}
function hilfeSeite(start) { const d = hilfeFenster(); d.querySelector(start ? '.hrechts' : '.hstart').innerHTML = ''; d.querySelector('.hstart').hidden = !start; ['.hlinks', '.hrechts'].forEach(function (s) { d.querySelector(s).hidden = start; }); }
function hilfeMarkieren() {
  $$('.hlinks [data-id]', hilfeFenster()).forEach(function (b) { const an = b.dataset.id === hilfeWahl; b.classList.toggle('an', an); if (an) { b.setAttribute('aria-current', 'true'); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); } else b.removeAttribute('aria-current'); });
}
// teil: Überschrift eines Abschnitts, zu dem gesprungen wird
function hilfeZeigen(id, fokusLassen, teil) {
  const t = hilfeThema(id) || HILFE[0]; if (!t) return; hilfeWahl = t.id; hilfeGruppe = t.gruppe; const f = hilfeSuchtext(), r = hilfeFenster().querySelector('.hrechts');
  r.innerHTML = '<h2>' + h(hilfeTitel(t)) + '</h2>' + hilfeInhalt(t, !!f && !hilfeTrifft(t, f)); hilfeListe(); r.scrollTop = 0; hilfeBildZeigen(r);
  const ab = teil && $$('h4', r).find(function (x) { return x.textContent === teil; }); if (ab) { ab.tabIndex = -1; ab.focus({ preventScroll: true }); ab.scrollIntoView({ block: 'start' }); } else if (!fokusLassen) r.focus({ preventScroll: true });
}
function hilfeStartseite() {
  const d = hilfeFenster(), s = d.querySelector('.hstart'), p = hilfeThema(hilfeZurSeite()); d.querySelector('#hilfeSuche').value = ''; hilfeWahl = hilfeGruppe = '';
  // Hat das Thema mehrere Abschnitte, führen Links direkt dorthin, sonst steht dort sein kurzer Satz
  const teile = p.teile && p.teile.length > 1 ? '<div class="wege">' + p.teile.map(function (x) { return '<button type="button" data-a="hilfeThema" data-id="' + p.id + '" data-teil="' + h(x.titel) + '">' + h(x.titel) + '</button>'; }).join('') + '</div>' : p.satz ? '<p>' + hilfeText(p.satz) + '</p>' : '';
  s.innerHTML = '<div class="hpass"><div><small>Passend zu dieser Seite</small><h2>' + h(p.titel) + '</h2>' + teile + '</div><button type="button" class="btn" data-a="hilfeThema" data-id="' + p.id + '">Thema öffnen</button></div>' + uebungKasten() +
    '<h4>Alle Themen</h4><div class="hkach">' + HILFE_GRUPPEN.map(function (g) { return '<button type="button" data-a="hilfeThema" data-id="' + HILFE.find(function (t) { return t.gruppe === g[0]; }).id + '"><b>' + h(g[0]) + '</b><span>' + h(g[1]) + '</span></button>'; }).join('') + '</div>';
  hilfeListe(); s.scrollTop = 0; s.focus({ preventScroll: true });
}
function hilfeOeffnen(id) {
  const d = hilfeFenster(); d.querySelector('#hilfeSuche').value = '';
  d.querySelector('[data-a="feedback"]').hidden = !D; // im Startfenster gibt es noch keine Daten
  if (!d.open) d.showModal(); if (hilfeThema(id)) hilfeZeigen(id); else hilfeStartseite();
}
AKT.hilfe = function (b) { tippZu(); hilfeOeffnen(b && b.dataset.id); };
AKT.hilfeStart = function () { hilfeStartseite(); };
AKT.hilfeThema = function (b) { hilfeZeigen(b.dataset.id, false, b.dataset.teil); };
AKT.hilfeGruppe = function (b) { const g = b.dataset.g; hilfeGruppe = hilfeGruppe === g ? '' : g; hilfeListe(); const n = $$('.hlinks .gr', hilfeFenster()).find(function (x) { return x.dataset.g === g; }); if (n) n.focus({ preventScroll: true }); };
AKT.hilfeZu = function () { hilfeFenster().close(); };
function hilfeKnopf() {
  const fb = document.getElementById('fbKnopf'); if (!fb || document.getElementById('hilfeKnopf')) return;
  const b = document.createElement('button'); b.type = 'button'; b.id = 'hilfeKnopf'; b.className = 'btn klein'; b.dataset.a = 'hilfe'; b.textContent = 'Hilfe'; b.title = 'Hilfe und Übungsordner'; fb.parentNode.insertBefore(b, fb); kopfAnpassen();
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
  neuZeichnen(); if (b.dataset.v === 'oeffnen') hilfeOeffnen();
};
