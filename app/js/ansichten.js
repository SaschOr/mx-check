/* MX Check – Router, Bausteine und Ansichten (Hauptmenü, Kunde, Zentrale, Prüfung, Prüfliste, Auftrag, Stundenblatt) */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Router ----------
const ui = { filter: {}, quartal: {}, jahr: {}, planAuf: {}, stdStart: {}, auOffen: {}, tab: '' };
let letzteAnsicht = '';
function route() {
  if (!D) return;
  const parts = (location.hash.replace(/^#\/?/, '') || 'menu').split('/').map(decodeURIComponent);
  const name = parts[0];
  const bereich = { menu: 'menu', kunde: 'menu', nichtgeprueft: 'menu', zentrale: 'menu', pruefung: 'menu', pruefliste: 'menu', auftrag: 'menu', stunden: 'menu', mitarbeiter: 'einstellungen' }[name] || name;
  $$('nav a').forEach(function (a) { a.classList.toggle('aktiv', a.dataset.bereich === bereich); });
  kopfSucheZeigen(name === 'menu' || !VIEWS[name]);
  const ek = document.getElementById('einstKnopf'); if (ek) ek.classList.toggle('aktiv', bereich === 'einstellungen');
  const v = VIEWS[name] || VIEWS.menu;
  if (location.hash !== letzteAnsicht) ui.melderSort = null; // jede Liste beginnt in der normalen Reihenfolge (Gruppe, Melder)
  const y = window.scrollY;
  const gleich = location.hash === letzteAnsicht; const vorher = letzteAnsicht;
  const fokus = gleich ? fokusMerken() : '', entwurf = gleich ? entwurfMerken() : [];
  const tabScroll = gleich ? $$('#main .tabwrap, #main .stdwrap').map(function (t) { return [t.scrollTop, t.scrollLeft]; }) : [];
  // Offene Felder (Hinweis, Zeitraum und Team) klappen zu, sobald man die Seite verlässt
  ['hinweisNeu', 'teamAuf'].forEach(function (k) { if (ui[k] && location.hash.indexOf(ui[k]) < 0) ui[k] = ''; }); ui.tab = '';
  let fehler = null;
  try { $('#main').innerHTML = v.apply(null, parts.slice(1)); } catch (e) { fehler = e; if (window.reportError) reportError(e); else console.error(e); $('#main').innerHTML = fehlerSeite(e); }
  if (gleich) $$('#main .tabwrap, #main .stdwrap').forEach(function (t, i) { if (tabScroll[i]) { t.scrollTop = tabScroll[i][0]; t.scrollLeft = tabScroll[i][1]; } });
  entwurf.forEach(function (x) { const e = document.getElementById(x[0]); if (e) e.value = x[1]; });
  if (!fehler) { plMessen(); planMessen(); stdMessen(); hinweisMessen(); }
  statusAnzeigen(); infoGlocke();
  if (bereich === 'einstellungen') sicherungInfoZeigen();
  if (location.hash === letzteAnsicht) window.scrollTo(0, y); else window.scrollTo(0, 0);
  letzteAnsicht = location.hash;
  if (gleich) fokusZurueck(fokus); else fokusInhalt(vorher);
}
// 1.7.0: Lässt sich eine Seite nicht aufbauen, steht dort, was man tun kann (vorher blieb der alte Inhalt stehen)
function fehlerSeite(e) {
  return '<h2>Diese Seite konnte nicht angezeigt werden</h2><div class="hinweisbox dringend"><b>Es ist ein Fehler im Programm aufgetreten.</b><p>Deine Daten sind davon nicht betroffen. Geh zurück zum Hauptmenü und versuche es noch einmal. Kommt der Fehler wieder, melde ihn bitte.</p></div>' +
    '<div class="leiste"><a class="btn primaer" href="#/menu">Zum Hauptmenü</a><button class="btn" data-a="feedback" data-fehler="' + h(String((e && e.message) || e).slice(0, 300)) + '">Fehler melden</button></div>';
}
// ---------- Tastatur (1.6.0) ----------
// Nach dem Neuzeichnen bleibt der Fokus auf demselben Element (gefunden über seine data-Angaben), sonst müsste man sich nach
// jedem Haken wieder von oben durch die Seite tippen.
function fokusMerken() {
  const a = document.activeElement; if (!a || !a.closest('#main')) return '';
  if (a.id) return '#' + CSS.escape(a.id);
  const d = Array.prototype.filter.call(a.attributes, function (x) { return (/^data-/.test(x.name) && x.name !== 'data-wert' && x.name !== 'data-v') || x.name === 'href'; });
  return d.length ? a.tagName.toLowerCase() + d.map(function (x) { return '[' + x.name + '="' + CSS.escape(x.value) + '"]'; }).join('') + (a.dataset.v != null ? '[data-v="' + CSS.escape(a.dataset.v) + '"]' : '') : '';
}
// 1.8.0: Felder mit data-entwurf speichern erst über einen Knopf („Anlegen“, „Übernehmen“). Zeichnet MX Check die Seite inzwischen neu,
// weil ein Kollege gespeichert hat, bleibt stehen, was schon getippt ist. Nach dem Übernehmen leert entwurfLeeren() sie.
function entwurfMerken() { return $$('#main [data-entwurf]').filter(function (e) { return e.value; }).map(function (e) { return [e.id, e.value]; }); }
function entwurfLeeren() { $$('#main [data-entwurf]').forEach(function (e) { e.value = ''; }); }
function fokusZurueck(s) { const e = s && $('#main ' + s); if (e) e.focus({ preventScroll: true }); }
// Neue Seite: weiter geht es im Inhalt (Überschrift, im Hauptmenü die Suche), nicht oben in der Kopfzeile.
// Nur der Reiter gewechselt (Einstellungen, Zentrale, Mitarbeiter im Stundenblatt): Fokus bleibt auf dem Reiter.
function fokusInhalt(vorher) {
  if ($('dialog[open]')) return;
  const teile = function (x) { return String(x || '').split('/'); }; const a = teile(vorher), n = teile(location.hash);
  const nurReiter = a[1] === n[1] && (n[1] === 'einstellungen' || a[2] === n[2]);
  let e = nurReiter ? $('#main .tab.aktiv, #main .mareiter .aktivbtn') : null;
  if (!e) { e = $('#main [autofocus]') || $('#main h2'); if (e && e.tagName === 'H2') e.tabIndex = -1; }
  if (e) e.focus({ preventScroll: true });
}
// ---------- Tabs (1.10.0): Kundenblatt und Prüfung ----------
// Der Tab steht in der Adresse (#/kunde/<id>/zentralen), damit Links ihn direkt öffnen. Ohne Angabe gilt der zuletzt offene dieses Kunden oder
// dieser Prüfung, gemerkt bis der Browser geschlossen wird, sonst std. Den Tab wechseln legt keinen Eintrag für „Zurück“ an.
const TAB_KEY = 'mxcheck-tabs' + PROFIL;
function tabsGemerkt() { try { return JSON.parse(sessionStorage.getItem(TAB_KEY) || '{}') || {}; } catch (e) { return {}; } }
function tabWahl(seite, id, ids, gewuenscht, std) {
  const l = tabsGemerkt(), k = seite + ':' + id, da = function (x) { return ids.indexOf(x) >= 0; }, t = da(gewuenscht) ? gewuenscht : da(l[k]) ? l[k] : std;
  if (l[k] !== t) { l[k] = t; try { sessionStorage.setItem(TAB_KEY, JSON.stringify(l)); } catch (e) { /* dann eben nicht gemerkt */ } }
  ui.tab = seite + ':' + t; return t;
}
// tabs: [{ id, titel, anz (Zahl oder Marke, fertiges HTML), inhalt: Funktion }]; knopf: rechts in der Leiste
function tabsHtml(seite, id, tabs, aktiv, knopf) {
  const a = tabs.find(function (t) { return t.id === aktiv; });
  return '<div class="tabs ktabs">' + tabs.map(function (t) { return '<a class="tab' + (t === a ? ' aktiv" aria-current="page' : '') + '" data-tab="' + t.id + '" href="#/' + seite + '/' + id + '/' + t.id + '">' + h(t.titel) + (t.anz ? ' ' + t.anz : '') + '</a>'; }).join('') + (knopf || '') + '</div>' +
    '<p class="drucktitel">' + h(a.titel) + '</p><div class="tabinhalt">' + a.inhalt() + '</div>';
}
function tabZahl(ist, soll) { return soll ? '<span class="anz">' + ist + '/' + soll + '</span>' : ''; }
// Abschnitt in einem Tab
function tabTeil(id, titel, klein, inhalt) { return '<section class="tabteil" data-bereich="' + id + '"><h3>' + h(titel) + (klein ? ' <small>' + klein + '</small>' : '') + '</h3>' + inhalt + '</section>'; }
// Links mit data-tab wechseln nur den Tab der offenen Seite
document.addEventListener('click', function (e) {
  const a = e.target.closest('#main a[data-tab]'); if (!a || !D || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); route();
});
// Knopf „Stundenblatt“: täglich gebraucht, darum immer an derselben Stelle rechts neben den Tabs
function stundenKnopf(p, text, cls, name) { return '<a class="btn stdknopf' + (cls ? ' ' + cls : '') + '" href="#/stunden/' + p.id + '" title="Stundenblatt ' + h(pruefungTitel(p)) + '">' + ICONS.uhr + h(text) + (name ? '<span class="stdname"> ' + h(name) + '</span>' : '') + '</a>'; }

// ---------- Offen/zu merken (1.6.0) ----------
// Klapptexte (klappe) merken sich je Benutzer, ob sie offen sind (reist mit dem Stick), nicht in den Daten.
//   bereiche = { offen: { 'pruefliste:kopf': true, … }, folge: {} }. Bis 1.9.1 standen darin auch die Bereiche von Kundenblatt und Prüfung samt Reihenfolge (folge).
const BER_KEY = 'mxcheck-bereiche' + PROFIL; // bis 1.6.0-vorab.2: je PC; wird einmal vom Benutzer übernommen
function ber() {
  let b = bEinst('bereiche'); if (b && b.offen && b.folge) return b;
  try { b = JSON.parse(lsLesen(BER_KEY) || 'null'); } catch (e) { b = null; }
  if (!b || !b.offen || !b.folge) return { offen: {}, folge: {} };
  // ohne neuen Zeitstempel: sonst würde ein alter Stand dieses PCs die übrigen Einstellungen auf dem Stick überschreiben
  (benutzer() || ES.gast).bereiche = b; esSpeichern(); lsLoeschen(BER_KEY);
  return b;
}
function berOffen(k, std) { const o = ber().offen[k]; return o === undefined ? std : o; }
function berOffenSetzen(k, offen) { const b = ber(); b.offen[k] = offen; bEinstSetzen('bereiche', b); }
function klappe(k, std, kopf, inhalt, cls) { return '<details class="' + (cls || '') + '" data-klappe="' + k + '" data-std="' + (std ? 1 : 0) + '"' + (berOffen(k, std) ? ' open' : '') + '><summary>' + kopf + '</summary>' + inhalt + '</details>'; }
function neuZeichnen() { route(); }
window.addEventListener('hashchange', route);
// Zeile über der Überschrift (1.6.0): zurück, dahinter der Kunde (stand bis 1.5.1 in der Kopfzeile und brauchte dort zu viel Platz)
function pfadZeile(kid, links) {
  const k = kid && finde('kunden', kid);
  return '<div class="kopfzeile">' + links.map(function (l, i) { return '<a href="' + l[0] + '">' + (i ? '' : '← ') + h(l[1]) + '</a>'; }).join('') +
    (k ? '<span class="kpfkunde">Kunde: ' + (links[0][0] === '#/kunde/' + kid ? '<span class="kname">' + h(k.name) + '</span>' : '<a class="kname" href="#/kunde/' + kid + '">' + h(k.name) + '</a>') + ' · <a href="#/menu">anderen Kunden wählen</a></span>' : '') + '</div>';
}

// ---------- Bausteine ----------
function feld(label, inner, cls) { return '<label class="feld ' + (cls || '') + '"><span>' + label + '</span>' + inner + '</label>'; }
// 1.4.0: Kürzel-Felder der Mitarbeiter-Tabelle nach einer Änderung sofort nachziehen (Initialen, doppelte gelb)
const KZ_DOPPELT_TITEL = 'Dieses Kürzel haben mehrere Mitarbeiter – zur eindeutigen Zuordnung ein anderes eintragen (z. B. mit zweitem Buchstaben)';
function maKzMarkieren() {
  const felder = Array.prototype.slice.call(document.querySelectorAll('input.kz[data-b^="ma:"]'));
  const anz = {}; alle('mitarbeiter').forEach(function (m) { const k = maKuerzel(m).toUpperCase(); if (k) anz[k] = (anz[k] || 0) + 1; }); // auch die eingeklappten Inaktiven
  const ma = felder.map(function (i) { const m = finde('mitarbeiter', i.dataset.b.split(':')[1]); const k = m ? maKuerzel(m).toUpperCase() : ''; return { i: i, m: m, k: k }; });
  ma.forEach(function (x) { if (!x.m) return; x.i.placeholder = maInitialen(x.m); const d = !!x.k && anz[x.k] > 1; x.i.classList.toggle('doppelt', d); if (d) x.i.title = KZ_DOPPELT_TITEL; else x.i.removeAttribute('title'); });
}
function inp(bind, val, typ, extra) { return '<input type="' + (typ || 'text') + '" data-b="' + bind + '" value="' + h(val) + '" ' + (extra || '') + '>'; }
function sel(bind, val, opts, leerText, attr) {
  let o = leerText != null ? '<option value="">' + h(leerText) + '</option>' : '';
  opts.forEach(function (x) { const v = typeof x === 'object' ? x.v : x, t = typeof x === 'object' ? x.t : x; o += '<option value="' + h(v) + '"' + (String(v) === String(val == null ? '' : val) ? ' selected' : '') + '>' + h(t) + '</option>'; });
  return '<select ' + (bind ? 'data-b="' + bind + '"' : '') + ' ' + (attr || '') + '>' + o + '</select>';
}
function kundeName(id) { const k = finde('kunden', id); return k ? k.name : '–'; }
// Hinweise / Besonderheiten je Kunde und Zentrale (1.0.3, wie Betreiberbuch; nicht im Export)
// 1.10.0: überall eine Zeile. Passt der Text nicht hinein, zeigt „mehr“ den Rest. „bearbeiten“ öffnet das Feld auf dem Kundenblatt oder in der Zentrale.
function hinweisFeld(typ, rec, titel) {
  const text = String(rec.hinweise || '').trim();
  if (ui.hinweisNeu !== rec.id) return text ? hinweisAnzeige(rec, 'Hinweis') : '<div class="hinweisneu"><button class="btn klein dezent" data-a="hinweisNeu" data-id="' + rec.id + '" title="' + h(titel) + ': worauf man achten muss, z. B. Schlüssel beim Pförtner">+ Hinweis eintragen</button></div>';
  return '<div class="hinweisbox"><label for="hinweisText"><b>Hinweise / Besonderheiten</b> <small>' + h(titel) + ' – worauf man achten muss (nicht im Export)</small></label>' +
    '<textarea id="hinweisText" autofocus rows="' + Math.min(8, Math.max(2, String(rec.hinweise || '').split('\n').length)) + '" data-b="' + typ + ':' + rec.id + ':hinweise" placeholder="z. B. Schlüssel beim Pförtner, Zentrale im Keller, Melder in Halle 3 nur mit Hubsteiger …">' + h(rec.hinweise || '') + '</textarea>' +
    '<div class="leiste"><button class="btn klein" data-a="hinweisFertig" data-id="' + rec.id + '">Fertig</button></div></div>';
}
// b.dataset.ziel: Das Feld steht auf einer anderen Seite
AKT.hinweisNeu = function (b) { ui.hinweisNeu = b.dataset.id; if (b.dataset.ziel) { location.hash = b.dataset.ziel; return; } neuZeichnen(); const f = $('#hinweisText'); if (f) f.focus(); };
AKT.hinweisFertig = function (b) { ui.hinweisNeu = ''; neuZeichnen(); const f = $('[data-a="hinweisNeu"][data-id="' + b.dataset.id + '"]'); if (f) f.focus({ preventScroll: true }); };
function hinweisAnzeige(rec, titel, ziel) {
  const t = String((rec || {}).hinweise || '').trim(), s = 'hinweis:' + (rec || {}).id; if (!t) return '';
  return '<div class="hinweisbox einzeilig hwbox"><b title="Hinweise / Besonderheiten">' + h(titel) + '</b><details class="hwkurz"' + (ui.auOffen[s] ? ' open' : '') + ' data-augrp="' + s + '" data-std="0"><summary><span class="hwt">' + h(t) + '</span><span class="hwmehr"></span></summary></details>' +
    '<button class="btn klein dezent" data-a="hinweisNeu" data-id="' + rec.id + '"' + (ziel ? ' data-ziel="' + ziel + '"' : '') + '>bearbeiten</button></div>';
}
function hinweisKunde(kid, titel) { return hinweisAnzeige(finde('kunden', kid), titel, '#/kunde/' + kid); }
// „mehr“ nur, wenn der Text nicht in die Zeile passt
function hinweisMessen() { $$('#main .hwkurz').forEach(function (d) { const t = $('.hwt', d); d.classList.toggle('passt', !d.open && t.scrollWidth <= t.clientWidth + 1); }); }
window.addEventListener('resize', function () { if (D) hinweisMessen(); });
// Hinweis einer Zentrale in der Tabelle „Prüflisten“: eine schmale Zeile, „mehr“ zeigt den ganzen Text, „bearbeiten“ steht immer dahinter
function hinweisZeile(z) {
  const t = String(z.hinweise || '').trim(), s = 'hinweis:' + z.id; if (!t) return '';
  return '<div class="hwz"><details class="hwkurz"' + (ui.auOffen[s] ? ' open' : '') + ' data-augrp="' + s + '" data-std="0"><summary title="Hinweise / Besonderheiten">' + ICONS.warnung + '<span class="hwt">' + h(t) + '</span><span class="hwmehr"></span></summary></details><a href="#/zentrale/' + z.id + '">bearbeiten</a></div>';
}
// Suche in Aufbau/Prüfliste: 1.3.0 auch Modul, Loop und Adresse (z. B. „GW“, „S1-M7“)
function melderSuchfelder(r, mitBem) { return [r.gruppe, r.typ, r.ort, r.ebene, r.stgrp, r.relais, r.einbau, r.modul, r.loop, r.adresse].concat(mitBem ? [r.bemerkung] : []); }
function suchfeld(k) { return '<input class="suche" placeholder="Suchen, z. B. LB14 &amp; LB16" title="Mehrere Begriffe mit &amp; , oder | trennen = alle Treffer zu einem der Begriffe. Leerzeichen = alle Wörter müssen vorkommen." data-filter="' + k + '" value="' + h(ui.filter[k] || '') + '">'; }
// Umfang nach Zeilenart, z. B. „173 Loop · 10 GW · 23 StLi · 3 Relais · 37 Aktoren“
function umfangText(z) {
  const n = {}; z.melder.forEach(function (r) { const k = r.art === 'steuer' ? 'stli' : r.art; n[k] = (n[k] || 0) + 1; });
  const t = [['loop', 'Loop'], ['grenzwert', 'GW'], ['stli', 'StLi'], ['relais', 'Relais'], ['aktor', 'Aktoren'], ['manuell', 'von Hand']].filter(function (x) { return n[x[0]]; }).map(function (x) { return n[x[0]] + ' ' + x[1]; });
  return t.join(' · ');
}
function zKurztitel(z) { return zKuerzel(z) + (z.name && z.name !== zKuerzel(z) ? ' · ' + z.name : ''); }
// Auswahllisten: Rolle zuerst, z. B. „Unterzentrale 3 · Lager / Versand (6-…)“ (1.0.3)
function zAuswahlName(z) { return zKurztitel(z) + (z.tp ? ' (' + z.tp + ')' : ''); }
// 1.4.0: überall gleich „UZ4 · Name“, Technischer Platz in Klammern dahinter bzw. klein darunter
function zName(z) { return z ? zKurztitel(z) + (z.tp ? ' (' + z.tp + ')' : '') : 'ohne Zentrale'; }
function maName(id) { const m = finde('mitarbeiter', id); return m ? m.name : '?'; }
function maSortiert() { return alle('mitarbeiter').slice().sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'de', { sensitivity: 'base' }); }); }
function aktiveMA() { return maSortiert().filter(function (m) { return m.aktiv !== false; }); }
function vonKunde(k, kid) { return alle(k).filter(function (x) { return x.kundeId === kid; }); }
function zentralenVon(kid) { return vonKunde('anlagen', kid).sort(zSortierung); }
// Summe der Stunden einer Liste von Zeiteinträgen (fehlende Werte zählen 0)
function stdSumme(zeiten) { return zeiten.reduce(function (s, z) { return s + (Number(z.std) || 0); }, 0); }
function stdVonMa(a, maId) { return stdSumme(a.zeiten.filter(function (z) { return z.mitarbeiterId === maId; })); }
function ist(a) { return stdSumme(a.zeiten); }
// Richtzeit, Ist und Belastung (in %) einer Liste von Aufträgen
function summen(list) {
  const rz = list.reduce(function (t, a) { return t + (Number(a.richtzeit) || 0); }, 0), i = list.reduce(function (t, a) { return t + ist(a); }, 0);
  return { rz: rz, ist: i, prozent: rz ? Math.round(i / rz * 100) : 0 };
}
function belastungKlasse(p) { return p > 100 ? 'ueber' : p > 85 ? 'knapp' : ''; } // gleiche Farben für Auftrag und Summen (1.2.1)
// Gelöschter Kunde, an dem danach noch gearbeitet wurde (1.9.1, siehe geloeschteKundenHolen): Hinweis im Hauptmenü und auf dem Kundenblatt
function wiederDaHtml(k) {
  const l = k ? [k] : alle('kunden').filter(function (x) { return x.wiederDa; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'de'); }); if (!l.length || !l[0].wiederDa) return '';
  return '<div class="hinweisbox pruefen maaehnlich"><b>Bitte prüfen: ' + (k ? 'Dieser Kunde war gelöscht und ist wieder da.' : l.length === 1 ? 'Ein gelöschter Kunde ist wieder da.' : l.length + ' gelöschte Kunden sind wieder da.') + '</b>' + l.map(function (x) {
    return '<div class="mapaar"><span>' + (k ? '' : '<a href="#/kunde/' + x.id + '"><b>' + h(x.name) + '</b></a><br>') + '<small class="hinweis">Er wurde gelöscht, aber ' + h(x.wiederDa.was) + ' hat noch jemand gearbeitet. Damit nichts verloren geht, wurde alles wiederhergestellt.</small></span> <button class="btn klein" data-a="wiederDaOk" data-id="' + x.id + '">Kunde behalten</button> <button class="btn klein dezent" data-a="kundeLoeschen" data-id="' + x.id + '">Kunde löschen …</button></div>';
  }).join('') + '</div>';
}
// Mehrere Prüfungen im selben Quartal (1.9.1): Zusammenführen anbieten, nie von selbst
function pruefungDoppeltHtml(kid) {
  const l = pruefungenVon(kid).sort(function (a, b) { return prNr(b) - prNr(a) || (a.id < b.id ? -1 : 1); }), paare = [];
  l.forEach(function (a, i) { l.slice(i + 1).forEach(function (b) { if (prNr(a) === prNr(b) && (a.nichtGleich || []).indexOf(b.id) < 0 && (b.nichtGleich || []).indexOf(a.id) < 0) paare.push([a, b]); }); }); if (!paare.length) return '';
  return '<div class="hinweisbox pruefen maaehnlich"><b>Bitte prüfen: Vielleicht dieselbe Prüfung, doppelt angelegt?</b>' + paare.map(function (p) {
    return '<div class="mapaar"><span>' + p.map(function (x) { return '<a href="#/pruefung/' + x.id + '"><b>' + h(pruefungKurz(x)) + '</b></a> <small class="hinweis">(' + h(pruefungUmfang(x)) + ')</small>'; }).join(' und ') + '</span> <button class="btn klein" data-a="pruefungZusammen" data-id="' + p[0].id + '" data-ziel="' + p[1].id + '">Zusammenführen …</button> <button class="btn klein dezent" data-a="pruefungNichtGleich" data-id="' + p[0].id + '" data-ziel="' + p[1].id + '">Sind verschiedene Prüfungen</button></div>';
  }).join('') + '</div>';
}
function pruefungUmfang(p) { const au = auftraegeDerPruefung(p).alle; return [p.status, p.beginn ? de(p.beginn) + (p.ende && p.ende !== p.beginn ? ' – ' + de(p.ende) : '') : 'ohne Zeitraum', mehrzahl(au.length, 'Auftrag', 'Aufträge') + (au.length ? ' mit ' + stdKurz(summen(au).ist) : '')].join(', '); }
function belastungsBalken(a, ohneZahl) {
  const r = Number(a.richtzeit) || 0, i = ist(a); const p = r ? Math.round(i / r * 100) : 0;
  return '<div class="belastung ' + belastungKlasse(p) + '"><i style="width:' + Math.min(100, p) + '%"></i></div>' + (r && ohneZahl ? '' : '<small>' + (r ? (p > 100 ? ICONS.warnung : '') + p + ' %' : 'keine Richtzeit') + '</small>');
}
// Status als Marke: Symbol + Text, nie nur die Farbe
const STATUS_SYMBOL = { offen: 'kreis', geplant: 'uhr', 'in Arbeit': 'halb', abgeschlossen: 'haken' };
const STATUS_TAG = function (s) { return '<span class="tag ' + String(s || '').replace(/\s/g, '') + '">' + (ICONS[STATUS_SYMBOL[s]] || '') + h(s) + '</span>'; };

// ---------- Ansichten ----------
const VIEWS = {};

// Stand der Prüfung eines Quartals für die Kundenkarte (1.6.0): Streifen links in einer Farbe, daneben immer das Wort.
// Begonnen = erster Melder abgehakt (oder n.m.) oder erste Zeit im Auftrag der Prüfung. Mehrere Prüfungen: die am weitesten offene zuerst.
function pruefungBegonnen(p) {
  if (auftraegeDerPruefung(p).haupt.some(function (a) { return (a.zeiten || []).length; })) return true;
  return pruefungZentralen(p).some(function (z) { const hk = ((z.pruefjahre || {})[p.jahr] || {}).haken || {}; return z.melder.some(function (r) { return (hk[r.id] || {})[p.quartal]; }); });
}
// Nicht abgeschlossene Prüfungen (1.10.0): Ab dem Tag nach dem geplanten Ende steht überall ein Hinweis. Ohne Ende zählt das Ende des Quartals.
function pruefungEnde(p) { const q = iso(new Date(p.jahr, p.quartal * 3, 0)); return p.ende || (p.beginn > q ? p.beginn : q); }
function endeVorbei(p, tage) { if (p.status === 'abgeschlossen') return false; const d = parseIso(pruefungEnde(p)); d.setDate(d.getDate() + (tage || 0)); return iso(d) < heute(); }
function nichtAbgeschlossenText(l) { return l.length === 1 ? pruefungKurz(l[0]) + ' noch nicht abgeschlossen' : l.length + ' Prüfungen noch nicht abgeschlossen'; }
function nichtAbgeschlossenHtml(kid) {
  const l = pruefungenVon(kid).filter(function (p) { return endeVorbei(p); }); if (!l.length) return '';
  return '<div class="hinweisbox pruefen einzeilig"><b>' + h(nichtAbgeschlossenText(l)) + '</b><span>' + (l.length === 1 ? (l[0].ende ? 'Geplantes Ende war der ' : 'Das Quartal endete am ') + de(pruefungEnde(l[0])) + '. <a href="#/pruefung/' + l[0].id + '">Zur Prüfung</a>' :
    l.map(function (p) { return '<a href="#/pruefung/' + p.id + '">' + h(pruefungKurz(p)) + '</a>'; }).join(' · ')) + '</span></div>';
}
// Offene Prüfungen aus früheren Quartalen, neueste zuerst: Sie bleiben sichtbar, bis sie abgeschlossen sind, auch im neuen Jahr
function offenVonFrueher(pr, vor) { return pr.filter(function (p) { return p.status !== 'abgeschlossen' && prNr(p) < vor; }).sort(neuestePruefungZuerst); }
function quartalStand(pr, q) {
  const qt = 'Q' + q % 10 + '/' + Math.floor(q / 10), l = pr.filter(function (p) { return prNr(p) === q; }), offen = l.filter(function (p) { return p.status !== 'abgeschlossen'; });
  const beg = offen.find(pruefungBegonnen), p = beg || offen[0] || l[0];
  const x = !p ? ['grau', 'keine Prüfung angelegt', 'Grau = in diesem Quartal keine Prüfung angelegt'] : beg ? ['gelb', prArt(p) + ' begonnen', 'Gelb = Prüfung begonnen'] :
    offen.length ? ['blau', prArt(p) + ' angelegt', 'Blau = Prüfung angelegt, noch nicht begonnen'] : ['gruen', prArt(p) + ' abgeschlossen', 'Grün = Prüfung abgeschlossen'];
  return { p: p, qt: qt, farbe: x[0], text: qt + ': ' + x[1], hinweis: x[2] };
}
// Hauptmenü: Kunde wählen oder anlegen
VIEWS.menu = function () {
  const f = (ui.filter.kunden || '').trim().toLowerCase();
  // 1.8.0: „Nur meine Kunden“; die Suche findet immer alle
  const kw = kundenWahl(), nur = kw === 'meine', meine = nur && meineKunden(), anzahl = alle('kunden').length;
  const nummern = {}; if (f.length > 1) alle('auftraege').forEach(function (a) { if (a.auftragsnummer) nummern[a.kundeId] = (nummern[a.kundeId] || '') + ' ' + a.auftragsnummer; });
  const offen = alle('auftraege').filter(function (a) { return a.status !== 'abgeschlossen'; }), mitOffen = {}; offen.forEach(function (a) { mitOffen[a.kundeId] = true; });
  const list = alle('kunden').filter(function (k) {
    if (!f) return (!meine || meine[k.id]) && (kw !== 'offen' || mitOffen[k.id]);
    const tps = zentralenVon(k.id).map(function (z) { return z.tp + ' ' + z.name; }).join(' ');
    return filterPasst([k.name, k.plz, k.ort, tps], f) || (nummern[k.id] && filterPasst([nummern[k.id]], f));
  }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  const weg = anzahl - list.length, wahl = function (v, t) { const an = v === kw; return '<button class="btn klein' + (an ? ' aktivbtn' : '') + '" data-a="kundenWahl" data-v="' + v + '" aria-pressed="' + an + '">' + t + '</button>'; };
  const treffer = f ? suchTreffer(f).filter(function (g) { return g.titel !== 'Kunden'; }) : [];
  return '<div class="menukopf"><h2>Hauptmenü</h2><p>Welcher Kunde soll bearbeitet werden?</p></div>' +
    '<div class="leiste"><input class="suche gross" autofocus placeholder="Kunde, Ort, TP oder Auftragsnummer …" data-filter="kunden" value="' + h(ui.filter.kunden || '') + '">' +
    '<button class="btn primaer" data-a="kundeNeuDialog">+ Neuen Kunden anlegen</button></div>' +
    (anzahl ? '<div class="leiste kundenwahl">' + wahl('alle', 'Alle Kunden') + wahl('meine', 'Nur meine Kunden') + wahl('offen', 'Mit offenen Aufträgen') +
      (kw !== 'alle' && f ? '<span class="hinweis">Die Suche findet immer alle Kunden.</span>' : nur && !meine ? '<span class="hinweis">' + h(benutzerName(benutzer())) + ' steht nicht in der Mitarbeiterliste, darum werden alle Kunden gezeigt.</span>' : kw !== 'alle' && weg ? '<span class="hinweis">' + mehrzahl(weg, 'Kunde', 'Kunden') + ' ausgeblendet. Die Suche findet immer alle.</span>' : '') + '</div>' : '') +
    (f ? '' : hilfeHinweisHtml() + wiederDaHtml() + kundenAehnlichHtml()) +
    (list.length ? '<div class="kundenkarten">' + list.map(function (k) {
      const zs = zentralenVon(k.id);
      const of = offen.filter(function (a) { return a.kundeId === k.id; }).length;
      // Stand im laufenden Quartal, dazu offene Prüfungen von früher (1.10.0). Gibt es im laufenden Quartal keine, zählt die von früher auch für den Streifen.
      // „Zuletzt“ nur, wenn es beides nicht gibt.
      const pr = pruefungenVon(k.id), q = quartalNr(heute()), jetzt = quartalStand(pr, q), alt = offenVonFrueher(pr, q).map(prNr).filter(function (n, i, l) { return l.indexOf(n) === i; }).slice(0, 2).map(function (n) { return quartalStand(pr, n); }),
        stand = jetzt.p || !alt.length ? [jetzt].concat(alt) : alt, qs = stand[0], letzte = qs.p ? null : pr.find(function (p) { return prNr(p) < q; });
      let vorbei = pr.filter(function (p) { return endeVorbei(p); }); // ersetzt „begonnen“ oder „angelegt“, damit je Quartal nur eine Zeile steht
      return '<a class="kundenkarte" href="#/kunde/' + k.id + '"><i class="kstreif ' + qs.farbe + '" title="' + qs.hinweis + '"></i><b title="' + h(k.name) + '">' + h(k.name) + '</b>' + '<span>' + (String(k.ort || '').trim() ? h(kundeOrt(k)) : (k.plz ? h(k.plz) + ' ' : '') + '<span class="fehlt">Ort fehlt</span>') + '</span>' +
        '<small>' + mehrzahl(zs.length, 'Zentrale', 'Zentralen') + (zs[0] ? ' · ' + (zs[0].tp ? h(zs[0].tp) : 'TP fehlt') : '') + '</small>' +
        stand.map(function (x) {
          const v = vorbei.filter(function (p) { return x.p && prNr(p) === prNr(x.p); }); vorbei = vorbei.filter(function (p) { return v.indexOf(p) < 0; });
          return v.length ? '<small class="kwarn">' + ICONS.warnung + h(x.qt + ': ' + (v.length > 1 ? v.length + ' Prüfungen' : prArt(v[0])) + ' nicht abgeschlossen') + '</small>' : '<small title="' + x.hinweis + '">' + h(x.text) + '</small>';
        }).join('') + (vorbei.length ? '<small class="kwarn">' + ICONS.warnung + mehrzahl(vorbei.length, 'ältere Prüfung', 'ältere Prüfungen') + ' nicht abgeschlossen</small>' : '') + (letzte ? '<small>Zuletzt: ' + h(pruefungKurz(letzte)) + '</small>' : '') +
        (of ? '<small>' + mehrzahl(of, 'offener Auftrag', 'offene Aufträge') + '</small>' : '') + '</a>';
    }).join('') + '</div>' : '<p class="leer">' + (f ? 'Kein Kunde gefunden. Leg ihn über „Neuen Kunden anlegen“ an.' : meine && weg ? 'Für dich ist seit Beginn des letzten Jahres kein Kunde geplant oder gebucht.' : kw === 'offen' && weg ? 'Kein Kunde hat gerade offene Aufträge.' : 'Noch keine Kunden. Leg den ersten Kunden an.') + '</p>') +
    (treffer.length ? '<div class="karte suchtreffer">' + suchGruppenHtml(treffer, f) + '</div>' : '');
};

// Kundenblatt
VIEWS.kunde = function (id, tab) {
  const k = finde('kunden', id); if (!k || k.geloescht) return '<p>Kunde nicht gefunden. <a href="#/menu">Zum Hauptmenü</a></p>';
  const zs = zentralenVon(id);
  const jahr = ui.jahr[id] || aktJahr();
  const pr = vonKunde('pruefungen', id);
  const au = auftraegeSortieren(vonKunde('auftraege', id));
  const B = 'kunde:' + id + ':';
  const frueher = jahr === aktJahr() ? offenVonFrueher(pr, jahr * 10) : [], lauf = laufendePruefung(id), ueber = fristenZahl(fristenVon(id)).ueber;
  const quartal = k.turnus === 'quartal';
  const karte = function (p) {
    const st = pruefungStand(p);
    return '<a class="qkarte ' + prArt(p).toLowerCase() + '" href="#/pruefung/' + p.id + '"><div class="qtitel">' + p.quartal + '. Quartal ' + p.jahr + '</div><div><b>' + h(prArt(p)) + '</b> ' + STATUS_TAG(p.status) + '</div>' +
      '<div class="balken breit"><i style="width:' + st.prozent + '%"></i></div><small>' + st.text + '</small>' + (p.beginn ? '<small>' + de(p.beginn) + (p.ende ? ' – ' + de(p.ende) : '') + '</small>' : '') + '</a>';
  };
  const jahreMit = Array.from(new Set(pr.map(function (p) { return p.jahr; }))).filter(function (j) { return j !== jahr; }).sort().reverse();
  return pfadZeile(null, [['#/menu', 'Hauptmenü']]) + '<h2><span class="kname">' + h(k.name) + '</span> <small>' + h([k.strasse, kundeOrt(k)].filter(Boolean).join(', ')) + '</small></h2>' + wiederDaHtml(k) + pruefungDoppeltHtml(id) + nichtAbgeschlossenHtml(id) + hinweisFeld('kunde', k, 'Kunde') +
    tabsHtml('kunde', id, [
      { id: 'pruefungen', titel: 'Prüfungen und Aufträge', inhalt: function () {
        return tabTeil('kunde:pruefungen', quartal ? 'Prüfungen' : 'Inspektion und Wartung', '', '<div class="leiste"><button class="btn" data-a="jahrWechsel" data-id="' + id + '" data-v="-1" title="Jahr davor" aria-label="Jahr davor">←</button><b class="jahr">' + jahr + '</b><button class="btn" data-a="jahrWechsel" data-id="' + id + '" data-v="1" title="Jahr danach" aria-label="Jahr danach">→</button><span class="hinweis">' + (quartal ? 'Quartalswartung: jeder Melder einmal im Jahr, verteilt auf vier Termine.' : 'Pro Jahr 3 Inspektionen (1 Melder je Meldegruppe) und 1 Wartung (alle Melder).') + '</span></div>' +
          (frueher.length ? '<p class="qfrueher">Noch offen aus ' + (frueher.every(function (p) { return p.jahr === frueher[0].jahr; }) ? frueher[0].jahr : 'früheren Jahren') + '</p><div class="quartale">' + frueher.slice(0, 4).map(karte).join('') + '</div>' : '') +
          '<div class="quartale">' + [1, 2, 3, 4].map(function (q) {
            const l = pr.filter(function (x) { return x.jahr === jahr && x.quartal === q; }).sort(function (a, b) { return (a.id < b.id ? -1 : 1); }); // zwei Kollegen können dieselbe Prüfung angelegt haben
            const neu = function (art) { return '<button class="btn anlegen" data-a="pruefungNeu" data-id="' + id + '" data-j="' + jahr + '" data-q="' + q + '" data-art="' + art + '">+ ' + art + '</button>'; };
            if (!l.length) return '<div class="qkarte leerq"><div class="qtitel">' + q + '. Quartal ' + jahr + '</div><p class="hinweis">noch nicht angelegt</p><div class="leiste">' + (quartal ? neu(QUARTALSWARTUNG) : neu('Inspektion') + neu('Wartung')) + '</div></div>';
            const karten = l.map(karte);
            return karten.length > 1 ? '<div class="qmehrere">' + karten.join('') + '</div>' : karten[0];
          }).join('') + '</div>' + jahrZeile(id, jahr) +
          (jahreMit.length ? '<details class="karte"><summary><b>Vergangene / andere Jahre</b> (' + jahreMit.join(', ') + ')</summary><table class="liste kompakt" style="margin-top:8px"><thead><tr><th>Jahr</th><th>Quartal</th><th>Art</th><th>Zeitraum</th><th>Stand</th><th>Status</th></tr></thead><tbody>' +
            pr.filter(function (p) { return p.jahr !== jahr; }).sort(neuestePruefungZuerst).map(function (p) {
              return '<tr class="klick" data-go="#/pruefung/' + p.id + '"><td>' + p.jahr + '</td><td>Q' + p.quartal + '</td><td><a class="zeilenlink" href="#/pruefung/' + p.id + '">' + h(prArt(p)) + '</a></td><td>' + de(p.beginn) + (p.ende ? ' – ' + de(p.ende) : '') + '</td><td>' + pruefungStand(p).text + '</td><td>' + STATUS_TAG(p.status) + '</td></tr>';
            }).join('') + '</tbody></table></details>' : '')) +
          tabTeil('kunde:auftraege', 'Aufträge', '', '<div class="leiste">' + auftragNeuKnoepfe(id, '') + '</div>' + kundenAuftraege(id, au));
      } },
      { id: 'zentralen', titel: 'Zentralen', anz: '<span class="anz">(' + zs.length + ')</span>', inhalt: function () {
        return tabTeil('kunde:zentralen', 'Brandmeldezentralen', '', '<div class="leiste"><button class="btn ' + (zs.length ? 'anlegen' : 'primaer') + '" data-a="zentraleNeuDialog" data-id="' + id + '">+ Zentrale hinzufügen</button></div>' +
          (zs.length ? '<table class="liste"><thead><tr><th>Technischer Platz</th><th>Kürzel</th><th>Bezeichnung</th><th>Typ Zentrale</th><th class="r">Melder/Elemente</th><th></th></tr></thead><tbody>' + zs.map(function (z) {
          return '<tr class="klick" data-go="#/zentrale/' + z.id + '"><td><a class="zeilenlink" href="#/zentrale/' + z.id + '">' + (z.tp ? h(z.tp) : '<span class="fehlt">TP fehlt</span>') + '</a></td><td title="' + h(zentralenArt(z)) + '"><b>' + h(zKuerzel(z)) + '</b></td><td>' + h(z.name) + '</td><td>' + (z.zentrale ? h(z.zentrale) : '<span class="fehlt">Typ fehlt</span>') + '</td><td class="r">' + z.melder.length + '</td><td class="r nowrap"><a class="btn klein" href="#/zentrale/' + z.id + '">Öffnen</a></td></tr>';
        }).join('') + '</tbody></table>' : '<p class="leer">Noch keine Zentrale angelegt.</p>'));
      } },
      { id: 'fristen', titel: 'Akkus und Fristen', anz: ueber ? '<span class="ueberfaellig">' + ICONS.warnung + ueber + ' überfällig</span>' : '', inhalt: function () {
        return tabTeil('kunde:fristen', 'Akkus und Fristen', mehrzahl(zs.reduce(function (s, z) { return s + versorgungen(z).length; }, 0), 'Versorgung', 'Versorgungen'), akkuKundenBereich(id));
      } },
      { id: 'daten', titel: 'Kundendaten', inhalt: function () {
        return tabTeil('kunde:daten', 'Kundendaten', '', '<div class="karte"><div class="raster">' +
          feld('Name', inp(B + 'name', k.name)) + feld('Straße', inp(B + 'strasse', k.strasse)) + feld('PLZ', inp(B + 'plz', k.plz)) + feld('Ort', inp(B + 'ort', k.ort)) +
          feld('Notiz', inp(B + 'notiz', k.notiz), 'breit') +
          '</div>' + turnusFelder(k) + '<h4>Ansprechpartner</h4><div class="leiste"><button class="btn klein anlegen" data-a="kontaktNeu" data-id="' + id + '">+ Ansprechpartner</button></div>' + ((k.kontakte || []).length ? '<table class="liste eingabe"><thead><tr><th>Name</th><th>Funktion</th><th>Telefon</th><th>E-Mail</th><th></th></tr></thead><tbody>' + k.kontakte.map(function (c, i) {
            return '<tr>' + ['name', 'funktion', 'telefon', 'email'].map(function (f) { return '<td><input data-kontakt="' + id + ':' + i + ':' + f + '" value="' + h(c[f] || '') + '"' + (f === 'funktion' ? ' placeholder="z. B. Haustechnik"' : '') + '></td>'; }).join('') + '<td><button class="x" data-a="kontaktWeg" data-id="' + id + '" data-i="' + i + '" title="entfernen">×</button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="leer">Noch kein Ansprechpartner.</p>') +
          // 1.6.2: selten Gebrauchtes eingeklappt; mögliche Doppelte meldet das Hauptmenü selbst
          '<details class="verwalten"><summary>Kunde verwalten</summary>' +
          (alle('kunden').length > 1 ? '<div class="leiste"><button class="btn" data-a="kundeZusammen" data-id="' + id + '">Mit anderem Kunden zusammenführen …</button><span class="hinweis">Falls der Kunde doppelt angelegt ist: Zentralen, Prüfungen, Aufträge und Zeiten gehen auf den anderen Kunden über.</span></div>' : '') +
          '<div class="gefahr"><button class="btn loeschen" data-a="kundeLoeschen" data-id="' + id + '">Kunde löschen</button></div></details></div>');
      } }
    ], tabWahl('kunde', id, ['pruefungen', 'zentralen', 'fristen', 'daten'], tab, zs.length ? 'pruefungen' : 'zentralen'), lauf ? stundenKnopf(lauf, 'Stundenblatt', 'primaer', pruefungTitel(lauf)) : '');
};
// drei gleichrangige Knöpfe, auf Kundenblatt und Prüfung gleich
function auftragNeuKnoepfe(kid, pid) {
  return [['Reparatur', 'Reparaturauftrag'], ['Erweiterung', 'Erweiterungsauftrag'], ['Sonstiges', 'Sonstiger Auftrag']].map(function (x) { return '<button class="btn anlegen" data-a="auftragNeu" data-kunde="' + kid + '"' + (pid ? ' data-pruefung="' + pid + '"' : '') + ' data-art="' + x[0] + '">+ ' + x[1] + '</button>'; }).join('');
}

// Reihenfolge (1.0.4): Aufträge aus Inspektion/Wartung zuerst (neuester Zeitraum oben), darin Hauptzentrale, UZ 1, 2, 3 …;
// Extra-Aufträge (Reparatur, Erweiterung, Sonstiges) am Ende.
function auftraegeSortieren(list) {
  return list.slice().sort(function (a, b) {
    const ea = a.pruefungId ? 0 : 1, eb = b.pruefungId ? 0 : 1; if (ea !== eb) return ea - eb;
    if (!ea) { const pa = finde('pruefungen', a.pruefungId) || {}, pb = finde('pruefungen', b.pruefungId) || {}; const q = ((pb.jahr || 0) * 10 + (pb.quartal || 0)) - ((pa.jahr || 0) * 10 + (pa.quartal || 0)); if (q) return q; }
    else { const d = (b.beginn || '').localeCompare(a.beginn || ''); if (d) return d; }
    const r = rollenRang(finde('anlagen', a.zentraleId)) - rollenRang(finde('anlagen', b.zentraleId)); if (r) return r;
    return String(a.auftragsnummer || '').localeCompare(String(b.auftragsnummer || ''));
  });
}
function zZelle(z) { return z ? '<b>' + h(zKuerzel(z)) + '</b>' + (z.name ? ' · ' + h(z.name) : '') + (z.tp ? '<br><small>' + h(z.tp) + '</small>' : '') : '<small>ohne Zentrale</small>'; }
// Spaltenbreiten stehen in style.css (--au-…) und gelten auch für auftragsKopf: Richtzeit, Ist, Rest und Belastung stehen genau untereinander
const AU_COLS = '<colgroup>' + ['nr', 'ze', 'art', 'zr', 'rz', 'ist', 'rest', 'bel', 'st'].map(function (c) { return '<col class="au-' + c + '">'; }).join('') + '</colgroup>';
function auftragsTabelle(list) {
  if (!list.length) return '<p class="leer">Keine Aufträge vorhanden.</p>';
  return '<div class="breitwrap"><table class="liste autab">' + AU_COLS + '<thead><tr><th>Auftragsnr.</th><th>Zentrale</th><th>Art</th><th>Zeitraum</th><th class="r">Richtzeit</th><th class="r">Ist</th><th class="r">Rest</th><th>Belastung</th><th>Status</th></tr></thead><tbody>' +
    list.map(function (a) {
      const i = ist(a), r = Number(a.richtzeit) || 0;
      return '<tr class="klick" data-go="#/auftrag/' + a.id + '"><td><a class="zeilenlink" href="#/auftrag/' + a.id + '">' + h(auftragNr(a)) + '</a>' + (a.beschreibung ? '<br><small class="beschr">' + h(a.beschreibung) + '</small>' : '') + '</td><td>' + zZelle(finde('anlagen', a.zentraleId)) + '</td><td>' + h(aufArt(a)).replace('Quartalsw', 'Quartals&shy;w') + '</td><td>' + de(a.beginn) + (a.ende ? ' – ' + de(a.ende) : '') + '</td><td class="r">' + zahl(r) + '</td><td class="r">' + zahl(i) + '</td><td class="r ' + (r - i < 0 ? 'rot' : '') + '">' + zahl(r - i) + '</td><td>' + belastungsBalken(a) + '</td><td>' + STATUS_TAG(a.status) + '</td></tr>';
    }).join('') + '</tbody>' + (function () {
      const S = summen(list), RZ = S.rz, I = S.ist;
      return '<tfoot><tr class="summe"><td><b>Gesamt</b> <small>(' + mehrzahl(list.length, 'Auftrag', 'Aufträge') + ')</small></td><td></td><td></td><td></td><td class="r"><b>' + zahl(RZ) + '</b></td><td class="r"><b>' + zahl(I) + '</b></td><td class="r ' + (RZ - I < 0 ? 'rot' : '') + '"><b>' + zahl(RZ - I) + '</b></td><td>' + (RZ ? '<div class="balken ' + belastungKlasse(S.prozent) + '"><i style="width:' + Math.min(100, S.prozent) + '%"></i></div><small>' + S.prozent + ' %</small>' : '') + '</td><td></td></tr></tfoot>';
    })() + '</table></div>';
}

// ---------- 1.2.0: Aufträge je Prüfung ----------
// Hauptaufträge = je Zentrale ein Inspektions-/Wartungsauftrag; alles andere, was einer Prüfung zugeordnet ist, sind „weitere Aufträge“.
function istHauptauftrag(a) { return a.art === 'Inspektion' || a.art === 'Wartung'; }
function pruefungVon(a) { const p = a.pruefungId && finde('pruefungen', a.pruefungId); return p && !p.geloescht ? p : null; }
function prNr(p) { return p.jahr * 10 + p.quartal; } // 20264 = 4. Quartal 2026
function neuestePruefungZuerst(a, b) { return prNr(b) - prNr(a); }
function pruefungTitel(p) { return prArt(p) + ' ' + p.jahr + ' Q' + p.quartal; }
function pruefungKurz(p) { return prArt(p) + ' Q' + p.quartal + '/' + p.jahr; }
function auftragNr(a) { return a.auftragsnummer || '(ohne Nr.)'; }
function quartalNr(d) { const x = parseIso(d); return x.getFullYear() * 10 + Math.floor(x.getMonth() / 3) + 1; }
function pruefungenVon(kid) { return vonKunde('pruefungen', kid).sort(neuestePruefungZuerst); }
// laufende Prüfung: offene Prüfung im aktuellen Quartal, sonst die neueste offene (nicht in der Zukunft); abgeschlossene nie (1.2.1)
function laufendePruefung(kid) {
  const pr = pruefungenVon(kid), q = quartalNr(heute());
  return pr.find(function (p) { return prNr(p) === q && p.status !== 'abgeschlossen'; }) || pr.find(function (p) { return prNr(p) <= q && p.status !== 'abgeschlossen'; }) || null;
}
function auftraegeDerPruefung(p) {
  const zs = zentralenVon(p.kundeId);
  const zi = function (a) { const i = zs.findIndex(function (z) { return z.id === a.zentraleId; }); return i < 0 ? 99 : i; };
  const au = alle('auftraege').filter(function (a) { return a.pruefungId === p.id; });
  const haupt = au.filter(istHauptauftrag).sort(function (x, y) { return zi(x) - zi(y); });
  const zusatz = au.filter(function (a) { return !istHauptauftrag(a); }).sort(function (x, y) { return (x.beginn || '').localeCompare(y.beginn || '') || String(x.auftragsnummer || '').localeCompare(String(y.auftragsnummer || '')); });
  return { haupt: haupt, zusatz: zusatz, alle: haupt.concat(zusatz) };
}
// Auswahl „Gehört zur Prüfung“ (1.2.1): offene + laufendes/letztes Jahr, neueste oben; Rest hinter „Ältere Prüfungen …“
function pruefungOpt(p) { return { v: p.id, t: pruefungTitel(p) + (p.status === 'abgeschlossen' ? ' (abgeschlossen)' : '') }; }
function pruefungAuswahl(kid, wert, bind, attr) {
  const pr = pruefungenVon(kid), j = aktJahr();
  const kurz = pr.filter(function (p) { return p.status !== 'abgeschlossen' || p.jahr >= j - 1 || p.id === wert; });
  const opts = kurz.map(pruefungOpt); const rest = pr.length - kurz.length;
  if (rest) opts.push({ v: '__mehr', t: 'Ältere Prüfungen … (' + rest + ')' });
  return sel(bind, wert, opts, '– keine (Extra-Auftrag) –', 'data-prsel="' + kid + '" data-wert="' + h(wert || '') + '" ' + (attr || ''));
}
document.addEventListener('change', function (e) {
  const el = e.target; if (!el.matches || !el.matches('select[data-prsel]')) return;
  if (el.value !== '__mehr') { el.dataset.wert = el.value; return; }
  e.stopImmediatePropagation();
  el.innerHTML = '<option value="">– keine (Extra-Auftrag) –</option>' + pruefungenVon(el.dataset.prsel).map(function (p) { const o = pruefungOpt(p); return '<option value="' + h(o.v) + '">' + h(o.t) + '</option>'; }).join('');
  el.value = el.dataset.wert || ''; el.focus();
}, true);
// Kopfzeile einer Gruppe von Aufträgen (Kundenblatt, Offene Aufträge): feste Spalten, damit Zahlen und Balken untereinander stehen
function auftragsKopf(titel, status, link, list) {
  const S = summen(list), rest = S.rz - S.ist, z = function (t, v, rot) { return '<span class="auz">' + t + ' <b' + (rot ? ' class="rot"' : '') + '>' + zahl(v) + '</b></span>'; };
  return '<span class="aukopf"><b class="auname' + (status ? '' : ' breit') + '">' + h(titel) + '</b>' + (status ? '<span>' + status + '</span>' : '') + '<span>' + link + '</span><small>' + mehrzahl(list.length, 'Auftrag', 'Aufträge') + '</small>' +
    (list.length ? z('Richtzeit', S.rz) + z('Ist', S.ist) + z('Rest', rest, rest < 0) : '<span></span><span></span><span></span>') +
    (S.rz ? '<span class="aubalken"><span class="balken mini ' + belastungKlasse(S.prozent) + '"><i style="width:' + Math.min(100, S.prozent) + '%"></i></span> ' + S.prozent + ' %</span>' : '<span></span>') + '</span>';
}
function summenHtml(list) {
  const S = summen(list), RZ = S.rz, I = S.ist;
  return '<span class="ausumme">Richtzeit <b>' + zahl(RZ) + '</b> · Ist <b>' + zahl(I) + '</b> · Rest <b class="' + (RZ - I < 0 ? 'rot' : '') + '">' + zahl(RZ - I) + '</b> Std.' +
    (RZ ? ' <span class="balken mini ' + belastungKlasse(S.prozent) + '"><i style="width:' + Math.min(100, S.prozent) + '%"></i></span> ' + S.prozent + ' %' : '') + '</span>';
}
// Altaufträge ohne Prüfung: Vorschlag je Prüfung, in deren Quartal die meisten Stunden des Auftrags liegen
function zuordnungsVorschlaege(kid) {
  const pr = pruefungenVon(kid); const grp = {}; const liste = [];
  alle('auftraege').filter(function (a) { return a.kundeId === kid && !pruefungVon(a) && !a.zuordnungNein && a.zeiten.length; }).forEach(function (a) {
    const std = {}; a.zeiten.forEach(function (z) { if (!z.datum) return; const k = quartalNr(z.datum); std[k] = (std[k] || 0) + (Number(z.std) || 0) + 1e-6; });
    const k = Object.keys(std).sort(function (x, y) { return std[y] - std[x]; })[0]; if (!k) return;
    const p = pr.find(function (x) { return prNr(x) === +k; }); if (!p) return;
    if (!grp[p.id]) { grp[p.id] = { p: p, auftraege: [] }; liste.push(grp[p.id]); }
    grp[p.id].auftraege.push(a);
  });
  return liste;
}
function vorschlagHtml(v) {
  const n = v.auftraege.length, p = v.p;
  const ids = v.auftraege.map(function (a) { return a.id; }).join(',');
  return '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> <span>' + mehrzahl(n, 'Auftrag hat', 'Aufträge haben') + ' Zeiten in Q' + p.quartal + ' ' + p.jahr + ' (' + v.auftraege.map(function (a) { return h(auftragNr(a)); }).join(', ') + '). ' +
    (n === 1 ? 'Ihn' : 'Sie') + ' der ' + h(prArt(p)) + ' Q' + p.quartal + ' zuordnen?</span> <button class="btn klein" data-a="zuordnenJa" data-p="' + p.id + '" data-ids="' + ids + '">Zuordnen</button> <button class="btn klein" data-a="zuordnenNein" data-ids="' + ids + '">So lassen</button></div>';
}
function auftragsBlock(schluessel, titel, status, link, list, offenStd, inhaltVorn) {
  const offen = ui.auOffen[schluessel] !== undefined ? ui.auOffen[schluessel] : offenStd;
  return '<details class="karte augruppe"' + (offen ? ' open' : '') + ' data-augrp="' + schluessel + '" data-std="' + (offenStd ? 1 : 0) + '"><summary>' + auftragsKopf(titel, status, link, list) + '</summary>' + (inhaltVorn || '') + auftragsTabelle(list) + '</details>';
}
function kundenAuftraege(kid, au) {
  const lauf = laufendePruefung(kid), alt = [];
  let html = '', altHtml = '', altOffen = 0;
  pruefungenVon(kid).forEach(function (p) {
    const list = auftraegeDerPruefung(p).alle;
    if (!list.length && p !== lauf) return;
    const block = auftragsBlock(kid + ':' + p.id, pruefungTitel(p), STATUS_TAG(p.status), '<a class="klein" href="#/pruefung/' + p.id + '">zur Prüfung</a>', list, p.status !== 'abgeschlossen', '');
    // 1.8.0: abgeschlossene Prüfungen früherer Jahre stehen zusammengeklappt am Ende, offene bleiben immer sichtbar
    if (p.jahr >= aktJahr() || p.status !== 'abgeschlossen') html += block; else { alt.push(p); altHtml += block; altOffen += list.filter(function (a) { return a.status !== 'abgeschlossen'; }).length; }
  });
  const ohne = auftraegeSortieren(au.filter(function (a) { return !pruefungVon(a); }));
  if (ohne.length) {
    const vs = zuordnungsVorschlaege(kid);
    html += auftragsBlock(kid + ':ohne', 'Ohne Prüfung', '', '', ohne, vs.length > 0 || ohne.some(function (a) { return a.status !== 'abgeschlossen'; }), vs.map(vorschlagHtml).join(''));
  }
  if (alt.length) {
    const s = kid + ':aeltere', jahre = alt.map(function (p) { return p.jahr; }).filter(function (j, i, x) { return x.indexOf(j) === i; });
    html += '<details class="karte augruppe aualt"' + (ui.auOffen[s] ? ' open' : '') + ' data-augrp="' + s + '" data-std="0"><summary><b>Ältere Prüfungen (' + alt.length + ')</b> <small>' + jahre.join(', ') + (altOffen ? ' · ' + mehrzahl(altOffen, 'Auftrag', 'Aufträge') + ' noch nicht abgeschlossen' : '') + '</small></summary>' + altHtml + '</details>';
  }
  return html || '<p class="leer">Keine Aufträge vorhanden.</p>';
}

function gruppenSchluessel(r) { if (r.gruppe !== '' && r.gruppe != null) return 'G' + r.gruppe; if (r.stgrp !== '' && r.stgrp != null) return 'S' + r.stgrp; if (r.relais !== '' && r.relais != null) return 'R' + r.modul + '-' + r.relais; return ''; }
// Inspektion: Gruppe erledigt, wenn ein Melder abgehakt ist ODER alle Melder der Gruppe „n.m.“ sind (1.0.3)
function gruppenStand(z, pj, q, p) { // p = Prüfung: „einmal im Jahr“ nimmt Steuergruppen und Relais bei der Inspektion heraus
  const g = {}, ohne = p && p.steuerTurnus === 'jahr';
  z.melder.forEach(function (r) { const k = gruppenSchluessel(r); if (!k || (ohne && istSteuerGruppe(k))) return; const v = (pj.haken[r.id] || {})[q]; const x = g[k] = g[k] || { ok: false, alleNm: true }; if (v === true) x.ok = true; if (v !== 'nm') x.alleNm = false; });
  Object.keys(g).forEach(function (k) { g[k].nm = !g[k].ok && g[k].alleNm; g[k].erledigt = g[k].ok || g[k].nm; });
  return g;
}
function zentraleQuartalStand(z, jahr, q, art, p) {
  if (art === QUARTALSWARTUNG) { const v = quartalsVorschlag(z, p, true); return { ist: v.ist, soll: v.soll, einheit: 'Melder', nm: v.nm }; }
  const pj = z.pruefjahre[jahr] || { haken: {} };
  if (art === 'Wartung') {
    const n = z.melder.filter(function (r) { return (pj.haken[r.id] || {})[q]; }).length;
    const nm = z.melder.filter(function (r) { return (pj.haken[r.id] || {})[q] === 'nm'; }).length;
    return { ist: n, soll: z.melder.length, einheit: 'Melder', nm: nm };
  }
  const gruppen = gruppenStand(z, pj, q, p); const ks = Object.keys(gruppen);
  return { ist: ks.filter(function (k) { return gruppen[k].erledigt; }).length, soll: ks.length, einheit: 'Gruppen', nm: ks.filter(function (k) { return gruppen[k].nm; }).length };
}
// Quartalswartung: „n.m.“ steht neben der Zählung. Ist gar nichts anderes übrig, ist trotzdem alles erledigt.
function standProzent(st) { return st.soll ? Math.round(st.ist / st.soll * 100) : st.nm ? 100 : 0; }
function pruefungStand(p) {
  let i = 0, s = 0, nm = 0; const offen = []; // offen (1.6.2): je Zentrale, was noch fehlt (für die Warnung beim Abschließen)
  pruefungZentralen(p).forEach(function (z) { const st = zentraleQuartalStand(z, String(p.jahr), p.quartal, prArt(p), p); i += st.ist; s += st.soll; nm += st.nm; if (st.ist < st.soll) offen.push({ z: z, n: st.soll - st.ist, soll: st.soll }); });
  return { ist: i, soll: s, offen: offen, prozent: standProzent({ ist: i, soll: s, nm: nm }), text: i + ' / ' + s + (prArt(p) === 'Inspektion' ? ' Gruppen' : ' Melder') + ' geprüft' + (nm && prArt(p) === QUARTALSWARTUNG ? ' · ' + nm + ' n.m.' : '') };
}

// ---------- Melderliste sortieren, Gruppen trennen (1.6.0; Zentrale und Prüfliste, nur Ansicht – der Export bleibt wie bisher) ----------
const SORT_TITEL = { relais: 'Relais', stgrp: 'Stgrp', gruppe: 'Gruppe', melder: 'Melder', typ: 'Typ', einbau: 'Einbau', tausch: 'Tausch bis', ebene: 'Ebene', ort: 'Ort', modul: 'Modul', loop: 'Loop', adresse: 'Adresse', bemerkung: 'Bemerkung' };
// bei Gleichstand: Gruppe → Melder; Adresse → Modul und Loop zuerst (dieselbe Adresse gibt es auf jedem Loop)
const SORT_FOLGE = { gruppe: ['gruppe', 'melder'], melder: ['melder', 'gruppe'], adresse: ['modul', 'loop', 'adresse'], modul: ['modul', 'loop', 'adresse'], loop: ['loop', 'adresse'], stgrp: ['stgrp', 'melder'], relais: ['modul', 'relais'] };
function sortWert(r, k) { if (k === 'tausch' && !wirdGetauscht(r)) return ''; if (k === 'einbau' || k === 'tausch') { const d = einbauDatum(r.einbau); return d ? String(d.jahr * 100 + d.mon) : ''; } return String(r[k] == null ? '' : r[k]).trim(); }
function melderSortieren(zeilen) {
  const s = ui.melderSort; if (!s) return zeilen;
  const felder = SORT_FOLGE[s.k] || [s.k]; const vgl = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
  return zeilen.map(function (r, i) { return { r: r, i: i, w: felder.map(function (f) { return sortWert(r, f); }), leer: sortWert(r, s.k) === '' }; }).sort(function (a, b) {
    if (a.leer !== b.leer) return a.leer ? 1 : -1; // Zeilen ohne Angabe immer ans Ende
    for (let j = 0; j < felder.length; j++) { const x = vgl.compare(a.w[j], b.w[j]); if (x) return s.ab ? -x : x; }
    return a.i - b.i;
  }).map(function (x) { return x.r; });
}
// 1. Klick aufsteigend, 2. absteigend, 3. wieder die normale Reihenfolge
AKT.melderSortieren = function (b) { const k = b.dataset.k, s = ui.melderSort; ui.melderSort = !s || s.k !== k ? { k: k, ab: false } : s.ab ? null : { k: k, ab: true }; neuZeichnen(); };
AKT.melderSortWeg = function () { ui.melderSort = null; neuZeichnen(); };
function sortKoepfe(ks, titel) {
  const s = ui.melderSort;
  return ks.map(function (k) { const an = s && s.k === k; const t = (titel && titel[k]) || SORT_TITEL[k]; return '<th' + (an ? ' aria-sort="' + (s.ab ? 'descending' : 'ascending') + '"' : '') + '><button type="button" class="sortier" data-a="melderSortieren" data-k="' + k + '" title="Nach ' + SORT_TITEL[k] + ' sortieren">' + t + (an ? (s.ab ? ' ▼' : ' ▲') : '') + '</button></th>'; }).join('');
}
function sortHinweis() { const s = ui.melderSort; return s ? '<p class="hinweis sorthinweis">Ansicht sortiert nach ' + SORT_TITEL[s.k] + (s.ab ? ' (absteigend)' : '') + '. Excel und PDF behalten die normale Reihenfolge. <button class="btn klein dezent" data-a="melderSortWeg">Normale Reihenfolge</button></p>' : ''; }
// Klassen je Zeile: gstart = Beginn einer Gruppe (kräftige Linie), gruppe2 = jede zweite Gruppe (leicht hinterlegt).
// Stehen die Gruppen in der gewählten Reihenfolge verstreut (z. B. nach Adresse), entfällt die Trennung – sie wäre nur Unruhe.
function gruppenKlassen(zeilen) {
  const g = zeilen.map(gruppenSchluessel); let bloecke = 0; g.forEach(function (x, i) { if (!i || x !== g[i - 1]) bloecke++; });
  if (bloecke > new Set(g).size * 1.5 + 2) return zeilen.map(function () { return ''; });
  let zwei = true; return g.map(function (x, i) { const neu = !i || x !== g[i - 1]; if (neu) zwei = !zwei; return (neu ? ' gstart' : '') + (zwei ? ' gruppe2' : ''); });
}

// Zentrale: Tabs „Übersicht“ und „Stammdaten und Melder“
VIEWS.zentrale = function (id, modusZ) {
  const z = finde('anlagen', id); if (!z || z.geloescht) return '<p>Zentrale nicht gefunden.</p>';
  const bearbeiten = modusZ === 'bearbeiten';
  const f = (ui.filter['m' + id] || '').toLowerCase();
  const zeilen = z.melder.filter(function (r) { return filterPasst(melderSuchfelder(r, true), f); });
  const jahre = Object.keys(z.pruefjahre).sort().reverse();
  const kopf = pfadZeile(z.kundeId, [['#/kunde/' + z.kundeId, 'Kundenblatt']]) +
    '<h2>' + h(zKurztitel(z)) + ' <small>' + h(z.tp) + ' · ' + h(zentralenArt(z)) + '</small></h2>' +
    '<div class="tabs"><a class="tab ' + (bearbeiten ? '' : 'aktiv') + '" href="#/zentrale/' + id + '">Übersicht</a><a class="tab ' + (bearbeiten ? 'aktiv' : '') + '" href="#/zentrale/' + id + '/bearbeiten">Stammdaten und Melder</a></div>' +
    (bearbeiten ? loeschHinweisListe(z) : loeschOben(z)) + hinweisKunde(z.kundeId, 'Hinweis Kunde') + hinweisFeld('anlage', z, 'Zentrale') +
    (bearbeiten ? '<p class="hinweis"><a href="#/zentrale/' + id + '">Löschanlage, Akkus und AMX findest du in der Übersicht.</a></p>' : '');
  const suche = suchfeld('m' + id);
  if (!bearbeiten) {
    const gruppen = new Set(z.melder.map(gruppenSchluessel).filter(Boolean)).size;
    const sortiert = melderSortieren(zeilen), gkl = gruppenKlassen(sortiert);
    return kopf + '<div class="karte"><div class="infoliste">' +
      '<div><span>Technischer Platz</span><b>' + h(z.tp || '–') + '</b></div><div><span>Bezeichnung</span><b>' + h(z.name || '–') + '</b></div><div><span>Typ Zentrale</span><b>' + h(z.zentrale || '–') + '</b></div>' +
      '<div><span>Installationsort</span><b>' + h(z.installationsort || '–') + '</b></div><div><span>Objekt</span><b>' + h(z.objekt || '–') + '</b></div><div><span>Umfang</span><b>' + z.melder.length + ' Zeilen · ' + gruppen + ' Gruppen</b>' + (z.melder.length ? '<small class="hinweis umfang">' + h(umfangText(z)) + '</small>' : '') + '</div>' +
      (z.reportName ? '<div><span>Aufbau aus Report</span><b>' + h(z.reportName) + (z.reportDatum ? ' (' + de(z.reportDatum) + ')' : '') + '</b></div>' : '') +
      (z.notiz ? '<div><span>Notiz</span><b>' + h(z.notiz) + '</b></div>' : '') + '</div></div>' +
      (jahre.length ? '<div class="leiste"><span>Prüflisten:</span>' + jahre.map(function (j) { return '<a class="btn" href="#/pruefliste/' + id + '/' + j + '">' + j + '</a>'; }).join('') + '</div>' : '') +
      versorgungBereich(z) + amxBereich(z) + loeschBereich(z) +
      '<h3>Aufbau <small>(' + z.melder.length + ' Zeilen)</small></h3>' + (z.melder.length ? tauschHinweis(z.melder) : '') + '<div class="leiste">' + suche + '</div>' +
      sortHinweis() + '<div class="tabwrap"><table class="liste kompakt"><thead><tr>' + sortKoepfe(['relais', 'stgrp', 'gruppe', 'melder', 'typ', 'einbau', 'tausch', 'ebene', 'ort', 'modul', 'loop', 'adresse', 'bemerkung']) + '</tr></thead><tbody>' +
      sortiert.map(function (r, i) { return '<tr class="art-' + r.art + gkl[i] + '"><td>' + h(r.relais) + '</td><td>' + h(r.stgrp) + '</td><td>' + h(r.gruppe) + '</td><td>' + h(r.melder) + '</td><td>' + h(r.typ) + '</td><td>' + h(r.einbau) + '</td>' + tauschZelle(r) + '<td>' + h(r.ebene) + '</td><td>' + h(r.ort) + '</td><td>' + h(r.modul) + '</td><td>' + h(r.loop) + '</td><td>' + h(r.adresse) + '</td><td>' + h(r.bemerkung) + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + (z.melder.length ? '' : '<p class="leer">Noch kein Aufbau. Unter „Stammdaten und Melder“ einen Projektreport übernehmen oder Zeilen von Hand anlegen.</p>');
  }
  const B = 'anlage:' + id + ':'; const gklB = gruppenKlassen(zeilen);
  const gw = (z.gwListe || []).map(function (g) { return { gruppe: g.gruppe, modul: g.modul, linie: g.linie, text: g.text, anzahl: z.gwAnzahl[g.gruppe] != null ? z.gwAnzahl[g.gruppe] : 1 }; });
  // 1.4.0: voller Text als Tooltip (lange Typ-/Ortsangaben)
  const MZ = function (r, k, w) { return '<td><input data-m="' + id + ':' + r.id + ':' + k + '" value="' + h(r[k]) + '"' + (r[k] !== '' && r[k] != null ? ' title="' + h(r[k]) + '"' : '') + (w ? ' style="width:' + w + '"' : '') + '></td>'; };
  return kopf + '<div class="karte"><div class="raster">' +
    feld('Technischer Platz', '<input data-tp="' + id + '" value="' + h(z.tp) + '" placeholder="6-012345-678-90">') +
    rollenFelder(rolleArt(z), rolleNr(z), z.kuerzel, B) + feld('Bezeichnung', inp(B + 'name', z.name, 'text', 'placeholder="z. B. Gaslöschung, Halle 3"')) + feld('Typ Zentrale', sel(B + 'zentrale', z.zentrale, ZENTRALEN, '– wählen –')) +
    feld('Objekt', inp(B + 'objekt', z.objekt)) + feld('Installationsort', inp(B + 'installationsort', z.installationsort), 'breit') + feld('Notiz', inp(B + 'notiz', z.notiz), 'breit') +
    '</div></div>' +
    '<h3>Aufbau <small>(' + z.melder.length + ' Zeilen)</small></h3>' +
    '<div class="leiste"><label class="btn' + (z.melder.length ? '' : ' primaer') + '">Aufbau aus Projektreport (PDF) übernehmen …<input type="file" accept=".pdf" hidden data-import="' + id + '"></label>' + frage('report') +
    '<button class="btn anlegen" data-a="zeileNeu" data-id="' + id + '">+ Zeile</button>' + suche + '</div>' +
    (z.melder.length ? tauschHinweis(z.melder) : '') + melderTauschHinweis(z) +
    (zeilen.length ? '<div class="leiste klein bulk">Für ' + (f ? 'alle ' + zeilen.length + ' gefundenen' : 'alle ' + zeilen.length) + ' Zeilen setzen: <b>Einbau</b> <input id="bulkEinbau" data-entwurf placeholder="MM/JJJJ" style="width:80px"> Ebene <input id="bulkEbene" data-entwurf style="width:80px"> <button class="btn" data-a="bulkSetzen" data-id="' + id + '">Übernehmen</button> <span class="hinweis">Tipp: erst oben suchen (z. B. eine Gruppe), dann nur diese setzen.</span></div>' : '') +
    (gw.length ? '<details class="karte"' + (ui.gwOffen ? ' open' : '') + ' data-gw><summary><b>Grenzwertgruppen</b> – Anzahl Melder je Gruppe (' + gw.length + ' Gruppen, nicht im Report enthalten)</summary><table class="liste kompakt"><thead><tr><th>Gruppe</th><th>Modul / Linie</th><th>Bezeichnung</th><th>Anzahl Melder</th></tr></thead><tbody>' +
      gw.map(function (g) { return '<tr><td>' + h(g.gruppe) + '</td><td>' + h(g.modul) + ' / ' + h(g.linie) + '</td><td>' + h(g.text) + '</td><td><input type="number" min="0" max="99" style="width:60px" data-gw="' + id + ':' + g.gruppe + '" value="' + g.anzahl + '"></td></tr>'; }).join('') + '</tbody></table></details>' : '') +
    '<div class="tabwrap"><table class="liste eingabe"><thead><tr><th>Relais</th><th>Stgrp</th><th>Gruppe</th><th>Melder</th><th>Typ</th><th>Einbau (MM/JJJJ)</th><th>Tausch bis</th><th>Ebene</th><th>Ort</th><th>Modul</th><th>Loop</th><th>Adresse</th><th>Bemerkung (dauerhaft)</th><th></th></tr></thead><tbody>' +
    zeilen.map(function (r, i) {
      return '<tr class="art-' + r.art + gklB[i] + '">' + MZ(r, 'relais', '44px') + MZ(r, 'stgrp', '56px') + MZ(r, 'gruppe', '56px') + MZ(r, 'melder', '40px') + MZ(r, 'typ', '170px') + MZ(r, 'einbau', '70px') + tauschZelle(r) + MZ(r, 'ebene', '56px') + MZ(r, 'ort', '340px') + MZ(r, 'modul', '76px') + MZ(r, 'loop', '36px') + MZ(r, 'adresse', '44px') + MZ(r, 'bemerkung', '180px') +
        '<td><button class="x" title="Zeile löschen" data-a="zeileWeg" data-id="' + id + '" data-r="' + r.id + '">×</button></td></tr>';
    }).join('') + '</tbody></table></div>' +
    '<p class="hinweis">Zeilenfarben: weiß = Loop-Melder, gelb = Grenzwertlinie, blau = Steuergruppe/Aktor, grün = Relais. Einbau als MM/JJJJ eintragen.</p>' +
    '<div class="gefahr"><button class="btn loeschen" data-a="zentraleLoeschen" data-id="' + id + '">Zentrale löschen</button></div>';
};

function exportPfadBeispiel(p) {
  const k = finde('kunden', p.kundeId) || {}; const z = pruefungZentralen(p).filter(function (x) { return x.melder.length; })[0];
  return [ordnerName(k.ort, 'Ohne Ort'), ordnerName(k.name, 'Ohne Kundenname'), z ? ordnerName(z.tp, 'Ohne TP') : 'TP', '01_Melderprüfliste', (z ? prueflistenName(z, p.jahr) : 'HZ1_Melderprüfliste_' + p.jahr) + '.xlsx'].join('\\');
}
// Prüfung (Inspektion/Wartung eines Quartals)
// 1.2.2: beide Tabellen der Prüfung mit gleichen Spalten (exakt untereinander); Auftrag = Beschreibung fett, darunter Nummer + Stunden
const PR_COLS = '<colgroup><col style="width:30%"><col style="width:32%"><col><col style="width:14.5em"></colgroup>';
function prZentrale(z) { return z ? '<b>' + h(zKurztitel(z)) + '</b><br><small>' + h(z.tp) + '</small>' : '<small>ohne Zentrale</small>'; }
function prAuftrag(a) {
  const nr = h(auftragNr(a)), std = zahl(ist(a)) + ' / ' + zahl(a.richtzeit) + ' Std.';
  return a.beschreibung ? '<a href="#/auftrag/' + a.id + '"><b>' + h(a.beschreibung) + '</b></a><br><small>' + nr + ' · ' + std + '</small>'
    : '<a href="#/auftrag/' + a.id + '"><b>' + nr + '</b></a><br><small>' + std + '</small>';
}
// 1.5.0: Abschließen / Wieder öffnen
function standDatum(p) { return p.stand && p.stand.am ? datumDe(p.stand.am) : ''; }
function standText(p) { return p.stand.migriert ? 'beim Update auf 1.5.0' : 'am ' + standDatum(p); }
function standZeile(titel, text, knopf, cls) { return '<div class="hinweisbox einzeilig standbox' + (cls ? ' ' + cls : '') + '"><b>' + titel + '</b><span>' + text + '</span>' + (knopf || '') + '</div>'; }
function standTitel(p) { return p.stand.migriert ? 'Abgeschlossen, Stand vom Update auf 1.5.0' : 'Abgeschlossen am ' + standDatum(p); }
function standBlock(p) {
  if (eingefroren(p)) return standZeile(standTitel(p), 'Melderliste, Haken, Werte von Akkus und AMX sowie der Kopf sind eingefroren. Stunden lassen sich weiter eintragen.', '<button class="btn klein dezent" data-a="pruefungWiederOeffnen" data-id="' + p.id + '">Wieder öffnen …</button>', 'ok');
  return p.stand ? standZeile('Wieder geöffnet', 'Es gilt weiter der Melderstand vom ' + standDatum(p) + ', spätere Änderungen am Aufbau der Zentralen gelten hier nicht.', '<button class="btn klein dezent" data-a="standAktualisieren" data-id="' + p.id + '">Aktuellen Aufbau übernehmen …</button>') : '';
}
// Neue Prüfung, bei der noch nichts eingetragen ist: zuerst Zeitraum und Team
function pruefungNeu(p) { return !eingefroren(p) && (!p.beginn || !(p.mitarbeiter || []).length || !!p.teamVorschlag) && !auftraegeDerPruefung(p).alle.length && !pruefungBegonnen(p); }
VIEWS.pruefung = function (id, tab) {
  const p = finde('pruefungen', id); if (!p || p.geloescht) return '<p>Prüfung nicht gefunden.</p>';
  const zs = pruefungZentralen(p); const zu = eingefroren(p);
  const ag = auftraegeDerPruefung(p); const au = ag.haupt, alleAu = ag.alle;
  const B = 'pruefung:' + id + ':';
  const pTeam = p.mitarbeiter = p.mitarbeiter || [];
  const team = pTeam.map(function (m) { return finde('mitarbeiter', m); }).filter(Boolean);
  const tv = !eingefroren(p) && p.teamVorschlag && team.length && finde('pruefungen', p.teamVorschlag);
  const stand = pruefungStand(p), ak = akkuPruefStand(p), ax = amxStand(p);
  const zeit = p.beginn ? de(p.beginn) + (p.ende ? ' – ' + de(p.ende) : '') : p.ende ? 'bis ' + de(p.ende) : '', offenText = stand.soll - stand.ist > 0 ? ', ' + (stand.soll - stand.ist) + ' offen' : '';
  const chips = function (weg) { return team.map(function (m) { return '<span class="chip">' + h(m.name) + (weg ? ' <button class="x" data-a="maVonPruefung" data-id="' + id + '" data-m="' + m.id + '" title="' + h(m.name) + ' entfernen">×</button>' : '') + '</span>'; }).join(''); };
  // Zeitraum und Team: eine Zeile. Die Felder stehen offen, solange nichts eingetragen oder das Team nur vorgeschlagen ist, sonst nach „Ändern …“.
  const teamTeil = function () {
    if (!zu && (tv || (!zeit && !team.length))) ui.teamAuf = id;
    if (zu || ui.teamAuf !== id) return '<div class="karte teamzeile" data-bereich="pruefung:team"><b>Zeitraum und Team</b><span>' + (zeit || '<span class="hinweis">kein Zeitraum</span>') + '</span>' + (chips(false) || '<span class="hinweis">Kein Team eingetragen.</span>') + (p.notiz ? '<span class="hinweis">Notiz: ' + h(p.notiz) + '</span>' : '') + (zu ? '' : '<button class="btn klein" data-a="teamAendern" data-id="' + id + '">Ändern …</button>') + '</div>';
    const wahl = sel('', '', aktiveMA().filter(function (m) { return pTeam.indexOf(m.id) < 0; }).map(function (m) { return { v: m.id, t: m.name }; }).concat({ v: MA_NEU, t: MA_NEU_TEXT }), '+ Mitarbeiter hinzufügen', 'data-prma="' + id + '"') +
      (team.length ? '<button class="btn klein dezent" data-a="teamLeeren" data-id="' + id + '" title="Alle aus dem Team nehmen (erfasste Zeiten bleiben)">Leeren</button>' : '<span class="hinweis">Wähle aus, wer bei dieser ' + h(prArt(p)) + ' dabei ist. Neue Aufträge übernehmen das Team.</span>');
    return tabTeil('pruefung:team', 'Zeitraum und Team', '', '<div class="karte"><div class="raster">' + feld('Art', sel(B + 'art', prArt(p), pruefungsArten(p.kundeId, prArt(p)))) +
      feld('Beginn', inp(B + 'beginn', p.beginn, 'date')) + feld('Ende', inp(B + 'ende', p.ende, 'date')) + feld('Notiz', inp(B + 'notiz', p.notiz), 'breit') + '</div>' +
      '<h4>Team dieser ' + h(prArt(p)) + '</h4>' + (tv ? '<div class="hinweisbox pruefen teamvorschlag"><b>Bitte prüfen:</b> Team der ' + h(pruefungTitel(tv)) + ' übernommen. Wer diesmal nicht dabei ist, mit × abwählen – oder „Leeren“. <button class="btn klein" data-a="teamPasst" data-id="' + id + '">Passt so</button>' : '') +
      '<div class="leiste">' + chips(true) + wahl + '</div>' + (tv ? '</div>' : '') + (zeit || team.length ? '<div class="leiste"><button class="btn klein" data-a="teamFertig" data-id="' + id + '">Fertig</button></div>' : '') + '</div>');
  };
  const listen = function () {
    return zs.length ? '<table class="liste prtab">' + PR_COLS + '<thead><tr><th>Zentrale</th><th>Auftrag</th><th>Prüfstand' + (p.stand ? ' <small>(Stand ' + de(String(p.stand.am).slice(0, 10)) + ')</small>' : '') + '</th><th></th></tr></thead><tbody>' + zs.map(function (z) {
      const st = zentraleQuartalStand(z, String(p.jahr), p.quartal, prArt(p), p);
      const a = au.filter(function (x) { return x.zentraleId === z.id; }); // nach dem Zusammenführen von Kunden können es zwei sein
      const pz = standProzent(st), offen = Math.max(0, st.soll - st.ist); // hervorgehoben sind alle Zentralen, bei denen noch etwas zu tun ist
      return '<tr><td>' + prZentrale(z) + '</td>' +
        '<td>' + (a.length ? a.map(prAuftrag).join('<br>') : '<button class="btn klein anlegen" data-a="auftragFuerZentrale" data-id="' + id + '" data-z="' + z.id + '">+ Auftrag anlegen</button>') + '</td>' +
        '<td style="min-width:180px"><div class="balken breit"><i style="width:' + pz + '%"></i></div><small>' + (st.soll && st.ist >= st.soll ? ICONS.haken : '') + st.ist + ' / ' + st.soll + ' ' + st.einheit + (st.nm && prArt(p) === QUARTALSWARTUNG ? ' · ' + st.nm + ' n.m.' : '') + (offen ? ' · ' + offen + ' offen' : '') + jahrText(z, String(p.jahr)) + '</small></td>' +
        '<td class="r"><button class="btn' + (offen && !zu ? ' anlegen' : '') + '" data-a="prueflisteOeffnen" data-id="' + id + '" data-z="' + z.id + '">Prüfliste ' + (zu ? 'ansehen' : 'bearbeiten') + '</button></td></tr>' +
        (String(z.hinweise || '').trim() ? '<tr class="hwzeile"><td colspan="4">' + hinweisZeile(z) + '</td></tr>' : '');
    }).join('') + '</tbody></table>' : '<p class="leer">Dieser Kunde hat noch keine Zentrale. <a href="#/kunde/' + p.kundeId + '/zentralen">Zentrale hinzufügen</a></p>';
  };
  const zusatz = function () {
    return ag.zusatz.length ? '<table class="liste prtab">' + PR_COLS + '<thead><tr><th>Zentrale</th><th>Auftrag</th><th>Art</th><th class="r">Status</th></tr></thead><tbody>' + ag.zusatz.map(function (a) {
        return '<tr class="klick" data-go="#/auftrag/' + a.id + '"><td>' + prZentrale(finde('anlagen', a.zentraleId)) + '</td><td>' + prAuftrag(a) + '</td><td>' + h(aufArt(a)) + '</td><td class="r">' + STATUS_TAG(a.status) + '</td></tr>';
      }).join('') + '</tbody></table>' : '<p class="leer">Keine weiteren Aufträge zu dieser ' + h(prArt(p)) + '.</p>';
  };
  // Was vor dem Abschließen noch fehlt, mit dem Weg dorthin
  const offenes = function () {
    const l = [], zeile = function (name, text, ziel, knopf) { l.push('<tr><td><b>' + name + '</b></td><td>' + text + '</td><td class="r"><a class="btn klein" data-tab="' + ziel + '" href="#/pruefung/' + id + '/' + ziel + '">' + knopf + '</a></td></tr>'); }, ohne = planOhneZeiten(p, heute()).tage;
    if (stand.soll - stand.ist > 0) zeile('Prüflisten', h(stand.text) + offenText, 'listen', 'Zu den Prüflisten');
    if (ak.n > ak.gemessen) zeile('Akkus', ak.gemessen + ' von ' + ak.n + ' neu gemessen, sonst gilt der letzte Wert', 'akkus', 'Zu den Akkus');
    if (ax.offen.length) zeile('AMX', amxStandText(p) + ', ' + ax.offen.length + ' offen', 'amx', 'Zu den AMX');
    if (ohne) zeile('Stunden', 'An ' + mehrzahl(ohne, 'geplanten Tag', 'geplanten Tagen') + ' fehlen Zeiten', 'stunden', 'Zu den Stunden');
    return tabTeil('pruefung:offen', 'Was noch offen ist', '', l.length ? '<table class="liste avz offentab"><tbody>' + l.join('') + '</tbody></table>' : '<p class="hinweis">' + ICONS.haken + ' Nichts mehr offen.</p>');
  };
  const aktiv = tabWahl('pruefung', id, ['listen', ax.n ? 'amx' : '', 'akkus', 'stunden', 'abschluss'].filter(Boolean), tab, pruefungNeu(p) ? 'stunden' : 'listen');
  return pfadZeile(p.kundeId, [['#/kunde/' + p.kundeId, 'Kundenblatt']]) +
    '<h2>' + h(prArt(p)) + ' ' + p.quartal + '. Quartal ' + p.jahr + ' ' + STATUS_TAG(p.status) + ' <small>' + [zeit, team.length ? mehrzahl(team.length, 'Mitarbeiter', 'Mitarbeiter') : ''].filter(Boolean).join(' · ') + '</small></h2>' +
    standBlock(p) + loeschHinweisPruefung(p) + hinweisKunde(p.kundeId, 'Hinweis') + jahrErinnerung(p, aktiv) + // die Hinweise der Zentralen stehen in der Tabelle „Prüflisten“
    tabsHtml('pruefung', id, [
      { id: 'listen', titel: 'Prüflisten', anz: tabZahl(stand.ist, stand.soll), inhalt: function () { return tabTeil('pruefung:listen', 'Prüflisten', h(stand.text) + ' · ' + PRUEF_TEXT(p), listen()); } },
      ax.n && { id: 'amx', titel: 'AMX', anz: tabZahl(ax.fertig, ax.n), inhalt: function () { return tabTeil('pruefung:amx', 'Rauchansaugsysteme (AMX)', amxStandText(p), amxPruefBereich(p)); } },
      { id: 'akkus', titel: 'Akkus', anz: tabZahl(ak.gemessen, ak.n), inhalt: function () { return tabTeil('pruefung:akkus', 'Akkus', akkuPruefText(p), akkuPruefBereich(p)); } },
      { id: 'stunden', titel: 'Planung und Stunden', inhalt: function () {
        return teamTeil() + tabTeil('pruefung:stunden', 'Stunden', '', '<div class="leiste"><a class="btn" href="#/stunden/' + id + '">Stundenblatt öffnen</a><button class="btn" data-a="exportStundenPruefung" data-id="' + id + '">Stundenberechnung (Excel)</button></div>' +
          '<div class="karte prsumme"><b>Gesamt dieser ' + h(prArt(p)) + '</b> <small>(' + mehrzahl(alleAu.length, 'Auftrag', 'Aufträge') + ')</small> ' + summenHtml(alleAu) + '</div>') +
          planTeil(p) + tabTeil('pruefung:auftraege', 'Weitere Aufträge', 'Reparatur, Erweiterung, Sonstiges', '<div class="leiste">' + auftragNeuKnoepfe(p.kundeId, id) + '</div>' + zusatz());
      } },
      { id: 'abschluss', titel: 'Abschluss', inhalt: function () {
        return (zu ? '' : offenes()) + tabTeil('pruefung:export', 'Prüflisten exportieren', '', '<div class="karte"><p>Speichert die Melderprüfliste jeder Zentrale als <b>Excel</b> (Original-Vorlage) und <b>PDF</b> in einer festen Ordnerstruktur je Kunde und Zentrale, z. B.:</p>' +
          '<p class="pfadbsp"><code>' + h(exportPfadBeispiel(p)) + '</code></p>' +
          '<p class="hinweis">Als Ziel den obersten Ordner wählen (z. B. den USB-Stick) – die Unterordner Ort, Kunde und Technischer Platz legt MX Check selbst an. Ort und Kunde kommen aus dem Kundenblatt. Zentralen ohne Melder werden übersprungen. Je AMX kommt ihr Betriebsbuch als Excel in den Ordner der Zentrale dazu. Sind Akkus eingetragen, kommt das Akku-Blatt des Kunden als Excel und PDF in seinen Ordner dazu. Die Stundenberechnung hat einen eigenen Knopf unter „Planung und Stunden“.</p>' +
          '<div class="leiste">' + (window.showDirectoryPicker ? '<button class="btn" data-a="exportOrdner" data-id="' + id + '">In Ordner speichern … (z. B. USB-Stick)</button>' : '') + '<button class="btn" data-a="exportZip" data-id="' + id + '">Als ZIP herunterladen</button></div></div>') +
          (zu ? '' : tabTeil('pruefung:abschliessen', 'Abschließen', '', '<div class="leiste"><button class="btn abschluss" data-a="pruefungAbschliessen" data-id="' + p.id + '" title="Stand einfrieren: alte Prüfungen und ihre Exporte ändern sich danach nicht mehr">' + ICONS.haken + 'Prüfung abschließen …</button>' + frage('abschliessen') + '<span class="hinweis">Wenn alles geprüft und exportiert ist: friert Melderliste, Haken, Kopf der Prüflisten und die Werte von Akkus und AMX ein.</span></div>')) +
          '<div class="gefahr"><button class="btn loeschen" data-a="pruefungLoeschen" data-id="' + id + '">Prüfung löschen</button></div>';
      } }
    ].filter(Boolean), aktiv, stundenKnopf(p, 'Stundenblatt', zu ? '' : 'primaer'));
};

// Prüfliste einer Zentrale für ein Jahr
// Warum ein Melder nicht prüfbar war, alle Quartale. Derselbe Text in der Prüfliste und im Export (dort hinter der Bemerkung).
function nmText(pj, rid) {
  const hk = pj.haken[rid] || {};
  return [1, 2, 3, 4].filter(function (n) { return hk[n] === 'nm'; }).map(function (n) { const g = (pj.nmGrund || {})[rid + '_' + n]; return n + 'Q nicht prüfbar' + (g ? ': ' + g : ''); }).join('; ');
}
function pruefjahr(z, jahr) {
  const pj = z.pruefjahre[jahr] = z.pruefjahre[jahr] || {};
  pj.quartale = pj.quartale || {}; pj.haken = pj.haken || {}; pj.bem = pj.bem || {}; return pj;
}
// Zeilen, die die Prüfliste gerade zeigt (Suche + „nur offene“ bzw. „nur Gruppen ohne geprüften Melder“).
// Auch „Alle angezeigten abhaken“ und „Haken zurücksetzen“ arbeiten damit, damit Ausgeblendetes nie mitgeändert wird.
function plAngezeigt(z, pj, q, art, pr) {
  const f = (ui.filter['p' + z.id] || '').toLowerCase(), nurOffen = ui.filter['po' + z.id];
  const v = plModus(pr) === 'vorschlag' ? vorschlagFuer(z, pr).dran : null; // unter „Vorschlag“: wer dran ist, dazu alles in diesem Quartal Eingetragene
  const gs = !v && nurOffen && art === 'Inspektion' ? gruppenStand(z, pj, q, pr) : null;
  return z.melder.filter(function (r) {
    if (!filterPasst(melderSuchfelder(r), f)) return false;
    if (v) return v[r.id] || (!nurOffen && !!(pj.haken[r.id] || {})[q]);
    if (gs) { const g = gs[gruppenSchluessel(r)]; return !!g && !g.erledigt; }
    return !nurOffen || !(pj.haken[r.id] || {})[q];
  });
}
// Fußzeile beim Drucken (links unten auf jedem Blatt), damit einzelne Blätter zuzuordnen sind. Die Seitenzahl steht in style.css (@page quer)
function druckFuss(text) { return '<style>@page quer{@bottom-left{content:"' + String(text).replace(/[^\p{L}\p{N} .,·-]/gu, function (c) { return '\\' + c.codePointAt(0).toString(16) + ' '; }) + '"}}</style>'; }
// Bemerkung in der Prüfliste (1.10.1): Die Zeile bleibt flach, zu langer Text endet mit „…“, die Maus darüber zeigt ihn ganz. Beim Schreiben
// klappt das Feld über der Tabelle auf (nur CSS). Darum zwei Lagen: unten der Text, darüber das Feld, das erst mit dem Fokus sichtbar wird.
function bemText(wert, aus) { return wert ? h(wert) : aus ? '<i>' + h(aus) + '</i>' : ''; }
function bemFeld(k, wert, aus, zu) {
  const t = h(wert || aus || '');
  return '<div class="bemf' + (zu ? ' gesperrt' : '') + '"' + (zu ? ' title="' + (t || 'Nur ansehen') + '"' : '') + '><span class="bemt">' + bemText(wert, aus) + '</span>' +
    (zu ? '' : '<textarea rows="1" data-bem="' + k + '" title="' + t + '" placeholder="' + h(aus || '') + '" aria-label="Bemerkung">' + h(wert || '') + '</textarea>') + '</div>';
}
// Nach einem Haken oder „n.m.“ nur ersetzen, was sich in der Liste geändert hat (1.11.0). Bei langen Listen spart das den größten Teil der Zeit.
// Gerechnet wird wie beim ganzen Neuzeichnen, das Ergebnis ist darum dasselbe. Ändert sich mehr als Zeilen und Leiste, wird ganz neu gezeichnet.
let plLetzte = null;
function plNeuZeichnen() {
  const alt = plLetzte, tb = $('#main table.pruef tbody'), l = $('#main .plleiste'); if (!alt || alt.hash !== location.hash || !tb || !l) return neuZeichnen();
  try { VIEWS.pruefliste.apply(null, location.hash.split('/').slice(2).map(decodeURIComponent)); } catch (e) { plLetzte = null; return neuZeichnen(); }
  const neu = plLetzte; if (neu === alt || neu.rest !== alt.rest || neu.ids !== alt.ids || tb.rows.length !== neu.zeilen.length) return neuZeichnen();
  const fokus = fokusMerken(), t = document.createElement('template'), hoch = l.offsetHeight;
  neu.zeilen.forEach(function (x, i) { if (x === alt.zeilen[i]) return; t.innerHTML = x; tb.rows[i].replaceWith(t.content.firstElementChild); });
  if (neu.leiste !== alt.leiste) { t.innerHTML = neu.leiste; l.replaceWith(t.content.firstElementChild); if ($('#main .plleiste').offsetHeight !== hoch) plMessen(); }
  statusAnzeigen(); infoGlocke(); fokusZurueck(fokus);
}
function geprueftTitel(g) { return !g.pruefung ? '' : g.auto ? 'Kommt aus den gebuchten Stunden. Eigene Eingabe ersetzt den Text.' : 'Von Hand eingetragen. Feld leeren = wieder aus den gebuchten Stunden.'; }
VIEWS.pruefliste = function (id, jahr, pruefungId) {
  const pr = pruefungId && finde('pruefungen', pruefungId);
  // 1.5.0: Prüfung mit eigenem Stand → Melderliste und Prüfliste aus dem Stand
  const se = standEintrag(pr, id);
  if (pr && pr.stand && !se) return pfadZeile(pr.kundeId, [['#/pruefung/' + pr.id, pruefungKurz(pr)]]) + '<p class="leer">Diese Zentrale gehört nicht zum eingefrorenen Stand der Prüfung (später angelegt).</p>';
  const z = se ? standZentrale(pr, se) : finde('anlagen', id); if (!z || (!se && z.geloescht)) return '<p>Zentrale nicht gefunden.</p>';
  const pj = pruefjahr(z, jahr);
  const aq = pr ? pr.quartal : (ui.quartal[id] || aktQuartal()); // nur dieses Quartal ist bearbeitbar
  const zu = eingefroren(pr); const sp = !pr ? standPruefungFuer(z, jahr, aq) : null; const nurLesen = zu || !!sp;
  const bearb = function (n) { return aq === n && !nurLesen; };
  const art = pr ? prArt(pr) : '', modus = plModus(pr), dran = modus ? vorschlagFuer(z, pr).dran : {};
  const nurOffen = ui.filter['po' + id];
  const gs = gruppenStand(z, pj, aq, pr); const gruppeOk = {}; Object.keys(gs).forEach(function (k) { if (gs[k].erledigt) gruppeOk[k] = true; });
  const zeilen = plAngezeigt(z, pj, aq, art, pr);
  const QF = [['jahr', 'Jahr'], ['quartal', 'Quartal'], ['zeitraum', 'Zeitraum'], ['arbeitsauftrag', 'Arbeitsauftrag'], ['geprueft', 'Geprüft durch']];
  const st = zentraleQuartalStand(z, jahr, aq, art || 'Wartung', pr);
  const back = pr ? '#/pruefung/' + pr.id : '#/zentrale/' + id;
  const sortiert = melderSortieren(zeilen), gkl = gruppenKlassen(sortiert), lb = lbGruppen(z);
  const geprueft = {}; [1, 2, 3, 4].forEach(function (n) { geprueft[n] = geprueftFuer(D, z, pj, jahr, n); }); // 1.7.2: aus den gebuchten Stunden
  const kq = pj.quartale[aq] || {}; const kopfText = [['Zeitraum', kq.zeitraum], ['Arbeitsauftrag', kq.arbeitsauftrag], ['Geprüft durch', geprueft[aq].text, geprueftDruck(geprueft[aq])]].map(function (x) { return x[0] + ' <b>' + (x[2] && x[2] !== x[1] ? '<span class="noprint">' + h(x[1]) + '</span><span class="imdruck">' + h(x[2]) + '</span>' : h(x[1] || '–')) + '</b>'; }).join(' · ');
  const oben = pfadZeile(z.kundeId, [[back, pr ? pruefungKurz(pr) : 'Zentrale']]) + druckFuss([kundeName(z.kundeId), zKuerzel(z), 'Melderprüfliste ' + jahr].filter(Boolean).join(' · ')) +
    '<h2>Melderprüfliste ' + h(jahr) + ' <small><span class="imdruck">' + h(kundeName(z.kundeId)) + ' · </span>' + h(zKurztitel(z)) + (z.tp ? ' (' + h(z.tp) + ')' : '') + (art ? ' · ' + h(art) + ' ' + aq + '. Quartal' : '') + '</small></h2>' +
    loeschHinweisListe(z) + hinweisKunde(z.kundeId, 'Hinweis Kunde') + hinweisAnzeige(z, 'Hinweis ' + zKuerzel(z), '#/zentrale/' + z.id) +
    (zu ? standZeile(standTitel(pr), 'Nur ansehen und exportieren. Ändern geht nach „Wieder öffnen“ in der <a href="#/pruefung/' + pr.id + '">' + h(prArt(pr)) + '</a>.', '', 'ok') :
      se ? standZeile('Wieder geöffnet', 'Es gilt der Melderstand vom ' + standDatum(pr) + '. Haken, Bemerkungen und Kopf sind änderbar, Änderungen am Aufbau der Zentrale gelten hier nicht.') :
      sp ? standZeile(aq + '. Quartal nur zum Ansehen', 'Es gehört zur ' + (eingefroren(sp) ? 'abgeschlossenen ' : '') + '<a href="#/pruefliste/' + z.id + '/' + h(jahr) + '/' + sp.id + '">' + h(pruefungTitel(sp)) + '</a> mit eigenem Stand. Dort ansehen' + (eingefroren(sp) ? ' oder nach „Wieder öffnen“ ändern' : ' und ändern') + '.') : '') +
    klappe('pruefliste:kopf', false, '<b>Prüflisten-Kopf</b> ' + aq + '. Quartal: ' + kopfText, '<table class="qkopf"><thead><tr><th></th>' + ['I.', 'II.', 'III.', 'IV.'].map(function (t, i) { return '<th class="' + (aq === i + 1 ? 'akt' : '') + '">' + t + '</th>'; }).join('') + '</tr></thead><tbody>' +
      QF.map(function (q) { return '<tr><th>' + q[1] + '</th>' + [1, 2, 3, 4].map(function (n) { const d = pj.quartale[n] || {}; return '<td class="' + (bearb(n) ? 'akt' : 'nurlesen') + '"><input aria-label="' + q[1] + ' ' + n + '. Quartal" data-q="' + id + ':' + jahr + ':' + n + ':' + q[0] + '" value="' + h(q[0] === 'geprueft' ? geprueft[n].text : d[q[0]]) + '"' + (bearb(n) ? (q[0] === 'geprueft' ? (geprueft[n].pruefung ? ' placeholder="noch keine Stunden"' : '') + ' title="' + h(geprueftTitel(geprueft[n])) + '"' : '') : ' readonly tabindex="-1" title="' + (nurLesen ? 'Nur ansehen' : 'Nur das ' + aq + '. Quartal ist bearbeitbar') + '"') + '>' + (q[0] === 'geprueft' ? '<span class="qdruck">' + h(geprueftDruck(geprueft[n])) + '</span>' : '') + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table>', 'karte plkopf' + (modus === 'vorschlag' ? ' nurzeile' : ''));
    // 1.6.0: eine Leiste (bleibt beim Scrollen oben): Stand, Quartal, Suche, Filter, Abhaken, Export
  const leiste = '<div class="plleiste"><div class="leiste"><span class="plstand" title="' + (st.nm ? (art === QUARTALSWARTUNG ? 'dazu ' : 'davon ') + st.nm + ' nicht prüfbar' : '') + '"><span><b>' + aq + '. Quartal:</b> ' + (st.soll && st.ist >= st.soll ? ICONS.haken : '') + st.ist + ' / ' + st.soll + ' ' + st.einheit + (art === QUARTALSWARTUNG ? ' geprüft' + (st.nm ? ' · ' + st.nm + ' n.m.' : '') : st.nm ? ' <small>(' + st.nm + ' n.m.)</small>' : '') + '</span><span class="balken"><i style="width:' + standProzent(st) + '%"></i></span></span>' +
    (pr ? '' : [1, 2, 3, 4].map(function (n) { return '<button class="btn' + (aq === n ? ' aktivbtn' : '') + '" data-a="quartal" data-id="' + id + '" data-q="' + n + '" aria-pressed="' + (aq === n) + '">' + n + 'Q</button>'; }).join('')) +
    (modus ? plUmschalter(z, pj, pr) : '') +
    suchfeld('p' + id) +
    '<label class="chk"><input type="checkbox" data-filterchk="po' + id + '"' + (nurOffen ? ' checked' : '') + '> ' + (art === 'Inspektion' && modus !== 'vorschlag' ? 'nur Gruppen ohne geprüften Melder' : 'nur offene') + '</label>' +
    (modus === 'vorschlag' && art !== 'Inspektion' ? '<button class="btn" data-a="alleHaken" data-id="' + id + '" data-j="' + jahr + '" data-q="' + aq + '" data-v="1" title="Hakt alle angezeigten Melder ab">Alle abhaken</button>' : !modus && art !== 'Inspektion' && !nurLesen ? '<button class="btn" data-a="alleHaken" data-id="' + id + '" data-j="' + jahr + '" data-q="' + aq + '" data-v="1">Alle ' + zeilen.length + ' angezeigten abhaken</button>' : '') +
    (nurLesen ? '' : '<button class="btn dezent" data-a="alleHaken" data-id="' + id + '" data-j="' + jahr + '" data-q="' + aq + '" data-art="' + h(art) + '" data-v="0" title="Entfernt Haken und n.m. in ' + aq + 'Q, nur in den angezeigten Zeilen">' + (modus ? 'Zurücksetzen …' : 'Haken in ' + aq + 'Q zurücksetzen …') + '</button>') +
    '<span class="plrechts">' + (pr ? stundenKnopf(pr, 'Stundenblatt') : '') + '<button class="btn" data-a="exportPLxlsx" data-id="' + id + '" data-j="' + jahr + '" title="Original-Vorlage">Excel</button><button class="btn" data-a="exportPLpdf" data-id="' + id + '" data-j="' + jahr + '">PDF</button></span></div></div>';
  const text = '<p class="hinweis">' + (modus ? PL_TEXT(pr) : (pr && !zu ? '<span class="noprint">Bearbeitbar ist ' + aq + 'Q (' + h(prArt(pr)) + '), die anderen Quartale sind nur zum Ansehen. </span>' : '') + (art === 'Inspektion' ? 'Grüner Streifen und Haken neben der Gruppe = in dieser Gruppe ist schon ein Melder geprüft. Stehen alle Melder einer Gruppe auf „n.m.“, zählt die Gruppe als erledigt. ' : '') + '„n.m.“ = Prüfen nicht möglich, Grund siehe Bemerkung.') + '</p>' + (modus === 'vorschlag' ? plMehrTreffer(z, zeilen.length) : '') +
    sortHinweis() + '<div class="tabwrap seite"><table class="liste pruef"><thead><tr>' + sortKoepfe(['relais', 'stgrp', 'gruppe', 'melder', 'typ', 'einbau', 'tausch', 'ebene', 'ort']) + [1, 2, 3, 4].map(function (n) { return '<th class="q ' + (aq === n ? 'akt' : '') + '">' + n + 'Q</th>'; }).join('') + sortKoepfe(['modul', 'loop', 'adresse'], { adresse: 'Adr.' }) + '<th>Bemerkung ' + h(jahr) + '</th></tr></thead><tbody>';
  const reihen = sortiert.map(function (r, i) {
      const hk = pj.haken[r.id] || {}; const g = gruppenSchluessel(r);
      const gOk = art === 'Inspektion' && gruppeOk[g], nmT = nmText(pj, r.id);
      const vorn = !i || gruppenSchluessel(sortiert[i - 1]) !== g;
      return '<tr class="art-' + r.art + (hk[aq] ? ' erledigt' : '') + gkl[i] + (gOk ? ' gruppeok' : '') + '"><td>' + h(r.relais) + '</td><td>' + h(r.stgrp) + '</td><td class="nowrap">' + h(r.gruppe) + lbMarke(lb[g], !vorn) + (gOk && vorn ? '<span class="gok" title="In dieser Gruppe ist schon ein Melder geprüft">' + ICONS.haken + '</span>' : '') + '</td><td class="nowrap">' + h(r.melder) + (dran[r.id] ? '<span class="dran">dran</span>' : '') + '</td><td>' + h(r.typ) + '</td><td>' + h(r.einbau) + '</td>' + tauschZelle(r) + '<td>' + h(r.ebene) + '</td><td class="ort">' + h(r.ort) + '</td>' +
        [1, 2, 3, 4].map(function (n) {
          const nm = hk[n] === 'nm'; const grund = (pj.nmGrund || {})[r.id + '_' + n] || '';
          if (!bearb(n)) return '<td class="q nurlesen"><span class="haken fix' + (hk[n] === true ? ' an' : '') + (nm ? ' nm' : '') + '"' + (nm && grund ? ' title="Prüfen nicht möglich: ' + h(grund) + '"' : '') + '>' + (hk[n] === true ? 'x' : nm ? 'n.m.' : '') + '</span></td>';
          return '<td class="q ' + (aq === n ? 'akt' : '') + '"><button class="haken' + (dran[r.id] ? ' wahl' : '') + (hk[n] === true ? ' an' : '') + (nm ? ' nm' : '') + '" data-a="haken" data-id="' + id + '" data-j="' + jahr + '" data-r="' + r.id + '" data-q="' + n + '"' + (nm ? ' title="Prüfen nicht möglich' + (grund ? ': ' + h(grund) : '') + ' – Klick entfernt"' : '') + '>' + (hk[n] === true ? 'x' : nm ? 'n.m.' : '') + '</button>' +
            (aq === n && !hk[n] ? '<button class="nmknopf" data-a="nichtMoeglich" data-id="' + id + '" data-j="' + jahr + '" data-r="' + r.id + '" data-q="' + n + '" title="Prüfen nicht möglich">n.m.</button>' : '') + '</td>'; }).join('') +
        '<td>' + h(r.modul) + '</td><td>' + h(r.loop) + '</td><td>' + h(r.adresse) + '</td><td>' + bemFeld(id + ':' + jahr + ':' + r.id, pj.bem[r.id], r.bemerkung, nurLesen) + (nmT ? '<small class="nmtext" title="' + h(nmT) + '">' + h(nmT) + '</small>' : '') + '</td></tr>';
    });
  plLetzte = { hash: location.hash, rest: oben + text, leiste: leiste, ids: sortiert.map(function (r) { return r.id; }).join(), zeilen: reihen };
  return oben + leiste + text + reihen.join('') + '</tbody></table></div>';
};

// Prüfliste: Der Tabellenkopf bleibt direkt unter der festen Leiste stehen (deren Höhe hängt von der Fensterbreite ab). Passt die Tabelle
// nicht in die Breite, scrollt sie wie bis 1.5.1 in ihrem eigenen Kasten, sonst gäbe es keinen festen Tabellenkopf.
function plMessen() {
  const l = $('#main .plleiste'), w = $('#main .tabwrap.seite'); if (!l || !w) return;
  w.classList.remove('schmal'); const eng = w.scrollWidth > w.clientWidth + 1;
  document.documentElement.style.setProperty('--plkopf', ((document.querySelector('header') || {}).offsetHeight || 52) + ((document.getElementById('offenBand') || {}).offsetHeight || 0) + l.offsetHeight - 1 + 'px');
  w.classList.toggle('schmal', eng);
}
window.addEventListener('resize', function () { if (D) plMessen(); });

// Auftrag mit Zeiterfassung
VIEWS.auftrag = function (id) {
  const a = finde('auftraege', id); if (!a || a.geloescht) return '<p>Auftrag nicht gefunden.</p>';
  const B = 'auftrag:' + id + ':';
  const zs = zentralenVon(a.kundeId);
  const i = ist(a), r = Number(a.richtzeit) || 0;
  const mas = a.mitarbeiter.map(function (m) { return finde('mitarbeiter', m); }).filter(Boolean);
  const tage = Array.from(new Set(a.zeiten.map(function (z) { return z.datum; }))).sort();
  const prf = a.pruefungId && finde('pruefungen', a.pruefungId);
  return pfadZeile(a.kundeId, [['#/kunde/' + a.kundeId, 'Kundenblatt']].concat(prf ? [['#/pruefung/' + prf.id, pruefungKurz(prf)]] : [])) +
    '<h2>Auftrag ' + h(a.auftragsnummer || '(ohne Nummer)') + ' <small>' + h(aufArt(a)) + ' · ' + h(zName(finde('anlagen', a.zentraleId))) + '</small></h2>' + (a.beschreibung ? '<p class="beschrKopf">' + h(a.beschreibung) + '</p>' : '') + auftragDoppeltHtml(a.auftragsnummer, a.id, true) +
    '<div class="kennzahlen"><div><b>' + zahl(r) + '</b>Richtzeit (Std.)</div><div><b>' + zahl(i) + '</b>verbraucht</div><div class="' + (r - i < 0 ? 'rot' : '') + '"><b>' + zahl(r - i) + '</b>noch übrig</div><div style="min-width:220px"><b>' + (r ? (Math.round(i / r * 100) > 100 ? ICONS.warnung : '') + Math.round(i / r * 100) + ' %' : '–') + '</b>Belastung' + belastungsBalken(a, true) + '</div></div>' +
    '<div class="karte"><div class="raster">' +
    feld('Auftragsnummer', inp(B + 'auftragsnummer', a.auftragsnummer, 'text', 'placeholder="z. B. 991234567"')) + feld('Beschreibung (was steckt hinter der Nummer?)', '<textarea rows="2" data-b="' + B + 'beschreibung" placeholder="z. B. Wartung BMA Halle 3, Austausch Melder Gruppe 12 …">' + h(a.beschreibung || '') + '</textarea>', 'breit') + feld('Art', sel(B + 'art', a.art, AUFTRAGSARTEN.map(function (x) { return { v: x, t: aufArt(Object.assign({}, a, { art: x })) }; }))) +
    feld('Zentrale', sel(B + 'zentraleId', a.zentraleId, zs.map(function (z) { return { v: z.id, t: zAuswahlName(z) }; }), '– ohne Zentrale –')) +
    feld('Gehört zur Prüfung', pruefungAuswahl(a.kundeId, a.pruefungId, B + 'pruefungId')) +
    feld('Richtzeit (Std.)', inp(B + 'richtzeit', a.richtzeit, 'number', 'step="0.5" min="0"')) + feld('Status', sel(B + 'status', a.status, STATUS)) +
    feld('Beginn', inp(B + 'beginn', a.beginn, 'date')) + feld('Ende', inp(B + 'ende', a.ende, 'date')) + feld('Notiz', inp(B + 'notiz', a.notiz), 'breit') +
    '</div></div>' +

    '<h3>Mitarbeiter auf dem Auftrag</h3><div class="leiste">' + mas.map(function (m) { return '<span class="chip">' + h(m.name) + ' <button class="x" data-a="maVomAuftrag" data-id="' + id + '" data-m="' + m.id + '" title="entfernen">×</button></span>'; }).join('') +
    maAuswahl(a, prf) + (prf && (prf.mitarbeiter || []).some(function (m) { return a.mitarbeiter.indexOf(m) < 0; }) ? '<button class="btn klein" data-a="teamUebernehmen" data-id="' + id + '">Team der ' + h(prArt(prf)) + ' übernehmen</button>' : '') + '</div>' +

    '<div class="leiste"><a class="btn primaer" href="#/stunden/' + (prf ? prf.id : id) + '">Zeiten im Stundenblatt erfassen</a>' + (prf ? '<span class="hinweis">Das Stundenblatt der ' + h(prArt(prf)) + ' zeigt alle Zentralen und Zusatzaufträge zusammen.</span>' : '') + '</div>' +

    (tage.length ? '<h3>Übersicht der erfassten Zeiten</h3><div class="tabwrap zeitwrap"><table class="liste stundengitter"><thead><tr><th>Mitarbeiter</th><th class="r">Gesamt</th>' + tage.map(function (d) { return '<th class="r">' + WT[parseIso(d).getDay()] + '<br>' + de(d).slice(0, 6) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      alle('mitarbeiter').filter(function (m) { return a.zeiten.some(function (z) { return z.mitarbeiterId === m.id; }); }).map(function (m) {
        const zm = a.zeiten.filter(function (z) { return z.mitarbeiterId === m.id; });
        return '<tr><td><b>' + h(m.name) + '</b></td><td class="r"><b>' + zahl(stdSumme(zm)) + '</b></td>' + tage.map(function (d) {
          const e = zm.find(function (z) { return z.datum === d; });
          return '<td class="r" title="' + (e ? h(e.von + '–' + e.bis + ', Pause ' + e.pauseMin + ' min') : '') + '">' + (e ? zahl(e.std) : '') + '</td>';
        }).join('') + '</tr>';
      }).join('') +
      '<tr class="summe"><td>Summe Tag</td><td class="r">' + zahl(i) + '</td>' + tage.map(function (d) { return '<td class="r">' + zahl(stdSumme(a.zeiten.filter(function (z) { return z.datum === d; }))) + '</td>'; }).join('') + '</tr>' +
      '</tbody></table></div>' : '') +

    '<div class="leiste"><button class="btn" data-a="exportStunden" data-id="' + id + '">Stundenberechnung (Excel)</button>' + (a.status !== 'abgeschlossen' ? '<button class="btn" data-a="abschliessen" data-id="' + id + '">Auftrag abschließen</button>' : '') + '</div>' +
    '<div class="gefahr"><button class="btn loeschen" data-a="auftragLoeschen" data-id="' + id + '">Auftrag löschen</button></div>';
};
function maAuswahl(a, prf) {
  const frei = aktiveMA().filter(function (m) { return a.mitarbeiter.indexOf(m.id) < 0; });
  const t = prf ? (prf.mitarbeiter || []) : [];
  const opt = function (m) { return '<option value="' + m.id + '">' + h(m.name) + '</option>'; };
  const imTeam = frei.filter(function (m) { return t.indexOf(m.id) >= 0; }), rest = frei.filter(function (m) { return t.indexOf(m.id) < 0; });
  return '<select data-mazu="' + a.id + '"><option value="">+ Mitarbeiter hinzufügen</option>' + (imTeam.length ? '<optgroup label="Team der ' + h(prArt(prf)) + '">' + imTeam.map(opt).join('') + '</optgroup><optgroup label="Weitere">' + rest.map(opt).join('') + '</optgroup>' : rest.map(opt).join('')) + MA_NEU_OPT + '</select>';
}

// ---------- Stundenblatt (wie Stundenvorlage) ----------
function zeitNorm(v) {
  v = String(v || '').trim().replace(/[.,;h ]/g, ':'); if (!v) return '';
  let m = v.match(/^(\d{1,2}):(\d{1,2})$/), hh, mm;
  if (m) { hh = +m[1]; mm = +m[2]; } else {
    m = v.match(/^(\d{1,4})$/); if (!m) return null; const d = m[1];
    if (d.length <= 2) { hh = +d; mm = 0; } else { hh = +d.slice(0, d.length - 2); mm = +d.slice(-2); }
  }
  if (hh === 24 && !mm) hh = 0; // 24:00 = Mitternacht
  if (hh > 23 || mm > 59) return null; // 1.8.1: auch mit Doppelpunkt (99:99)
  return zwei(hh) + ':' + zwei(mm);
}
// Wochenauswahl im Stundenblatt; ohne eigene Wahl so viele Wochen, wie der Zeitraum der Prüfung braucht (höchstens 6)
function wochenFuer(p) { return Math.min(6, Math.max(1, Math.ceil((parseIso(p.ende) - montag(parseIso(p.beginn))) / 864e5 / 7 + 0.01))); }
// 1.8.1: Steuerleiste in zwei Gruppen: links blättern, rechts die Ansicht wählen
function stdSteuerung(id, wochen, meist) {
  const k = function (a, v, t, mehr) { return '<button class="btn" data-a="' + a + '" data-id="' + id + '"' + (v == null ? '' : ' data-v="' + v + '"') + (mehr || '') + '>' + t + '</button>'; }, beginn = stdBeginn(id);
  const wahl = []; for (let n = 1; n <= meist; n++) { const t = mehrzahl(n, 'Woche', 'Wochen') + ' zeigen'; wahl.push('<button class="btn' + (n === wochen ? ' aktivbtn' : '') + '" data-a="stdWochen" data-v="' + n + '" title="' + t + '" aria-label="' + t + '" aria-pressed="' + (n === wochen) + '">' + n + '</button>'); }
  return '<div class="stdsteuer noprint"><div class="sgr" role="group" aria-label="Blättern">' + (beginn ? k('stdWoche', 0, 'Beginn') : '') + '<span class="verb">' + k('stdWoche', -7, '← Woche') +
    (!beginn ? k('stdWoche', 0, 'Heute') : stdHeuteDrin(id) ? k('stdHeute', null, 'Heute', ' data-w="' + wochen + '"') : '') + k('stdWoche', 7, 'Woche →') + '</span></div>' +
    '<div class="sgr" role="group" aria-label="Ansicht"><span class="wgr"><span class="wtext">Wochen:</span><span class="verb zahl">' + wahl.join('') + '</span></span>' +
    '<label class="chk"><input type="checkbox" data-filterchk="stdWE"' + (ui.stdWE ? ' checked' : '') + '> Sa/So zeigen</label></div></div>';
}
VIEWS.stunden = function (pid, maId) {
  let p = finde('pruefungen', pid); let au = null;
  if (!p || p.geloescht) { au = finde('auftraege', pid); if (!au || au.geloescht) return '<p>Nicht gefunden.</p>'; }
  const teamIds = p ? (p.mitarbeiter || []) : au.mitarbeiter;
  const team = teamIds.map(function (m) { return finde('mitarbeiter', m); }).filter(Boolean);
  const rows = p ? auftraegeDerPruefung(p) : { haupt: [au], zusatz: [], alle: [au] }; const alleA = rows.alle;
  if (!p) p = { id: au.id, kundeId: au.kundeId, beginn: au.beginn, ende: au.ende, art: 'Auftrag', nurAuftrag: true };
  // Mitarbeiter mit Zeiten auch zeigen
  alleA.forEach(function (a) { a.zeiten.forEach(function (z) { if (!team.some(function (m) { return m.id === z.mitarbeiterId; })) { const m = finde('mitarbeiter', z.mitarbeiterId); if (m) team.push(m); } }); });
  const ich = benutzerMa(benutzer()); // 1.8.0: wer oben rechts steht, ist vorausgewählt, sonst der erste
  const ma = finde('mitarbeiter', maId) || (ich && team.find(function (m) { return m.id === ich.id; })) || team[0];
  let html = pfadZeile(p.kundeId, [['#/kunde/' + p.kundeId, 'Kundenblatt'], p.nurAuftrag ? ['#/auftrag/' + au.id, 'Auftrag ' + (au.auftragsnummer || '')] : ['#/pruefung/' + p.id, pruefungKurz(p)]]) +
    '<h2>Stundenblatt <small>' + (p.nurAuftrag ? h(au.art) + 'auftrag ' + h(au.auftragsnummer || '') : h(prArt(p)) + ' ' + p.quartal + '. Quartal ' + p.jahr) + '</small></h2>';
  const maZu = sel('', '', aktiveMA().filter(function (m) { return !team.some(function (t) { return t.id === m.id; }); }).map(function (m) { return { v: m.id, t: m.name }; }).concat({ v: MA_NEU, t: MA_NEU_TEXT }), '+ Mitarbeiter', 'data-stdma="' + pid + '"');
  if (!team.length) return html + '<p class="leer">Noch kein Mitarbeiter ausgewählt. Wer war dabei?</p><div class="leiste">' + maZu + '</div>';
  if (!alleA.length) return html + '<p class="leer">Noch keine Aufträge. Lege in der <a href="#/pruefung/' + p.id + '/listen">' + h(prArt(p)) + '</a> je Zentrale einen Auftrag an.</p>';
  // Zeitraum
  const lang = p.beginn && p.ende ? wochenFuer(p) : 0, meist = Math.max(4, lang); // 5 und 6 nur, wenn die Prüfung so lange dauert
  const wochen = Math.min(meist, ui.stdWochen || lang || 2);
  // 1.8.0: Beim Öffnen auf heute springen, beim Wechsel des Mitarbeiters bleibt dieselbe Stelle stehen. Hier steht noch die vorige Seite.
  const vorher = $('table.stdblatt');
  if (!vorher || vorher.dataset.id !== pid) { if (!ui.stdZiel) { ui.stdSprung = stdHeuteDrin(pid) ? 'heute' : 'beginn'; delete ui.stdStart[pid]; if (ui.stdSprung === 'heute') stdAufHeute(pid, wochen); } }
  else if (vorher.dataset.ma !== ma.id && !ui.stdZiel) ui.stdSprung = stdStelle();
  const startD = stdStartTag(pid);
  const tage = [];
  for (let i = 0; i < wochen * 7; i++) { const d = new Date(startD); d.setDate(d.getDate() + i); const t = iso(d); const we = d.getDay() === 0 || d.getDay() === 6;
    if (!we || ui.stdWE || alleA.some(function (a) { return a.zeiten.some(function (z) { return z.datum === t && z.mitarbeiterId === ma.id; }); })) tage.push(t); }
  html += '<div class="leiste mareiter">' + team.map(function (m) {
    const s = alleA.reduce(function (t, a) { return t + stdVonMa(a, m.id); }, 0);
    const mitZeit = alleA.some(function (a) { return a.zeiten.some(function (z) { return z.mitarbeiterId === m.id; }); });
    return '<span class="mareit"><a class="btn ' + (m.id === ma.id ? 'aktivbtn' : '') + '" data-ma="' + m.id + '" href="#/stunden/' + pid + '/' + m.id + '">' + h(m.name) + ' <small>' + zahl(s) + ' h</small></a>' +
      (mitZeit ? '' : '<button type="button" class="x" data-a="stdMaWeg" data-id="' + pid + '" data-m="' + m.id + '" title="' + h(m.name) + ' entfernen (noch keine Zeiten gebucht)" aria-label="' + h(m.name) + ' entfernen">×</button>') + '</span>'; }).join('') + maZu + '</div>' +
    stdSteuerung(pid, wochen, meist) +
    klappe('stunden:hilfe', true, 'So trägst du ein', '<p class="hinweis">Spalte „Gesamt“: oben die Stunden des gewählten Mitarbeiters, darunter „alle“ = Auftrag gesamt (alle Mitarbeiter). Uhrzeit kurz tippen: <b>7</b> = 07:00, <b>730</b> = 07:30, <b>16.15</b> = 16:15. Mit Tab zum nächsten Feld. Pause ist beim ersten Auftrag des Tages mit 30 min vorbelegt, bei weiteren mit 0. Eingaben werden sofort gespeichert. „Wie Vortag“ übernimmt die Zeiten vom letzten Tag davor, an dem der Mitarbeiter hier Zeiten hat.</p>', 'hilfeklappe');
  // Wochen-Gruppen
  const wGruppen = []; tage.forEach(function (t) { const k = kw(parseIso(t)); const g = wGruppen[wGruppen.length - 1]; if (g && g.kw === k) g.n++; else wGruppen.push({ kw: k, n: 1 }); });
  const fixK = '<th class="fix f1" rowspan="3">Zentrale</th><th class="fix f2" rowspan="3">Auftrag</th><th class="fix f3 r" rowspan="3">Gesamt</th>';
  html += '<div id="ueberBox" data-id="' + pid + '"></div><p class="nurdruck">Hier stehen nur die Summen von ' + h(ma.name) + '. Die einzelnen Tage stehen in der Stundenliste (Excel), sie passt auf A4.</p><div class="tabwrap stdwrap"><table class="stdblatt" data-id="' + pid + '" data-ma="' + ma.id + '"><thead><tr>' + fixK + wGruppen.map(function (g) { return '<th class="woche" colspan="' + (g.n * 4) + '">KW ' + g.kw + '</th>'; }).join('') + '</tr>' +
    '<tr>' + tage.map(function (t) { const d = parseIso(t); return '<th class="tagk' + (t === heute() ? ' heute' : '') + '" data-tag="' + t + '" colspan="4">' + WT[d.getDay()] + ' ' + de(t).slice(0, 6) + ' <button class="btn mini" data-a="stdVortag" data-d="' + t + '" title="Zeiten vom vorherigen Tag übernehmen">← wie Vortag</button></th>'; }).join('') + '</tr>' +
    '<tr>' + tage.map(function () { return '<th class="sub t0">Von</th><th class="sub">Bis</th><th class="sub">Pause</th><th class="sub std">Std.</th>'; }).join('') + '</tr></thead><tbody>';
  const zeile = function (a, label) {
    const z = finde('anlagen', a.zentraleId);
    const sum = stdVonMa(a, ma.id);
    return '<tr data-auf="' + a.id + '"><td class="fix f1"><b>' + h(label) + '</b></td><td class="fix f2"><a href="#/auftrag/' + a.id + '">' + h(auftragNr(a)) + '</a><br><small>' + h(a.beschreibung || (z ? z.name || '' : aufArt(a))) + '</small></td><td class="fix f3 r"><b class="zsum">' + zahl(sum) + '</b><br><small class="agsum" title="Auftrag gesamt: alle Mitarbeiter">alle: ' + zahl(ist(a)) + '</small></td>' +
      tage.map(function (t) {
        const e = a.zeiten.find(function (x) { return x.datum === t && x.mitarbeiterId === ma.id; });
        const hk = halbSchluessel(a.id, ma.id, t), w = e || stdHalb()[hk] || {}; if (e) delete stdHalb()[hk];
        const f = function (n) { return '<input class="sv' + (e ? (zeitNorm(w[n]) === null ? ' fehlerfeld' : '') : halbKlasse(w, n)) + '" data-d="' + t + '" data-f="' + n + '" value="' + h(w[n] || '') + '">'; };
        return '<td class="t0">' + f('von') + '</td><td>' + f('bis') + '</td>' +
          '<td><select class="sv" data-d="' + t + '" data-f="pause">' + ['', 0, 15, 30, 45, 60, 75, 90].map(function (v) { return '<option value="' + v + '"' + ((e ? String(e.pauseMin) : w.pause || '') === String(v) ? ' selected' : '') + '>' + (v === '' ? '' : v) + '</option>'; }).join('') + '</select></td>' +
          '<td class="std" data-std="' + t + '">' + (e && zeitGueltig(e) ? zahl(e.std) : '') + '</td>';
      }).join('') + '</tr>';
  };
  html += rows.haupt.map(function (a) { return zeile(a, zKuerzel(finde('anlagen', a.zentraleId)) || aufArt(a)); }).join('');
  if (rows.zusatz.length) html += '<tr class="trenner"><td class="fix f1" colspan="3"><small>Zusatzaufträge</small></td><td colspan="' + tage.length * 4 + '"></td></tr>' + rows.zusatz.map(function (a, i) { return zeile(a, a.art === 'Sonstiges' ? 'Zusatz ' + (i + 1) : aufArt(a)); }).join('');
  html += '<tr class="summe"><td class="fix f1">Summe</td><td class="fix f2"></td><td class="fix f3 r"><b id="stdGesamt"></b><br><small id="stdGesamtAlle" title="Auftrag gesamt: alle Mitarbeiter"></small></td>' + tage.map(function (t) { return '<td colspan="3"></td><td class="std" data-tsum="' + t + '"></td>'; }).join('') + '</tr>';
  html += '</tbody></table></div>' + (p.nurAuftrag ? '' : '<p class="hinweis">Weitere Aufträge (Reparatur, Erweiterung) legst du in der <a href="#/pruefung/' + p.id + '/stunden">' + h(prArt(p)) + '</a> unter „Planung und Stunden“ an; alle Aufträge dieser ' + h(prArt(p)) + ' erscheinen hier automatisch.</p>');
  setTimeout(function () { stdSummen(); ueberAnzeigen(); stdGeplant(); stdZielZeigen(); }, 0);
  return html;
}
function stdSummen() {
  const tb = $('table.stdblatt'); if (!tb) return; let g = 0, ga = 0; const ts = {};
  $$('tr[data-auf]', tb).forEach(function (tr) {
    $$('td[data-std]', tr).forEach(function (td) { const v = parseFloat((td.textContent || '0').replace(',', '.')) || 0; ts[td.dataset.std] = (ts[td.dataset.std] || 0) + v; });
    const a = finde('auftraege', tr.dataset.auf); // Gesamt = alle Tage dieses Mitarbeiters, auch außerhalb der angezeigten Wochen
    const s = a ? stdVonMa(a, tb.dataset.ma) : 0;
    $('.zsum', tr).textContent = zahl(s); g += s;
    const ag = $('.agsum', tr); if (ag && a) { ag.textContent = 'alle: ' + zahl(ist(a)); ga += ist(a); } });
  const gea = $('#stdGesamtAlle'); if (gea) gea.textContent = 'alle: ' + zahl(ga);
  $$('td[data-tsum]', tb).forEach(function (td) { const v = ts[td.dataset.tsum] || 0; td.textContent = v ? zahl(v) : ''; });
  const ge = $('#stdGesamt'); if (ge) ge.textContent = zahl(g);
  const tab = $('.mareiter .aktivbtn small'); if (tab) { const maId = tb.dataset.ma; const all = alle('auftraege').filter(function (x) { return $('tr[data-auf="' + x.id + '"]', tb); }); tab.textContent = zahl(all.reduce(function (t, x) { return t + stdVonMa(x, maId); }, 0)) + ' h'; }
}
// 1.8.0: Eine halbe Zeit (nur „Von“ oder „Bis“, auch vertippt) steht nicht in den Daten, nur auf dem Bildschirm. Damit sie beim Neuzeichnen
// nicht verschwindet, merkt sie sich MX Check je Auftrag, Mitarbeiter und Tag, solange dieselben Daten offen sind.
const halbeZeiten = new WeakMap();
function stdHalb() { if (!halbeZeiten.has(D)) halbeZeiten.set(D, {}); return halbeZeiten.get(D); }
function halbSchluessel(aid, maId, d) { return aid + '|' + maId + '|' + d; }
// fehlende Hälfte gelb, Vertipptes rot
function zeitGueltig(z) { return minuten(z.von) != null && minuten(z.bis) != null; }
function halbKlasse(w, n) { return zeitNorm(w[n]) === null ? ' fehlerfeld' : !w[n] && (w.von || w.bis) ? ' unvollst' : ''; }
AKT.stdMaWeg = function (b) {
  const id = b.dataset.id, m = b.dataset.m, p = finde('pruefungen', id), au = p && !p.geloescht ? auftraegeDerPruefung(p).alle : [finde('auftraege', id)];
  if (au.some(function (a) { return a.zeiten.some(function (z) { return z.mitarbeiterId === m; }); })) return neuZeichnen(); // ein Kollege hat inzwischen gebucht
  Object.keys(stdHalb()).forEach(function (k) { if (au.some(function (a) { return k.indexOf(halbSchluessel(a.id, m, '')) === 0; })) delete stdHalb()[k]; });
  if (location.hash === '#/stunden/' + id + '/' + m) { history.replaceState(null, '', '#/stunden/' + id); letzteAnsicht = location.hash; }
  if (p && !p.geloescht) AKT.maVonPruefung(b); else AKT.maVomAuftrag(b);
  const f = $('.mareiter .aktivbtn'); if (f) f.focus({ preventScroll: true });
};
// Die festen Spalten stehen beim seitlichen Schieben genau hintereinander, egal wie breit Zentrale und Auftrag sind
function stdMessen() {
  const t = $('table.stdblatt'); if (!t) return; const w = function (n) { return $('thead .f' + n, t).offsetWidth; };
  t.style.setProperty('--f2', w(1) + 'px'); t.style.setProperty('--f3', w(1) + w(2) + 'px');
}
window.addEventListener('resize', function () { if (D) stdMessen(); });
function stdZelleSpeichern(tr, d, maId) {
  const a = finde('auftraege', tr.dataset.auf);
  const vonEl = $('input[data-d="' + d + '"][data-f="von"]', tr), bisEl = $('input[data-d="' + d + '"][data-f="bis"]', tr), pEl = $('select[data-d="' + d + '"][data-f="pause"]', tr);
  [vonEl, bisEl].forEach(function (el) { el.classList.remove('unvollst'); const n = zeitNorm(el.value); if (n === null) { el.classList.add('fehlerfeld'); } else { el.classList.remove('fehlerfeld'); el.value = n; } });
  const von = zeitNorm(vonEl.value), bis = zeitNorm(bisEl.value);
  const i = a.zeiten.findIndex(function (z) { return z.datum === d && z.mitarbeiterId === maId; });
  const stdTd = $('td[data-std="' + d + '"]', tr);
  const hk = halbSchluessel(a.id, maId, d), halb = { von: vonEl.value, bis: bisEl.value, pause: pEl.value };
  // 1.8.1: Steht eine unmögliche Uhrzeit schon in den Daten (bis 1.8.0 möglich), bleibt der Eintrag stehen, bis genau sie korrigiert ist
  const alt = a.zeiten[i], falsch = !!alt && !zeitGueltig(alt) && halb.von && halb.bis && [[vonEl, von, alt.von], [bisEl, bis, alt.bis]].every(function (x) { return x[1] || x[0].value === x[2]; }) && !(von && bis);
  if (falsch) { zeitSetzen(a, i, Object.assign({}, alt, { von: halb.von, bis: halb.bis, pauseMin: Number(pEl.value) || 0, std: 0 })); stdTd.textContent = ''; touch(a); stdSummen(); ueberAnzeigen(); stdGeplant(); return; }
  if (!(von && bis) && (halb.von || halb.bis)) { stdHalb()[hk] = halb; [vonEl, bisEl].forEach(function (el) { if (!el.value.trim()) el.classList.add('unvollst'); }); } else delete stdHalb()[hk];
  if (von && bis) {
    // 1.7.0: Pause nur beim ersten Auftrag des Tages vorbelegt, sonst zählte sie bei jedem weiteren noch einmal
    if (pEl.value === '') pEl.value = i >= 0 ? String(a.zeiten[i].pauseMin || 0) : alle('auftraege').some(function (x) { return x.zeiten.some(function (z) { return z.datum === d && z.mitarbeiterId === maId; }); }) ? '0' : '30';
    const pause = Number(pEl.value) || 0;
    const e = { id: i >= 0 ? a.zeiten[i].id : uid(), datum: d, mitarbeiterId: maId, von: von, bis: bis, pauseMin: pause, std: stdBerechnen(von, bis, pause), notiz: i >= 0 ? a.zeiten[i].notiz : '' };
    if (i >= 0) { if (a.zeiten[i].von !== von || a.zeiten[i].bis !== bis) ueberOkVergessen(a.zeiten[i]); else if (a.zeiten[i].ueberOk) e.ueberOk = a.zeiten[i].ueberOk; }
    zeitSetzen(a, i, e);
    maDazu(a, maId);
    if (a.status === 'geplant') a.status = 'in Arbeit';
    stdTd.textContent = zahl(e.std); touch(a);
  } else if (i >= 0) {
    // Von oder Bis gelöscht/ungültig: Eintrag entfernen (vorher blieb der alte Wert gespeichert und zählte weiter im Ist)
    zeitEntfernen(a, i); stdTd.textContent = ''; touch(a);
    if (!halb.von && !halb.bis) pEl.value = '';
  } else { stdTd.textContent = ''; if (!halb.von && !halb.bis) pEl.value = ''; } // 1.9.0: auch ohne gespeicherten Eintrag
  stdSummen(); ueberAnzeigen(); stdGeplant();
}
// ---------- Überschneidende Zeiten (1.7.0): nur ein Hinweis, gespeichert wird immer ----------
// Gesucht wird je Mitarbeiter und Tag in den Zeiten aller Kunden; mindestens einer der beiden Einträge steht in diesem Stundenblatt.
// „Ist richtig so“ merkt sich am Zeiteintrag beide Einträge mit ihren Uhrzeiten (ueberOk). Ändert sich eine der beiden Uhrzeiten,
// kommt der Hinweis wieder, auch wenn danach der alte Wert zurückkehrt. Beim erneuten Öffnen und beim Import bleibt die Antwort erhalten.
function ueberOkVergessen(z) {
  const jetzt = Date.now(); alle('auftraege').forEach(function (a) { a.zeiten.forEach(function (y) {
    if (!y.ueberOk || y.mitarbeiterId !== z.mitarbeiterId || y.datum !== z.datum) return;
    const l = y.ueberOk.filter(function (s) { return !s.split('|').some(function (t) { return t.indexOf(z.id + ' ') === 0; }); });
    if (l.length === y.ueberOk.length) return; if (l.length) y.ueberOk = l; else delete y.ueberOk; y.geaendert = a.geaendert = jetzt;
  }); });
}
function ueberSchluessel(x, y) { return [x, y].map(function (z) { return z.id + ' ' + z.von + '-' + z.bis; }).sort().join('|'); }
function zeitenDoppelt(eigene) {
  const tage = {}, hier = {}, l = [];
  const key = function (z) { return z.mitarbeiterId + '|' + z.datum; };
  eigene.forEach(function (a) { hier[a.id] = true; a.zeiten.forEach(function (z) { tage[key(z)] = []; }); });
  alle('auftraege').forEach(function (a) { a.zeiten.forEach(function (z) { const t = tage[key(z)]; if (t && z.von && z.bis && z.von !== z.bis) t.push({ a: a, z: z }); }); });
  Object.keys(tage).forEach(function (k) { const t = tage[k];
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
      const x = t[i], y = t[j], n = minutenDoppelt(x.z, y.z); if (!n || !(hier[x.a.id] || hier[y.a.id])) continue;
      const s = ueberSchluessel(x.z, y.z); if ((x.z.ueberOk || []).concat(y.z.ueberOk || []).indexOf(s) >= 0) continue;
      l.push({ ma: x.z.mitarbeiterId, datum: x.z.datum, min: n, e: [x, y].sort(function (p, q) { return p.z.von.localeCompare(q.z.von); }) });
    }
  });
  return l.sort(function (x, y) { return x.datum.localeCompare(y.datum) || maName(x.ma).localeCompare(maName(y.ma), 'de'); });
}
function ueberAnzeigen() {
  const box = $('#ueberBox'), tb = $('table.stdblatt'); if (!box || !tb) return;
  const p = finde('pruefungen', box.dataset.id), au = p ? auftraegeDerPruefung(p).alle : [finde('auftraege', box.dataset.id)];
  // der gewählte Mitarbeiter zuerst; bei zwei Kunden steht an beiden Aufträgen, zu wem sie gehören
  const eigen = function (u) { return u.ma === tb.dataset.ma ? 0 : 1; }, l = zeitenDoppelt(au).sort(function (x, y) { return eigen(x) - eigen(y); });
  const wo = function (x, mitKunde) { const z = finde('anlagen', x.a.zentraleId); return (mitKunde ? h(kundeName(x.a.kundeId)) + ', ' : '') + h((z && zKuerzel(z)) || aufArt(x.a)) + ' (' + h(auftragNr(x.a)) + ') ' + x.z.von + '–' + x.z.bis; };
  const dauer = function (n) { return (n < 60 ? mehrzahl(n, 'Minute', 'Minuten') : n % 60 ? Math.floor(n / 60) + ' Std. ' + n % 60 + ' min' : mehrzahl(n / 60, 'Stunde', 'Stunden')) + ' doppelt'; };
  const zeilen = l.map(function (u) { const i = 'data-ma="' + u.ma + '" data-d="' + u.datum + '" ';
    const zwei = u.e[0].a.kundeId !== u.e[1].a.kundeId; return '<div class="wzeile"><span><a href="#" data-a="ueberZeigen" ' + i + 'title="Diesen Tag im Stundenblatt zeigen"><b>' + WT[parseIso(u.datum).getDay()] + ' ' + de(u.datum).slice(0, 6) + ' ' + h(maName(u.ma)) + '</b></a>: ' + wo(u.e[0], zwei) + ' und ' + wo(u.e[1], zwei) + ' · <b class="s">' + dauer(u.min) + '</b></span>' +
      '<button class="btn klein" data-a="ueberOk" ' + i + 'data-z="' + h(u.e.map(function (x) { return x.a.id + ' ' + x.z.id; }).join('|')) + '">Ist richtig so</button></div>'; });
  const offen = !!$('details[open]', box);
  box.innerHTML = l.length ? '<div class="hinweisbox pruefen ueberbox"><b>Bitte prüfen: Zeiten überschneiden sich</b>' + zeilen.slice(0, 3).join('') +
    (zeilen.length > 3 ? '<details' + (offen ? ' open' : '') + '><summary>' + (zeilen.length - 3) + ' weitere zeigen</summary>' + zeilen.slice(3).join('') + '</details>' : '') + '</div>' : '';
  $$('td.kollision', tb).forEach(function (td) { td.classList.remove('kollision'); });
  const wer = {}; l.forEach(function (u) { wer[u.ma] = true; if (u.ma !== tb.dataset.ma) return;
    u.e.forEach(function (x) { $$('tr[data-auf="' + x.a.id + '"] .sv[data-d="' + u.datum + '"]', tb).forEach(function (e) { e.parentElement.classList.add('kollision'); }); }); });
  $$('.mareiter a[data-ma]').forEach(function (a) { const m = $('.warnz', a); if (m) m.remove(); if (wer[a.dataset.ma]) a.insertAdjacentHTML('beforeend', ' <span class="warnz" role="img" aria-label="Zeiten überschneiden sich" title="Zeiten überschneiden sich">⚠</span>'); });
}
AKT.ueberOk = function (b) {
  const e = b.dataset.z.split('|').map(function (x) { const t = x.split(' '), a = finde('auftraege', t[0]); return { a: a, z: a && a.zeiten.find(function (z) { return z.id === t[1]; }) }; });
  if (!e[0].z || !e[1].z) return ueberAnzeigen();
  const x = e[0], y = e[1]; x.z.ueberOk = (x.z.ueberOk || []).filter(function (s) { return s.indexOf(y.z.id + ' ') < 0; }).concat(ueberSchluessel(x.z, y.z)); x.z.geaendert = Date.now(); touch(x.a);
  ueberAnzeigen(); const f = $('#ueberBox [data-a="ueberOk"]') || $('.mareiter .aktivbtn'); if (f) f.focus({ preventScroll: true });
};
AKT.ueberZeigen = function (b) { const id = $('#ueberBox').dataset.id; stundenblattZeigen(id, b.dataset.ma, b.dataset.d); };
// Tag aus dem Link in den sichtbaren Teil holen und dort das erste „Von“ anwählen
function stdZielZeigen() {
  const d = ui.stdZiel, s = ui.stdSprung, w = $('.stdwrap'); ui.stdZiel = ui.stdSprung = ''; if (!w) return;
  if (!d) return s && stdSpringen(w, s);
  const k = $('th[data-tag="' + d + '"]', w); if (!k) return;
  stdSchieben(w, k, 0); const f = $('.sv[data-d="' + d + '"]', w); if (f) { f.focus({ preventScroll: true }); w.scrollIntoView({ block: 'nearest' }); }
}
// Den Tag k so weit nach links holen, dass er x Pixel hinter den festen Spalten beginnt
function stdAbstand(w, k) { return (k.getBoundingClientRect().left - $('th.f3', w).getBoundingClientRect().right) / (w.getBoundingClientRect().width / w.offsetWidth); } // geteilt durch die Schriftgröße (zoom)
function stdSchieben(w, k, x) { w.scrollLeft += stdAbstand(w, k) - x; }
// Welcher Tag steht gerade ganz links, und wie weit ist er schon verdeckt?
function stdStelle() {
  const w = $('.stdwrap'), l = $$('th[data-tag]', w);
  const k = l.find(function (t) { return stdAbstand(w, t) + t.offsetWidth > 1; }) || l[0]; return k ? { tag: k.dataset.tag, x: stdAbstand(w, k), y: window.scrollY } : '';
}
// s = 'heute' (der letzte sichtbare Tag davor bleibt links stehen), 'beginn' oder eine Stelle aus stdStelle
function stdSpringen(w, s) {
  const l = $$('th[data-tag]', w); if (!l.length) return; if (s === 'beginn') { w.scrollLeft = 0; return; }
  const bis = function (d) { return Math.max(0, l.filter(function (t) { return t.dataset.tag <= d; }).length - 1); };
  if (s === 'heute') return stdSchieben(w, l[Math.max(0, bis(heute()) - 1)], 0);
  const k = l[bis(s.tag)]; stdSchieben(w, k, k.dataset.tag === s.tag ? s.x : 0); window.scrollTo(0, s.y);
}
// Zeitraum eines Stundenblatts (Prüfung oder einzelner Auftrag)
function stdBeginn(id) { const p = finde('pruefungen', id); if (!p) return (finde('auftraege', id) || {}).beginn || ''; const a = auftraegeDerPruefung(p).haupt[0]; return p.beginn || (a && a.beginn) || ''; }
function stdHeuteDrin(id) { const x = finde('pruefungen', id) || finde('auftraege', id), h = heute(); return h >= stdBeginn(id) && (x.ende ? h <= x.ende : x.status !== 'abgeschlossen'); }
function stdStartTag(id) { const b = stdBeginn(id); return ui.stdStart[id] || montag(b ? parseIso(b) : new Date()); }
// Gezeigte Wochen so wählen, dass heute darin liegt. Montags beginnen sie eine Woche früher, sonst fehlte der Tag davor.
function stdAufHeute(id, wochen) {
  delete ui.stdStart[id]; const h = parseIso(heute()), ende = new Date(stdStartTag(id)); ende.setDate(ende.getDate() + wochen * 7);
  if (h < ende) return; const m = montag(h); if (h.getDay() === 1 && wochen > 1) m.setDate(m.getDate() - 7); ui.stdStart[id] = m;
}
// Kleines blaues „geplant“ am Tag, solange der gewählte Mitarbeiter eingeplant ist und dort noch keine Zeiten hat (nur Anzeige, nicht in Druck und Excel)
function stdGeplant() {
  const tb = $('table.stdblatt'), box = $('#ueberBox'), p = tb && box && finde('pruefungen', box.dataset.id); if (!p) return;
  const x = eingefroren(p) ? { geplant: {}, std: {} } : planDaten(p);
  $$('th[data-tag]', tb).forEach(function (th) { const k = tb.dataset.ma + '|' + th.dataset.tag, alt = $('.stdplan', th), soll = x.geplant[k] && !x.std[k]; if (alt && !soll) alt.remove(); if (soll && !alt) th.insertAdjacentHTML('beforeend', ' <span class="stdplan noprint" title="An diesem Tag geplant, noch keine Zeiten">geplant</span>'); });
}
// Stundenblatt bei einem Mitarbeiter und Tag öffnen
function stundenblattZeigen(id, ma, d) { ui.stdZiel = d; if (parseIso(d).getDay() % 6 === 0) ui.stdWE = true; ui.stdStart[id] = montag(parseIso(d)); const z = '#/stunden/' + id + '/' + ma; if (location.hash === z) neuZeichnen(); else location.hash = z; }

// 1.4.0: Mitarbeiter stehen unter Einstellungen (alter Link #/mitarbeiter führt dorthin)
VIEWS.mitarbeiter = function () { return VIEWS.einstellungen('mitarbeiter'); };
VIEWS.auftraege = function () {
  // 1.8.0: nach Kunde gruppiert (Kunden und Aufträge nach frühestem Beginn), mit Suche und „Nur meine Kunden“ wie im Hauptmenü
  const alleO = alle('auftraege').filter(function (a) { return a.status !== 'abgeschlossen'; }).sort(function (a, b) { return (a.beginn || '').localeCompare(b.beginn || ''); });
  const f = (ui.filter.auftraege || '').trim().toLowerCase(), nur = kundenWahl() === 'meine', meine = nur && meineKunden();
  const list = alleO.filter(function (a) {
    if (!f) return !meine || meine[a.kundeId];
    const k = finde('kunden', a.kundeId) || {}, z = finde('anlagen', a.zentraleId) || {};
    return filterPasst([k.name, k.plz, k.ort, z.tp, z.name, zKuerzel(z), a.auftragsnummer, aufArt(a), a.beschreibung], f);
  });
  const gruppen = []; list.forEach(function (a) { let g = gruppen.find(function (x) { return x.k === a.kundeId; }); if (!g) gruppen.push(g = { k: a.kundeId, l: [] }); g.l.push(a); });
  const weg = alleO.length - list.length, wahl = function (v, t) { const an = (v === 'meine') === nur; return '<button class="btn klein' + (an ? ' aktivbtn' : '') + '" data-a="kundenWahl" data-v="' + v + '" aria-pressed="' + an + '">' + t + '</button>'; };
  const info = f ? 'Die Suche findet immer die Aufträge aller Kunden.' : nur && !meine ? benutzerName(benutzer()) + ' steht nicht in der Mitarbeiterliste, darum werden alle Kunden gezeigt.' : weg ? mehrzahl(weg, 'Auftrag', 'Aufträge') + ' bei anderen Kunden ausgeblendet.' : '';
  return '<h2>Offene Aufträge <small>nach Kunde</small></h2>' + (alleO.length ? '<div class="leiste"><input class="suche" placeholder="Kunde, Ort, TP, Auftragsnummer …" aria-label="Offene Aufträge durchsuchen" data-filter="auftraege" value="' + h(ui.filter.auftraege || '') + '">' + wahl('alle', 'Alle Kunden') + wahl('meine', 'Nur meine Kunden') + (info ? '<span class="hinweis">' + h(info) + '</span>' : '') + '</div>' : '') +
    gruppen.map(function (g) { return auftragsBlock((f ? 'suche:' : 'offen:') + g.k, kundeName(g.k), '', '<a class="klein" href="#/kunde/' + g.k + '">zum Kunden</a>', g.l, !!f || gruppen.length <= 3, ''); }).join('') +
    (list.length ? '<div class="karte augruppe augesamt">' + auftragsKopf(weg ? 'Gesamt der gezeigten' : 'Gesamt', '', '', list) + '</div>' : '<p class="leer">' + (f ? 'Keinen offenen Auftrag gefunden.' : weg ? 'Bei deinen Kunden ist gerade kein Auftrag offen.' : 'Keine Aufträge vorhanden.') + '</p>');
};
VIEWS.daten = function () {
  return '<h2>Daten & Abgleich <small>' + VERSION_TEXT + ' · Datendatei, Programmordner, Sicherungen und Update: <a href="#/einstellungen/ordner">Einstellungen</a></small></h2>' +
    '<div class="karte"><h3>Abgleich zwischen PCs</h3><p><b>Exportieren</b> erzeugt eine Kopie aller Daten (Dateiname mit Datum und Uhrzeit, Ort frei wählbar). <b>Importieren</b> führt eine solche Kopie mit den Daten hier zusammen: Neue Einträge kommen dazu, bei gleichen Einträgen gewinnt der zuletzt geänderte.</p><p class="hinweis">' + exportText() + (D.meta.letzterExport ? ' (' + new Date(D.meta.letzterExport).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + ')' : '') + '</p>' +
    '<div class="leiste"><button class="btn primaer" data-a="datenExport">Daten exportieren</button><label class="btn">Daten importieren …<input type="file" accept=".json" hidden data-datenimport></label>' + frage('import') + '</div></div>' +
    feedbackKarte() +
    '<div class="karte"><h3>Statistik</h3><p>' + alle('kunden').length + ' Kunden · ' + alle('anlagen').length + ' Zentralen · ' + alle('pruefungen').length + ' Prüfungen · ' + alle('auftraege').length + ' Aufträge · ' + alle('mitarbeiter').length + ' Mitarbeiter · zuletzt gespeichert ' + (D.meta.gespeichert ? datumZeit(D.meta.gespeichert) : '–') + '</p></div>';
};
