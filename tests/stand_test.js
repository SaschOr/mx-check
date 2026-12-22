// Prüfstand: Prüfung abschließen friert den Stand ein, wieder öffnen, Haken je Melder abgleichen, Migration alter Prüfungen.
const fs = require('fs'), path = require('path');
const H = require('./hilfe.js'); const { APP } = H; const OUT = H.ausgabe('stand');
const { ok, ende } = H.zaehler();

async function oeffnen(browser, daten) {
  const srv = await H.server(), ctx = await H.kontext(browser), page = await ctx.newPage(); const log = [];
  page.on('pageerror', e => log.push('PAGEERROR ' + e.message));
  page.on('dialog', d => d.accept());
  await H.starten(page, srv, daten);
  return { page, log, srv, ctx };
}
const geh = (page, h) => page.evaluate(h => { location.hash = h; }, h).then(() => page.waitForTimeout(120));
const klick = (page, sel) => page.$eval(sel, b => b.click()).then(() => page.waitForTimeout(150));
const dlgOk = page => page.$eval('#dialog button[value="ok"]', b => b.click()).then(() => page.waitForTimeout(200));
const main = page => page.evaluate(() => document.querySelector('#main').innerText);

(async () => {
  const browser = await H.browserStarten();
  const { page, log, srv, ctx } = await oeffnen(browser, H.lies('testdaten.json'));
  // 1. Migration
  const mig = await page.evaluate(() => MXApp.daten.pruefungen.filter(p => p.status === 'abgeschlossen').map(p => ({ id: p.id, stand: !!p.stand, migriert: p.stand && p.stand.migriert, n: p.stand && p.stand.zentralen.length })));
  ok(mig.length && mig.every(x => x.stand && x.migriert && x.n > 0), 'Migration: erledigte Prüfungen eingefroren ' + JSON.stringify(mig));
  // offene Prüfung mit Zentrale + Meldern
  const P = await page.evaluate(() => { const p = MXApp.daten.pruefungen.find(p => p.status !== 'abgeschlossen' && !p.geloescht && MXApp.daten.anlagen.some(z => z.kundeId === p.kundeId && !z.geloescht && z.melder.length > 5)); const z = MXApp.daten.anlagen.find(z => z.kundeId === p.kundeId && !z.geloescht && z.melder.length > 5); return { id: p.id, z: z.id, jahr: String(p.jahr), q: p.quartal, n: z.melder.length }; });
  await geh(page, '#/pruefung/' + P.id);
  await klick(page, '[data-a="prueflisteOeffnen"][data-z="' + P.z + '"]');
  ok((await page.evaluate(() => location.hash)).indexOf('#/pruefliste/') === 0, 'Prüfliste geöffnet');
  const knoepfe = await page.$$eval('button.haken[data-a="haken"]', b => b.map(x => x.dataset.r));
  await klick(page, 'button.haken[data-r="' + knoepfe[0] + '"]'); await klick(page, 'button.haken[data-r="' + knoepfe[1] + '"]');
  const st1 = await page.evaluate(([z, j, r]) => { const pj = MXApp.daten.anlagen.find(x => x.id === z).pruefjahre[j]; return { v: pj.haken[r], s: pj.stempel }; }, [P.z, P.jahr, knoepfe[0]]);
  ok(st1.v && st1.v[P.q] === true && Object.keys(st1.s || {}).some(k => k.indexOf('h|' + knoepfe[0]) === 0), 'Haken mit Zeitstempel gesetzt');
  // 2. Abschließen
  await geh(page, '#/pruefung/' + P.id); await page.screenshot({ path: OUT + '/1_pruefung_offen.png', fullPage: false });
  await klick(page, '[data-a="pruefungAbschliessen"]'); await page.screenshot({ path: OUT + '/2_abschliessen_dialog.png' }); await dlgOk(page);
  const pa = await page.evaluate(id => { const p = MXApp.daten.pruefungen.find(x => x.id === id); return { status: p.status, stand: !!p.stand, n: p.stand && p.stand.zentralen.length }; }, P.id);
  ok(pa.status === 'abgeschlossen' && pa.stand, 'Abschließen friert ein ' + JSON.stringify(pa));
  await page.screenshot({ path: OUT + '/3_pruefung_abgeschlossen.png' });
  ok(await page.$('fieldset.nurlesen[disabled]') !== null && await page.$('[data-a="pruefungWiederOeffnen"]') !== null, 'Prüfung schreibgeschützt + Knopf Wieder öffnen');
  await klick(page, '[data-a="prueflisteOeffnen"][data-z="' + P.z + '"]');
  const vorText = await main(page);
  ok((await page.$$('button.haken[data-a="haken"]')).length === 0 && /Abgeschlossen – Stand/.test(vorText), 'Prüfliste abgeschlossen: keine Haken-Knöpfe, Hinweis');
  await page.screenshot({ path: OUT + '/4_pruefliste_abgeschlossen.png' });
  // Export-Daten des eingefrorenen Stands (über die Ansicht: Zeilen der Tabelle)
  const zeilenVor = await page.$$eval('table.pruef tbody tr', t => t.map(r => r.innerText).join('\n'));
  // 3. Zentrale ändern (wie neuer Report): ersten Melder entfernen, neuen anhängen, Ort ändern
  const weg = await page.evaluate(z => { const a = MXApp.daten.anlagen.find(x => x.id === z); const w = a.melder.shift(); a.melder.push(Object.assign({}, a.melder[0], { id: 'M-neu-test', melder: '99', ort: 'NEU' })); a.melder[0].ort = 'GEÄNDERT'; a.geaendert = Date.now(); return w.id; }, P.z);
  await geh(page, '#/pruefung/' + P.id); await klick(page, '[data-a="prueflisteOeffnen"][data-z="' + P.z + '"]');
  const zeilenNach = await page.$$eval('table.pruef tbody tr', t => t.map(r => r.innerText).join('\n'));
  ok(zeilenVor === zeilenNach && zeilenVor.length > 0, 'Eingefrorene Prüfliste bleibt nach Änderung der Zentrale gleich');
  // Export (Excel) der eingefrorenen Prüfliste
  const [d1] = await Promise.all([page.waitForEvent('download'), page.click('[data-a="exportPLxlsx"]')]);
  const xlsx = fs.readFileSync(await d1.path()); fs.writeFileSync(OUT + '/eingefroren.xlsx', xlsx);
  const JSZip = require(path.join(APP, 'app/lib/jszip.min.js')); const zz = await JSZip.loadAsync(xlsx);
  const blatt = await zz.file(Object.keys(zz.files).find(f => /worksheets\/sheet1\.xml$/.test(f))).async('string'); const shared = await zz.file('xl/sharedStrings.xml').async('string');
  ok(!/GEÄNDERT|>NEU</.test(shared + blatt), 'Excel-Export nutzt eingefrorenen Stand (keine neuen Orte)');
  // 4. Prüfliste der Zentrale ohne Prüfung: Quartal gesperrt
  await page.evaluate(([z, q]) => { location.hash = '#/pruefliste/' + z + '/' + '2026'; }, [P.z, P.q]); await page.waitForTimeout(150);
  await page.evaluate(q => { const b = document.querySelector('[data-a="quartal"][data-q="' + q + '"]'); if (b) b.click(); }, P.q); await page.waitForTimeout(150);
  const live = await main(page);
  ok(/nur zum Ansehen/.test(live) && (await page.$$('button.haken[data-a="haken"][data-q="' + P.q + '"]')).length === 0, 'Prüfliste der Zentrale: Quartal der abgeschlossenen Prüfung gesperrt');
  await page.screenshot({ path: OUT + '/5_pruefliste_zentrale_gesperrt.png' });
  // 5. Wieder öffnen, Standard
  await geh(page, '#/pruefung/' + P.id); await klick(page, '[data-a="pruefungWiederOeffnen"]'); await page.screenshot({ path: OUT + '/6_wieder_oeffnen_dialog.png' }); await dlgOk(page);
  const pw = await page.evaluate(id => { const p = MXApp.daten.pruefungen.find(x => x.id === id); return { status: p.status, stand: !!p.stand }; }, P.id);
  ok(pw.status === 'offen' && pw.stand, 'Wieder öffnen (Standard): offen, Stand bleibt');
  await page.screenshot({ path: OUT + '/7_pruefung_wieder_offen.png' });
  await klick(page, '[data-a="prueflisteOeffnen"][data-z="' + P.z + '"]');
  const zeilenWo = await page.$$eval('table.pruef tbody tr', t => t.length);
  ok(zeilenWo === P.n, 'Wieder geöffnet: eingefrorene Melderliste (' + zeilenWo + ' Zeilen)');
  ok(await page.$('button.haken[data-r="' + weg + '"]') !== null, 'Wieder geöffnet: entfernter Melder noch abhakbar');
  await klick(page, 'button.haken[data-r="' + knoepfe[2] + '"]');
  const spiegel = await page.evaluate(([id, z, j, r, q]) => { const p = MXApp.daten.pruefungen.find(x => x.id === id); const e = p.stand.zentralen.find(x => x.id === z); const a = MXApp.daten.anlagen.find(x => x.id === z); return [(e.pj.haken[r] || {})[q], (a.pruefjahre[j].haken[r] || {})[q], !!(e.pj.stempel || {})['h|' + r + '|' + q]]; }, [P.id, P.z, P.jahr, knoepfe[2], P.q]);
  ok(spiegel[0] === true && spiegel[1] === true && spiegel[2], 'Haken geht in Stand und Zentrale ' + JSON.stringify(spiegel));
  // 6. erneut abschließen → Stand behält alte Melder
  await geh(page, '#/pruefung/' + P.id); await klick(page, '[data-a="pruefungAbschliessen"]'); await dlgOk(page);
  const pa2 = await page.evaluate(([id, z]) => { const p = MXApp.daten.pruefungen.find(x => x.id === id); return { status: p.status, n: p.stand.zentralen.find(x => x.id === z).melder.length }; }, [P.id, P.z]);
  ok(pa2.status === 'abgeschlossen' && pa2.n === P.n, 'Erneut abgeschlossen mit eingefrorenem Melderstand');
  // 7. Wieder öffnen → aktuellen Aufbau übernehmen
  await klick(page, '[data-a="pruefungWiederOeffnen"]');
  await page.$eval('#dialog input[name="wo"][value="aufbau"]', r => { r.checked = true; }); await dlgOk(page); await page.waitForTimeout(200);
  const frage = await page.evaluate(() => { const d = document.querySelector('#dialog'); return d.open ? d.innerText : ''; });
  await page.screenshot({ path: OUT + '/8_aufbau_uebernehmen_dialog.png' });
  ok(/1 Zeile kommt dazu, 1 Zeile fällt weg/.test(frage), 'Rückfrage zeigt dazu/weg: ' + (frage.match(/\d+ Zeilen? komm\w+ dazu, \d+ Zeilen? f\w+ weg/) || [''])[0]);
  await dlgOk(page);
  const pa3 = await page.evaluate(id => { const p = MXApp.daten.pruefungen.find(x => x.id === id); return { status: p.status, stand: !!p.stand }; }, P.id);
  ok(pa3.status === 'offen' && !pa3.stand, 'Aufbau übernommen: Stand verworfen, offen');
  await klick(page, '[data-a="prueflisteOeffnen"][data-z="' + P.z + '"]');
  const hk = await page.evaluate(([z, j, r, q]) => (MXApp.daten.anlagen.find(x => x.id === z).pruefjahre[j].haken[r] || {})[q], [P.z, P.jahr, knoepfe[1], P.q]);
  ok(hk === true && await page.$('button.haken.an[data-r="' + knoepfe[1] + '"]') !== null && await page.$('button.haken[data-r="M-neu-test"]') !== null, 'Haken je Melder erhalten, neuer Melder da');

  // 8. Haken einzeln abgleichen (Import über Datei)
  const fremd = await page.evaluate(([z, j, q, r]) => {
    const D = MXApp.daten; const t = Date.now();
    const a = D.anlagen.find(x => x.id === z); const pj = a.pruefjahre[j]; pj.stempel = pj.stempel || {};
    const m = a.melder.map(x => x.id);
    // lokal: A=true (älter), B=nm (neuer), D=true ohne Stempel
    (pj.haken[m[10]] = pj.haken[m[10]] || {})[q] = true; pj.stempel['h|' + m[10] + '|' + q] = t - 5000;
    (pj.haken[m[11]] = pj.haken[m[11]] || {})[q] = 'nm'; pj.stempel['h|' + m[11] + '|' + q] = t;
    (pj.haken[m[13]] = pj.haken[m[13]] || {})[q] = true;
    a.geaendert = t - 100000;
    const f = JSON.parse(JSON.stringify(D)); const fa = f.anlagen.find(x => x.id === z); const fp = fa.pruefjahre[j];
    fp.haken[m[10]][q] = 'nm'; fp.stempel['h|' + m[10] + '|' + q] = t - 1000;  // A: Import neuer → nm
    delete fp.haken[m[11]][q]; fp.stempel['h|' + m[11] + '|' + q] = t - 2000;    // B: Import älter entfernt → lokal bleibt
    (fp.haken[m[12]] = fp.haken[m[12]] || {})[q] = true;                         // C: nur im Import, ohne Stempel → dazu
    delete fp.haken[m[13]][q];                                                    // D: Import ohne, ohne Stempel → bleibt
    fa.geaendert = t; fa.name = (fa.name || '') + ' (Import)';
    return { txt: JSON.stringify(f), m: [m[10], m[11], m[12], m[13]] };
  }, [P.z, P.jahr, P.q]);
  fs.writeFileSync(OUT + '/fremd.json', fremd.txt);
  await page.setInputFiles('input[data-datenimport]', OUT + '/fremd.json').catch(async () => { await geh(page, '#/daten'); await page.setInputFiles('input[data-datenimport]', OUT + '/fremd.json'); });
  await page.waitForTimeout(800);
  const abw = await page.evaluate(() => { const d = document.querySelector('#dialog'); return d.open ? { t: d.innerText, n: d.querySelectorAll('tbody tr').length } : null; });
  await page.screenshot({ path: OUT + '/9_abweichungen.png' });
  ok(abw && abw.n === 2, 'Abweichungsliste mit 2 Einträgen (A, B): ' + (abw ? abw.n : 'kein Fenster'));
  const erg = await page.evaluate(([z, j, q, m]) => { const pj = MXApp.daten.anlagen.find(x => x.id === z).pruefjahre[j]; return m.map(r => (pj.haken[r] || {})[q] || ''); }, [P.z, P.jahr, P.q, fremd.m]);
  ok(JSON.stringify(erg) === JSON.stringify(['nm', 'nm', true, true]), 'Ergebnis A=nm (neuer Import), B=nm (lokal neuer), C=x (dazu), D=x (bleibt): ' + JSON.stringify(erg));
  ok(await page.evaluate(z => /\(Import\)/.test(MXApp.daten.anlagen.find(x => x.id === z).name), P.z), 'Stammdaten vom neueren Stand');
  await page.$eval('#abwAus', c => { c.checked = true; }); await dlgOk(page);
  await page.setInputFiles('input[data-datenimport]', OUT + '/fremd.json'); await page.waitForTimeout(800);
  ok(!(await page.evaluate(() => document.querySelector('#dialog').open)), 'Liste abgeschaltet → kein Fenster beim zweiten Import');
  // 9. „Haken zurücksetzen“ gilt nur für die angezeigten Zeilen (1.6.1)
  const fragen = []; page.on('dialog', d => fragen.push(d.message()));
  const hakenZahl = o => page.evaluate(({ z, j, q }) => { const a = MXApp.daten.anlagen.find(x => x.id === z), pj = a.pruefjahre[j]; return a.melder.filter(m => (pj.haken[m.id] || {})[q]).length; }, o);
  const filter = an => page.$eval('input[data-filterchk^="po"]', (c, an) => { if (c.checked !== an) c.click(); }, an).then(() => page.waitForTimeout(150));
  for (const art of ['Inspektion', 'Wartung']) {
    const X = await page.evaluate(art => {
      const D = MXApp.daten; let p, z;
      for (p of D.pruefungen.filter(p => p.art === art && p.status === 'offen' && !p.geloescht && !p.stand)) { z = D.anlagen.find(z => z.kundeId === p.kundeId && !z.geloescht && z.melder.length > 5); if (z) break; }
      return { p: p.id, z: z.id, j: p.jahr, q: p.quartal };
    }, art);
    await geh(page, '#/pruefliste/' + X.z + '/' + X.j + '/' + X.p); await filter(false);
    if (!await hakenZahl(X)) await klick(page, 'button.haken[data-a="haken"][data-q="' + X.q + '"]');
    if (art === 'Inspektion') await page.evaluate(({ z, j, q }) => {
      const a = MXApp.daten.anlagen.find(x => x.id === z), hk = a.pruefjahre[j].haken, g = {};
      a.melder.forEach(m => { if (m.gruppe) (g[m.gruppe] = g[m.gruppe] || []).push(m.id); });
      const l = Object.values(g).find(l => l.length > 1); l.forEach((id, i) => { hk[id] = hk[id] || {}; if (i) delete hk[id][q]; else hk[id][q] = 'nm'; });
    }, X);
    // Inspektion: „n.m.“ in einer sonst ungeprüften Gruppe bleibt sichtbar und wird zurückgesetzt, die erledigten Gruppen nicht
    await filter(true); const n = await hakenZahl(X); fragen.length = 0;
    const sichtbar = await page.evaluate(({ z, j, q }) => { const pj = MXApp.daten.anlagen.find(x => x.id === z).pruefjahre[j]; return [...document.querySelectorAll('table.pruef tbody button.haken[data-q="' + q + '"]')].filter(b => (pj.haken[b.dataset.r] || {})[q]).length; }, X);
    await klick(page, '[data-a="alleHaken"][data-v="0"]');
    ok(n > sichtbar && sichtbar === (art === 'Inspektion' ? 1 : 0) && await hakenZahl(X) === n - sichtbar && (sichtbar > 0) === (fragen.length > 0), art + ' mit Filter: ausgeblendete Haken bleiben (' + n + ', davon sichtbar ' + sichtbar + ')');
    await filter(false); fragen.length = 0; const rest = await hakenZahl(X);
    await klick(page, '[data-a="alleHaken"][data-v="0"]');
    ok(await hakenZahl(X) === 0 && fragen.length === 1 && fragen[0].indexOf(rest + ' Eintr') === 0, art + ' ohne Filter: alle entfernt, Rückfrage „' + (fragen[0] || '').split('\n')[0] + '“');
  }
  // 10. Planung: Eintrag mit abgeschlossenem Auftrag öffnen und speichern, Auftrag bleibt (1.6.1)
  const E = await page.evaluate(() => {
    const D = MXApp.daten, a = D.auftraege.find(a => a.status === 'abgeschlossen' && !a.geloescht), m = D.mitarbeiter.find(m => !m.geloescht && m.aktiv !== false);
    D.planung.push({ id: 'pl-test', datum: '2026-12-15', mitarbeiterId: m.id, kat: 'auftrag', auftragId: a.id, text: 'Eintrag Test', geaendert: 1 }); return { a: a.id, m: m.id };
  });
  await geh(page, '#/planung/2026-12-15');
  const eintragAuf = () => page.evaluate(m => { [...document.querySelectorAll('[data-a="planZelle"][data-ma="' + m + '"][data-d="2026-12-15"] .pe')].find(x => /Eintrag Test/.test(x.innerText + x.title)).click(); }, E.m).then(() => page.waitForTimeout(150));
  const planAuftrag = () => page.evaluate(() => MXApp.daten.planung.find(p => p.id === 'pl-test').auftragId);
  await eintragAuf();
  ok(/\(abgeschlossen\)/.test(await page.$eval('#pAuf', s => s.selectedOptions[0].text)) && await page.$$eval('#pAuf option', o => o.filter(x => /\(abgeschlossen\)/.test(x.text)).length) === 1, 'Planung: nur der eingetragene abgeschlossene Auftrag steht in der Auswahl');
  await dlgOk(page); ok(await planAuftrag() === E.a, 'Planung: Auftrag bleibt nach dem Speichern');
  await eintragAuf(); await page.selectOption('#pAuf', ''); await dlgOk(page); ok(await planAuftrag() === '', 'Planung: Auftrag lässt sich weiter herausnehmen');
  // Einstellung sichtbar
  await geh(page, '#/einstellungen/benutzer');
  ok(await page.$('input[data-einst="importAbweichungen"]:not(:checked)') !== null, 'Einstellung „Liste zeigen“ aus');
  // dunkel
  await page.emulateMedia({ colorScheme: 'dark' }); await page.evaluate(() => document.documentElement.classList.add('dunkel'));
  const abg = await page.evaluate(() => MXApp.daten.pruefungen.find(p => p.status === 'abgeschlossen').id);
  await geh(page, '#/pruefung/' + abg); await page.screenshot({ path: OUT + '/10_pruefung_abgeschlossen_dunkel.png' });
  await page.evaluate(() => document.documentElement.classList.remove('dunkel'));
  ok(!log.length, 'keine Fehler im Browser ' + log.join(' | '));
  await ctx.close(); srv.close();
  await browser.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
