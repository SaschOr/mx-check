/* MX Check – Planung einer Prüfung (1.7.0): wer ist wann vor Ort, was steht an, Ausdruck A4 quer */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich und werden von app/start.js
// in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// Aufbau der Einträge: siehe daten.js, Abschnitt „Planung“. An der Prüfung steht dazu
//   plan = { an: true (angelegt), spaeter: true (nicht mehr fragen), von, bis (nur wenn von Hand geändert) }
// Geleistete Stunden kommen immer aus den Aufträgen der Prüfung und werden hier nie gespeichert.
const PLAN_WOCHE = 7, PLAN_MAX_TAGE = 366, PLAN_SEITE = 6; // Wochen je Druckseite
function planTagPlus(d, n) { const x = parseIso(d); x.setDate(x.getDate() + n); return iso(x); }
function planDatumOk(d) { return /^20\d\d-\d\d-\d\d$/.test(d || ''); }
function planTagText(d) { return WT[parseIso(d).getDay()] + ' ' + de(d).slice(0, 6); }
function planStd(n) { return String(Math.round(n * 100) / 100).replace('.', ','); } // kurz: 8 oder 6,5
function planBesTage(b) { // Tage einer Besonderheit; Samstag und Sonntag nur, wenn sie dort beginnt oder endet
  const l = [b.datum]; let d = b.datum;
  while (b.bis && d < b.bis && l.length < PLAN_MAX_TAGE) { d = planTagPlus(d, 1); if (d === b.bis || parseIso(d).getDay() % 6) l.push(d); }
  return l;
}
function planDaten(p) {
  const x = { zu: eingefroren(p), std: {}, geplant: {}, bes: [], tagBes: {}, belegt: {}, stdTage: {}, leute: [] };
  const wer = {}; const dazu = function (m) { if (!wer[m] && finde('mitarbeiter', m)) { wer[m] = true; x.leute.push(finde('mitarbeiter', m)); } };
  (p.mitarbeiter || []).forEach(dazu);
  auftraegeDerPruefung(p).alle.forEach(function (a) { a.zeiten.forEach(function (z) {
    if (!z.datum || !(Number(z.std) > 0)) return; const k = z.mitarbeiterId + '|' + z.datum;
    x.std[k] = (x.std[k] || 0) + Number(z.std); x.belegt[z.datum] = x.stdTage[z.datum] = true; dazu(z.mitarbeiterId);
  }); });
  alle('planung').forEach(function (e) {
    if (e.pruefungId !== p.id) return;
    if (e.kat === 'geplant') { x.geplant[e.mitarbeiterId + '|' + e.datum] = true; x.belegt[e.datum] = true; dazu(e.mitarbeiterId); }
    else if (e.kat === 'bes') { x.bes.push(e); planBesTage(e).forEach(function (d) { (x.tagBes[d] = x.tagBes[d] || []).push(e); x.belegt[d] = x.stdTage[d] = true; }); }
  });
  x.bes.sort(function (a, b) { return a.datum.localeCompare(b.datum) || String(a.bis || '').localeCompare(String(b.bis || '')) || String(a.id).localeCompare(String(b.id)); });
  x.an = !!((p.plan && p.plan.an) || x.bes.length || Object.keys(x.geplant).length);
  // Zeitraum: von Hand gewählt, sonst Beginn und Ende der Prüfung, ohne Ende zwei Wochen; wächst mit allem, was außerhalb liegt
  const tage = Object.keys(x.belegt).sort(), pl = p.plan || {};
  x.von = planDatumOk(pl.von) ? pl.von : planDatumOk(p.beginn) ? p.beginn : tage[0] || heute();
  const gut = function (d) { return planDatumOk(d) && d >= x.von && d <= planTagPlus(x.von, PLAN_MAX_TAGE); };
  x.bis = gut(pl.bis) ? pl.bis : gut(p.ende) ? p.ende : planTagPlus(iso(montag(parseIso(x.von))), 11);
  if (tage.length) { if (tage[0] < x.von) x.von = tage[0]; if (tage[tage.length - 1] > x.bis) x.bis = tage[tage.length - 1]; }
  return x;
}
// Spalten: Tage, dazwischen zusammengeklappte Lücken. Eine Lücke sind mindestens zwei leere Wochen am Stück zwischen belegten Wochen;
// die laufende Woche und leere Wochen am Anfang oder Ende bleiben offen. nurStd: Ausdruck nach dem Abschluss (nur wirklich Gebuchtes)
function planWochen(p, x, nurStd) {
  const belegt = nurStd ? x.stdTage : x.belegt, wochen = [], jetzt = x.zu ? '' : iso(montag(parseIso(heute())));
  for (let mo = iso(montag(parseIso(x.von))); mo <= x.bis; mo = planTagPlus(mo, PLAN_WOCHE)) {
    const t = []; for (let i = 0; i < 7; i++) t.push(planTagPlus(mo, i));
    wochen.push({ mo: mo, kw: kw(parseIso(mo)), belegt: t.some(function (d) { return belegt[d]; }), jetzt: mo === jetzt, tage: t.filter(function (d, i) { return i < 5 || belegt[d] || ui.planWE; }) });
  }
  const erste = wochen.findIndex(function (w) { return w.belegt; }), letzte = wochen.length - 1 - wochen.slice().reverse().findIndex(function (w) { return w.belegt; });
  const out = []; let i = 0;
  while (i < wochen.length) {
    let j = i; if (erste >= 0 && i > erste) while (j < letzte && !wochen[j].belegt && !wochen[j].jetzt) j++;
    if (j - i < 2) { out.push(wochen[i]); i++; continue; }
    const k = p.id + '|' + wochen[i].mo, l = wochen.slice(i, j);
    if (ui.planAuf[k]) { l[0].zuklappen = k; l.forEach(function (w) { out.push(w); }); }
    else out.push({ luecke: k, n: l.length, von: l[0].kw, bis: l[l.length - 1].kw, tage: [] });
    i = j;
  }
  return out;
}
// o: { druck, summen (Spalten Tage/Std.) }
function planTabelle(p, x, wochen, o) {
  const heut = x.zu || o.druck ? '' : heute(), aendern = !x.zu && !o.druck;
  const spalten = []; wochen.forEach(function (w) { if (w.luecke) spalten.push(w); w.tage.forEach(function (d, i) { spalten.push({ d: d, cls: (i ? '' : 'ws') + (d === heut ? ' heute' : '') }); }); });
  const reihe = function (f, lueckeZelle) { return spalten.map(function (s) { return s.luecke ? (lueckeZelle ? lueckeZelle(s) : '') : f(s.d, s.cls); }).join(''); };
  const dop = function (lang, kurz) { return '<span class="lg">' + lang + '</span><span class="kz">' + kurz + '</span>'; };
  const da = function (m, d) { return !!(x.std[m + '|' + d] || (!x.zu && x.geplant[m + '|' + d])); };
  const zelle = function (m, d, cls) {
    const k = m.id + '|' + d, st = x.std[k], wer = h(m.name + ', ' + planTagText(d)); let t = '';
    if (st) t = '<span class="z ist" title="' + wer + ': ' + planStd(st) + ' Std. geleistet">' + planStd(st) + '</span>';
    else if (x.zu) { if (x.geplant[k] && !o.druck) t = '<span class="z offen" title="' + wer + ': war geplant, keine Zeiten">' + dop('geplant', '–') + '</span>'; }
    else if (o.druck) { if (x.geplant[k]) t = '<span class="z plan">✓</span>'; }
    else t = '<button type="button" class="z ' + (x.geplant[k] ? 'plan' : 'frei') + '" data-a="planTag" data-id="' + p.id + '" data-ma="' + m.id + '" data-d="' + d + '" aria-pressed="' + !!x.geplant[k] + '" aria-label="' + wer + '" title="' + wer + (x.geplant[k] ? ': geplant' : '') + '">' + (x.geplant[k] ? '✓' : '') + '</button>';
    return '<td class="' + cls + '" data-d="' + d + '">' + t + '</td>';
  };
  const chip = function (b, d) {
    const n = [b.was], kz = BES_SCHNELL[b.was], cls = 'z bes' + (kz ? '' : ' eigen'), t = dop(h(b.was), h(kz || (b.was.length > 4 ? b.was.slice(0, 3) + '.' : b.was))); if (!aendern) return '<span class="' + cls + '" title="' + h(n[0] + (b.text ? ': ' + b.text : '')) + '">' + t + '</span>';
    return '<button type="button" class="' + cls + '" data-a="planBes" data-e="' + b.id + '" data-d="' + d + '" title="' + h(n[0] + (b.text ? ': ' + b.text : '')) + ' – ändern" aria-label="' + h(n[0] + ', ' + planTagText(d)) + ' ändern">' + t + '</button>';
  };
  const su = function (a, b, tag) { return o.summen ? '<' + tag + ' class="su ws">' + a + '</' + tag + '><' + tag + ' class="su">' + b + '</' + tag + '>' : ''; };
  const zahlen = x.leute.map(function (m) { return Object.keys(x.belegt).reduce(function (s, d) { return { t: s.t + (da(m.id, d) ? 1 : 0), g: s.g + (x.std[m.id + '|' + d] ? 1 : 0), h: s.h + (x.std[m.id + '|' + d] || 0) }; }, { t: 0, g: 0, h: 0 }); });
  const tageText = function (g, t) { return !t ? '' : x.zu ? String(g) : '<span title="' + g + ' von ' + t + ' Tagen geleistet">' + g + ' von ' + t + '</span>'; }; // solange offen: geleistet von insgesamt
  const summe = function (f) { return zahlen.reduce(function (t, z) { return t + z[f]; }, 0); };
  const proTag = function (f) { return function (d, cls) { const n = x.leute.reduce(function (t, m) { return t + f(m.id, d); }, 0); return '<td class="' + cls + '">' + (n ? planStd(n) : '') + '</td>'; }; };
  const n = x.leute.length, tage = spalten.filter(function (s) { return !s.luecke; }).length, luecken = spalten.length - tage;
  return '<table class="plan2" data-tage="' + tage + '" data-luecken="' + luecken + '" style="min-width:' + (o.druck ? 0 : 250 + tage * 29 + luecken * 52) + 'px"><thead><tr><th class="wer" rowspan="2"></th>' +
    wochen.map(function (w) { return w.luecke ? '<th class="lue ws" rowspan="2">KW<br>' + w.von + '–' + w.bis + '</th>' : '<th class="ws" colspan="' + w.tage.length + '"' + (w.jetzt ? ' data-jetzt="1"' : '') + '>' + (w.zuklappen && !o.druck ? '<button type="button" class="luek zu" data-a="planLuecke" data-k="' + w.zuklappen + '" title="Leere Wochen wieder zusammenklappen" aria-label="Leere Wochen wieder zusammenklappen">‹</button> ' : '') + 'KW ' + w.kw + '</th>'; }).join('') +
    (o.summen ? '<th class="su ws" rowspan="2">Tage</th><th class="su" rowspan="2">Std.</th>' : '') + '</tr><tr>' +
    reihe(function (d, cls) { return '<th class="' + cls + '">' + dop(WT[parseIso(d).getDay()] + ' ' + de(d).slice(0, 6), WT[parseIso(d).getDay()] + '<br>' + de(d).slice(0, 3)) + '</th>'; }) + '</tr></thead><tbody>' +
    '<tr class="bes"><th class="wer">Besonderheiten</th>' + reihe(function (d, cls) { return '<td class="' + cls + '"' + (aendern ? ' data-a="planBesNeu" data-id="' + p.id + '" data-d="' + d + '"' : '') + '>' + (x.tagBes[d] || []).map(function (b) { return chip(b, d); }).join('') + '</td>'; }, function (s) {
      const t = s.n + ' Wochen ' + (x.zu ? 'ohne Einträge' : 'nichts geplant');
      return '<td class="lue ws" rowspan="' + (n + 1) + '">' + (o.druck ? '<span class="luek"><span>' + t + '</span></span>' : '<button type="button" class="luek" data-a="planLuecke" data-k="' + s.luecke + '" title="Leere Wochen aufklappen" aria-label="KW ' + s.von + '–' + s.bis + ': ' + t + ', aufklappen"><b>›</b><span>' + t + '</span></button>') + '</td>'; }) + su('', '', 'td') + '</tr>' +
    x.leute.map(function (m, i) { return '<tr data-ma="' + m.id + '"><th class="wer" title="' + h(m.name) + '">' + h(m.name) + '</th>' + reihe(function (d, cls) { return zelle(m, d, cls); }) + su(tageText(zahlen[i].g, zahlen[i].t), zahlen[i].h ? planStd(zahlen[i].h) : '', 'td') + '</tr>'; }).join('') + '</tbody><tfoot>' +
    '<tr><th class="wer">Mitarbeiter vor Ort</th>' + reihe(proTag(function (m, d) { return da(m, d) ? 1 : 0; }), function () { return '<td class="lue ws"></td>'; }) + su(tageText(summe('g'), summe('t')), '', 'td') + '</tr>' +
    '<tr><th class="wer">Stunden</th>' + reihe(proTag(function (m, d) { return x.std[m + '|' + d] || 0; }), function () { return '<td class="lue ws"></td>'; }) + su('', summe('h') ? planStd(summe('h')) : '', 'td') + '</tr></tfoot></table>';
}
function planBesText(x) { // „Mi 16.12. TÜV, Ansteuerungen (Aufzüge und Lüftung) · Di 22.12. VdS“
  const g = []; x.bes.forEach(function (b) { const t = planTagText(b.datum) + (b.bis && b.bis > b.datum ? ' bis ' + planTagText(b.bis) : ''), n = b.was + (b.text ? ' (' + b.text + ')' : ''), l = g[g.length - 1]; if (l && l.t === t) l.n.push(n); else g.push({ t: t, n: [n] }); });
  return g.map(function (e) { return h(e.t + ' ' + e.n.join(', ')); }).join(' · ');
}
function planKuerzelText(x) { // nur die, die auch vorkommen
  return Object.keys(BES_SCHNELL).filter(function (k) { return BES_SCHNELL[k] !== k && x.bes.some(function (b) { return b.was === k; }); }).map(function (k) { return BES_SCHNELL[k] + ' = ' + k; }).join(', ');
}
// Bereich „Planung“ auf der Prüfungsseite
function planBereich(p) {
  const x = planDaten(p), spaeter = p.plan && p.plan.spaeter;
  const b = { id: 'planung', titel: 'Planung', klein: x.an ? (x.zu ? 'abgeschlossen' : 'wer ist wann vor Ort') : x.zu ? 'keine' : 'noch keine' };
  if (x.an) return Object.assign(b, { merk: 'plan', inhalt: function () { return planInhalt(p, x); } });
  if (x.zu) return Object.assign(b, { merk: 'plankeine', zu: true, inhalt: function () { return '<p class="hinweis">Für diese ' + h(p.art) + ' wurde keine Planung angelegt.</p>'; } });
  return Object.assign(b, { merk: spaeter ? 'planspaeter' : 'planfrage', zu: !!spaeter, inhalt: function () {
    return '<div class="leiste planfrage"><span>Planung anlegen? Dann siehst du hier, wer an welchem Tag vor Ort ist.</span><button class="btn" data-a="planAnlegen" data-id="' + p.id + '">Ja, anlegen</button>' + (spaeter ? '' : '<button class="btn dezent" data-a="planSpaeter" data-id="' + p.id + '">Später</button>') + '</div>'; } });
}
function planInhalt(p, x) {
  const druck = '<button class="btn" data-a="planDrucken" data-id="' + p.id + '">Drucken / PDF</button>';
  const datum = function (f) { return '<input type="date" data-plan="' + p.id + ':' + f + '" value="' + x[f] + '" min="2000-01-01" max="2099-12-31" aria-label="Zeitraum ' + (f === 'von' ? 'von' : 'bis') + '">'; };
  const kopf = x.zu ? '<div class="leiste planwerk"><span class="hinweis">' + de(x.von) + ' bis ' + de(x.bis) + '</span><span class="abst"></span>' + druck + '</div>' :
    '<div class="leiste planwerk"><span class="hinweis">Zeitraum</span>' + datum('von') + '<span class="hinweis">bis</span>' + datum('bis') + '<button class="btn" data-a="planWoche" data-id="' + p.id + '" title="Zeitraum um eine Woche verlängern">+ 1 Woche</button><label class="chk"><input type="checkbox" data-filterchk="planWE"' + (ui.planWE ? ' checked' : '') + '> Sa/So zeigen</label><span class="abst"></span>' + druck + '</div>' +
    '<div class="leiste planwerk"><span class="hinweis">Feld anklicken = geplant, nochmal = leer. Mehrere Tage: Maus gedrückt halten und ziehen.</span><button class="btn anlegen" data-a="planBesNeu" data-id="' + p.id + '">+ Besonderheit …</button></div>';
  const kz = planKuerzelText(x);
  return '<div class="planbox">' + kopf + (x.leute.length ? '' : '<p class="hinweis">Noch kein Team ausgewählt. Wer dabei ist, wählst du oben unter „Zeitraum und Team“.</p>') +
    '<div class="tabwrap planwrap">' + planTabelle(p, x, planWochen(p, x), { summen: true }) + '</div>' + (x.bes.length ? '<p class="besliste"><b>Besonderheiten:</b> ' + planBesText(x) + '</p>' : '') +
    '<div class="planleg"><span><span class="z ist">8</span>geleistete Stunden aus dem Stundenblatt</span>' + (x.zu ? '<span><span class="z offen"><span class="lg">geplant</span><span class="kz">–</span></span>war geplant, keine Zeiten</span>' : '<span><span class="z plan">✓</span>geplant</span>') + '<span>Leeres Feld = nicht geplant</span>' + (kz ? '<span class="nurkurz">' + h(kz) + '</span>' : '') + '</div></div>';
}
// Beschriftung nach Platz: schmale Spalten zeigen Kürzel (Besonderheiten), noch schmalere auch kurze Tage. Beim ersten Anzeigen beginnt eine
// zu breite Planung bei der laufenden Woche.
function planBreite(box, breite) { const t = $('.plan2', box), n = +t.dataset.tage || 1, b = Math.max(breite, parseInt(t.style.minWidth, 10) || 0), w = (b - 310 - t.dataset.luecken * 52) / n; box.classList.toggle('beskurz', w < 98); box.classList.toggle('tagkurz', w < 64); }
function planMessen() {
  const w = $('#main .planwrap'); if (!w) { ui.planGescrollt = ''; return; }
  planBreite(w.closest('.planbox'), w.clientWidth); if (ui.planGescrollt === location.hash) return;
  ui.planGescrollt = location.hash; const j = $('th[data-jetzt]', w); if (j && w.scrollWidth > w.clientWidth + 1) w.scrollLeft = j.offsetLeft - $('th.wer', w).offsetWidth;
}
window.addEventListener('resize', function () { if (D) planMessen(); });

// ---------- Aktionen ----------
function planOffen(id) { const p = finde('pruefungen', id); return p && !p.geloescht && !eingefroren(p) ? p : null; }
AKT.planAnlegen = function (b) { const p = planOffen(b.dataset.id); if (!p) return; p.plan = Object.assign({}, p.plan, { an: true }); delete p.plan.spaeter; berOffenSetzen('pruefung:plan', true); feldStempel(p, 'plan'); touch(p); neuZeichnen(); const f = $('.plan2 button.z'); if (f) f.focus({ preventScroll: true }); };
AKT.planSpaeter = function (b) { const p = planOffen(b.dataset.id); if (!p) return; p.plan = Object.assign({}, p.plan, { spaeter: true }); berOffenSetzen('pruefung:planspaeter', false); feldStempel(p, 'plan'); touch(p); neuZeichnen(); const f = $('[data-bereich="pruefung:planung"] .berschalter'); if (f) f.focus({ preventScroll: true }); };
AKT.planTag = function (b) { const p = planOffen(b.dataset.id); if (!p) return; planSetzen(p, b.dataset.ma, b.dataset.d, b.getAttribute('aria-pressed') !== 'true'); speichern(); neuZeichnen(); };
function planSetzen(p, ma, d, soll) {
  const da = D.planung.filter(function (e) { return e.pruefungId === p.id && e.kat === 'geplant' && e.mitarbeiterId === ma && e.datum === d; }), an = da.filter(function (e) { return !e.geloescht; });
  if (soll === !!an.length) return;
  if (!soll) an.forEach(function (e) { e.geloescht = true; e.geaendert = Date.now(); });
  else if (da.length) { da[0].geloescht = false; da[0].geaendert = Date.now(); }
  // feste Kennung: Planen zwei Kollegen denselben Tag auf zwei Rechnern, wird daraus beim Import ein Eintrag
  else D.planung.push({ id: 'pl-' + p.id + '-' + ma + '-' + d, pruefungId: p.id, mitarbeiterId: ma, datum: d, kat: 'geplant', geaendert: Date.now() });
}
// Mehrere Tage auf einmal: Maus auf einem Feld drücken und ziehen, auch über mehrere Kollegen. Alle Felder dazwischen bekommen den Zustand,
// den das erste Feld bei einem Klick bekäme. Felder mit Stunden werden übersprungen, Esc bricht ab. Ohne Ziehen bleibt es ein normaler Klick.
let planZug = null;
function planZugFelder(z, el) {
  const td = el && el.closest && el.closest('.plan2 tbody tr[data-ma] td[data-d]'); if (!td || td.closest('.plan2') !== z.tab) return z.felder;
  const zeilen = $$('tr[data-ma]', z.tab), spalte = function (t) { return Array.prototype.indexOf.call(t.parentElement.children, t); };
  const y = [zeilen.indexOf(z.td.parentElement), zeilen.indexOf(td.parentElement)].sort(function (a, b) { return a - b; }), s = [spalte(z.td), spalte(td)].sort(function (a, b) { return a - b; }), l = [];
  for (let i = y[0]; i <= y[1]; i++) for (let j = s[0]; j <= s[1]; j++) { const b = zeilen[i].children[j].querySelector('button.z'); if (b) l.push(b); }
  z.weit = td !== z.td; return l;
}
function planZugZeigen(l) { if (!planZug) return; planZug.felder.forEach(function (b) { b.classList.remove('zug', 'zugweg'); }); planZug.felder = l; if (planZug.weit) l.forEach(function (b) { b.classList.add(planZug.soll ? 'zug' : 'zugweg'); }); }
document.addEventListener('pointerdown', function (e) {
  const b = e.target.closest && e.target.closest('.plan2 tbody tr[data-ma] button.z'); if (!b || e.button || e.pointerType !== 'mouse') return;
  planZug = { id: b.dataset.id, td: b.closest('td'), tab: b.closest('.plan2'), soll: b.getAttribute('aria-pressed') !== 'true', felder: [], weit: false };
});
document.addEventListener('pointermove', function (e) { if (!planZug) return; if (!(e.buttons & 1)) { planZugZeigen([]); planZug = null; return; } planZugZeigen(planZugFelder(planZug, e.target)); });
document.addEventListener('pointerup', function () {
  const z = planZug; if (!z) return; const l = z.felder; planZugZeigen([]); planZug = null; const p = z.weit && planOffen(z.id); if (!p) return;
  l.forEach(function (b) { planSetzen(p, b.dataset.ma, b.dataset.d, z.soll); }); speichern(); neuZeichnen();
});
document.addEventListener('pointercancel', function () { planZugZeigen([]); planZug = null; });
document.addEventListener('keydown', function (e) { if (planZug && e.key === 'Escape') { e.preventDefault(); planZugZeigen([]); planZug = null; } });
AKT.planWoche = function (b) { const p = planOffen(b.dataset.id); if (p) planBis(p, planTagPlus(planDaten(p).bis, PLAN_WOCHE)); };
function planBis(p, bis) { const x = planDaten(p); if (bis > planTagPlus(x.von, PLAN_MAX_TAGE)) { toast('Eine Planung geht höchstens über ein Jahr.', 'fehler'); return neuZeichnen(); } p.plan = Object.assign({}, p.plan, { bis: bis }); feldStempel(p, 'plan'); touch(p); neuZeichnen(); }
function planZeitraumSetzen(el) {
  const t = el.dataset.plan.split(':'), p = planOffen(t[0]), w = el.value; if (!p || !planDatumOk(w)) return; // Jahr noch nicht fertig getippt
  const x = planDaten(p); if (t[1] === 'bis' ? w < x.von : w > x.bis) { toast('„bis“ liegt vor „von“.', 'fehler'); return neuZeichnen(); }
  if (t[1] === 'bis') planBis(p, w); else if (x.bis > planTagPlus(w, PLAN_MAX_TAGE)) { toast('Eine Planung geht höchstens über ein Jahr.', 'fehler'); return neuZeichnen(); }
  else { p.plan = Object.assign({ bis: x.bis }, p.plan, { von: w }); feldStempel(p, 'plan'); touch(p); neuZeichnen(); }
  const y = planDaten(p)[t[1]]; if (planOffen(t[0]) && y !== w && (t[1] === 'bis' ? y > w : y < w) && (p.plan || {})[t[1]] === w) toast('Der Zeitraum bleibt ' + (t[1] === 'bis' ? 'bis ' : 'ab ') + de(y) + ', weil dort noch etwas eingetragen ist.', 'hinweis');
}
AKT.planLuecke = function (b) { const k = b.dataset.k; if (ui.planAuf[k]) delete ui.planAuf[k]; else ui.planAuf[k] = true; neuZeichnen(); const f = $('[data-a="planLuecke"][data-k="' + CSS.escape(k) + '"]'); if (f) f.focus({ preventScroll: true }); };
AKT.planBesNeu = function (b) { const p = planOffen(b.dataset.id); if (!p) return; const x = planDaten(p), d = b.dataset.d || (heute() >= x.von && heute() <= x.bis ? heute() : x.von); planBesDialog(p, null, d); };
AKT.planBes = function (b) { const e = finde('planung', b.dataset.e), p = e && planOffen(e.pruefungId); if (p) planBesDialog(p, e); };
function planBesDialog(p, e, tag) {
  const w = e || { was: '', datum: tag, bis: tag, text: '' };
  dialog('<h3>Besonderheit ' + (e ? 'ändern' : 'eintragen') + '</h3>' +
    feld('Was steht an?', '<input id="plWas" required maxlength="60" value="' + h(w.was) + '" placeholder="z. B. Stillstand">') +
    '<div class="leiste besschnell" role="group" aria-label="Schnellauswahl">' + Object.keys(BES_SCHNELL).map(function (k) { return '<button type="button" class="btn klein" data-a="planBesWas" data-v="' + k + '">' + k + '</button>'; }).join('') + '</div>' +
    feld('Tag', '<input type="date" id="plTag" required min="2000-01-01" max="2099-12-31" value="' + w.datum + '">') +
    feld('Bis einschließlich (für mehrere Tage)', '<input type="date" id="plBis" min="' + w.datum + '" max="2099-12-31" value="' + (w.bis || w.datum) + '">') +
    feld('Bemerkung (optional)', '<input id="plText" maxlength="120" value="' + h(w.text || '') + '">') +
    '<div class="leiste"><button class="btn primaer" value="ok">Speichern</button><button class="btn dezent" value="abbr" formnovalidate>Abbrechen</button></div>' +
    (e ? '<div class="gefahr"><button class="btn loeschen" value="weg" formnovalidate>Löschen</button></div>' : ''), Object.assign(function (dlg, wert) {
    if (wert === 'weg') { planLoeschVermerk(e); e.geaendert = Date.now(); speichern(); return neuZeichnen(); }
    const datum = $('#plTag', dlg).value, bis = $('#plBis', dlg).value, neu = { was: $('#plWas', dlg).value.trim(), datum: datum, bis: bis > datum ? bis : '', text: $('#plText', dlg).value.trim(), geaendert: Date.now() }; if (!neu.was) return toast('Nichts eingetragen: „Was steht an?“ ist leer.', 'fehler');
    if (e) Object.assign(e, neu); else D.planung.push(Object.assign({ id: uid(), pruefungId: p.id, kat: 'bes' }, neu));
    speichern(); neuZeichnen();
  }, { werte: ['weg'] }));
  let vorher = w.datum; // „Bis“ geht mit, solange es ein einzelner Tag ist
  $('#plTag').onchange = function () { const b = $('#plBis'); b.min = this.value; if (!b.value || b.value === vorher || b.value < this.value) b.value = this.value; vorher = this.value; };
}
AKT.planBesWas = function (b) { const f = $('#plWas'); f.value = b.dataset.v; f.focus(); };
// Pfeiltasten im Raster
document.addEventListener('keydown', function (e) {
  const r = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key], b = e.target;
  if (!r || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || !b.matches || !b.matches('.plan2 tbody button.z')) return;
  e.preventDefault(); let ziel = null, x = /Left|Right/.test(e.key) ? b.closest('td') : b.closest('tr');
  while (!ziel && x) { x = r < 0 ? x.previousElementSibling : x.nextElementSibling; if (x) ziel = /Left|Right/.test(e.key) ? x.querySelector('button.z') : x.querySelector('button.z[data-d="' + b.dataset.d + '"]'); }
  if (ziel) { ziel.focus({ preventScroll: true }); ziel.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
});
// ---------- Abschließen, Zusammenführen ----------
// Tage, an denen ein Geplanter keine Zeiten hat (Anzahl Tage, nicht Kollegen), und wo es losgeht
function planOhneZeiten(p) {
  const x = planDaten(p), l = Object.keys(x.geplant).filter(function (k) { return !x.std[k]; }).map(function (k) { const t = k.split('|'); return { ma: t[0], d: t[1] }; }).sort(function (a, b) { return a.d.localeCompare(b.d); });
  return { tage: l.map(function (e) { return e.d; }).filter(function (d, i, a) { return a.indexOf(d) === i; }).length, erster: l[0] };
}
AKT.planStundenblatt = function (b) { const e = planOhneZeiten(finde('pruefungen', b.dataset.id)).erster, dlg = b.closest('dialog'); if (dlg) dlg.close('abbr'); if (e) stundenblattZeigen(b.dataset.id, e.ma, e.d); };
// Prüfung weg geht in ziel auf (gleiches Quartal, Papierkorb): Planung mitnehmen
function planZusammen(weg, ziel) {
  D.planung.forEach(function (e) { if (e.pruefungId === weg.id) { e.pruefungId = ziel.id; e.geaendert = Date.now(); } });
  if (!weg.plan) return; const a = ziel.plan || {}, b = weg.plan, erg = Object.assign({}, b, a);
  if (a.von && b.von && b.von < a.von) erg.von = b.von; if (a.bis && b.bis && b.bis > a.bis) erg.bis = b.bis; if (erg.an) delete erg.spaeter; ziel.plan = erg;
}
// ---------- Ausdruck ----------
// A4 quer, immer hell und ohne Farben. Vor dem Abschluss Planung und Stunden, danach nur, was wirklich gebucht ist. Mehr als sechs Wochen: weitere Seite.
function planDruckHtml(p) {
  const x = planDaten(p); let wochen = planWochen(p, x, x.zu), n = 0; const seiten = [[]];
  // nach dem Abschluss endet das Blatt mit der letzten Woche, in der Stunden oder Besonderheiten stehen (nicht mit nur Geplantem)
  const gebucht = Object.keys(x.stdTage).sort(), schluss = gebucht[gebucht.length - 1];
  if (x.zu && schluss) { const l = wochen.length - 1 - wochen.slice().reverse().findIndex(function (w) { return w.belegt; }); if (l < wochen.length - 1) { wochen = wochen.slice(0, l + 1); x.bis = schluss; } }
  wochen.forEach(function (w) { if (!w.luecke && n === PLAN_SEITE) { seiten.push([]); n = 0; } seiten[seiten.length - 1].push(w); if (!w.luecke) n++; });
  const kz = planKuerzelText(x);
  return seiten.map(function (s, i) {
    const letzte = i === seiten.length - 1;
    return '<section class="planbox druckseite"><h1>Planung ' + h(kundeName(p.kundeId)) + '</h1><p>' + h(p.art) + ' ' + p.quartal + '. Quartal ' + p.jahr + ' · ' + de(x.von) + ' bis ' + de(x.bis) + ' · Stand ' + de(heute()) + (seiten.length > 1 ? ' · Seite ' + (i + 1) + ' von ' + seiten.length : '') + '</p>' +
      planTabelle(p, x, s, { druck: true, summen: letzte }) + (x.bes.length ? '<p><b>Besonderheiten:</b> ' + planBesText(x) + '</p>' : '') +
      '<p class="leg">Zahl = geleistete Stunden' + (x.zu ? '' : ' · ✓ = geplant') + (kz ? '<span class="nurkurz"> · ' + h(kz) + '</span>' : '') + '</p></section>';
  }).join('');
}
AKT.planDrucken = function (b) {
  const p = finde('pruefungen', b.dataset.id), alt = $('#druck'); if (!p) return; if (alt) alt.remove();
  const e = document.createElement('div'); e.id = 'druck'; e.innerHTML = planDruckHtml(p); document.body.appendChild(e);
  $$('.planbox', e).forEach(function (s) { planBreite(s, 1046); }); // Breite des Blatts ohne Ränder
  // Papierformat für die ganze Seite, damit die Vorschau Querformat meldet. Ohne Rand lässt der Browser seine Kopf- und Fußzeile (Dateipfad) weg.
  e.insertAdjacentHTML('afterbegin', '<style>@page{size:A4 landscape;margin:0}</style>');
  const titel = document.title, wurzel = document.documentElement; document.title = dateiname('Planung ' + kundeName(p.kundeId) + ' ' + p.jahr + ' Q' + p.quartal);
  wurzel.classList.remove('dunkel'); wurzel.style.zoom = '';
  window.addEventListener('afterprint', function () { e.remove(); document.title = titel; designAnwenden(); }, { once: true });
  window.print();
};
