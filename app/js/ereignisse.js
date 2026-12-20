/* MX Check – Ereignisse (Klick, Eingabe, Änderung) und Start */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Ereignisse ----------
document.addEventListener('click', function (e) {
  const go = e.target.closest('[data-go]'); if (go && !e.target.closest('input,button,select,a')) { location.hash = go.dataset.go; return; }
  const b = e.target.closest('[data-a]'); if (!b || !D) return;
  const f = AKT[b.dataset.a]; if (f) { e.preventDefault(); Promise.resolve(f(b, e)).catch(function (err) { console.error(err); toast('Fehler: ' + err.message, 'fehler'); }); }
});
document.addEventListener('toggle', function (e) { if (!e.target.matches) return; if (e.target.matches('details[data-gw]')) ui.gwOffen = e.target.open; if (e.target.matches('details[data-stamm]')) ui.stammOffen = e.target.open; if (e.target.matches('details[data-prplan]')) ui.prPlanOffen = e.target.open; if (e.target.matches('details[data-augrp]')) { const t = e.target; if (t.open === (t.dataset.std === '1')) delete ui.auOffen[t.dataset.augrp]; else ui.auOffen[t.dataset.augrp] = t.open; } }, true);
let filterTimer = null;
document.addEventListener('input', function (e) {
  const el = e.target;
  if (el.dataset.filter != null) { ui.filter[el.dataset.filter] = el.value; clearTimeout(filterTimer); filterTimer = setTimeout(function () { neuZeichnen(); const n = $('[data-filter="' + el.dataset.filter + '"]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); }
});
document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches && e.target.matches('.suche[data-filter="kunden"]')) { const k = $('.kundenkarte'); if (k) location.hash = k.getAttribute('href'); } });
function setzePfad(obj, pfad, wert) { const p = pfad.split('.'); let o = obj; for (let i = 0; i < p.length - 1; i++) o = o[p[i]] = o[p[i]] || {}; o[p[p.length - 1]] = wert; }
document.addEventListener('change', async function (e) {
  const el = e.target; if (!D) return;
  if (el.closest('dialog')) return;
  const val = el.type === 'checkbox' ? el.checked : el.value;
  try {
    if (el.dataset.kontakt) { const t = el.dataset.kontakt.split(':'); const k = finde('kunden', t[0]); const c = k.kontakte[+t[1]]; if (c) { c[t[2]] = val; touch(k); } return; }
    if (el.dataset.stdma) { const id = el.dataset.stdma; const pp = finde('pruefungen', id); const aa = !pp && finde('auftraege', id); if (val) { if (pp) { pp.mitarbeiter = pp.mitarbeiter || []; if (pp.mitarbeiter.indexOf(val) < 0) pp.mitarbeiter.push(val); touch(pp); } else if (aa && aa.mitarbeiter.indexOf(val) < 0) { aa.mitarbeiter.push(val); touch(aa); } } location.hash = '#/stunden/' + id + '/' + val; return; }
    if (el.classList.contains('sv')) { const tr = el.closest('tr[data-auf]'); return stdZelleSpeichern(tr, el.dataset.d, el.closest('table').dataset.ma); }
    if (el.dataset.filterchk === 'stdWE') { ui.stdWE = el.checked; return neuZeichnen(); }
    if (el.dataset.filterchk === 'fbErledigte') { ui.fbErledigte = el.checked; return neuZeichnen(); }
    if (el.dataset.filterchk) { ui.filter[el.dataset.filterchk] = el.checked; return neuZeichnen(); }
    if (el.dataset.mazu) { const a = finde('auftraege', el.dataset.mazu); if (val && a.mitarbeiter.indexOf(val) < 0) { a.mitarbeiter.push(val); touch(a); const pp = a.pruefungId && finde('pruefungen', a.pruefungId); if (pp) { pp.mitarbeiter = pp.mitarbeiter || []; if (pp.mitarbeiter.indexOf(val) < 0) { pp.mitarbeiter.push(val); touch(pp); } } } return neuZeichnen(); }
    if (el.dataset.prma) { const pp = finde('pruefungen', el.dataset.prma); pp.mitarbeiter = pp.mitarbeiter || []; if (val && pp.mitarbeiter.indexOf(val) < 0) { pp.mitarbeiter.push(val); touch(pp); } return neuZeichnen(); }
    if (el.dataset.tp) {
      const z = finde('anlagen', el.dataset.tp); const tp = tpNorm(val);
      const dop = tpVergeben(tp, z.id); if (dop) { toast('Technischer Platz ' + tp + ' gibt es schon (' + kundeName(dop.kundeId) + ').', 'fehler'); el.value = z.tp; return; }
      if (tp && !TP_RE.test(tp)) toast('Hinweis: Format sollte 6-012345-678-90 oder 6-012345-678-90-001 sein.');
      z.tp = tp; touch(z); return neuZeichnen();
    }
    if (el.dataset.b) {
      const p = el.dataset.b.split(':'); const typ = p[0];
      const coll = { kunde: 'kunden', anlage: 'anlagen', auftrag: 'auftraege', pruefung: 'pruefungen', ma: 'mitarbeiter', feedback: 'feedback' }[typ];
      const rec = coll && finde(coll, p[1]); if (!rec) return;
      setzePfad(rec, p[2], val);
      if (typ === 'anlage' && /^(rolleArt|rolleNr|kuerzel)$/.test(p[2])) { rolleSetzen(rec, rec.rolleArt, rec.rolleNr, rec.kuerzel); touch(rec); return neuZeichnen(); }
      touch(rec);
      if (typ === 'kunde' && p[2] === 'name') kundeImKopf(['kunde', rec.id]);
      if (typ === 'auftrag' || typ === 'pruefung') return neuZeichnen();
      return;
    }
    if (el.dataset.m) { const p = el.dataset.m.split(':'); const z = finde('anlagen', p[0]); const r = z.melder.find(function (x) { return x.id === p[1]; }); if (r) { r[p[2]] = val; touch(z); if (p[2] === 'einbau') { const td = el.closest('td').nextElementSibling; if (td && td.classList.contains('tausch')) td.outerHTML = tauschZelle(r); const ti = $('.tauschinfo'); if (ti) ti.outerHTML = tauschHinweis(z.melder); } } return; }
    if (el.dataset.gw) { const p = el.dataset.gw.split(':'); const z = finde('anlagen', p[0]); z.gwAnzahl[p[1]] = Math.max(0, Math.min(99, parseInt(val, 10) || 0)); if (z.report) melderNeuAufbauen(z); touch(z); return neuZeichnen(); }
    if (el.dataset.q) { const p = el.dataset.q.split(':'); const z = finde('anlagen', p[0]); const pj = pruefjahr(z, p[1]); pj.quartale[p[2]] = pj.quartale[p[2]] || {}; pj.quartale[p[2]][p[3]] = val; touch(z); return; }
    if (el.dataset.bem) { const p = el.dataset.bem.split(':'); const z = finde('anlagen', p[0]); const pj = pruefjahr(z, p[1]); if (val) pj.bem[p[2]] = val; else delete pj.bem[p[2]]; touch(z); return; }
    if (el.dataset.import != null) {
      const file = el.files[0]; el.value = ''; if (!file) return; const z = finde('anlagen', el.dataset.import);
      const res = await reportLesen(file);
      if (z.melder.length && !confirm('Die Zentrale hat bereits ' + z.melder.length + ' Zeilen. Mit dem neuen Report abgleichen?\n\nEinbau, Ebene und Bemerkungen bleiben für gleiche Melder erhalten.')) return;
      reportAnwenden(z, res, file); return neuZeichnen();
    }
    if (el.dataset.updatezip != null) { const file = el.files[0]; el.value = ''; if (file) await updateEinspielen(file); return; }
    if (el.dataset.datenimport != null) {
      const file = el.files[0]; el.value = ''; if (!file) return;
      const fremd = JSON.parse(await file.text());
      // 1.3.2: vor dem Zusammenführen den bisherigen Stand sichern (daten/sicherungen, …_vor-import_…)
      const sich = await sicherungAnlegen(JSON.stringify(D), 'vor-import');
      const st = zusammenfuehren(fremd); speichern(); neuZeichnen(); toast('Import: ' + st.neu + ' neu, ' + st.aktualisiert + ' aktualisiert' + (st.maZusammen ? ', ' + st.maZusammen + ' doppelte Mitarbeiter zusammengeführt' : '') + (sich ? '. Stand vorher gesichert: daten/sicherungen/' + sich : ''), 'ok');
    }
  } catch (err) { console.error(err); toast('Fehler: ' + err.message, 'fehler'); }
});

window.MXApp = { get daten() { return D; }, zusammenfuehren: zusammenfuehren, normalisieren: normalisieren, _test: { updateEinspielen: updateEinspielen, updatePruefen: updatePruefen, ordnerOeffnen: ordnerOeffnen, datendateiImOrdner: datendateiImOrdner, ordnerSetzen: function (hd) { ordnerHandle = hd; }, taeglicheSicherung: taeglicheSicherung, fbEml: fbEml, exportBandZeigen: exportBandZeigen, dateiLaden: dateiLaden, wasIstNeu: wasIstNeu, versionVergleich: versionVergleich, stdBerechnen: stdBerechnen, tpTeile: tpTeile, prueflistenDaten: prueflistenDaten, filterPasst: filterPasst } };
document.addEventListener('DOMContentLoaded', startDialog);
