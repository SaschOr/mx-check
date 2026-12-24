// Stundenblatt (1.8.0): öffnet beim heutigen Tag mit dem Tag davor, bleibt beim Wechsel des Mitarbeiters stehen, Knöpfe „Heute“ und „Beginn“.
const H = require('./hilfe.js');
const { ok, ende } = H.zaehler();

(async () => {
  const srv = await H.server(), br = await H.browserStarten(), ctx = await H.kontext(br), page = await ctx.newPage();
  page.on('pageerror', e => ok(false, 'Fehler im Browser: ' + e.message));
  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00+01:00')); // Mittwoch
  await H.starten(page, srv, H.lies('testdaten.json'));
  const X = await page.evaluate(() => {
    const p = alle('pruefungen').find(p => p.status !== 'abgeschlossen' && auftraegeDerPruefung(p).haupt.length > 1), au = auftraegeDerPruefung(p).haupt;
    au.forEach(a => { a.zeiten = []; }); p.mitarbeiter = alle('mitarbeiter').filter(m => m.aktiv !== false).slice(0, 2).map(m => m.id);
    alle('auftraege').forEach(a => { if (a.pruefungId === p.id) { a.zeiten = []; a.mitarbeiter = p.mitarbeiter.slice(); } });
    return { p: p.id, a: au[0].id, ma: p.mitarbeiter };
  });
  // fertig ist die Seite erst, wenn sie zur Adresse passt und der Sprung im Stundenblatt erledigt ist (auf langsamen Rechnern dauert das)
  const warte = async () => { await page.waitForFunction(() => letzteAnsicht === location.hash && !ui.stdSprung && !ui.stdZiel); await page.waitForTimeout(50); };
  const tag = t => page.clock.setFixedTime(new Date(t + 'T09:00:00+01:00'));
  const zeitraum = (b, e, status) => page.evaluate(([id, b, e, s]) => { const p = finde('pruefungen', id); p.beginn = b; p.ende = e; p.status = s || 'offen'; ui.stdWochen = null; ui.stdWE = false; }, [X.p, b, e, status]);
  const geh = async h => { await page.evaluate(h => { location.hash = h; }, h); await warte(); };
  const oeffnen = async () => { await geh('#/menu'); await geh('#/stunden/' + X.p); };
  const stelle = () => page.evaluate(() => { const s = stdStelle(); return s.tag + (Math.abs(s.x) > 1.5 ? ' ' + Math.round(s.x) : ''); });
  const sichtbar = t => page.evaluate(t => { const w = document.querySelector('.stdwrap').getBoundingClientRect(), k = document.querySelector('th[data-tag="' + t + '"]'); if (!k) return false; const r = k.getBoundingClientRect(); return r.left >= document.querySelector('th.f3').getBoundingClientRect().right - 2 && r.right <= w.right + 2; }, t);
  const knopf = t => page.locator('#main .stdsteuer .btn', { hasText: new RegExp('^' + t + '$') });

  await zeitraum('2026-12-07', '2027-01-29'); await oeffnen();
  ok(await stelle() === '2026-12-15' && await sichtbar('2026-12-16'), 'Öffnen am Mittwoch: links steht der Dienstag, heute ist zu sehen (' + await stelle() + ')');
  await knopf('Beginn').click(); await warte(); ok(await stelle() === '2026-12-07', '„Beginn“ zeigt den ersten Tag');
  await knopf('Heute').click(); await warte(); ok(await stelle() === '2026-12-15', '„Heute“ springt zurück');
  // Wechsel des Mitarbeiters: gleiche Stelle, auch mitten in einem Tag und mit zusätzlichen Spalten am Wochenende
  await page.evaluate(() => { document.querySelector('.stdwrap').scrollLeft += 733; }); const vor = await stelle();
  await page.evaluate(([a, m]) => { finde('auftraege', a).zeiten.push({ id: 'we1', datum: '2026-12-12', mitarbeiterId: m, von: '07:00', bis: '09:00', pauseMin: 0, std: 2 }); }, [X.a, X.ma[1]]);
  await page.click('.mareiter a[data-ma="' + X.ma[1] + '"]'); await warte();
  ok(await stelle() === vor && !!await page.$('th[data-tag="2026-12-12"]'), 'Anderer Mitarbeiter: Ansicht bleibt stehen (' + vor + ' / ' + await stelle() + ')');
  await page.click('.mareiter a[data-ma="' + X.ma[0] + '"]'); await warte(); ok(await stelle() === vor, 'und wieder zurück');
  await page.evaluate(() => neuZeichnen()); await warte(); ok(await stelle() === vor, 'Speichert ein Kollege nebenbei, springt nichts');
  await knopf('Woche →').click(); await warte(); const w1 = await page.getAttribute('th[data-tag]', 'data-tag'); await page.click('.mareiter a[data-ma="' + X.ma[1] + '"]'); await warte(); ok(w1 === '2026-12-14' && await page.getAttribute('th[data-tag]', 'data-tag') === w1, 'Geblätterte Woche bleibt beim Wechsel');
  await oeffnen(); ok(await stelle() === '2026-12-15', 'Neu geöffnet: wieder bei heute');
  // Große Schrift und schmales Fenster
  await page.evaluate(() => { bEinstSetzen('schrift', 'gross'); designAnwenden(); }); await page.setViewportSize({ width: 1000, height: 800 }); await oeffnen(); ok(await stelle() === '2026-12-15', 'Große Schrift, schmales Fenster: ' + await stelle());
  await page.evaluate(() => { bEinstSetzen('schrift', 'normal'); designAnwenden(); }); await page.setViewportSize({ width: 1400, height: 900 });
  // Montag: der Freitag ist der Tag davor, auch wenn heute hinter den ersten Wochen liegt
  await tag('2026-12-21'); await oeffnen(); ok(await stelle() === '2026-12-18' && await sichtbar('2026-12-21'), 'Montag: links steht der Freitag (' + await stelle() + ')');
  await page.evaluate(() => { ui.stdWochen = 2; }); await oeffnen(); ok(await stelle() === '2026-12-18' && await sichtbar('2026-12-21'), 'Montag bei zwei Wochen: Ansicht beginnt eine Woche früher');
  await page.evaluate(() => { ui.stdWochen = 1; }); await oeffnen(); ok(await sichtbar('2026-12-21'), 'Eine Woche: heute ist zu sehen');
  // Wochenende: ausgeblendet springt es zum letzten Arbeitstag, eingeblendet zum Tag selbst
  await zeitraum('2026-12-07', '2027-01-29'); await tag('2026-12-20'); await oeffnen(); ok(await stelle() === '2026-12-17' && await sichtbar('2026-12-18'), 'Sonntag ohne Sa/So: Freitag mit dem Donnerstag davor (' + await stelle() + ')');
  await page.evaluate(() => { ui.stdWE = true; }); await oeffnen(); ok(await stelle() === '2026-12-19', 'Sonntag mit Sa/So: links steht der Samstag');
  // Heute außerhalb des Zeitraums: wie bisher am Beginn, kein Knopf „Heute“
  for (const [b, e, s, t] of [['2026-10-05', '2026-10-16', 'offen', 'vorbei'], ['2027-01-11', '2027-01-15', 'offen', 'kommt noch'], ['2026-10-05', '', 'abgeschlossen', 'abgeschlossen ohne Ende']]) { await zeitraum(b, e, s); await oeffnen(); ok(await stelle() === b && !await knopf('Heute').count() && await knopf('Beginn').count() === 1, 'Prüfung ' + t + ': öffnet am Beginn, ohne „Heute“'); }
  await zeitraum('2026-12-21', '2026-12-31'); await tag('2026-12-21'); await oeffnen(); ok(await stelle() === '2026-12-21', 'Erster Tag der Prüfung: heute steht ganz links');
  // Ohne Beginn heißt der vorhandene Knopf schon „Heute“
  await page.evaluate(id => { auftraegeDerPruefung(finde('pruefungen', id)).haupt.forEach(a => { a.beginn = ''; }); }, X.p); await zeitraum('', ''); await tag('2026-12-16'); await oeffnen(); ok(await knopf('Heute').count() === 1 && !await knopf('Beginn').count() && await stelle() === '2026-12-15', 'Ohne Beginn: ein Knopf „Heute“, öffnet bei heute');
  await knopf('← Woche').click(); await warte(); await knopf('Heute').click(); await warte(); ok(await stelle() === '2026-12-15', 'und springt zurück');
  // Der Sprung aus einem Link (überschneidende Zeiten, Planung) geht vor
  await zeitraum('2026-12-07', '2027-01-29'); await geh('#/menu'); await page.evaluate(([p, m]) => stundenblattZeigen(p, m, '2027-01-13'), [X.p, X.ma[0]]); await warte();
  ok(await sichtbar('2027-01-13') && await page.evaluate(() => document.activeElement.dataset.d) === '2027-01-13', 'Sprung zu einem bestimmten Tag geht vor');
  // Stundenblatt eines einzelnen Auftrags
  await page.evaluate(a => { const x = finde('auftraege', a); x.pruefungId = ''; x.beginn = '2026-12-01'; x.ende = '2026-12-23'; }, X.a); await geh('#/menu'); await geh('#/stunden/' + X.a); ok(await stelle() === '2026-12-15' && await knopf('Heute').count() === 1, 'Einzelner Auftrag öffnet auch bei heute');
  await br.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(1); });
