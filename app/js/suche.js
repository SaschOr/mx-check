/* MX Check – Suche nach Kunden, Zentralen, Technischem Platz und Auftragsnummer (Kopfzeile und Hauptmenü), „Nur meine Kunden“ (1.8.0) */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

const SUCHE_MAX = 6; // so viele Treffer je Gruppe
// Treffer als Gruppen: { titel, liste: [{ url, titel, klein }], mehr }. Kunden, Zentralen (auch über den TP), Aufträge über die Nummer
// (offene zuerst). Passt genau ein Kunde und kein Auftrag, kommen dessen offene Aufträge dazu.
function suchTreffer(q) {
  q = String(q || '').trim(); if (q.length < 2) return [];
  const vorn = function (t) { return String(t || '').toLowerCase().indexOf(q.toLowerCase()) === 0 ? 0 : 1; };
  const gruppe = function (titel, l, zeile) { return { titel: titel, liste: l.slice(0, SUCHE_MAX).map(zeile), mehr: Math.max(0, l.length - SUCHE_MAX) }; };
  const auftrag = function (a) {
    const z = a.zentraleId && finde('anlagen', a.zentraleId), p = a.pruefungId && finde('pruefungen', a.pruefungId);
    return { url: '#/auftrag/' + a.id, titel: auftragNr(a) + ' · ' + aufArt(a) + (p ? ' Q' + p.quartal + ' ' + p.jahr : '') + (a.status === 'abgeschlossen' ? ' (abgeschlossen)' : ''), klein: [z && zKurztitel(z), kundeName(a.kundeId)].filter(Boolean).join(' · ') };
  };
  const offen = function (a) { return a.status !== 'abgeschlossen'; };
  const k = alle('kunden').filter(function (x) { return filterPasst([x.name, x.plz, x.ort], q); }).sort(function (a, b) { return vorn(a.name) - vorn(b.name) || a.name.localeCompare(b.name, 'de'); });
  const z = alle('anlagen').filter(function (x) { return filterPasst([zKurztitel(x), x.tp], q); }).sort(function (a, b) { return String(a.tp || '').localeCompare(String(b.tp || '')); });
  const a = alle('auftraege').filter(function (x) { return x.auftragsnummer && filterPasst([x.auftragsnummer], q); }).sort(function (x, y) { return offen(y) - offen(x) || String(y.auftragsnummer).localeCompare(String(x.auftragsnummer)); });
  const erg = [
    gruppe('Kunden', k, function (x) { return { url: '#/kunde/' + x.id, titel: x.name, klein: kundeOrt(x) }; }),
    gruppe('Zentralen', z, function (x) { return { url: '#/zentrale/' + x.id, titel: zKurztitel(x), klein: [x.tp, kundeName(x.kundeId)].filter(Boolean).join(' · ') }; }),
    gruppe('Aufträge', a, auftrag)];
  if (k.length === 1 && !a.length) erg.push(gruppe('Offene Aufträge bei ' + k[0].name, vonKunde('auftraege', k[0].id).filter(offen), function (x) { const e = auftrag(x), z = finde('anlagen', x.zentraleId); e.klein = z ? zKurztitel(z) : ''; return e; }));
  return erg.filter(function (g) { return g.liste.length; });
}
// Gesuchte Wörter im Text hervorheben
function suchMarke(text, q) {
  const w = String(q || '').trim().split(/[\s&,;|+]+/).filter(Boolean).map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
  if (!w.length) return h(text);
  return String(text).split(new RegExp('(' + w.join('|') + ')', 'ig')).map(function (t, i) { return i % 2 ? '<mark>' + h(t) + '</mark>' : h(t); }).join('');
}
function suchGruppenHtml(gruppen, q, attr) {
  let n = 0; return gruppen.map(function (g) {
    return '<h5>' + h(g.titel) + '</h5>' + g.liste.map(function (x) { return '<a href="' + x.url + '"' + (attr ? attr(n++) : '') + '>' + suchMarke(x.titel, q) + (x.klein ? '<small>' + suchMarke(x.klein, q) + '</small>' : '') + '</a>'; }).join('') + (g.mehr ? '<p class="hinweis">und ' + g.mehr + ' weitere – bitte genauer suchen</p>' : '');
  }).join('');
}

// ---------- Suchfeld in der Kopfzeile ----------
// Auf allen Seiten außer dem Hauptmenü (dort gibt es das große Feld). Pfeiltasten wählen, Enter öffnet, Esc schließt.
let suchWahl = 0, suchUhr = null;
function kopfSuche() {
  const nav = document.querySelector('header nav'); if (!nav || document.getElementById('kopfSuche')) return;
  const el = document.createElement('div'); el.id = 'kopfSuche'; el.className = 'ksuche'; el.hidden = true;
  el.innerHTML = '<input type="search" placeholder="Suchen …" title="Kunde, Ort, TP oder Auftragsnummer" aria-label="Suchen: Kunde, Ort, TP oder Auftragsnummer" role="combobox" aria-expanded="false" aria-controls="kopfSuchListe" autocomplete="off" spellcheck="false"><div class="kliste" id="kopfSuchListe" role="listbox" hidden></div>';
  nav.parentNode.insertBefore(el, nav.nextSibling);
  const feld = el.querySelector('input'), liste = el.querySelector('.kliste');
  const zu = function () { liste.hidden = true; liste.innerHTML = ''; feld.setAttribute('aria-expanded', 'false'); feld.removeAttribute('aria-activedescendant'); };
  const waehlen = function (n) {
    const a = Array.from(liste.querySelectorAll('a')); if (!a.length) return; suchWahl = (n + a.length) % a.length;
    a.forEach(function (x, i) { x.classList.toggle('an', i === suchWahl); x.setAttribute('aria-selected', i === suchWahl); });
    feld.setAttribute('aria-activedescendant', a[suchWahl].id); a[suchWahl].scrollIntoView({ block: 'nearest' });
  };
  const zeigen = function () {
    clearTimeout(suchUhr); suchUhr = null; const q = feld.value.trim(); if (!D || q.length < 2) return zu();
    const g = suchTreffer(q);
    liste.innerHTML = suchGruppenHtml(g, q, function (n) { return ' id="ks' + n + '" role="option" tabindex="-1"'; }) || '<p class="leer">Nichts gefunden.</p>';
    liste.hidden = false; feld.setAttribute('aria-expanded', 'true'); waehlen(0);
    // im schmalen Fenster nicht über den rechten Rand hinaus
    liste.style.left = ''; const r = liste.getBoundingClientRect(), ueber = r.right - document.documentElement.getBoundingClientRect().right + 8; if (ueber > 0) liste.style.left = -Math.ceil(ueber / SCHRIFTEN[schriftWahl()].f) + 'px';
  };
  const weg = function () { feld.value = ''; zu(); };
  feld.addEventListener('input', function () { clearTimeout(suchUhr); suchUhr = setTimeout(zeigen, 120); });
  feld.addEventListener('focus', function () { if (feld.value.trim()) zeigen(); });
  feld.addEventListener('blur', function () { clearTimeout(suchUhr); zu(); });
  feld.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (liste.hidden) zeigen(); else waehlen(suchWahl + (e.key === 'ArrowDown' ? 1 : -1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (suchUhr || liste.hidden) zeigen(); const a = liste.querySelectorAll('a')[suchWahl]; if (a) { const url = a.getAttribute('href'); weg(); feld.blur(); location.hash = url; } }
    else if (e.key === 'Escape') { e.preventDefault(); if (liste.hidden) weg(); else zu(); }
  });
  liste.addEventListener('mousedown', function (e) { e.preventDefault(); }); // Feld behält den Fokus, sonst wäre die Liste vor dem Klick zu
  liste.addEventListener('click', function (e) { if (e.target.closest('a')) { feld.blur(); weg(); } });
}
function kopfSucheZeigen(bereichMenu) { const el = document.getElementById('kopfSuche'); if (el) el.hidden = !D || bereichMenu; }

// ---------- Nur meine Kunden ----------
// Kunden, bei denen der Benutzer seit Beginn des letzten Jahres Stunden gebucht hat oder eingeplant ist (auch künftige Planung).
// null = kein Benutzer gewählt, der in der Mitarbeiterliste steht
function meineKunden() {
  const m = benutzerMa(benutzer()); if (!m) return null;
  const ab = (new Date().getFullYear() - 1) + '-01-01', meine = {};
  alle('auftraege').forEach(function (a) { if (!meine[a.kundeId] && (a.zeiten || []).some(function (z) { return z.mitarbeiterId === m.id && z.datum >= ab; })) meine[a.kundeId] = true; });
  alle('planung').forEach(function (e) { if (e.mitarbeiterId !== m.id || !(e.datum >= ab)) return; const p = finde('pruefungen', e.pruefungId); if (p && !p.geloescht) meine[p.kundeId] = true; });
  return meine;
}
// Umschalter im Hauptmenü: 'alle', 'meine' oder 'offen' (mit offenen Aufträgen), je Benutzer gemerkt. „meine“ steht weiter in nurMeine.
function kundenWahl() { return bEinst('nurMeine') && benutzer() ? 'meine' : bEinst('kundenWahl') === 'offen' ? 'offen' : 'alle'; }
AKT.kundenWahl = function (b) {
  const nur = b.dataset.v === 'meine';
  if (nur && !benutzer()) { toast('Bitte zuerst deinen Namen wählen, dann zeigt MX Check deine Kunden.'); return benutzerWechselnDialog(); }
  bEinstSetzen('nurMeine', nur); bEinstSetzen('kundenWahl', b.dataset.v); neuZeichnen();
};
