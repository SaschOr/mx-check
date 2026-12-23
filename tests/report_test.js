// Report-Import: die erfundenen Projektreports (auch die kniffligen) über das echte Programm einlesen und Zeile für Zeile vergleichen.
const H = require('./hilfe.js'); const Z = require('./daten/zentralen.js'); const { reportPdf, erwartet, gedruckterReport } = require('./daten/report_pdf.js');
const { ok, ende } = H.zaehler();
// feste Sollzahlen: Loop-Melder / Grenzwert-Linien / Steuerlinien / Relais / Aktoren
const SOLL = [
  [Z.NUR_GW_5000, [0, 2, 2, 0, 0]],
  [Z.KNIFFLIG_5000, [80, 6, 3, 4, 2]],
  [Z.KNIFFLIG_6000, [23, 3, 2, 3, 2]],
];
(async () => {
  const srv = await H.server(), browser = await H.browserStarten(), ctx = await H.kontext(browser), page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  await H.starten(page, srv);
  const lesen = r => page.evaluate(async ([name, b64]) => {
    const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type: 'application/pdf' });
    try { return { res: await reportLesen(f) }; } catch (e) { return { fehler: e.message }; }
  }, [r.datei, (r.pdf || reportPdf(r)).toString('base64')]);
  const text = (x, r) => x.text || r.gruppenTexte[x.gruppe] || '';
  for (const [r, soll] of SOLL) {
    const { res, fehler } = await lesen(r); if (!ok(res && res.typ === r.typ, r.datei + ': gelesen als FMZ ' + (res ? res.typ : '– ' + fehler))) continue;
    const zahlen = ['loopMelder', 'grenzwertLinien', 'steuerLinien', 'relais', 'aktoren'].map(k => res[k].length);
    ok(String(zahlen) === String(soll), r.datei + ': Loop/GW/StLi/Relais/Aktoren ' + zahlen.join('/') + ' (soll ' + soll.join('/') + ')');
    const e = erwartet(r);
    if (r.typ === '5000') e.loop = e.loop.map(z => { const t = z.split('|'); t[5] = t[5] || r.gruppen.find(g => String(g.nr) === t[0]).text; return t.join('|'); });
    const ist = {
      loop: res.loopMelder.map(m => [m.gruppe, m.modul, m.loop, m.adresse, m.melder, text(m, res), m.artikel].join('|')), gw: res.grenzwertLinien.map(g => [g.modul, g.linie, g.gruppe, g.text].join('|')),
      sg: res.steuerLinien.map(g => [g.modul, g.linie, g.gruppe, g.text].join('|')), rel: res.relais.map(g => [g.modul, g.relais, g.gruppe, g.text].join('|')), akt: res.aktoren.map(a => [a.modul, a.loop, a.adresse, a.gruppe, a.text].join('|')),
    };
    Object.keys(e).forEach(k => {
      const fehlt = e[k].filter(x => !ist[k].includes(x)), zuviel = ist[k].filter(x => !e[k].includes(x));
      ok(!fehlt.length && !zuviel.length && e[k].length === ist[k].length, r.datei + ': ' + k + ' Zeile für Zeile gleich' + (fehlt.length ? '\n   fehlt:   ' + fehlt.slice(0, 5).join('\n            ') : '') + (zuviel.length ? '\n   zu viel: ' + zuviel.slice(0, 5).join('\n            ') : ''));
    });
    ok(!res.warnungen.length, r.datei + ': keine Warnungen ' + res.warnungen.join(' '));
  }
  const k5 = (await lesen(Z.KNIFFLIG_5000)).res, k6 = (await lesen(Z.KNIFFLIG_6000)).res;
  if (k5) ok(k5.loopMelder.some(m => m.typ === 'TMX100') && k5.loopMelder.some(m => m.typ === 'TFX300 IR'), 'FMZ 5000: Kurztyp aus dem Teilnehmertext');
  if (k6) ok(k6.loopMelder[0].typ === 'TMX SA-1' && k6.projekt.zentralentyp === 'Unterzentrale' && k6.projekt.zentralennummer === '3', 'FMZ 6000: Kurztyp, Zentralentyp und Nummer');
  // 6000er: Report in Loop-Reihenfolge, Prüfliste nach Gruppe, dann Melder; der Rest dahinter
  if (k6) {
    const z = await page.evaluate(r => MXReport.toRows(r).map(x => [x.art, x.gruppe, x.melder]), Object.assign({}, k6, { loopMelder: k6.loopMelder.slice().reverse() }));
    const lo = z.filter(x => x[0] === 'loop'), davor = z.findIndex(x => x[0] !== 'loop');
    ok(lo.length === k6.loopMelder.length && davor === lo.length && lo.every((x, i) => !i || lo[i - 1][1] < x[1] || (lo[i - 1][1] === x[1] && lo[i - 1][2] <= x[2])), 'FMZ 6000: Zeilen nach Gruppe und Melder');
  }
  const alt = await lesen(Z.ALTES_LAYOUT); ok(/keine Melder gefunden/.test(alt.fehler || ''), 'Älteres Layout: Fehlermeldung statt stiller Leer-Import: ' + (alt.fehler || '–').slice(0, 60));
  ok(!/PDF-Drucker/.test(alt.fehler || ''), 'Älteres Layout: nicht als gedruckt gemeldet');
  for (const gedreht of [true, false]) {
    const g = await lesen({ datei: 'gedruckt.pdf', pdf: gedruckterReport(gedreht) });
    ok(/PDF-Drucker/.test(g.fehler || '') && /direkt .* als PDF speichern/.test(g.fehler || ''), 'Gedruckter Report' + (gedreht ? ' (gedreht)' : '') + ': Meldung nennt Ursache und Lösung: ' + (g.fehler || '–').slice(0, 60));
  }
  const unl = await lesen(Z.EINE_ZEILE_UNLESBAR); ok(unl.res && unl.res.loopMelder.length === 5 && /1 Zeile\(n\)/.test(unl.res.warnungen.join()), 'Unlesbare Zeile: Rest gelesen + Warnung');
  ok(!errs.length, 'keine Fehler im Browser ' + errs.join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
