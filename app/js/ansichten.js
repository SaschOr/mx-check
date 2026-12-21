/* MX Check – Router, Bausteine und Ansichten (Hauptmenü, Kunde, Zentrale, Prüfung, Prüfliste, Auftrag, Stundenblatt, Planung, Einstellungen) */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Router ----------
const ui = { filter: {}, quartal: {}, jahr: {}, prPlan: {}, stdStart: {}, auOffen: {} };
let letzteAnsicht = '';
function route() {
  if (!D) return;
  const parts = (location.hash.replace(/^#\/?/, '') || 'menu').split('/').map(decodeURIComponent);
  const name = parts[0];
  const bereich = { menu: 'menu', kunde: 'menu', zentrale: 'menu', pruefung: 'menu', pruefliste: 'menu', auftrag: 'menu', stunden: 'menu', mitarbeiter: 'einstellungen' }[name] || name;
  $$('nav a').forEach(function (a) { a.classList.toggle('aktiv', a.dataset.bereich === bereich); });
  const ek = document.getElementById('einstKnopf'); if (ek) ek.classList.toggle('aktiv', bereich === 'einstellungen');
  const v = VIEWS[name] || VIEWS.menu;
  if (location.hash !== letzteAnsicht) ui.melderSort = null; // jede Liste beginnt in der normalen Reihenfolge (Gruppe, Melder)
  const y = window.scrollY;
  const gleich = location.hash === letzteAnsicht; const vorher = letzteAnsicht;
  const fokus = gleich ? fokusMerken() : '';
  const tabScroll = gleich ? $$('#main .tabwrap, #main .stdwrap').map(function (t) { return [t.scrollTop, t.scrollLeft]; }) : [];
  $('#main').innerHTML = v.apply(null, parts.slice(1));
  if (gleich) $$('#main .tabwrap, #main .stdwrap').forEach(function (t, i) { if (tabScroll[i]) { t.scrollTop = tabScroll[i][0]; t.scrollLeft = tabScroll[i][1]; } });
  plMessen();
  statusAnzeigen();
  if (bereich === 'einstellungen') sicherungInfoZeigen();
  if (location.hash === letzteAnsicht) window.scrollTo(0, y); else window.scrollTo(0, 0);
  letzteAnsicht = location.hash;
  if (gleich) fokusZurueck(fokus); else fokusInhalt(vorher);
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
// ---------- Bereiche (1.6.0): Kundenblatt und Prüfung ----------
// Jeder Bereich lässt sich einklappen und mit den Pfeilen verschieben. Gemerkt je Benutzer wie Hell/Dunkel (reist mit dem Stick), nicht in den Daten.
//   bereiche = { offen: { 'kunde:zentralen': false, … }, folge: { kunde: [ids], pruefung: [ids] }, hinweis: true (Meldung beim ersten Verschieben gezeigt) }
const BER_KEY = 'mxcheck-bereiche' + PROFIL; // bis 1.6.0-vorab.2: je PC; wird einmal vom Benutzer übernommen
function ber() {
  let b = bEinst('bereiche'); if (b && b.offen && b.folge) return b;
  try { b = JSON.parse(localStorage.getItem(BER_KEY) || 'null'); } catch (e) { b = null; }
  if (!b || !b.offen || !b.folge) return { offen: {}, folge: {} };
  // ohne neuen Zeitstempel: sonst würde ein alter Stand dieses PCs die übrigen Einstellungen auf dem Stick überschreiben
  (benutzer() || ES.gast).bereiche = b; esSpeichern(); try { localStorage.removeItem(BER_KEY); } catch (e) { /* egal */ }
  return b;
}
function berSetzen(b) { bEinstSetzen('bereiche', b); }
function berOffen(k, std) { const o = ber().offen[k]; return o === undefined ? std : o; }
function berOffenSetzen(k, offen) { const b = ber(); b.offen[k] = offen; berSetzen(b); }
// gespeicherte Reihenfolge; Bereiche, die sie noch nicht kennt (neue Version), kommen an ihren normalen Platz
function berFolge(seite, ids) {
  const l = (ber().folge[seite] || []).filter(function (x) { return ids.indexOf(x) >= 0; });
  ids.forEach(function (x, i) { if (l.indexOf(x) < 0) l.splice(i, 0, x); });
  return l;
}
// liste: [{ id, titel, klein, zu (Standard eingeklappt), inhalt: Funktion }]
function bereiche(seite, liste) {
  const ids = liste.map(function (b) { return b.id; }), folge = berFolge(seite, ids);
  return folge.map(function (id, i) {
    const b = liste[ids.indexOf(id)], k = seite + ':' + id, offen = berOffen(k, !b.zu);
    const pfeil = function (a, sym, t, aus) { return '<button type="button" class="berpfeil" data-a="' + a + '" data-seite="' + seite + '" data-ids="' + ids.join(',') + '" data-ber="' + id + '" title="' + h(b.titel) + ': ' + t + '" aria-label="' + h(b.titel) + ': ' + t + '"' + (aus ? ' disabled' : '') + '>' + sym + '</button>'; };
    return '<section class="bereich" data-bereich="' + k + '"><div class="berkopf"><h3><button type="button" class="berschalter" data-a="bereichAuf" data-k="' + k + '" aria-expanded="' + offen + '" title="' + (offen ? 'Einklappen' : 'Ausklappen') + '">' + ICONS.auf + '<span>' + h(b.titel) + '</span></button>' + (b.klein ? ' <small>' + b.klein + '</small>' : '') + '</h3>' +
      pfeil('bereichHoch', ICONS.hoch, 'nach oben', i === 0) + pfeil('bereichRunter', ICONS.runter, 'nach unten', i === folge.length - 1) + '</div>' + (offen ? '<div class="berinhalt">' + b.inhalt() + '</div>' : '') + '</section>';
  }).join('');
}
function bereichSchieben(b, um) {
  const seite = b.dataset.seite, id = b.dataset.ber, l = berFolge(seite, b.dataset.ids.split(',')), i = l.indexOf(id), j = i + um; if (j < 0 || j >= l.length) return;
  l.splice(i, 1); l.splice(j, 0, id); const st = ber(), erstes = !st.hinweis; st.folge[seite] = l; st.hinweis = true; berSetzen(st); neuZeichnen();
  if (erstes) toast('Reihenfolge geändert – zurücksetzen unter Einstellungen → Benutzer → Darstellung.', '', { dauer: 10000, aktionen: [{ t: 'Zurücksetzen', f: function () { const x = ber(); x.folge = {}; berSetzen(x); neuZeichnen(); } }] });
  // am Rand ist der benutzte Pfeil gesperrt → Fokus auf den anderen; der verschobene Bereich bleibt im Bild
  const s = $('[data-bereich="' + seite + ':' + id + '"]'); const p = s && ($$('.berpfeil', s)[um < 0 ? 0 : 1]);
  if (p) (p.disabled ? $$('.berpfeil', s)[um < 0 ? 1 : 0] : p).focus({ preventScroll: true }); if (s) s.scrollIntoView({ block: 'nearest' });
}
AKT.bereichAuf = function (b) { berOffenSetzen(b.dataset.k, b.getAttribute('aria-expanded') !== 'true'); neuZeichnen(); };
AKT.bereichHoch = function (b) { bereichSchieben(b, -1); };
AKT.bereichRunter = function (b) { bereichSchieben(b, 1); };
AKT.bereicheZurueck = function () { berSetzen({ offen: {}, folge: {}, hinweis: ber().hinweis }); toast('Bereiche stehen wieder wie am Anfang.', 'ok'); };
// Kleiner Klapptext (<details>), dessen Zustand genauso gemerkt wird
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
  const anz = {}; const ma = felder.map(function (i) { const m = finde('mitarbeiter', i.dataset.b.split(':')[1]); const k = m ? maKuerzel(m).toUpperCase() : ''; if (k) anz[k] = (anz[k] || 0) + 1; return { i: i, m: m, k: k }; });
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
function hinweisFeld(typ, rec, titel) {
  // 1.6.0: leer nur noch eine Zeile
  if (!String(rec.hinweise || '').trim() && ui.hinweisNeu !== rec.id) return '<div class="hinweisneu"><button class="btn klein dezent" data-a="hinweisNeu" data-id="' + rec.id + '" title="' + h(titel) + ': worauf man achten muss, z. B. Schlüssel beim Pförtner">+ Hinweis eintragen</button></div>';
  return '<div class="hinweisbox"><label for="hinweisText"><b>Hinweise / Besonderheiten</b> <small>' + h(titel) + ' – worauf man achten muss (nicht im Export)</small></label>' +
    '<textarea id="hinweisText" rows="' + Math.min(8, Math.max(2, String(rec.hinweise || '').split('\n').length)) + '" data-b="' + typ + ':' + rec.id + ':hinweise" placeholder="z. B. Schlüssel beim Pförtner, Zentrale im Keller, Melder in Halle 3 nur mit Hubsteiger …">' + h(rec.hinweise || '') + '</textarea></div>';
}
AKT.hinweisNeu = function (b) { ui.hinweisNeu = b.dataset.id; neuZeichnen(); const f = $('#hinweisText'); if (f) f.focus(); };
function hinweisAnzeige(eintraege) {
  const da = eintraege.filter(function (e) { return e && e.rec && String(e.rec.hinweise || '').trim(); });
  if (!da.length) return '';
  return '<div class="hinweisbox lesen"><b>Hinweise / Besonderheiten</b>' + da.map(function (e) { return '<div class="hw"><small>' + h(e.titel) + (e.link ? ' · <a href="' + e.link + '">bearbeiten</a>' : '') + '</small><div class="hwtext">' + h(e.rec.hinweise) + '</div></div>'; }).join('') + '</div>';
}
// Suche in Aufbau/Prüfliste: 1.3.0 auch Modul, Loop und Adresse (z. B. „GW“, „S1-M7“)
function melderSuchfelder(r, mitBem) { return [r.gruppe, r.typ, r.ort, r.ebene, r.stgrp, r.relais, r.einbau, r.modul, r.loop, r.adresse].concat(mitBem ? [r.bemerkung] : []); }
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
function zentralenVon(kid) { return alle('anlagen').filter(function (z) { return z.kundeId === kid; }).sort(zSortierung); }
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
function belastungsBalken(a) {
  const r = Number(a.richtzeit) || 0, i = ist(a); const p = r ? Math.round(i / r * 100) : 0;
  return '<div class="belastung ' + belastungKlasse(p) + '"><i style="width:' + Math.min(100, p) + '%"></i></div><small>' + (r ? (p > 100 ? ICONS.warnung : '') + p + ' %' : 'keine Richtzeit') + '</small>';
}
// Status als Marke: Symbol + Text, nie nur die Farbe
const STATUS_SYMBOL = { offen: 'kreis', geplant: 'uhr', 'in Arbeit': 'halb', abgeschlossen: 'haken' };
const STATUS_TAG = function (s) { return '<span class="tag ' + String(s || '').replace(/\s/g, '') + '">' + (ICONS[STATUS_SYMBOL[s]] || '') + h(s) + '</span>'; };

// ---------- Ansichten ----------
const VIEWS = {};

// Stand der Prüfung im laufenden Quartal für die Kundenkarte (1.6.0): Streifen links in einer Farbe, daneben immer das Wort.
// Begonnen = erster Melder abgehakt (oder n.m.) oder erste Zeit im Auftrag der Prüfung. Mehrere Prüfungen: die am weitesten offene zuerst.
function pruefungBegonnen(p) {
  if (auftraegeDerPruefung(p).haupt.some(function (a) { return (a.zeiten || []).length; })) return true;
  return pruefungZentralen(p).some(function (z) { const hk = ((z.pruefjahre || {})[p.jahr] || {}).haken || {}; return z.melder.some(function (r) { return (hk[r.id] || {})[p.quartal]; }); });
}
function quartalStand(pr, q) {
  const qt = 'Q' + q % 10 + '/' + Math.floor(q / 10), l = pr.filter(function (p) { return prNr(p) === q; }), offen = l.filter(function (p) { return p.status !== 'abgeschlossen'; });
  const beg = offen.find(pruefungBegonnen), p = beg || offen[0] || l[0];
  const x = !p ? ['grau', 'keine Prüfung angelegt', 'Grau = in diesem Quartal keine Prüfung angelegt'] : beg ? ['gelb', p.art + ' begonnen', 'Gelb = Prüfung in diesem Quartal begonnen'] :
    offen.length ? ['blau', p.art + ' angelegt', 'Blau = Prüfung in diesem Quartal angelegt, noch nicht begonnen'] : ['gruen', p.art + ' abgeschlossen', 'Grün = Prüfung in diesem Quartal abgeschlossen'];
  return { p: p, farbe: x[0], text: qt + ': ' + x[1], hinweis: x[2] };
}
// Hauptmenü: Kunde wählen oder anlegen
VIEWS.menu = function () {
  const f = (ui.filter.kunden || '').toLowerCase();
  const list = alle('kunden').filter(function (k) {
    if (!f) return true;
    const tps = zentralenVon(k.id).map(function (z) { return z.tp + ' ' + z.name; }).join(' ');
    return filterPasst([k.name, k.plz, k.ort, tps], f);
  }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  const offen = alle('auftraege').filter(function (a) { return a.status !== 'abgeschlossen'; });
  return '<div class="menukopf"><h2>Hauptmenü</h2><p>Welcher Kunde soll bearbeitet werden?</p></div>' +
    '<div class="leiste"><input class="suche gross" autofocus placeholder="Kunde, Ort oder Technischen Platz suchen …" data-filter="kunden" value="' + h(ui.filter.kunden || '') + '">' +
    '<button class="btn primaer" data-a="kundeNeuDialog">+ Neuen Kunden anlegen</button></div>' +
    (list.length ? '<div class="kundenkarten">' + list.map(function (k) {
      const zs = zentralenVon(k.id);
      const of = offen.filter(function (a) { return a.kundeId === k.id; }).length;
      // Stand im laufenden Quartal; „Zuletzt“ nur, wenn es dort keine Prüfung gibt; Nächste = früheste künftige
      const pr = pruefungenVon(k.id), q = quartalNr(heute()), qs = quartalStand(pr, q), letzte = qs.p ? null : pr.find(function (p) { return prNr(p) < q; }), naechste = pr.filter(function (p) { return prNr(p) > q; }).pop();
      const prText = [letzte && 'Zuletzt: ' + h(letzte.art) + ' Q' + letzte.quartal + '/' + letzte.jahr, naechste && 'Nächste: Q' + naechste.quartal + '/' + naechste.jahr].filter(Boolean).join(' · ');
      return '<a class="kundenkarte" href="#/kunde/' + k.id + '"><i class="kstreif ' + qs.farbe + '" title="' + qs.hinweis + '"></i><b>' + h(k.name) + '</b>' + '<span>' + (String(k.ort || '').trim() ? h(kundeOrt(k)) : (k.plz ? h(k.plz) + ' ' : '') + '<span class="fehlt">Ort fehlt</span>') + '</span>' +
        '<small>' + zs.length + ' Zentrale' + (zs.length === 1 ? '' : 'n') + (zs[0] ? ' · ' + (zs[0].tp ? h(zs[0].tp) : 'TP fehlt') : '') + '</small>' +
        '<small title="' + qs.hinweis + '">' + h(qs.text) + '</small>' + (prText ? '<small>' + prText + '</small>' : '') +
        (of ? '<small><span class="rot">' + of + (of === 1 ? ' offener Auftrag' : ' offene Aufträge') + '</span></small>' : '') + '</a>';
    }).join('') + '</div>' : '<p class="leer">' + (f ? 'Kein Kunde gefunden. Leg ihn über „Neuen Kunden anlegen“ an.' : 'Noch keine Kunden. Leg den ersten Kunden an.') + '</p>');
};

// Kundenblatt
VIEWS.kunde = function (id) {
  const k = finde('kunden', id); if (!k || k.geloescht) return '<p>Kunde nicht gefunden. <a href="#/menu">Zum Hauptmenü</a></p>';
  const zs = zentralenVon(id);
  const jahr = ui.jahr[id] || aktJahr();
  const pr = alle('pruefungen').filter(function (p) { return p.kundeId === id; });
  const au = auftraegeSortieren(alle('auftraege').filter(function (a) { return a.kundeId === id; }));
  const B = 'kunde:' + id + ':';
  const jahreMit = Array.from(new Set(pr.map(function (p) { return p.jahr; }))).filter(function (j) { return j !== jahr; }).sort().reverse();
  return pfadZeile(null, [['#/menu', 'Hauptmenü']]) + '<h2><span class="kname">' + h(k.name) + '</span> <small>' + h([k.strasse, kundeOrt(k)].filter(Boolean).join(', ')) + '</small></h2>' + hinweisFeld('kunde', k, 'Kunde') +
    bereiche('kunde', [
      { id: 'pruefungen', titel: 'Inspektion & Wartung', inhalt: function () {
        return '<div class="leiste"><button class="btn" data-a="jahrWechsel" data-id="' + id + '" data-v="-1" title="Jahr davor" aria-label="Jahr davor">←</button><b class="jahr">' + jahr + '</b><button class="btn" data-a="jahrWechsel" data-id="' + id + '" data-v="1" title="Jahr danach" aria-label="Jahr danach">→</button><span class="hinweis">Pro Jahr 3 Inspektionen (1 Melder je Meldegruppe) und 1 Wartung (alle Melder).</span></div>' +
          '<div class="quartale">' + [1, 2, 3, 4].map(function (q) {
            const p = pr.find(function (x) { return x.jahr === jahr && x.quartal === q; });
            const neu = function (art) { return '<button class="btn" data-a="pruefungNeu" data-id="' + id + '" data-j="' + jahr + '" data-q="' + q + '" data-art="' + art + '">+ ' + art + '</button>'; };
            if (!p) return '<div class="qkarte leerq"><div class="qtitel">' + q + '. Quartal ' + jahr + '</div><p class="hinweis">noch nicht angelegt</p><div class="leiste">' + neu('Inspektion') + neu('Wartung') + '</div></div>';
            const st = pruefungStand(p);
            return '<a class="qkarte ' + (p.art === 'Wartung' ? 'wartung' : 'inspektion') + '" href="#/pruefung/' + p.id + '"><div class="qtitel">' + q + '. Quartal ' + jahr + '</div><div><b>' + h(p.art) + '</b> ' + STATUS_TAG(p.status) + '</div>' +
              '<div class="balken breit"><i style="width:' + st.prozent + '%"></i></div><small>' + st.text + '</small>' + (p.beginn ? '<small>' + de(p.beginn) + (p.ende ? ' – ' + de(p.ende) : '') + '</small>' : '') + '</a>';
          }).join('') + '</div>' +
          (jahreMit.length ? '<details class="karte"><summary><b>Vergangene / andere Jahre</b> (' + jahreMit.join(', ') + ')</summary><table class="liste kompakt" style="margin-top:8px"><thead><tr><th>Jahr</th><th>Quartal</th><th>Art</th><th>Zeitraum</th><th>Stand</th><th>Status</th></tr></thead><tbody>' +
            pr.filter(function (p) { return p.jahr !== jahr; }).sort(neuestePruefungZuerst).map(function (p) {
              return '<tr class="klick" data-go="#/pruefung/' + p.id + '"><td>' + p.jahr + '</td><td>Q' + p.quartal + '</td><td><a class="zeilenlink" href="#/pruefung/' + p.id + '">' + h(p.art) + '</a></td><td>' + de(p.beginn) + (p.ende ? ' – ' + de(p.ende) : '') + '</td><td>' + pruefungStand(p).text + '</td><td>' + STATUS_TAG(p.status) + '</td></tr>';
            }).join('') + '</tbody></table></details>' : '');
      } },
      { id: 'auftraege', titel: 'Aufträge', inhalt: function () {
        return kundenAuftraege(id, au) + '<div class="leiste">' + auftragNeuKnoepfe(id, '') + '</div>';
      } },
      { id: 'zentralen', titel: 'Brandmeldezentralen', klein: '(' + zs.length + ')', inhalt: function () {
        return (zs.length ? '<table class="liste"><thead><tr><th>Technischer Platz</th><th>Kürzel</th><th>Bezeichnung</th><th>Typ Zentrale</th><th class="r">Melder/Elemente</th><th></th></tr></thead><tbody>' + zs.map(function (z) {
          return '<tr class="klick" data-go="#/zentrale/' + z.id + '"><td><a class="zeilenlink" href="#/zentrale/' + z.id + '">' + (z.tp ? h(z.tp) : '<span class="fehlt">TP fehlt</span>') + '</a></td><td title="' + h(zentralenArt(z)) + '"><b>' + h(zKuerzel(z)) + '</b></td><td>' + h(z.name) + '</td><td>' + (z.zentrale ? h(z.zentrale) : '<span class="fehlt">Typ fehlt</span>') + '</td><td class="r">' + z.melder.length + '</td><td class="r nowrap"><a class="btn klein" href="#/zentrale/' + z.id + '/bearbeiten">Bearbeiten</a></td></tr>';
        }).join('') + '</tbody></table>' : '<p class="leer">Noch keine Zentrale angelegt.</p>') +
          '<div class="leiste"><button class="btn' + (zs.length ? '' : ' primaer') + '" data-a="zentraleNeuDialog" data-id="' + id + '">+ Zentrale hinzufügen</button></div>';
      } },
      { id: 'daten', titel: 'Kundendaten', klein: 'Adresse, Ansprechpartner, Notiz', zu: true, inhalt: function () {
        return '<div class="karte"><div class="raster">' +
          feld('Name', inp(B + 'name', k.name)) + feld('Straße', inp(B + 'strasse', k.strasse)) + feld('PLZ', inp(B + 'plz', k.plz)) + feld('Ort', inp(B + 'ort', k.ort)) +
          feld('Notiz', inp(B + 'notiz', k.notiz), 'breit') +
          '</div><h4>Ansprechpartner</h4>' + ((k.kontakte || []).length ? '<table class="liste eingabe"><thead><tr><th>Name</th><th>Funktion</th><th>Telefon</th><th>E-Mail</th><th></th></tr></thead><tbody>' + k.kontakte.map(function (c, i) {
            return '<tr>' + ['name', 'funktion', 'telefon', 'email'].map(function (f) { return '<td><input data-kontakt="' + id + ':' + i + ':' + f + '" value="' + h(c[f] || '') + '"' + (f === 'funktion' ? ' placeholder="z. B. Haustechnik"' : '') + '></td>'; }).join('') + '<td><button class="x" data-a="kontaktWeg" data-id="' + id + '" data-i="' + i + '" title="entfernen">×</button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="leer">Noch kein Ansprechpartner.</p>') +
          '<div class="leiste"><button class="btn klein" data-a="kontaktNeu" data-id="' + id + '">+ Ansprechpartner</button></div>' +
          '<div class="gefahr"><button class="btn loeschen" data-a="kundeLoeschen" data-id="' + id + '">Kunde löschen</button></div></div>';
      } }
    ]);
};
// drei gleichrangige Knöpfe, auf Kundenblatt und Prüfung gleich
function auftragNeuKnoepfe(kid, pid) {
  return [['Reparatur', 'Reparaturauftrag'], ['Erweiterung', 'Erweiterungsauftrag'], ['Sonstiges', 'Sonstiger Auftrag']].map(function (x) { return '<button class="btn" data-a="auftragNeu" data-kunde="' + kid + '"' + (pid ? ' data-pruefung="' + pid + '"' : '') + ' data-art="' + x[0] + '">+ ' + x[1] + '</button>'; }).join('');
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
function auftragsTabelle(list, ohneKunde) {
  if (!list.length) return '<p class="leer">Keine Aufträge vorhanden.</p>';
  return '<div class="breitwrap"><table class="liste"><thead><tr><th>Auftragsnr.</th>' + (ohneKunde ? '' : '<th>Kunde</th>') + '<th>Zentrale</th><th>Art</th><th>Zeitraum</th><th class="r">Richtzeit</th><th class="r">Ist</th><th class="r">Rest</th><th>Belastung</th><th>Status</th></tr></thead><tbody>' +
    list.map(function (a) {
      const i = ist(a), r = Number(a.richtzeit) || 0;
      return '<tr class="klick" data-go="#/auftrag/' + a.id + '"><td><a class="zeilenlink" href="#/auftrag/' + a.id + '">' + h(a.auftragsnummer || '(ohne Nr.)') + '</a>' + (a.beschreibung ? '<br><small class="beschr">' + h(a.beschreibung) + '</small>' : '') + '</td>' + (ohneKunde ? '' : '<td>' + h(kundeName(a.kundeId)) + '</td>') + '<td>' + zZelle(finde('anlagen', a.zentraleId)) + '</td><td>' + h(a.art) + '</td><td>' + de(a.beginn) + (a.ende ? ' – ' + de(a.ende) : '') + '</td><td class="r">' + zahl(r) + '</td><td class="r">' + zahl(i) + '</td><td class="r ' + (r - i < 0 ? 'rot' : '') + '">' + zahl(r - i) + '</td><td style="min-width:110px">' + belastungsBalken(a) + '</td><td>' + STATUS_TAG(a.status) + '</td></tr>';
    }).join('') + '</tbody>' + (function () {
      const S = summen(list), RZ = S.rz, I = S.ist;
      return '<tfoot><tr class="summe"><td><b>Gesamt</b> <small>(' + list.length + (list.length === 1 ? ' Auftrag' : ' Aufträge') + ')</small></td>' + (ohneKunde ? '' : '<td></td>') + '<td></td><td></td><td></td><td class="r"><b>' + zahl(RZ) + '</b></td><td class="r"><b>' + zahl(I) + '</b></td><td class="r ' + (RZ - I < 0 ? 'rot' : '') + '"><b>' + zahl(RZ - I) + '</b></td><td>' + (RZ ? '<div class="balken ' + belastungKlasse(S.prozent) + '"><i style="width:' + Math.min(100, S.prozent) + '%"></i></div><small>' + S.prozent + ' %</small>' : '') + '</td><td></td></tr></tfoot>';
    })() + '</table></div>';
}

// ---------- 1.2.0: Aufträge je Prüfung ----------
// Hauptaufträge = je Zentrale ein Inspektions-/Wartungsauftrag; alles andere, was einer Prüfung zugeordnet ist, sind „weitere Aufträge“.
function istHauptauftrag(a) { return a.art === 'Inspektion' || a.art === 'Wartung'; }
function pruefungVon(a) { const p = a.pruefungId && finde('pruefungen', a.pruefungId); return p && !p.geloescht ? p : null; }
function prNr(p) { return p.jahr * 10 + p.quartal; } // 20264 = 4. Quartal 2026
function neuestePruefungZuerst(a, b) { return prNr(b) - prNr(a); }
function pruefungTitel(p) { return p.art + ' ' + p.jahr + ' Q' + p.quartal; }
function quartalNr(d) { const x = parseIso(d); return x.getFullYear() * 10 + Math.floor(x.getMonth() / 3) + 1; }
function pruefungenVon(kid) { return alle('pruefungen').filter(function (p) { return p.kundeId === kid; }).sort(neuestePruefungZuerst); }
// laufende Prüfung: offene Prüfung im aktuellen Quartal, sonst die neueste offene (nicht in der Zukunft); abgeschlossene nie (1.2.1)
function laufendePruefung(kid) {
  const pr = pruefungenVon(kid), q = quartalNr(heute());
  return pr.find(function (p) { return prNr(p) === q && p.status !== 'abgeschlossen'; }) || pr.find(function (p) { return prNr(p) <= q && p.status !== 'abgeschlossen'; }) || null;
}
function auftraegeDerPruefung(p) {
  const zs = zentralenVon(p.kundeId);
  const zi = function (a) { const i = zs.findIndex(function (z) { return z.id === a.zentraleId; }); return i < 0 ? 99 : i; };
  const au = alle('auftraege').filter(function (a) { return a.pruefungId === p.id; });
  return {
    haupt: au.filter(istHauptauftrag).sort(function (x, y) { return zi(x) - zi(y); }),
    zusatz: au.filter(function (a) { return !istHauptauftrag(a); }).sort(function (x, y) { return (x.beginn || '').localeCompare(y.beginn || '') || String(x.auftragsnummer || '').localeCompare(String(y.auftragsnummer || '')); })
  };
}
// Auswahl „Gehört zu Prüfung“ (1.2.1): offene + laufendes/letztes Jahr, neueste oben; Rest hinter „Ältere Prüfungen …“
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
  return '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> <span>' + (n === 1 ? '1 Auftrag hat' : n + ' Aufträge haben') + ' Zeiten in Q' + p.quartal + ' ' + p.jahr + ' (' + v.auftraege.map(function (a) { return h(a.auftragsnummer || '(ohne Nr.)'); }).join(', ') + '). ' +
    (n === 1 ? 'Ihn' : 'Sie') + ' der ' + h(p.art) + ' Q' + p.quartal + ' zuordnen?</span> <button class="btn klein" data-a="zuordnenJa" data-p="' + p.id + '" data-ids="' + ids + '">Zuordnen</button> <button class="btn klein" data-a="zuordnenNein" data-ids="' + ids + '">So lassen</button></div>';
}
function auftragsBlock(schluessel, titel, zusatzKopf, list, offenStd, inhaltVorn) {
  const offen = ui.auOffen[schluessel] !== undefined ? ui.auOffen[schluessel] : offenStd;
  return '<details class="karte augruppe"' + (offen ? ' open' : '') + ' data-augrp="' + schluessel + '" data-std="' + (offenStd ? 1 : 0) + '"><summary><b>' + h(titel) + '</b> ' + zusatzKopf +
    ' <small>(' + list.length + (list.length === 1 ? ' Auftrag' : ' Aufträge') + ')</small> ' + (list.length ? summenHtml(list) : '') + '</summary>' + (inhaltVorn || '') + auftragsTabelle(list, true) + '</details>';
}
function kundenAuftraege(kid, au) {
  const lauf = laufendePruefung(kid);
  let html = '';
  pruefungenVon(kid).forEach(function (p) {
    const g = auftraegeDerPruefung(p); const list = g.haupt.concat(g.zusatz);
    if (!list.length && p !== lauf) return;
    html += auftragsBlock(kid + ':' + p.id, pruefungTitel(p), STATUS_TAG(p.status) + ' <a class="klein" href="#/pruefung/' + p.id + '">zur Prüfung</a>', list, p.status !== 'abgeschlossen', '');
  });
  const ohne = auftraegeSortieren(au.filter(function (a) { return !pruefungVon(a); }));
  if (ohne.length) {
    const vs = zuordnungsVorschlaege(kid);
    html += auftragsBlock(kid + ':ohne', 'Ohne Prüfung', '', ohne, vs.length > 0 || ohne.some(function (a) { return a.status !== 'abgeschlossen'; }), vs.map(vorschlagHtml).join(''));
  }
  return html || '<p class="leer">Keine Aufträge vorhanden.</p>';
}

function gruppenSchluessel(r) { if (r.gruppe !== '' && r.gruppe != null) return 'G' + r.gruppe; if (r.stgrp !== '' && r.stgrp != null) return 'S' + r.stgrp; if (r.relais !== '' && r.relais != null) return 'R' + r.modul + '-' + r.relais; return ''; }
// Inspektion: Gruppe erledigt, wenn ein Melder abgehakt ist ODER alle Melder der Gruppe „n.m.“ sind (1.0.3)
function gruppenStand(z, pj, q) {
  const g = {};
  z.melder.forEach(function (r) { const k = gruppenSchluessel(r); if (!k) return; const v = (pj.haken[r.id] || {})[q]; const x = g[k] = g[k] || { ok: false, alleNm: true }; if (v === true) x.ok = true; if (v !== 'nm') x.alleNm = false; });
  Object.keys(g).forEach(function (k) { g[k].nm = !g[k].ok && g[k].alleNm; g[k].erledigt = g[k].ok || g[k].nm; });
  return g;
}
function zentraleQuartalStand(z, jahr, q, art) {
  const pj = z.pruefjahre[jahr] || { haken: {} };
  if (art === 'Wartung') {
    const n = z.melder.filter(function (r) { return (pj.haken[r.id] || {})[q]; }).length;
    const nm = z.melder.filter(function (r) { return (pj.haken[r.id] || {})[q] === 'nm'; }).length;
    return { ist: n, soll: z.melder.length, einheit: 'Melder', nm: nm };
  }
  const gruppen = gruppenStand(z, pj, q); const ks = Object.keys(gruppen);
  return { ist: ks.filter(function (k) { return gruppen[k].erledigt; }).length, soll: ks.length, einheit: 'Gruppen', nm: ks.filter(function (k) { return gruppen[k].nm; }).length };
}
function pruefungStand(p) {
  let i = 0, s = 0;
  pruefungZentralen(p).forEach(function (z) { const st = zentraleQuartalStand(z, String(p.jahr), p.quartal, p.art); i += st.ist; s += st.soll; });
  return { prozent: s ? Math.round(i / s * 100) : 0, text: i + ' / ' + s + (p.art === 'Wartung' ? ' Melder' : ' Gruppen') + ' geprüft' };
}

// ---------- Melderliste sortieren, Gruppen trennen (1.6.0; Zentrale und Prüfliste, nur Ansicht – der Export bleibt wie bisher) ----------
const SORT_TITEL = { relais: 'Relais', stgrp: 'Stgrp', gruppe: 'Gruppe', melder: 'Melder', typ: 'Typ', einbau: 'Einbau', tausch: 'Tausch bis', ebene: 'Ebene', ort: 'Ort', modul: 'Modul', loop: 'Loop', adresse: 'Adresse', bemerkung: 'Bemerkung' };
// bei Gleichstand: Gruppe → Melder; Adresse → Modul und Loop zuerst (dieselbe Adresse gibt es auf jedem Loop)
const SORT_FOLGE = { gruppe: ['gruppe', 'melder'], melder: ['melder', 'gruppe'], adresse: ['modul', 'loop', 'adresse'], modul: ['modul', 'loop', 'adresse'], loop: ['loop', 'adresse'], stgrp: ['stgrp', 'melder'], relais: ['modul', 'relais'] };
function sortWert(r, k) { if (k === 'einbau' || k === 'tausch') { const d = einbauDatum(r.einbau); return d ? String(d.jahr * 100 + d.mon) : ''; } return String(r[k] == null ? '' : r[k]).trim(); }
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

// Zentrale ansehen / bearbeiten
VIEWS.zentrale = function (id, modusZ) {
  const z = finde('anlagen', id); if (!z || z.geloescht) return '<p>Zentrale nicht gefunden.</p>';
  const bearbeiten = modusZ === 'bearbeiten';
  const f = (ui.filter['m' + id] || '').toLowerCase();
  const zeilen = z.melder.filter(function (r) { return filterPasst(melderSuchfelder(r, true), f); });
  const jahre = Object.keys(z.pruefjahre).sort().reverse();
  const kopf = pfadZeile(z.kundeId, [['#/kunde/' + z.kundeId, 'Kundenblatt']]) +
    '<h2>' + h(zKurztitel(z)) + ' <small>' + h(z.tp) + ' · ' + h(zentralenArt(z)) + '</small></h2>' +
    '<div class="tabs"><a class="tab ' + (bearbeiten ? '' : 'aktiv') + '" href="#/zentrale/' + id + '">Ansehen</a><a class="tab ' + (bearbeiten ? 'aktiv' : '') + '" href="#/zentrale/' + id + '/bearbeiten">Bearbeiten</a></div>' +
    hinweisAnzeige([{ rec: finde('kunden', z.kundeId), titel: 'Kunde', link: '#/kunde/' + z.kundeId }]) + hinweisFeld('anlage', z, 'Zentrale');
  const suche = '<input class="suche" placeholder="Suchen, z. B. LB14 &amp; LB16" title="Mehrere Begriffe mit &amp; , oder | trennen = alle Treffer zu einem der Begriffe. Leerzeichen = alle Wörter müssen vorkommen." data-filter="m' + id + '" value="' + h(ui.filter['m' + id] || '') + '">';
  if (!bearbeiten) {
    const gruppen = new Set(z.melder.map(gruppenSchluessel).filter(Boolean)).size;
    const sortiert = melderSortieren(zeilen), gkl = gruppenKlassen(sortiert);
    return kopf + '<div class="karte"><div class="infoliste">' +
      '<div><span>Technischer Platz</span><b>' + h(z.tp || '–') + '</b></div><div><span>Bezeichnung</span><b>' + h(z.name || '–') + '</b></div><div><span>Typ Zentrale</span><b>' + h(z.zentrale || '–') + '</b></div>' +
      '<div><span>Installationsort</span><b>' + h(z.installationsort || '–') + '</b></div><div><span>Objekt</span><b>' + h(z.objekt || '–') + '</b></div><div><span>Umfang</span><b>' + z.melder.length + ' Zeilen · ' + gruppen + ' Gruppen</b>' + (z.melder.length ? '<small class="hinweis umfang">' + h(umfangText(z)) + '</small>' : '') + '</div>' +
      (z.reportName ? '<div><span>Aufbau aus Report</span><b>' + h(z.reportName) + (z.reportDatum ? ' (' + de(z.reportDatum) + ')' : '') + '</b></div>' : '') +
      (z.notiz ? '<div><span>Notiz</span><b>' + h(z.notiz) + '</b></div>' : '') + '</div></div>' +
      (jahre.length ? '<div class="leiste"><span>Prüflisten:</span>' + jahre.map(function (j) { return '<a class="btn" href="#/pruefliste/' + id + '/' + j + '">' + j + '</a>'; }).join('') + '</div>' : '') +
      '<h3>Aufbau <small>(' + z.melder.length + ' Zeilen)</small></h3>' + (z.melder.length ? tauschHinweis(z.melder) : '') + '<div class="leiste">' + suche + '</div>' +
      sortHinweis() + '<div class="tabwrap"><table class="liste kompakt"><thead><tr>' + sortKoepfe(['relais', 'stgrp', 'gruppe', 'melder', 'typ', 'einbau', 'tausch', 'ebene', 'ort', 'modul', 'loop', 'adresse', 'bemerkung']) + '</tr></thead><tbody>' +
      sortiert.map(function (r, i) { return '<tr class="art-' + r.art + gkl[i] + '"><td>' + h(r.relais) + '</td><td>' + h(r.stgrp) + '</td><td>' + h(r.gruppe) + '</td><td>' + h(r.melder) + '</td><td>' + h(r.typ) + '</td><td>' + h(r.einbau) + '</td>' + tauschZelle(r) + '<td>' + h(r.ebene) + '</td><td>' + h(r.ort) + '</td><td>' + h(r.modul) + '</td><td>' + h(r.loop) + '</td><td>' + h(r.adresse) + '</td><td>' + h(r.bemerkung) + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + (z.melder.length ? '' : '<p class="leer">Noch kein Aufbau. Unter „Bearbeiten“ einen Projektreport übernehmen oder Zeilen von Hand anlegen.</p>');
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
    '<div class="leiste"><label class="btn' + (z.melder.length ? '' : ' primaer') + '">Aufbau aus Projektreport (PDF) übernehmen …<input type="file" accept=".pdf" hidden data-import="' + id + '"></label>' +
    '<button class="btn" data-a="zeileNeu" data-id="' + id + '">+ Zeile</button>' + suche + '</div>' +
    (z.melder.length ? tauschHinweis(z.melder) : '') +
    (zeilen.length ? '<div class="leiste klein bulk">Für ' + (f ? 'alle ' + zeilen.length + ' gefundenen' : 'alle ' + zeilen.length) + ' Zeilen setzen: <b>Einbau</b> <input id="bulkEinbau" placeholder="MM/JJJJ" style="width:80px"> Ebene <input id="bulkEbene" style="width:80px"> <button class="btn" data-a="bulkSetzen" data-id="' + id + '">Übernehmen</button> <span class="hinweis">Tipp: erst oben suchen (z. B. eine Gruppe), dann nur diese setzen.</span></div>' : '') +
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
const PR_COLS = '<colgroup><col style="width:30%"><col style="width:34%"><col style="width:20%"><col style="width:16%"></colgroup>';
function prZentrale(z) { return z ? '<b>' + h(zKurztitel(z)) + '</b><br><small>' + h(z.tp) + '</small>' : '<small>ohne Zentrale</small>'; }
function prAuftrag(a) {
  const nr = h(a.auftragsnummer || '(ohne Nr.)'), std = zahl(ist(a)) + ' / ' + zahl(a.richtzeit) + ' Std.';
  return a.beschreibung ? '<a href="#/auftrag/' + a.id + '"><b>' + h(a.beschreibung) + '</b></a><br><small>' + nr + ' · ' + std + '</small>'
    : '<a href="#/auftrag/' + a.id + '"><b>' + nr + '</b></a><br><small>' + std + '</small>';
}
// 1.5.0: Abschließen / Wieder öffnen
function standDatum(p) { return p.stand && p.stand.am ? new Date(p.stand.am).toLocaleDateString('de-DE') : ''; }
function standBlock(p) {
  if (eingefroren(p)) return '<div class="hinweisbox ok standbox"><b>Abgeschlossen – Stand ' + (p.stand.migriert ? 'beim Update auf 1.5.0 ' : 'am ' + standDatum(p) + ' ') + 'eingefroren</b>' +
    '<p>Melderliste, Haken und Kopf der Prüflisten bleiben so, auch wenn die Zentralen später geändert oder neu aus einem Report eingelesen werden. Ansehen und Exportieren geht weiter, ändern erst nach „Wieder öffnen“.</p>' +
    '<div class="leiste"><button class="btn" data-a="pruefungWiederOeffnen" data-id="' + p.id + '">Wieder öffnen …</button></div></div>';
  return p.stand ? '<div class="hinweisbox standbox"><b>Wieder geöffnet</b><p>Diese Prüfung arbeitet weiter mit dem eingefrorenen Melderstand vom ' + standDatum(p) + '. Haken und Kopf sind wieder änderbar; spätere Änderungen am Aufbau der Zentralen gelten hier nicht. ' +
    '<button class="btn klein dezent" data-a="standAktualisieren" data-id="' + p.id + '">Aktuellen Aufbau übernehmen …</button></p></div>' : '';
}
VIEWS.pruefung = function (id) {
  const p = finde('pruefungen', id); if (!p || p.geloescht) return '<p>Prüfung nicht gefunden.</p>';
  const zs = pruefungZentralen(p); const zu = eingefroren(p);
  const ag = auftraegeDerPruefung(p); const au = ag.haupt, alleAu = ag.haupt.concat(ag.zusatz);
  const B = 'pruefung:' + id + ':';
  const pTeam = p.mitarbeiter = p.mitarbeiter || [];
  const team = pTeam.map(function (m) { return finde('mitarbeiter', m); }).filter(Boolean);
  const tv = !eingefroren(p) && p.teamVorschlag && team.length && finde('pruefungen', p.teamVorschlag);
  const stand = pruefungStand(p);
  return pfadZeile(p.kundeId, [['#/kunde/' + p.kundeId, 'Kundenblatt']]) +
    '<h2>' + h(p.art) + ' ' + p.quartal + '. Quartal ' + p.jahr + ' ' + STATUS_TAG(p.status) + '</h2>' +
    '<p class="hinweis">' + (p.art === 'Wartung' ? 'Wartung: alle Melder prüfen.' : 'Inspektion: je Meldegruppe einen Melder prüfen (Melder selbst auswählen).') + '</p>' +
    standBlock(p) +
    hinweisAnzeige([{ rec: finde('kunden', p.kundeId), titel: 'Kunde', link: '#/kunde/' + p.kundeId }].concat(zs.map(function (z) { return { rec: z, titel: zKurztitel(z), link: '#/zentrale/' + z.id }; }))) +
    bereiche('pruefung', [
      { id: 'team', titel: 'Zeitraum und Team', klein: [p.beginn ? de(p.beginn) + (p.ende ? ' – ' + de(p.ende) : '') : '', team.length ? mehrzahl(team.length, 'Mitarbeiter', 'Mitarbeiter') : ''].filter(Boolean).join(' · '), inhalt: function () {
        const chips = team.map(function (m) { return '<span class="chip">' + h(m.name) + (zu ? '' : ' <button class="x" data-a="maVonPruefung" data-id="' + id + '" data-m="' + m.id + '" title="' + h(m.name) + ' entfernen">×</button>') + '</span>'; }).join('');
        const wahl = zu ? (team.length ? '' : '<span class="hinweis">Kein Team eingetragen.</span>') :
          sel('', '', aktiveMA().filter(function (m) { return pTeam.indexOf(m.id) < 0; }).map(function (m) { return { v: m.id, t: m.name }; }), '+ Mitarbeiter hinzufügen', 'data-prma="' + id + '"') +
          (team.length ? '<button class="btn klein dezent" data-a="teamLeeren" data-id="' + id + '" title="Alle aus dem Team nehmen (erfasste Zeiten bleiben)">Leeren</button>' : '<span class="hinweis">Wähle aus, wer bei dieser ' + h(p.art) + ' dabei ist. Neue Aufträge übernehmen das Team.</span>');
        return '<div class="karte"><fieldset class="nurlesen"' + (zu ? ' disabled' : '') + '><div class="raster">' + feld('Art', sel(B + 'art', p.art, ['Inspektion', 'Wartung'])) +
          feld('Beginn', inp(B + 'beginn', p.beginn, 'date')) + feld('Ende', inp(B + 'ende', p.ende, 'date')) + feld('Notiz', inp(B + 'notiz', p.notiz), 'breit') + '</div></fieldset>' +
          '<h4>Team dieser ' + h(p.art) + '</h4>' + (tv ? '<div class="hinweisbox pruefen teamvorschlag"><b>Bitte prüfen:</b> Team der ' + h(pruefungTitel(tv)) + ' übernommen. Wer diesmal nicht dabei ist, mit × abwählen – oder „Leeren“. <button class="btn klein" data-a="teamPasst" data-id="' + id + '">Passt so</button>' : '') +
          '<div class="leiste">' + chips + wahl + '</div>' + (tv ? '</div>' : '') + '</div>';
      } },
      { id: 'listen', titel: 'Prüflisten', klein: h(stand.text), inhalt: function () {
        return zs.length ? '<table class="liste prtab">' + PR_COLS + '<thead><tr><th>Zentrale</th><th>Auftrag</th><th>Prüfstand' + (p.stand ? ' <small>(Stand ' + de(String(p.stand.am).slice(0, 10)) + ')</small>' : '') + '</th><th></th></tr></thead><tbody>' + zs.map(function (z) {
          const st = zentraleQuartalStand(z, String(p.jahr), p.quartal, p.art);
          const a = au.find(function (x) { return x.zentraleId === z.id; });
          const pz = st.soll ? Math.round(st.ist / st.soll * 100) : 0;
          return '<tr><td>' + prZentrale(z) + '</td>' +
            '<td>' + (a ? prAuftrag(a) : '<button class="btn klein" data-a="auftragFuerZentrale" data-id="' + id + '" data-z="' + z.id + '">+ Auftrag anlegen</button>') + '</td>' +
            '<td style="min-width:180px"><div class="balken breit"><i style="width:' + pz + '%"></i></div><small>' + (st.soll && st.ist >= st.soll ? ICONS.haken : '') + st.ist + ' / ' + st.soll + ' ' + st.einheit + '</small></td>' +
            '<td class="r"><button class="btn' + (zu ? '' : ' primaer') + '" data-a="prueflisteOeffnen" data-id="' + id + '" data-z="' + z.id + '">Prüfliste ' + (zu ? 'ansehen' : 'bearbeiten') + '</button></td></tr>';
        }).join('') + '</tbody></table>' : '<p class="leer">Dieser Kunde hat noch keine Zentrale. <a href="#/kunde/' + p.kundeId + '">Zentrale hinzufügen</a></p>';
      } },
      { id: 'stunden', titel: 'Stunden und weitere Aufträge', inhalt: function () {
        return '<div class="leiste"><a class="btn" href="#/stunden/' + id + '">Stundenblatt öffnen (Zeiten wie Stundenvorlage)</a><button class="btn" data-a="exportStundenPruefung" data-id="' + id + '">Stundenberechnung (Excel)</button></div>' +
          '<h4>Weitere Aufträge <small class="hinweis">(Reparatur, Erweiterung, Sonstiges)</small></h4>' +
          (ag.zusatz.length ? '<table class="liste prtab">' + PR_COLS + '<thead><tr><th>Zentrale</th><th>Auftrag</th><th>Art</th><th class="r">Status</th></tr></thead><tbody>' + ag.zusatz.map(function (a) {
            return '<tr class="klick" data-go="#/auftrag/' + a.id + '"><td>' + prZentrale(finde('anlagen', a.zentraleId)) + '</td><td>' + prAuftrag(a) + '</td><td>' + h(a.art) + '</td><td class="r">' + STATUS_TAG(a.status) + '</td></tr>';
          }).join('') + '</tbody></table>' : '<p class="leer">Keine weiteren Aufträge zu dieser ' + h(p.art) + '.</p>') +
          '<div class="leiste">' + auftragNeuKnoepfe(p.kundeId, id) + '</div>' +
          '<div class="karte prsumme"><b>Gesamt dieser ' + h(p.art) + '</b> <small>(' + mehrzahl(alleAu.length, 'Auftrag', 'Aufträge') + ')</small> ' + summenHtml(alleAu) + '</div>';
      } },
      { id: 'planung', titel: 'Planung', klein: 'wer ist wann wo', zu: true, inhalt: function () { return pruefungPlanung(p, team); } },
      { id: 'export', titel: 'Prüflisten exportieren', inhalt: function () {
        return '<div class="karte"><p>Speichert die Melderprüfliste jeder Zentrale als <b>Excel</b> (Original-Vorlage) und <b>PDF</b> in einer festen Ordnerstruktur je Kunde und Zentrale, z. B.:</p>' +
          '<p class="pfadbsp"><code>' + h(exportPfadBeispiel(p)) + '</code></p>' +
          '<p class="hinweis">Als Ziel den obersten Ordner wählen (z. B. den USB-Stick) – die Unterordner Ort, Kunde und Technischer Platz legt MX Check selbst an. Ort und Kunde kommen aus dem Kundenblatt. Zentralen ohne Melder werden übersprungen. Die Stundenberechnung hat einen eigenen Knopf unter „Stunden und weitere Aufträge“.</p>' +
          '<div class="leiste">' + (window.showDirectoryPicker ? '<button class="btn" data-a="exportOrdner" data-id="' + id + '">In Ordner speichern … (z. B. USB-Stick)</button>' : '') + '<button class="btn" data-a="exportZip" data-id="' + id + '">Als ZIP herunterladen</button></div></div>';
      } }
    ]) +
    (zu ? '' : '<section class="bereich"><div class="berkopf"><h3>Abschließen</h3></div><div class="leiste"><button class="btn abschluss" data-a="pruefungAbschliessen" data-id="' + p.id + '" title="Stand einfrieren: alte Prüfungen und ihre Exporte ändern sich danach nicht mehr">' + ICONS.haken + 'Prüfung abschließen …</button><span class="hinweis">Wenn alles geprüft und exportiert ist: friert Melderliste, Haken und Kopf der Prüflisten ein.</span></div></section>') +
    '<div class="gefahr"><button class="btn loeschen" data-a="pruefungLoeschen" data-id="' + id + '">Prüfung löschen</button></div>';
};

// Prüfliste einer Zentrale für ein Jahr
function pruefjahr(z, jahr) {
  const pj = z.pruefjahre[jahr] = z.pruefjahre[jahr] || {};
  pj.quartale = pj.quartale || {}; pj.haken = pj.haken || {}; pj.bem = pj.bem || {}; return pj;
}
VIEWS.pruefliste = function (id, jahr, pruefungId) {
  const pr = pruefungId && finde('pruefungen', pruefungId);
  // 1.5.0: Prüfung mit eigenem Stand → Melderliste und Prüfliste aus dem Stand
  const se = standEintrag(pr, id);
  if (pr && pr.stand && !se) return pfadZeile(pr.kundeId, [['#/pruefung/' + pr.id, pr.art + ' Q' + pr.quartal + '/' + pr.jahr]]) + '<p class="leer">Diese Zentrale gehört nicht zum eingefrorenen Stand der Prüfung (später angelegt).</p>';
  const z = se ? standZentrale(pr, se) : finde('anlagen', id); if (!z || (!se && z.geloescht)) return '<p>Zentrale nicht gefunden.</p>';
  const pj = pruefjahr(z, jahr);
  const aq = pr ? pr.quartal : (ui.quartal[id] || aktQuartal()); // nur dieses Quartal ist bearbeitbar
  const zu = eingefroren(pr); const sp = !pr ? standPruefungFuer(z, jahr, aq) : null; const nurLesen = zu || !!sp;
  const bearb = function (n) { return aq === n && !nurLesen; };
  const art = pr ? pr.art : '';
  const f = (ui.filter['p' + id] || '').toLowerCase();
  const nurOffen = ui.filter['po' + id];
  const gs = gruppenStand(z, pj, aq); const gruppeOk = {}; Object.keys(gs).forEach(function (k) { if (gs[k].erledigt) gruppeOk[k] = true; });
  const zeilen = z.melder.filter(function (r) {
    if (!filterPasst(melderSuchfelder(r), f)) return false;
    if (nurOffen) { if (art === 'Inspektion') return !gruppeOk[gruppenSchluessel(r)]; return !(pj.haken[r.id] || {})[aq]; }
    return true;
  });
  const QF = [['jahr', 'Jahr'], ['quartal', 'Quartal'], ['zeitraum', 'Zeitraum'], ['arbeitsauftrag', 'Arbeitsauftrag'], ['geprueft', 'Geprüft durch']];
  const st = zentraleQuartalStand(z, jahr, aq, art === 'Inspektion' ? 'Inspektion' : 'Wartung');
  const back = pr ? '#/pruefung/' + pr.id : '#/zentrale/' + id;
  const sortiert = melderSortieren(zeilen), gkl = gruppenKlassen(sortiert);
  const kq = pj.quartale[aq] || {}; const kopfText = [['Zeitraum', kq.zeitraum], ['Arbeitsauftrag', kq.arbeitsauftrag], ['Geprüft durch', kq.geprueft]].map(function (x) { return x[0] + ' <b>' + h(x[1] || '–') + '</b>'; }).join(' · ');
  return pfadZeile(z.kundeId, [[back, pr ? pr.art + ' Q' + pr.quartal + '/' + pr.jahr : 'Zentrale']]) +
    '<h2>Melderprüfliste ' + h(jahr) + ' <small>' + h(zKurztitel(z)) + (z.tp ? ' (' + h(z.tp) + ')' : '') + (art ? ' · ' + h(art) + ' ' + aq + '. Quartal' : '') + '</small></h2>' +
    hinweisAnzeige([{ rec: finde('kunden', z.kundeId), titel: 'Kunde', link: '#/kunde/' + z.kundeId }, { rec: z, titel: zKurztitel(z), link: '#/zentrale/' + z.id }]) +
    (zu ? '<div class="hinweisbox ok standbox"><b>Abgeschlossen – Stand ' + (pr.stand.migriert ? 'beim Update auf 1.5.0' : 'am ' + standDatum(pr)) + ' eingefroren</b><p>Nur ansehen und exportieren. Ändern nach „Wieder öffnen“ auf der Seite der <a href="#/pruefung/' + pr.id + '">' + h(pr.art) + '</a>.</p></div>' :
      se ? '<div class="hinweisbox standbox"><b>Wieder geöffnet – eingefrorener Melderstand vom ' + standDatum(pr) + '</b><p>Haken, Bemerkungen und Kopf sind änderbar. Änderungen am Aufbau der Zentrale gelten hier nicht.</p></div>' :
      sp ? '<div class="hinweisbox standbox"><b>' + aq + '. Quartal nur zum Ansehen</b><p>Es gehört zur ' + (eingefroren(sp) ? 'abgeschlossenen ' : '') + '<a href="#/pruefliste/' + z.id + '/' + h(jahr) + '/' + sp.id + '">' + h(pruefungTitel(sp)) + '</a> mit eigenem Stand. Dort ansehen' + (eingefroren(sp) ? ' oder nach „Wieder öffnen“ ändern' : ' und ändern') + '.</p></div>' : '') +
    klappe('pruefliste:kopf', false, '<b>Prüflisten-Kopf</b> ' + aq + '. Quartal: ' + kopfText, '<table class="qkopf"><thead><tr><th></th>' + ['I.', 'II.', 'III.', 'IV.'].map(function (t, i) { return '<th class="' + (aq === i + 1 ? 'akt' : '') + '">' + t + '</th>'; }).join('') + '</tr></thead><tbody>' +
      QF.map(function (q) { return '<tr><th>' + q[1] + '</th>' + [1, 2, 3, 4].map(function (n) { const d = pj.quartale[n] || {}; return '<td class="' + (bearb(n) ? 'akt' : 'nurlesen') + '"><input aria-label="' + q[1] + ' ' + n + '. Quartal" data-q="' + id + ':' + jahr + ':' + n + ':' + q[0] + '" value="' + h(d[q[0]]) + '"' + (bearb(n) ? '' : ' readonly tabindex="-1" title="' + (nurLesen ? 'Nur ansehen' : 'Nur das ' + aq + '. Quartal ist bearbeitbar') + '"') + '></td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table>', 'karte plkopf') +
    // 1.6.0: eine Leiste (bleibt beim Scrollen oben): Stand, Quartal, Suche, Filter, Abhaken, Export
    '<div class="plleiste"><div class="leiste"><span class="plstand" title="' + (st.nm ? 'davon ' + st.nm + ' nicht prüfbar' : '') + '"><span><b>' + aq + '. Quartal:</b> ' + (st.soll && st.ist >= st.soll ? ICONS.haken : '') + st.ist + ' / ' + st.soll + ' ' + st.einheit + (st.nm ? ' <small>(' + st.nm + ' n.m.)</small>' : '') + '</span><span class="balken"><i style="width:' + (st.soll ? Math.round(st.ist / st.soll * 100) : 0) + '%"></i></span></span>' +
    (pr ? '' : [1, 2, 3, 4].map(function (n) { return '<button class="btn' + (aq === n ? ' aktivbtn' : '') + '" data-a="quartal" data-id="' + id + '" data-q="' + n + '" aria-pressed="' + (aq === n) + '">' + n + 'Q</button>'; }).join('')) +
    '<input class="suche" placeholder="Suchen, z. B. LB14 &amp; LB16" title="Mehrere Begriffe mit &amp; , oder | trennen = alle Treffer zu einem der Begriffe. Leerzeichen = alle Wörter müssen vorkommen." data-filter="p' + id + '" value="' + h(ui.filter['p' + id] || '') + '">' +
    '<label class="chk"><input type="checkbox" data-filterchk="po' + id + '"' + (nurOffen ? ' checked' : '') + '> ' + (art === 'Inspektion' ? 'nur Gruppen ohne geprüften Melder' : 'nur offene') + '</label>' +
    (art !== 'Inspektion' && !nurLesen ? '<button class="btn" data-a="alleHaken" data-id="' + id + '" data-j="' + jahr + '" data-q="' + aq + '" data-v="1">Alle ' + zeilen.length + ' angezeigten in ' + aq + 'Q abhaken</button>' : '') +
    (nurLesen ? '' : '<button class="btn dezent" data-a="alleHaken" data-id="' + id + '" data-j="' + jahr + '" data-q="' + aq + '" data-v="0">Haken in ' + aq + 'Q zurücksetzen …</button>') +
    '<button class="btn schub" data-a="exportPLxlsx" data-id="' + id + '" data-j="' + jahr + '" title="Original-Vorlage">Excel</button><button class="btn" data-a="exportPLpdf" data-id="' + id + '" data-j="' + jahr + '">PDF</button></div></div>' +
    '<p class="hinweis">' + (pr && !zu ? 'Bearbeitbar ist ' + aq + 'Q (' + h(pr.art) + '), die anderen Quartale sind nur zum Ansehen. ' : '') + (art === 'Inspektion' ? 'Haken neben der Gruppe und grauer Hintergrund = in dieser Gruppe ist schon ein Melder geprüft. Stehen alle Melder einer Gruppe auf „n.m.“, zählt die Gruppe als erledigt. ' : '') + '„n.m.“ neben dem Kästchen = Prüfen nicht möglich; die Begründung steht im Export in der Bemerkung.</p>' +
    sortHinweis() + '<div class="tabwrap seite"><table class="liste pruef"><thead><tr>' + sortKoepfe(['relais', 'stgrp', 'gruppe', 'melder', 'typ', 'einbau', 'tausch', 'ebene', 'ort']) + [1, 2, 3, 4].map(function (n) { return '<th class="q ' + (aq === n ? 'akt' : '') + '">' + n + 'Q</th>'; }).join('') + sortKoepfe(['modul', 'loop', 'adresse'], { adresse: 'Adr.' }) + '<th>Bemerkung ' + h(jahr) + '</th></tr></thead><tbody>' +
    sortiert.map(function (r, i) {
      const hk = pj.haken[r.id] || {}; const g = gruppenSchluessel(r);
      const gOk = art === 'Inspektion' && gruppeOk[g];
      return '<tr class="art-' + r.art + (hk[aq] ? ' erledigt' : '') + gkl[i] + (gOk && !hk[aq] ? ' gruppeok' : '') + '"><td>' + h(r.relais) + '</td><td>' + h(r.stgrp) + '</td><td class="nowrap">' + h(r.gruppe) + (gOk && (!i || gruppenSchluessel(sortiert[i - 1]) !== g) ? '<span class="gok" title="In dieser Gruppe ist schon ein Melder geprüft">' + ICONS.haken + '</span>' : '') + '</td><td>' + h(r.melder) + '</td><td>' + h(r.typ) + '</td><td>' + h(r.einbau) + '</td>' + tauschZelle(r) + '<td>' + h(r.ebene) + '</td><td class="ort">' + h(r.ort) + '</td>' +
        [1, 2, 3, 4].map(function (n) {
          const nm = hk[n] === 'nm'; const grund = (pj.nmGrund || {})[r.id + '_' + n] || '';
          if (!bearb(n)) return '<td class="q nurlesen"><span class="haken fix' + (hk[n] === true ? ' an' : '') + (nm ? ' nm' : '') + '"' + (nm && grund ? ' title="Prüfen nicht möglich: ' + h(grund) + '"' : '') + '>' + (hk[n] === true ? 'x' : nm ? 'n.m.' : '') + '</span></td>';
          return '<td class="q ' + (aq === n ? 'akt' : '') + '"><button class="haken' + (hk[n] === true ? ' an' : '') + (nm ? ' nm' : '') + '" data-a="haken" data-id="' + id + '" data-j="' + jahr + '" data-r="' + r.id + '" data-q="' + n + '"' + (nm ? ' title="Prüfen nicht möglich' + (grund ? ': ' + h(grund) : '') + ' – Klick entfernt"' : '') + '>' + (hk[n] === true ? 'x' : nm ? 'n.m.' : '') + '</button>' +
            (aq === n && !hk[n] ? '<button class="nmknopf" data-a="nichtMoeglich" data-id="' + id + '" data-j="' + jahr + '" data-r="' + r.id + '" data-q="' + n + '" title="Prüfen nicht möglich">n.m.</button>' : '') + '</td>'; }).join('') +
        '<td>' + h(r.modul) + '</td><td>' + h(r.loop) + '</td><td>' + h(r.adresse) + '</td><td><input data-bem="' + id + ':' + jahr + ':' + r.id + '" value="' + h(pj.bem[r.id] != null ? pj.bem[r.id] : '') + '" placeholder="' + h(r.bemerkung || '') + '"' + (nurLesen ? ' class="gesperrt" readonly tabindex="-1" title="Nur ansehen"' : '') + '></td></tr>';
    }).join('') + '</tbody></table></div>';
};

// Prüfliste: Der Tabellenkopf bleibt direkt unter der festen Leiste stehen (deren Höhe hängt von der Fensterbreite ab). Passt die Tabelle
// nicht in die Breite, scrollt sie wie bis 1.5.1 in ihrem eigenen Kasten, sonst gäbe es keinen festen Tabellenkopf.
function plMessen() {
  const l = $('#main .plleiste'), w = $('#main .tabwrap.seite'); if (!l || !w) return;
  w.classList.remove('schmal'); const eng = w.scrollWidth > w.clientWidth + 1;
  document.documentElement.style.setProperty('--plkopf', ((document.querySelector('header') || {}).offsetHeight || 52) + l.offsetHeight - 1 + 'px');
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
  return pfadZeile(a.kundeId, [['#/kunde/' + a.kundeId, 'Kundenblatt']].concat(prf ? [['#/pruefung/' + prf.id, prf.art + ' Q' + prf.quartal + '/' + prf.jahr]] : [])) +
    '<h2>Auftrag ' + h(a.auftragsnummer || '(ohne Nummer)') + ' <small>' + h(a.art) + ' · ' + h(zName(finde('anlagen', a.zentraleId))) + '</small></h2>' + (a.beschreibung ? '<p class="beschrKopf">' + h(a.beschreibung) + '</p>' : '') +
    '<div class="kennzahlen"><div><b>' + zahl(r) + '</b>Richtzeit (Std.)</div><div><b>' + zahl(i) + '</b>verbraucht</div><div class="' + (r - i < 0 ? 'rot' : '') + '"><b>' + zahl(r - i) + '</b>noch übrig</div><div style="min-width:220px"><b>' + (r ? Math.round(i / r * 100) + ' %' : '–') + '</b>Belastung' + belastungsBalken(a) + '</div></div>' +
    '<div class="karte"><div class="raster">' +
    feld('Auftragsnummer', inp(B + 'auftragsnummer', a.auftragsnummer, 'text', 'placeholder="z. B. 991234567"')) + feld('Beschreibung (was steckt hinter der Nummer?)', '<textarea rows="2" data-b="' + B + 'beschreibung" placeholder="z. B. Wartung BMA Halle 3, Austausch Melder Gruppe 12 …">' + h(a.beschreibung || '') + '</textarea>', 'breit') + feld('Art', sel(B + 'art', a.art, AUFTRAGSARTEN)) +
    feld('Zentrale', sel(B + 'zentraleId', a.zentraleId, zs.map(function (z) { return { v: z.id, t: zAuswahlName(z) }; }), '– ohne Zentrale –')) +
    feld('Gehört zu Prüfung', pruefungAuswahl(a.kundeId, a.pruefungId, B + 'pruefungId')) +
    feld('Richtzeit (Std.)', inp(B + 'richtzeit', a.richtzeit, 'number', 'step="0.5" min="0"')) + feld('Status', sel(B + 'status', a.status, STATUS)) +
    feld('Beginn', inp(B + 'beginn', a.beginn, 'date')) + feld('Ende', inp(B + 'ende', a.ende, 'date')) + feld('Notiz', inp(B + 'notiz', a.notiz), 'breit') +
    '</div></div>' +

    '<h3>Mitarbeiter auf dem Auftrag</h3><div class="leiste">' + mas.map(function (m) { return '<span class="chip">' + h(m.name) + ' <button class="x" data-a="maVomAuftrag" data-id="' + id + '" data-m="' + m.id + '" title="entfernen">×</button></span>'; }).join('') +
    maAuswahl(a, prf) + (prf && (prf.mitarbeiter || []).some(function (m) { return a.mitarbeiter.indexOf(m) < 0; }) ? '<button class="btn klein" data-a="teamUebernehmen" data-id="' + id + '">Team der ' + h(prf.art) + ' übernehmen</button>' : '') + '</div>' +

    '<div class="leiste"><a class="btn primaer" href="#/stunden/' + (prf ? prf.id : id) + '">Zeiten im Stundenblatt erfassen</a>' + (prf ? '<span class="hinweis">Das Stundenblatt der ' + h(prf.art) + ' zeigt alle Zentralen und Zusatzaufträge zusammen.</span>' : '') + '</div>' +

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

    '<div class="leiste"><button class="btn" data-a="exportStunden" data-id="' + id + '">Stundenberechnung (Excel)</button><button class="btn" data-a="inPlanung" data-id="' + id + '">Mitarbeiter in Planung eintragen (Beginn–Ende)</button>' + (a.status !== 'abgeschlossen' ? '<button class="btn" data-a="abschliessen" data-id="' + id + '">Auftrag abschließen</button>' : '') + '</div>' +
    '<div class="gefahr"><button class="btn loeschen" data-a="auftragLoeschen" data-id="' + id + '">Auftrag löschen</button></div>';
};
function maAuswahl(a, prf) {
  const frei = aktiveMA().filter(function (m) { return a.mitarbeiter.indexOf(m.id) < 0; });
  const t = prf ? (prf.mitarbeiter || []) : [];
  const opt = function (m) { return '<option value="' + m.id + '">' + h(m.name) + '</option>'; };
  const imTeam = frei.filter(function (m) { return t.indexOf(m.id) >= 0; }), rest = frei.filter(function (m) { return t.indexOf(m.id) < 0; });
  return '<select data-mazu="' + a.id + '"><option value="">+ Mitarbeiter hinzufügen</option>' + (imTeam.length ? '<optgroup label="Team der ' + h(prf.art) + '">' + imTeam.map(opt).join('') + '</optgroup><optgroup label="Weitere">' + rest.map(opt).join('') + '</optgroup>' : rest.map(opt).join('')) + '</select>';
}

// ---------- Stundenblatt (wie Stundenvorlage) ----------
function zeitNorm(v) {
  v = String(v || '').trim().replace(/[.,;h ]/g, ':'); if (!v) return '';
  let m = v.match(/^(\d{1,2}):(\d{1,2})$/); if (m) return ('0' + m[1]).slice(-2) + ':' + ('0' + m[2]).slice(-2);
  m = v.match(/^(\d{1,4})$/); if (!m) return null;
  const d = m[1]; let hh, mm;
  if (d.length <= 2) { hh = +d; mm = 0; } else { hh = +d.slice(0, d.length - 2); mm = +d.slice(-2); }
  if (hh > 23 || mm > 59) return null; return ('0' + hh).slice(-2) + ':' + ('0' + mm).slice(-2);
}
VIEWS.stunden = function (pid, maId) {
  let p = finde('pruefungen', pid); let au = null;
  if (!p || p.geloescht) { au = finde('auftraege', pid); if (!au || au.geloescht) return '<p>Nicht gefunden.</p>'; }
  const teamIds = p ? (p.mitarbeiter || []) : au.mitarbeiter;
  const team = teamIds.map(function (m) { return finde('mitarbeiter', m); }).filter(Boolean);
  const rows = p ? auftraegeDerPruefung(p) : { haupt: [au], zusatz: [] }; const alleA = rows.haupt.concat(rows.zusatz);
  if (!p) p = { id: au.id, kundeId: au.kundeId, beginn: au.beginn, ende: au.ende, art: 'Auftrag', nurAuftrag: true };
  // Mitarbeiter mit Zeiten auch zeigen
  alleA.forEach(function (a) { a.zeiten.forEach(function (z) { if (!team.some(function (m) { return m.id === z.mitarbeiterId; })) { const m = finde('mitarbeiter', z.mitarbeiterId); if (m) team.push(m); } }); });
  const ma = finde('mitarbeiter', maId) || team[0];
  let html = pfadZeile(p.kundeId, [['#/kunde/' + p.kundeId, 'Kundenblatt'], p.nurAuftrag ? ['#/auftrag/' + au.id, 'Auftrag ' + (au.auftragsnummer || '')] : ['#/pruefung/' + p.id, p.art + ' Q' + p.quartal + '/' + p.jahr]]) +
    '<h2>Stundenblatt <small>' + (p.nurAuftrag ? h(au.art) + 'auftrag ' + h(au.auftragsnummer || '') : h(p.art) + ' ' + p.quartal + '. Quartal ' + p.jahr) + '</small></h2>';
  const maZu = sel('', '', aktiveMA().filter(function (m) { return !team.some(function (t) { return t.id === m.id; }); }).map(function (m) { return { v: m.id, t: m.name }; }), '+ Mitarbeiter', 'data-stdma="' + pid + '"');
  if (!team.length) return html + '<p class="leer">Noch kein Mitarbeiter ausgewählt. Wer war dabei?</p><div class="leiste">' + maZu + '</div>';
  if (!alleA.length) return html + '<p class="leer">Noch keine Aufträge. Lege in der <a href="#/pruefung/' + p.id + '">' + h(p.art) + '</a> je Zentrale einen Auftrag an.</p>';
  // Zeitraum
  const startD = ui.stdStart[pid] || montag(p.beginn ? parseIso(p.beginn) : (rows.haupt[0] && rows.haupt[0].beginn ? parseIso(rows.haupt[0].beginn) : new Date()));
  let wochen = ui.stdWochen || 2;
  if (!ui.stdWochen && p.beginn && p.ende) wochen = Math.min(6, Math.max(1, Math.ceil((parseIso(p.ende) - montag(parseIso(p.beginn))) / 864e5 / 7 + 0.01)));
  const tage = [];
  for (let i = 0; i < wochen * 7; i++) { const d = new Date(startD); d.setDate(d.getDate() + i); const t = iso(d); const we = d.getDay() === 0 || d.getDay() === 6;
    if (!we || ui.stdWE || alleA.some(function (a) { return a.zeiten.some(function (z) { return z.datum === t && z.mitarbeiterId === ma.id; }); })) tage.push(t); }
  html += '<div class="leiste mareiter">' + team.map(function (m) {
    const s = alleA.reduce(function (t, a) { return t + stdVonMa(a, m.id); }, 0);
    return '<a class="btn ' + (m.id === ma.id ? 'aktivbtn' : '') + '" href="#/stunden/' + pid + '/' + m.id + '">' + h(m.name) + ' <small>' + zahl(s) + ' h</small></a>'; }).join('') + maZu + '</div>' +
    '<div class="leiste noprint"><button class="btn" data-a="stdWoche" data-id="' + pid + '" data-v="-7">← Woche</button><button class="btn" data-a="stdWoche" data-id="' + pid + '" data-v="0">' + (p.beginn ? 'Beginn' : 'Heute') + '</button><button class="btn" data-a="stdWoche" data-id="' + pid + '" data-v="7">Woche →</button>' +
    [1, 2, 3, 4].map(function (n) { return '<button class="btn ' + (wochen === n ? 'aktivbtn' : '') + '" data-a="stdWochen" data-v="' + n + '">' + n + ' Wo.</button>'; }).join('') +
    '<label class="chk"><input type="checkbox" data-filterchk="stdWE"' + (ui.stdWE ? ' checked' : '') + '> Sa/So zeigen</label></div>' +
    klappe('stunden:hilfe', true, 'So trägst du ein', '<p class="hinweis">Spalte „Gesamt“: oben die Stunden des gewählten Mitarbeiters, darunter „alle“ = Auftrag gesamt (alle Mitarbeiter). Uhrzeit kurz tippen: <b>7</b> = 07:00, <b>730</b> = 07:30, <b>16.15</b> = 16:15. Mit Tab zum nächsten Feld. Pause ist 30 min vorbelegt, sobald Von und Bis drin sind. Eingaben werden sofort gespeichert. „Wie Vortag“ übernimmt für alle Aufträge die Zeiten vom letzten Tag davor.</p>', 'hilfeklappe');
  // Wochen-Gruppen
  const wGruppen = []; tage.forEach(function (t) { const k = kw(parseIso(t)); const g = wGruppen[wGruppen.length - 1]; if (g && g.kw === k) g.n++; else wGruppen.push({ kw: k, n: 1 }); });
  const fixK = '<th class="fix f1" rowspan="3">Zentrale</th><th class="fix f2" rowspan="3">Auftrag</th><th class="fix f3 r" rowspan="3">Gesamt</th>';
  html += '<div class="tabwrap stdwrap"><table class="stdblatt" data-ma="' + ma.id + '"><thead><tr>' + fixK + wGruppen.map(function (g) { return '<th class="woche" colspan="' + (g.n * 4) + '">KW ' + g.kw + '</th>'; }).join('') + '</tr>' +
    '<tr>' + tage.map(function (t) { const d = parseIso(t); return '<th class="tagk' + (t === heute() ? ' heute' : '') + '" colspan="4">' + WT[d.getDay()] + ' ' + de(t).slice(0, 6) + ' <button class="btn mini" data-a="stdVortag" data-d="' + t + '" title="Zeiten vom vorherigen Tag übernehmen">← wie Vortag</button></th>'; }).join('') + '</tr>' +
    '<tr>' + tage.map(function () { return '<th class="sub t0">Von</th><th class="sub">Bis</th><th class="sub">Pause</th><th class="sub std">Std.</th>'; }).join('') + '</tr></thead><tbody>';
  const zeile = function (a, label) {
    const z = finde('anlagen', a.zentraleId);
    const sum = stdVonMa(a, ma.id);
    return '<tr data-auf="' + a.id + '"><td class="fix f1"><b>' + h(label) + '</b></td><td class="fix f2"><a href="#/auftrag/' + a.id + '">' + h(a.auftragsnummer || '(ohne Nr.)') + '</a><br><small>' + h(a.beschreibung || (z ? z.name || '' : a.art)) + '</small></td><td class="fix f3 r"><b class="zsum">' + zahl(sum) + '</b><br><small class="agsum" title="Auftrag gesamt: alle Mitarbeiter">alle: ' + zahl(ist(a)) + '</small></td>' +
      tage.map(function (t) {
        const e = a.zeiten.find(function (x) { return x.datum === t && x.mitarbeiterId === ma.id; });
        return '<td class="t0"><input class="sv" data-d="' + t + '" data-f="von" value="' + h(e ? e.von : '') + '"></td><td><input class="sv" data-d="' + t + '" data-f="bis" value="' + h(e ? e.bis : '') + '"></td>' +
          '<td><select class="sv" data-d="' + t + '" data-f="pause">' + ['', 0, 15, 30, 45, 60, 75, 90].map(function (v) { return '<option value="' + v + '"' + ((e ? String(e.pauseMin) : '') === String(v) ? ' selected' : '') + '>' + (v === '' ? '' : v) + '</option>'; }).join('') + '</select></td>' +
          '<td class="std" data-std="' + t + '">' + (e ? zahl(e.std) : '') + '</td>';
      }).join('') + '</tr>';
  };
  html += rows.haupt.map(function (a) { return zeile(a, zKuerzel(finde('anlagen', a.zentraleId)) || a.art); }).join('');
  if (rows.zusatz.length) html += '<tr class="trenner"><td class="fix f1" colspan="3"><small>Zusatzaufträge</small></td><td colspan="' + tage.length * 4 + '"></td></tr>' + rows.zusatz.map(function (a, i) { return zeile(a, a.art === 'Sonstiges' ? 'Zusatz ' + (i + 1) : a.art); }).join('');
  html += '<tr class="summe"><td class="fix f1">Summe</td><td class="fix f2"></td><td class="fix f3 r"><b id="stdGesamt"></b><br><small id="stdGesamtAlle" title="Auftrag gesamt: alle Mitarbeiter"></small></td>' + tage.map(function (t) { return '<td colspan="3"></td><td class="std" data-tsum="' + t + '"></td>'; }).join('') + '</tr>';
  html += '</tbody></table></div>' + (p.nurAuftrag ? '' : '<p class="hinweis">Weitere Aufträge (Reparatur, Erweiterung) legst du in der <a href="#/pruefung/' + p.id + '">' + h(p.art) + '</a> unter „Weitere Aufträge“ an; alle Aufträge dieser ' + h(p.art) + ' erscheinen hier automatisch.</p>');
  setTimeout(stdSummen, 0);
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
function stdZelleSpeichern(tr, d, maId, quelleFeld) {
  const a = finde('auftraege', tr.dataset.auf);
  const vonEl = $('input[data-d="' + d + '"][data-f="von"]', tr), bisEl = $('input[data-d="' + d + '"][data-f="bis"]', tr), pEl = $('select[data-d="' + d + '"][data-f="pause"]', tr);
  [vonEl, bisEl].forEach(function (el) { el.classList.remove('unvollst'); const n = zeitNorm(el.value); if (n === null) { el.classList.add('fehlerfeld'); } else { el.classList.remove('fehlerfeld'); el.value = n; } });
  const von = zeitNorm(vonEl.value), bis = zeitNorm(bisEl.value);
  const i = a.zeiten.findIndex(function (z) { return z.datum === d && z.mitarbeiterId === maId; });
  const stdTd = $('td[data-std="' + d + '"]', tr);
  if (von && bis) {
    if (pEl.value === '') pEl.value = '30';
    const pause = Number(pEl.value) || 0;
    const e = { id: i >= 0 ? a.zeiten[i].id : uid(), datum: d, mitarbeiterId: maId, von: von, bis: bis, pauseMin: pause, std: stdBerechnen(von, bis, pause), notiz: i >= 0 ? a.zeiten[i].notiz : '' };
    zeitSetzen(a, i, e);
    if (a.mitarbeiter.indexOf(maId) < 0) a.mitarbeiter.push(maId);
    if (a.status === 'geplant') a.status = 'in Arbeit';
    stdTd.textContent = zahl(e.std); touch(a);
  } else if (i >= 0) {
    // Von oder Bis gelöscht/ungültig: Eintrag entfernen (vorher blieb der alte Wert gespeichert und zählte weiter im Ist)
    zeitEntfernen(a, i); stdTd.textContent = ''; touch(a);
    if (!von && !bis) pEl.value = ''; else [vonEl, bisEl].forEach(function (el) { if (!el.value.trim()) el.classList.add('unvollst'); });
  } else stdTd.textContent = '';
  stdSummen();
}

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
    [1, 2, 4].map(function (n) { return '<button class="btn ' + (w === n ? 'aktivbtn' : '') + '" data-a="planWochen" data-v="' + n + '">' + n + ' Wo.</button>'; }).join('') + '<button class="btn" data-a="drucken">Drucken / PDF</button></div>' +
    (team.length ? '' : '<p class="hinweis">Noch kein Team ausgewählt, deshalb werden alle Mitarbeiter gezeigt.</p>') +
    '<p class="hinweis noprint">Auf ein Feld klicken, um einen Eintrag hinzuzufügen oder zu ändern (z. B. TÜV, Urlaub). Legende: ' + Object.keys(KATEGORIEN).map(function (k) { return '<span class="pe k-' + k + ' inline">' + KATEGORIEN[k] + '</span>'; }).join(' ') + '</p>' +
    planungsRaster(mo, w, false, team.length ? team : null);
  return inhalt;
}
VIEWS.planung = function (start) {
  const mo = montag(start ? parseIso(start) : new Date()); const w = ui.planWochen || 2;
  const vor = new Date(mo); vor.setDate(vor.getDate() - 7); const nach = new Date(mo); nach.setDate(nach.getDate() + 7);
  return '<h2>Planung <small>ab KW ' + kw(mo) + '</small></h2><div class="leiste noprint"><a class="btn" href="#/planung/' + iso(vor) + '">← Woche</a><a class="btn" href="#/planung">Heute</a><a class="btn" href="#/planung/' + iso(nach) + '">Woche →</a>' +
    [1, 2, 4].map(function (n) { return '<button class="btn ' + (w === n ? 'aktivbtn' : '') + '" data-a="planWochen" data-v="' + n + '">' + n + ' Wo.</button>'; }).join('') + '<button class="btn" data-a="drucken">Drucken / PDF</button></div>' +
    '<p class="hinweis noprint">Auf ein Feld klicken, um einen Eintrag hinzuzufügen oder zu ändern. Legende: ' + Object.keys(KATEGORIEN).map(function (k) { return '<span class="pe k-' + k + ' inline">' + KATEGORIEN[k] + '</span>'; }).join(' ') + '</p>' + planungsRaster(mo, w, false);
};
// 1.4.0: Mitarbeiter stehen unter Einstellungen (alter Link #/mitarbeiter führt dorthin)
VIEWS.mitarbeiter = function () { return VIEWS.einstellungen('mitarbeiter'); };
VIEWS.auftraege = function () {
  const list = alle('auftraege').filter(function (a) { return a.status !== 'abgeschlossen'; }).sort(function (a, b) { return (a.beginn || '').localeCompare(b.beginn || ''); });
  return '<h2>Offene Aufträge (alle Kunden)</h2>' + auftragsTabelle(list, false);
};
VIEWS.daten = function () {
  return '<h2>Daten & Abgleich <small>' + VERSION_TEXT + ' · Datendatei, Programmordner, Sicherungen und Update: <a href="#/einstellungen/ordner">Einstellungen</a></small></h2>' +
    '<div class="karte"><h3>Abgleich zwischen PCs</h3><p><b>Exportieren</b> erzeugt eine Kopie aller Daten (Dateiname mit Datum und Uhrzeit, Ort frei wählbar). <b>Importieren</b> führt eine solche Kopie mit den Daten hier zusammen: Neue Einträge kommen dazu, bei gleichen Einträgen gewinnt der zuletzt geänderte.</p><p class="hinweis">' + exportText() + (D.meta.letzterExport ? ' (' + new Date(D.meta.letzterExport).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + ')' : '') + '</p>' +
    '<div class="leiste"><button class="btn primaer" data-a="datenExport">Daten exportieren</button><label class="btn">Daten importieren …<input type="file" accept=".json" hidden data-datenimport></label></div></div>' +
    feedbackKarte() +
    '<div class="karte"><h3>Statistik</h3><p>' + alle('kunden').length + ' Kunden · ' + alle('anlagen').length + ' Zentralen · ' + alle('pruefungen').length + ' Prüfungen · ' + alle('auftraege').length + ' Aufträge · ' + alle('mitarbeiter').length + ' Mitarbeiter · zuletzt gespeichert ' + (D.meta.gespeichert ? new Date(D.meta.gespeichert).toLocaleString('de-DE') : '–') + '</p></div>';
};

// ---------- Einstellungen (1.4.0: Benutzer | Programmordner | Sicherungen (1.4.1) | Version & Update | Mitarbeiter | Papierkorb) ----------
const EINST_TABS = [['benutzer', 'Benutzer'], ['ordner', 'Programmordner'], ['sicherung', 'Sicherungen'], ['update', 'Version & Update'], ['mitarbeiter', 'Mitarbeiter'], ['papierkorb', 'Papierkorb']];
VIEWS.einstellungen = function (tab) {
  tab = EINST_TABS.some(function (t) { return t[0] === tab; }) ? tab : 'benutzer';
  const nPk = papierkorbListe().length;
  return '<h2>Einstellungen <small>' + VERSION_TEXT + '</small></h2><div class="tabs">' + EINST_TABS.map(function (t) { return '<a class="tab' + (t[0] === tab ? ' aktiv' : '') + '" href="#/einstellungen/' + t[0] + '">' + h(t[1]) + (t[0] === 'papierkorb' && nPk ? ' <small>(' + nPk + ')</small>' : '') + '</a>'; }).join('') + '</div>' +
    EINST_ANSICHT[tab]();
};
const radios = function (name, werte, akt) { return Object.keys(werte).map(function (k) { return '<label class="chk blockchk"><input type="radio" name="' + name + '" value="' + k + '" data-einst="' + name + '"' + (k === akt ? ' checked' : '') + '> ' + (typeof werte[k] === 'string' ? werte[k] : werte[k].t) + '</label>'; }).join(''); };
function einstOrtHinweis(was) { return '<p class="hinweis">' + was + (ordnerHandle ? ' Gespeichert im Programmordner „' + h(ordnerHandle.name) + '“ (daten/einstellungen.json) – reist also mit dem Stick.' : ' Zurzeit nur in diesem Browser gespeichert (kein Programmordner verbunden).') + '</p>'; }
const EINST_ANSICHT = {
  benutzer: function () {
    const b = benutzer(), w = designWahl(); const st = EXPORT_HINWEIS[einst('exportHinweis')] || EXPORT_HINWEIS.woche; const m = b && benutzerMa(b);
    return '<div class="karte"><h3>Wer arbeitet an diesem PC?</h3>' +
      (b ? '<p>Angemeldet als <b>' + h(benutzerName(b)) + '</b> · Kürzel <b>' + h(benutzerKuerzel(b)) + '</b>' + (m ? ' <span class="hinweis">(Name und Kürzel änderst du unter <a href="#/einstellungen/mitarbeiter">Mitarbeiter</a>)</span>' : '') + '</p>' +
        (m ? '' : '<div class="raster">' + feld('Vorname', '<input data-benutzer="vorname" value="' + h(b.vorname) + '">') + feld('Nachname', '<input data-benutzer="nachname" value="' + h(b.nachname) + '">') + feld('Kürzel', '<input data-benutzer="kuerzel" value="' + h(b.kuerzel) + '" placeholder="' + h(maInitialen(b)) + '">') + '</div>') :
        '<p>Noch kein Name gewählt.</p>') +
      '<p class="hinweis">' + NAME_ZWECK + ' Im Dateinamen eines Exports steht nur das Kürzel. Kein Passwort – jeder kann wechseln.</p>' +
      '<div class="leiste"><button class="btn" data-a="benutzerWechseln">' + (b ? 'Benutzer wechseln …' : 'Name wählen …') + '</button></div></div>' +
      '<div class="karte"><h3>Darstellung</h3>' + einstOrtHinweis('Gilt für ' + (b ? h(benutzerName(b)) : 'die Arbeit ohne Namen') + '. Auch über das Symbol oben rechts umschaltbar. Exporte und Ausdrucke bleiben immer hell.') +
      '<div class="designwahl">' + Object.keys(DESIGNS).map(function (k) { return '<label class="designopt' + (k === w ? ' aktiv' : '') + '"><input type="radio" name="design" value="' + k + '" data-einst="design"' + (k === w ? ' checked' : '') + '>' + ICONS[k] + '<span>' + DESIGNS[k] + '</span></label>'; }).join('') + '</div>' +
      '<h4>Schriftgröße</h4>' + radios('schrift', SCHRIFTEN, schriftWahl()) + '<p class="hinweis">Zusätzlich geht jederzeit Strg + Mausrad.</p>' +
      '<h4>Bereiche auf Kundenblatt und Prüfung</h4><p class="hinweis">Bereiche lassen sich dort einklappen und mit den Pfeilen verschieben. MX Check merkt sich das je Benutzer.</p><div class="leiste"><button class="btn" data-a="bereicheZurueck">Bereiche zurücksetzen</button></div></div>' +
      '<div class="karte"><h3>Export-Erinnerung</h3><p>Erinnert daran, die Daten regelmäßig zu exportieren (Abgleich mit anderen PCs und Kopie außerhalb des Sticks). ' + h(exportText()) + '.</p>' +
      radios('exportHinweis', EXPORT_HINWEIS, einst('exportHinweis')) +
      (st.stufen ? '<p class="hinweis">Ab ' + st.stufen[0] + ' Tagen ein dezenter Hinweis (für den Tag ausblendbar), ab ' + st.stufen[1] + ' Tagen ein gelbes Band, ab ' + st.stufen[2] + ' Tagen ein rotes Band, das erst nach einem Export verschwindet.</p>' : '<p class="hinweis">Keine Erinnerung. Der letzte Export steht trotzdem oben rechts im Kopf.</p>') +
      '<p class="hinweis">Das Datum des letzten Exports gehört zu den Daten (Datendatei), die Erinnerung selbst zum Benutzer.</p></div>' +
      '<div class="karte"><h3>Datenimport</h3><p>Beim Import werden die Prüflisten-Haken je Melder abgeglichen: Haken beider Seiten bleiben erhalten. Hat derselbe Melder auf beiden Seiten verschiedene Einträge, gilt der neuere.</p>' +
      '<label class="chk blockchk"><input type="checkbox" data-einst="importAbweichungen"' + (einst('importAbweichungen') !== false ? ' checked' : '') + '> Nach dem Import eine kurze Liste der abweichenden Haken zeigen</label></div>';
  },
  ordner: function () {
    return '<div class="karte"><h3>Programmordner</h3>' + (ordnerHandle ? '<p>Verbunden mit <b>' + h(ordnerHandle.name) + '</b>. Daten in „daten“, Einstellungen in „daten/einstellungen.json“, Sicherungen in „daten/sicherungen“, Feedback in „feedback“.</p>' : '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Kein Programmordner verbunden. Empfohlen: einmal den Ordner wählen, in dem „MX Check starten.html“ liegt. Die aktuellen Daten werden dorthin übernommen. Bis dahin gelten die Einstellungen nur in diesem Browser.</div>') +
      (window.showDirectoryPicker ? '<div class="leiste"><button class="btn' + (ordnerHandle ? '' : ' primaer') + '" data-a="ordnerVerbinden">' + (ordnerHandle ? 'Anderen Programmordner wählen …' : 'Programmordner wählen …') + '</button></div>' : '') +
      '<p class="hinweis">Diese Einstellungen gelten für alle, die mit diesem Programmordner arbeiten: <a href="#/einstellungen/sicherung">Sicherungen</a> und der Update-Kanal unter <a href="#/einstellungen/update">Version &amp; Update</a>.</p></div>' +
      '<div class="karte"><h3>Datendatei</h3>' + (modus === 'datei' ? '<p>Verbunden mit <b>' + h(fileHandle.name) + '</b>. Jede Änderung wird sofort dort gespeichert.</p>' : '<div class="hinweisbox dringend"><b>Dringend:</b> Zurzeit ist keine Datendatei verbunden. Die Daten liegen nur in diesem Browser.</div>') +
      (fsOk ? '<div class="leiste"><button class="btn" data-a="dateiWechseln">Andere Datendatei öffnen …</button><button class="btn" data-a="dateiSpeichernUnter">Aktuelle Daten als neue Datendatei speichern …</button></div>' : '') + '</div>';
  },
  sicherung: sicherungSeite,
  update: function () { return versionsKarte(); },
  mitarbeiter: mitarbeiterSeite,
  papierkorb: papierkorbSeite
};
AKT.benutzerWechseln = function () { benutzerWechselnDialog(); };
// Mitarbeiter (1.4.0): Vor-/Nachname + Kürzel, sortierbar, Zeile zum Neuanlegen; mit Zeiten nur „inaktiv“
function mitarbeiterSeite() {
  const s = ui.maSort || { k: 'nachname', ab: false };
  const wert = function (m) { return s.k === 'aktiv' ? (m.aktiv !== false ? 0 : 1) : s.k === 'kuerzel' ? maKuerzel(m) : String(m[s.k] || ''); };
  const list = alle('mitarbeiter').slice().sort(function (a, b) { const x = wert(a), y = wert(b); const r = typeof x === 'number' ? x - y : x.localeCompare(y, 'de', { sensitivity: 'base' }); return (s.ab ? -r : r) || String(a.nachname || '').localeCompare(String(b.nachname || ''), 'de') || String(a.vorname || '').localeCompare(String(b.vorname || ''), 'de'); });
  const kopf = function (k, t, cls) { return '<th class="sortierbar' + (cls ? ' ' + cls : '') + '"><button type="button" data-a="maSortieren" data-k="' + k + '" title="Nach ' + t + ' sortieren">' + t + (s.k === k ? (s.ab ? ' ▼' : ' ▲') : '') + '</button></th>'; };
  const zeiten = {}; alle('auftraege').forEach(function (a) { a.zeiten.forEach(function (z) { zeiten[z.mitarbeiterId] = (zeiten[z.mitarbeiterId] || 0) + 1; }); });
  const b = benutzer(); const bm = b && benutzerMa(b);
  const kzAnz = {}; list.forEach(function (m) { const k = maKuerzel(m).toUpperCase(); if (k) kzAnz[k] = (kzAnz[k] || 0) + 1; });
  const kzDoppelt = function (m) { return kzAnz[maKuerzel(m).toUpperCase()] > 1; };
  // 1.5.1: ähnliche Namen – vielleicht dieselbe Person (Tippfehler)?
  const paare = maAehnlichePaare();
  const aehnlich = paare.length ? '<div class="hinweisbox pruefen maaehnlich"><b>Bitte prüfen: Ähnliche Namen – vielleicht dieselbe Person?</b>' + paare.map(function (p) {
    // vorgeschlagen bleibt der ausgeschriebene Vorname (nicht „T.“), dann der Eintrag mit mehr Zeiten/Einträgen (im Fenster änderbar)
    const gew = function (m) { const u = maUmfang(m.id); return (/^[^\s.]{0,2}\.?$/.test(String(m.vorname || '').trim()) ? 0 : 1e9) + u.zeiten * 1000 + (u.auftraege + u.pruefungen + u.planung + u.benutzer) * 10 + String(m.name || '').length / 100; };
    const ziel = gew(p[0]) >= gew(p[1]) ? p[0] : p[1]; const weg = ziel === p[0] ? p[1] : p[0];
    return '<div class="mapaar"><span><b>' + h(weg.name) + '</b> und <b>' + h(ziel.name) + '</b></span> <button class="btn klein" data-a="maZusammen" data-id="' + weg.id + '" data-ziel="' + ziel.id + '">Zusammenführen …</button> <button class="btn klein dezent" data-a="maNichtGleich" data-a1="' + p[0].id + '" data-a2="' + p[1].id + '">Ist nicht dieselbe Person</button></div>';
  }).join('') + '</div>' : '';
  return '<div class="karte"><h3>Mitarbeiter <small>(' + list.filter(function (m) { return m.aktiv !== false; }).length + ' aktiv, ' + list.length + ' gesamt)</small></h3>' + aehnlich +
    '<table class="liste eingabe matab"><thead><tr>' + kopf('nachname', 'Nachname') + kopf('vorname', 'Vorname') + kopf('kuerzel', 'Kürzel') + kopf('aktiv', 'Aktiv', 'mitte') + '<th></th></tr></thead><tbody>' +
    list.map(function (m) {
      const n = zeiten[m.id] || 0;
      return '<tr class="' + (m.aktiv === false ? 'inaktiv' : '') + '"><td>' + inp('ma:' + m.id + ':nachname', m.nachname) + '</td><td>' + inp('ma:' + m.id + ':vorname', m.vorname) + '</td><td>' + inp('ma:' + m.id + ':kuerzel', m.kuerzel, 'text', 'placeholder="' + h(maInitialen(m)) + '" class="kz' + (kzDoppelt(m) ? ' doppelt" title="' + KZ_DOPPELT_TITEL : '') + '"') + (bm && bm.id === m.id ? ' <small class="hinweis" title="Angemeldeter Benutzer">du</small>' : '') + '</td>' +
        '<td class="mitte"><input type="checkbox" data-b="ma:' + m.id + ':aktiv"' + (m.aktiv !== false ? ' checked' : '') + '></td>' +
        '<td class="mitte aktionen">' + (list.length > 1 ? '<button class="x zus" data-a="maZusammen" data-id="' + m.id + '" title="Mit einem anderen Mitarbeiter zusammenführen (z. B. Tippfehler-Doppelte)">⇄</button>' : '') + (n ? '<span class="x aus" title="Hat ' + n + ' Zeiteinträge – kann nicht gelöscht werden, nur auf „inaktiv“ gesetzt werden">×</span>' : '<button class="x" data-a="maWeg" data-id="' + m.id + '" title="Löschen (30 Tage im Papierkorb)">×</button>') + '</td></tr>';
    }).join('') +
    '<tr class="maneu"><td><input id="maNeuN" placeholder="Nachname"></td><td><input id="maNeuV" placeholder="Vorname"></td><td><input id="maNeuK" placeholder="Kürzel" class="kz"></td><td colspan="2"><button class="btn klein primaer" data-a="maAnlegen">+ Anlegen</button></td></tr>' +
    '</tbody></table>' +
    '<p class="hinweis">Gesamtstamm aller Kollegen. Wer bei einer Wartung oder Inspektion dabei ist, wählst du in der Prüfung aus (Team); eine neue Prüfung schlägt das Team der letzten Prüfung desselben Kunden vor. Ohne eingetragenes Kürzel gelten die Initialen (grau). Wer schon Zeiten hat, kann nicht gelöscht, nur auf „inaktiv“ gesetzt werden – die Zeiten bleiben erhalten. Doppelte Einträge (z. B. Tippfehler) führst du mit ⇄ zusammen.</p></div>';
}
// Papierkorb (1.4.0): was in den letzten 30 Tagen gelöscht wurde (ohne das, was mit einem Kunden mitgelöscht wurde)
const PK_NAMEN = { kunden: 'Kunde', anlagen: 'Zentrale', pruefungen: 'Prüfung', auftraege: 'Auftrag', mitarbeiter: 'Mitarbeiter' };
function pkTitel(k, r) {
  if (k === 'kunden') return 'Kunde „' + r.name + '“';
  if (k === 'anlagen') return 'Zentrale ' + zKurztitel(r);
  if (k === 'pruefungen') return pruefungTitel(r);
  if (k === 'auftraege') return 'Auftrag ' + (r.auftragsnummer || '(ohne Nr.)');
  return 'Mitarbeiter ' + (r.name || '');
}
function papierkorbListe() {
  if (!D) return [];
  const l = []; const jetzt = new Date();
  ['kunden', 'anlagen', 'pruefungen', 'auftraege', 'mitarbeiter'].forEach(function (k) { (D[k] || []).forEach(function (r) {
    if (!r.geloescht || !r.geloeschtAm || r.entfernt || r.zusammengefuehrtMit || pkAblauf(r) <= jetzt) return;
    if (r.geloeschtMit) { const kd = finde('kunden', r.geloeschtMit); if (kd && kd.geloescht) return; } // hängt am gelöschten Kunden
    l.push({ k: k, r: r });
  }); });
  return l.sort(function (a, b) { return String(b.r.geloeschtAm).localeCompare(String(a.r.geloeschtAm)); });
}
function papierkorbSeite() {
  const l = papierkorbListe();
  const detail = function (k, r) {
    if (k === 'kunden') { const n = function (c) { return D[c].filter(function (x) { return x.geloescht && x.geloeschtMit === r.id && !x.entfernt; }).length; }; return [n('anlagen') + ' Zentralen', n('pruefungen') + ' Prüfungen', n('auftraege') + ' Aufträge'].join(' · '); }
    if (k === 'anlagen') return kundeName(r.kundeId) + (r.tp ? ' · ' + r.tp : '') + ' · ' + (r.melder || []).length + ' Zeilen';
    if (k === 'pruefungen') return kundeName(r.kundeId);
    if (k === 'auftraege') return kundeName(r.kundeId) + ' · ' + r.art + ' · ' + zahl(ist(r)) + ' Std.';
    return '';
  };
  return '<div class="karte"><h3>Papierkorb <small>(' + l.length + ')</small></h3><p class="hinweis">Gelöschte Kunden, Zentralen, Prüfungen, Aufträge und Mitarbeiter bleiben ' + PAPIERKORB_TAGE + ' Tage ab dem Löschen wiederherstellbar (die Frist reist mit jedem Export mit). Danach wird der Inhalt endgültig entfernt; nur ein Lösch-Vermerk bleibt, damit ein alter Export eines Kollegen den Eintrag nicht zurückholt.</p>' +
    (l.length ? '<table class="liste"><thead><tr><th>Was</th><th>Details</th><th>Gelöscht am</th><th>Endgültig weg ab</th><th></th></tr></thead><tbody>' + l.map(function (x) {
      return '<tr><td><b>' + h(pkTitel(x.k, x.r)) + '</b></td><td><small>' + h(detail(x.k, x.r)) + '</small></td><td>' + h(new Date(x.r.geloeschtAm).toLocaleDateString('de-DE')) + '</td><td>' + h(pkAblauf(x.r).toLocaleDateString('de-DE')) + '</td><td class="r"><button class="btn klein" data-a="wiederherstellen" data-k="' + x.k + '" data-id="' + x.r.id + '">Wiederherstellen</button></td></tr>';
    }).join('') + '</tbody></table>' : '<p class="leer">Der Papierkorb ist leer.</p>') + '</div>';
}
// ---------- Einstellungen → Sicherungen (1.4.1) ----------
function mbText(b) { return b >= 1048576 ? zahl(b / 1048576).replace(/0$/, '') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
function datumZeit(t) { const d = new Date(t); return d.toLocaleDateString('de-DE') + ', ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function sicherungSeite() {
  const lsBox = SICH_STATUS.lsZuGross ? (modus === 'datei' ? '<div class="hinweisbox"><b>Info:</b> Die Zusatzkopie im Browser ließ sich nicht speichern. Das ist kein Problem: die Datendatei und die Sicherungen im Programmordner sind vollständig.</div>' : '<div class="hinweisbox dringend"><b>Dringend:</b> Speichern im Browser nicht möglich. Ohne Datendatei ist das der einzige Speicherort – bitte jetzt unter <a href="#/einstellungen/ordner">Programmordner</a> eine Datendatei anlegen oder unter <a href="#/daten">Daten</a> exportieren.</div>') : '';
  const fehlerBox = SICH_STATUS.fehler ? '<div class="hinweisbox dringend"><b>Dringend:</b> Die letzte Sicherung ist fehlgeschlagen (' + h(datumZeit(SICH_STATUS.fehler.zeit)) + '): ' + h(SICH_STATUS.fehler.text) + '. Ist der Stick voll oder schreibgeschützt? Mit „Jetzt sichern“ erneut versuchen.</div>' : '';
  return lsBox + fehlerBox + '<div class="karte"><h3>Sicherung</h3>' +
    '<div id="sicherungInfo" class="sichinfo">' + (ordnerHandle ? 'Sicherungen werden gelesen …' : '') + '</div>' +
    '<label class="chk blockchk"><input type="checkbox" data-einst="sicherungAn"' + (einst('sicherungAn') ? ' checked' : '') + '> Täglich automatisch sichern (beim ersten Öffnen des Tages)</label>' +
    feld('Anzahl täglicher Sicherungen, die aufbewahrt werden', '<input type="number" min="1" max="365" style="width:90px" data-einst="sicherungAnzahl" value="' + h(einst('sicherungAnzahl')) + '">') +
    (ordnerHandle ? '<p class="hinweis">Sicherungen liegen unter „daten/sicherungen“, getrennt nach Art: täglich (wie eingestellt), vor Update (5), Programm vor Update (5), vor Import (10), vor Wiederherstellen (5), „Jetzt sichern“ (alle). Ältere werden automatisch gelöscht. Jede Sicherung wird nach dem Schreiben zurückgelesen und geprüft.</p>' : '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Automatische Sicherungen brauchen den <a href="#/einstellungen/ordner">Programmordner</a>. Ohne ihn lädt „Jetzt sichern“ eine Kopie in den Download-Ordner.</div>') +
    '<div class="leiste"><button class="btn primaer" data-a="jetztSichern">Jetzt sichern</button></div></div>' +
    sich2Karte() +
    '<div class="karte"><h3>Sicherung wiederherstellen</h3><p class="hinweis">Holt einen früheren Stand der Daten zurück. Vorher zeigt MX Check einen Vergleich und sichert den jetzigen Stand. Ältere Sicherungen werden dabei automatisch auf die aktuelle Version umgestellt. Das Programm selbst bleibt unverändert (ältere Programmversionen werden nicht zurückgespielt).</p>' +
    '<div id="sicherungListe">' + (ordnerHandle ? '' : '<p class="leer">Ohne Programmordner gibt es keine Liste – eine Sicherungsdatei lässt sich aber direkt öffnen.</p>') + '</div>' +
    '<div class="leiste"><button class="btn" data-a="sichAusDatei">Sicherung aus Datei öffnen …</button></div></div>';
}
function sich2Karte() {
  if (!window.showDirectoryPicker) return '';
  const i = sich2Info(); const hd = sich2Handle;
  return '<div class="karte"><h3>Zweiter Sicherungsort <small>(optional, nur auf diesem PC)</small></h3>' +
    '<p class="hinweis">Die tägliche Sicherung und „Jetzt sichern“ werden zusätzlich in einen Ordner auf diesem PC kopiert (z. B. Dokumente oder OneDrive). So bleibt eine Kopie, auch wenn der Stick verloren geht oder kaputt ist. Dort bleiben ebenfalls die letzten ' + sichAnzahl('taeglich') + ' täglichen.</p>' +
    (hd ? '<p>Ordner: <b>' + h(hd.name) + '</b>' + (i.zuletzt ? ' · letzte Kopie ' + h(datumZeit(i.zuletzt)) : ' · noch keine Kopie') + '</p>' +
      (i.fehler ? '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> ' + h(i.fehler) + '</div>' : '') +
      '<div class="leiste"><button class="btn" data-a="sich2Erlauben">Zugriff erlauben und jetzt kopieren</button><button class="btn" data-a="sich2Waehlen">Anderen Ordner wählen …</button><button class="btn dezent" data-a="sich2Weg">Nicht mehr verwenden</button></div>'
      : '<div class="leiste"><button class="btn" data-a="sich2Waehlen">Ordner wählen …</button></div>') + '</div>';
}
async function sicherungInfoZeigen() {
  const el = $('#sicherungInfo'), li = $('#sicherungListe');
  if (!el && !li) return;
  if (!sich2Geladen) { await sich2Laden(); if (/^#\/einstellungen\/sicherung/.test(location.hash) && sich2Handle) return neuZeichnen(); }
  if (!ordnerHandle) return;
  let l = []; try { l = await sicherungenAlle(); } catch (e) { if (el) el.textContent = 'Sicherungen konnten nicht gelesen werden: ' + e.message; return; }
  if (el) {
    const summe = l.reduce(function (s, x) { return s + x.groesse; }, 0); const daten = l.filter(function (x) { return x.art !== 'programm' && x.art !== 'sonstige'; });
    const je = Object.keys(SICH_ARTEN).map(function (a) { const n = l.filter(function (x) { return x.art === a; }).length; return n ? SICH_ARTEN[a].t + ' ' + n : ''; }).filter(Boolean);
    const sonst = l.filter(function (x) { return x.art === 'sonstige'; }).length; if (sonst) je.push('Sonstige ' + sonst);
    el.innerHTML = l.length ? '<b>Letzte Sicherung: ' + h(datumZeit((daten[0] || l[0]).zeit)) + ' (' + h(sichArtText((daten[0] || l[0]).art)) + ')</b> · ' + l.length + ' Dateien · ' + h(mbText(summe)) + '<br><small>' + h(je.join(' · ')) + '</small>' : 'Noch keine Sicherung im Ordner.';
  }
  if (li) {
    const daten = l.filter(function (x) { return x.art !== 'programm'; });
    li.innerHTML = daten.length ? '<div class="tabwrap sichwrap"><table class="liste"><thead><tr><th>Datum</th><th>Art</th><th class="r">Größe</th><th></th></tr></thead><tbody>' + daten.map(function (x) {
      return '<tr><td>' + h(datumZeit(x.zeit)) + '</td><td>' + h(sichArtText(x.art, x.name)) + '</td><td class="r">' + h(mbText(x.groesse)) + '</td><td class="r"><button class="btn klein" data-a="sichWiederherstellen" data-pfad="' + h(x.pfad) + '">Wiederherstellen …</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="leer">Noch keine Datensicherung vorhanden.</p>';
  }
}
function sichArtText(art, name) {
  if (art === 'vor-update') { const m = String(name || '').match(/_vor-v([^_]+)_/); return 'Vor Update' + (m ? ' auf ' + m[1] : ''); }
  return SICH_ARTEN[art] ? SICH_ARTEN[art].t : 'Sonstige';
}
AKT.jetztSichern = async function () {
  await jetztSpeichern(); const txt = JSON.stringify(D);
  if (ordnerHandle) {
    const n = await sicherungAnlegen(txt, 'manuell');
    if (n) { const z = sich2Handle && await sich2Kopieren(n.split('/').pop(), txt); toast('Gesichert: daten/sicherungen/' + n + (z ? ' (auch im zweiten Ort)' : ''), 'ok'); return neuZeichnen(); }
    toast('Sicherung im Programmordner nicht möglich, lade stattdessen herunter.', 'fehler');
  }
  const n2 = DATEINAME.replace(/\.json$/i, '') + '_sicherung_' + zeitstempel() + '.json'; download(new Blob([txt], { type: 'application/json' }), n2); toast('Sicherung heruntergeladen: ' + n2, 'ok');
};
AKT.sich2Waehlen = async function () {
  let dir; try { dir = await window.showDirectoryPicker({ id: 'mxcheck-sicherung2', mode: 'readwrite' }); } catch (e) { if (e.name === 'AbortError') return; throw e; }
  if (ordnerHandle && (await ordnerHandle.isSameEntry(dir).catch(function () { return false; }))) return toast('Das ist der Programmordner selbst. Bitte einen Ordner außerhalb wählen (z. B. auf dem PC).', 'fehler');
  sich2Handle = dir; sich2Geladen = true; await kvSet(SICH2_KEY, dir); sich2InfoSetzen({ zuletzt: null, datei: null, fehler: null, id: null });
  sich2Gemeldet = false; sich2Abgelehnt = false;
  try { await sich2KennungUebernehmen(); } catch (e) { console.warn(e); }
  const ok = await sich2Nachziehen(); toast(ok ? 'Zweiter Sicherungsort: „' + dir.name + '“. Die neueste tägliche Sicherung wurde dorthin kopiert.' : 'Zweiter Sicherungsort: „' + dir.name + '“ (Kopie folgt mit der nächsten täglichen Sicherung).', 'ok'); neuZeichnen();
};
AKT.sich2Erlauben = async function () {
  if (!(await sich2Zugriff(true))) return toast('Zugriff auf den Ordner wurde nicht erlaubt.', 'fehler');
  sich2InfoSetzen({ fehler: null }); sich2Abgelehnt = false; sich2Gemeldet = false; const ok = await sich2Nachziehen(); if (ok) toast('Zweiter Sicherungsort ist aktuell.', 'ok'); else if (!sich2Info().fehler) toast('Noch keine tägliche Sicherung zum Kopieren vorhanden.'); neuZeichnen();
};
AKT.sich2Weg = async function () {
  if (!confirm('Zweiten Sicherungsort nicht mehr verwenden? Die Dateien dort bleiben erhalten.')) return;
  sich2Handle = null; await kvSet(SICH2_KEY, null); try { localStorage.removeItem(SICH2_LS); } catch (e) { /* egal */ } toast('Zweiter Sicherungsort entfernt.', 'ok'); neuZeichnen();
};
// Kennzahlen für den Vergleich Sicherung ↔ jetzt
function datenKennzahlen(d) {
  const a = function (k) { return (d[k] || []).filter(function (x) { return !x.geloescht; }); };
  const au = a('auftraege'); const pr = a('pruefungen');
  return [
    ['Kunden', a('kunden').length], ['Zentralen', a('anlagen').length],
    ['Prüfungen', pr.length + ' (' + pr.filter(function (p) { return p.status === 'abgeschlossen'; }).length + ' abgeschlossen)'],
    ['Prüflisten-Haken', (d.anlagen || []).filter(function (z) { return !z.geloescht; }).reduce(function (s, z) { Object.keys(z.pruefjahre || {}).forEach(function (j) { const hk = (z.pruefjahre[j] || {}).haken || {}; Object.keys(hk).forEach(function (r) { Object.keys(hk[r] || {}).forEach(function (q) { if (hk[r][q]) s++; }); }); }); return s; }, 0)],
    ['Aufträge', au.length], ['Zeiteinträge', au.reduce(function (s, x) { return s + (x.zeiten || []).length; }, 0)],
    ['Stunden gesamt', zahl(au.reduce(function (s, x) { return s + ist(x); }, 0))], ['Mitarbeiter', a('mitarbeiter').length],
    ['Zuletzt gespeichert', d.meta && d.meta.gespeichert ? datumZeit(d.meta.gespeichert) : '–'], ['Programmversion', (d.meta && d.meta.appVersion) || 'älter / unbekannt']
  ];
}
async function sichWiederherstellenDialog(txt, titel) {
  let roh; try { roh = JSON.parse(txt); } catch (e) { return toast('Die Sicherung „' + titel + '“ ist beschädigt und kann nicht gelesen werden.', 'fehler'); }
  if (!roh || typeof roh !== 'object' || (!roh.kunden && !roh.meta)) return toast('„' + titel + '“ ist keine MX-Check-Datensicherung.', 'fehler');
  const altV = (roh.meta || {}).appVersion; const neu = normalisieren(roh); // ältere Sicherungen auf die aktuelle Version umstellen
  const s = datenKennzahlen(neu), j = datenKennzahlen(D);
  dialog('<h3>Sicherung wiederherstellen?</h3><p><b>' + h(titel) + '</b></p>' +
    '<table class="liste sichvergleich"><thead><tr><th></th><th class="r">Sicherung</th><th class="r">Jetzt</th></tr></thead><tbody>' + s.map(function (x, i) {
      const anders = String(x[1]) !== String(j[i][1]); return '<tr' + (anders ? ' class="anders"' : '') + '><td>' + h(x[0]) + '</td><td class="r">' + h(x[1]) + '</td><td class="r">' + h(j[i][1]) + '</td></tr>';
    }).join('') + '</tbody></table>' +
    '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Alles, was nach dieser Sicherung eingetragen wurde, ist danach nicht mehr in den Daten. Der jetzige Stand wird vorher gesichert (Art „Vor Wiederherstellen“) und lässt sich genauso zurückholen.' + (altV && altV !== VERSION ? ' Die Sicherung stammt aus Version ' + h(altV) + ' und wird automatisch umgestellt.' : '') + ' Andere offene MX-Check-Fenster vorher schließen.</div>' +
    '<div class="leiste"><button class="btn dezent" value="abbr">Abbrechen</button><button class="btn primaer" value="ok">Wiederherstellen</button></div>', async function () {
    await jetztSpeichern();
    const vorher = JSON.stringify(D);
    let gesichert = null;
    if (ordnerHandle) { gesichert = await sicherungAnlegen(vorher, 'vor-wiederherstellen'); if (!gesichert) return toast('Abgebrochen: Der jetzige Stand konnte nicht gesichert werden. Nichts wurde verändert.', 'fehler'); }
    else { gesichert = DATEINAME.replace(/\.json$/i, '') + '_vor-wiederherstellen_' + sichZeitstempel() + '.json'; download(new Blob([vorher], { type: 'application/json' }), gesichert); }
    const letzterExport = D.meta.letzterExport;
    D = neu; D.meta.appVersion = VERSION;
    if (letzterExport && (!D.meta.letzterExport || letzterExport > D.meta.letzterExport)) D.meta.letzterExport = letzterExport;
    await jetztSpeichern(); neuZeichnen(); exportBandZeigen();
    toast('Sicherung wiederhergestellt. Der vorherige Stand liegt in ' + (ordnerHandle ? 'daten/sicherungen/' + gesichert : 'den Downloads (' + gesichert + ')') + '.', 'ok');
  });
}
AKT.sichWiederherstellen = async function (el) {
  const teile = String(el.dataset.pfad || '').split('/'); let dir = await sicherungsOrdner();
  if (teile.length > 1) dir = await dir.getDirectoryHandle(teile[0]);
  let txt; try { txt = await (await (await dir.getFileHandle(teile[teile.length - 1])).getFile()).text(); } catch (e) { return toast('Sicherung nicht gefunden: ' + e.message, 'fehler'); }
  const art = teile.length > 1 ? teile[0] : 'sonstige';
  return sichWiederherstellenDialog(txt, sichArtText(art, teile[teile.length - 1]) + ' vom ' + datumZeit(sichZeit(teile[teile.length - 1]) || Date.now()));
};
AKT.sichAusDatei = async function () {
  let f;
  if (window.showOpenFilePicker) { try { const [hd] = await window.showOpenFilePicker({ types: JSON_TYP, id: 'mxcheck-sicherung2' }); f = await hd.getFile(); } catch (e) { if (e.name === 'AbortError') return; throw e; } }
  else { f = await new Promise(function (res) { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = function () { res(i.files[0]); }; i.click(); }); if (!f) return; }
  return sichWiederherstellenDialog(await f.text(), 'Datei „' + f.name + '“ (' + datumZeit(sichZeit(f.name) || f.lastModified) + ')');
};
document.addEventListener('change', function (e) {
  const el = e.target; if (!el.dataset || !el.dataset.einst || el.closest('dialog')) return;
  const k = el.dataset.einst;
  if (k === 'schrift') { bEinstSetzen('schrift', el.value); schriftAnwenden(); return; }
  if (k === 'design') return designSetzen(el.value);
  if (!D) return;
  if (k === 'importAbweichungen') { einstSetzen(k, el.checked); return; }
  if (k === 'sicherungAn') { einstSetzen(k, el.checked); if (el.checked) taeglicheSicherung(true).then(sicherungInfoZeigen); return; }
  if (k === 'sicherungAnzahl') { const n = Math.max(1, Math.min(365, Math.round(+el.value) || 10)); el.value = n; einstSetzen(k, n); taeglicheSicherung(true).then(sicherungInfoZeigen); toast('Es werden die letzten ' + n + ' täglichen Sicherungen aufbewahrt.', 'ok'); return; }
  if (k === 'exportHinweis') { einstSetzen(k, el.value); exportBandZeigen(); neuZeichnen(); }
  if (k === 'updateKanal') { einstSetzen(k, el.value); toast('Update-Kanal: ' + UPDATE_KANAELE[el.value].t, 'ok'); updatePruefen(true); }
});
// Name des Benutzers ohne Eintrag in der Mitarbeiterliste (Einstellungen → Benutzer)
document.addEventListener('change', function (e) {
  const el = e.target; if (!el.dataset || !el.dataset.benutzer) return; const b = benutzer(); if (!b) return;
  b[el.dataset.benutzer] = el.value.trim(); b.geaendert = Date.now(); esSpeichern(); kopfBenutzer();
});
