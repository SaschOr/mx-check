// Planung (1.7.0): anlegen, eintragen, Lücke, Abschluss, Ausdruck. Dazu die Umstellung der alten Einträge (Krank, Urlaub und
// Schulung verschwinden erst nach der Sicherung) und der Hinweis auf überschneidende Zeiten, auch mit 80.000 Zeiteinträgen.
const H = require('./hilfe.js'); const OUT = H.ausgabe('planung');
const { ok, ende } = H.zaehler();
const kopie = x => JSON.parse(JSON.stringify(x)), T = Date.UTC(2026, 10, 2);
const VERTRAULICH = ['Grippe Test', 'Ostsee Test', 'Kurs Test'];

// Daten, wie 1.6.2 sie schreibt: Einträge am Mitarbeiter, höchstens an einem Auftrag
function mitAlterPlanung(d) {
  const p = d.pruefungen.find(p => p.kundeId === d.kunden[0].id && p.status === 'offen'), a = d.auftraege.find(a => a.pruefungId === p.id), ohne = d.auftraege.find(a => !a.pruefungId);
  const e = (id, ma, datum, kat, auftragId, text) => d.planung.push({ id, datum, mitarbeiterId: 'test-ma-' + ma, kat, auftragId: auftragId || '', text, geaendert: T });
  d.meta.appVersion = '1.6.2'; d.planung = [];
  e('A1', 1, '2026-11-18', 'auftrag', a.id, 'Irgendein Text'); e('A2', 1, '2026-11-18', 'krank', a.id, VERTRAULICH[0]); e('A3', 2, '2026-11-19', 'urlaub', '', VERTRAULICH[1]); e('A4', 3, '2026-11-19', 'schulung', '', VERTRAULICH[2]);
  e('A5', 1, '2026-11-19', 'tuev', a.id, 'TÜV'); e('A6', 2, '2026-11-19', 'tuev', a.id, 'TÜV'); e('A7', 2, '2026-11-20', 'sonst', a.id, 'Aufzug prüfen'); e('A8', 2, '2026-11-20', 'buero', ohne.id, 'Ohne Prüfung');
  return { d, p: p.id, a: a.id };
}
const lebend = d => d.planung.filter(e => !e.geloescht).map(e => [e.id, e.kat, e.art || '', e.text || ''].join(':')).sort().join(' | ');
const SOLL = 'A1:geplant:: | A5:bes:tuev: | A7:bes:sonst:Aufzug prüfen | A8:buero::Ohne Prüfung';

(async () => {
  const srv = await H.server(), browser = await H.browserStarten(), log = [];
  const auf = async daten => { const ctx = await H.kontext(browser), page = await ctx.newPage(); page.on('pageerror', e => log.push(e.message)); page.on('dialog', d => d.accept()); await page.clock.setFixedTime(new Date('2026-12-22T09:00:00+01:00')); await H.starten(page, srv, daten && JSON.stringify(daten)); return page; };
  const stand = page => page.evaluate(() => JSON.parse(JSON.stringify(MXApp.daten)));
  const geh = async (page, h) => { await page.evaluate(h => { if (location.hash === h) neuZeichnen(); else location.hash = h; }, h); await page.waitForTimeout(100); };
  const klick = (page, sel) => page.click(sel).then(() => page.waitForTimeout(80));

  // ---- 1. Umstellung beim ersten Öffnen ----
  const M = mitAlterPlanung(JSON.parse(H.lies('testdaten.json'))), alt = kopie(M.d);
  {
    const page = await auf();
    // Programmordner im Browser anlegen und die Datendatei von 1.6.2 öffnen
    const lauf = stoerung => page.evaluate(async ([txt, stoerung]) => {
      const root = await navigator.storage.getDirectory(); try { await root.removeEntry('prog', { recursive: true }); } catch (e) {}
      const prog = await root.getDirectoryHandle('prog', { create: true }), dd = await prog.getDirectoryHandle('daten', { create: true }), fh = await dd.getFileHandle(DATEINAME, { create: true }), w = await fh.createWritable(); await w.write(txt); await w.close();
      MXApp._test.ordnerSetzen(prog); MXApp._test.sichStoerung(stoerung); await MXApp._test.dateiLaden(fh); MXApp._test.sichStoerung(null);
    }, [JSON.stringify(alt), stoerung]).then(() => page.waitForTimeout(300)).then(() => H.fensterZu(page));
    const dateien = () => page.evaluate(async () => { const dd = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('prog')).getDirectoryHandle('daten'), o = {}; const l = async (d, p) => { for await (const e of d.values()) { if (e.kind === 'directory') await l(e, p + e.name + '/'); else o[p + e.name] = await (await e.getFile()).text(); } }; await l(dd, ''); return o; });
    await lauf('fehler'); let d = await stand(page);
    ok(['A2', 'A3', 'A4'].every(id => d.planung.find(e => e.id === id).kat) && lebend(d).includes('A1:geplant'), 'Sicherung misslingt: Krank, Urlaub, Schulung bleiben vorerst in den Daten');
    await lauf(null); d = await stand(page); const f = await dateien(), sich = Object.keys(f).filter(n => /vor-update\/.*vor-v/.test(n));
    ok(sich.length === 1 && VERTRAULICH.every(t => f[sich[0]].includes(t)), 'Sicherung vor dem Update enthält die alten Einträge (' + sich.join(', ') + ')');
    ok(lebend(d) === SOLL && d.planung.find(e => e.id === 'A1').pruefungId === M.p && d.planung.find(e => e.id === 'A5').pruefungId === M.p, 'Umgestellt: ' + lebend(d));
    ok(!VERTRAULICH.some(t => JSON.stringify(d).includes(t) || f[Object.keys(f).find(n => !n.includes('/'))].includes(t)), 'Krank, Urlaub, Schulung samt Text weg, auch in der Datendatei');
    ok(JSON.stringify(await page.evaluate(d => MXApp.normalisieren(d), kopie(d))) === JSON.stringify(d), 'Neu laden ändert nichts');
    // alte Datei noch einmal importieren, vorher einen umgestellten Tag wieder ausplanen
    await geh(page, '#/pruefung/' + M.p); await klick(page, '[data-a="planTag"][data-ma="test-ma-1"][data-d="2026-11-18"], [data-a="planBes"][data-e="A5"]').catch(() => {});
    await H.fensterZu(page); await page.evaluate(() => { const e = MXApp.daten.planung.find(e => e.id === 'A1'); e.geloescht = true; e.geaendert = Date.now(); });
    const st = await page.evaluate(d => { const s = MXApp.zusammenfuehren(d); return s.neu; }, kopie(alt)); d = await stand(page);
    ok(!st && lebend(d) === SOLL.replace('A1:geplant:: | ', '') && !VERTRAULICH.some(t => JSON.stringify(d).includes(t)), 'Import der alten Datei bringt nichts zurück: ' + lebend(d));
    await page.context().close();
  }

  // ---- 2. Planung bedienen ----
  const D0 = JSON.parse(H.lies('testdaten.json')), P = D0.pruefungen.find(p => p.kundeId === D0.kunden[0].id && p.status === 'offen'), AU = D0.auftraege.filter(a => a.pruefungId === P.id);
  Object.assign(P, { beginn: '2026-12-14', ende: '2026-12-23', mitarbeiter: ['test-ma-1', 'test-ma-2', 'test-ma-3'] }); AU.forEach(a => { a.zeiten = []; });
  AU[0].zeiten.push({ id: 'z1', datum: '2026-12-15', mitarbeiterId: 'test-ma-1', von: '07:00', bis: '15:00', pauseMin: 30, std: 7.5, notiz: '', geaendert: T }, { id: 'z2', datum: '2026-12-15', mitarbeiterId: 'test-ma-4', von: '07:00', bis: '09:00', pauseMin: 0, std: 2, notiz: '', geaendert: T });
  const page = await auf(D0), B = '[data-bereich="pruefung:planung"] ', feld = (m, d) => `[data-a="planTag"][data-ma="test-ma-${m}"][data-d="${d}"]`;
  await geh(page, '#/pruefung/' + P.id);
  ok(/Planung anlegen\?/.test(await page.innerText(B)) && /noch keine/.test(await page.innerText(B)), 'Ohne Planung: Frage in der Zeile „noch keine“');
  await klick(page, '[data-a="planSpaeter"]'); ok(!await page.$(B + '.berinhalt'), '„Später“: Bereich ist eingeklappt');
  await klick(page, B + '.berschalter'); ok(!await page.$('[data-a="planSpaeter"]'), 'später ohne zweite Nachfrage anlegen'); await klick(page, '[data-a="planAnlegen"]');
  const wochen = () => page.$$eval(B + '.plan2 thead tr:first-child th', l => l.map(t => t.innerText.replace(/\s+/g, ' ').trim()).filter(t => /KW/.test(t)).join(', '));
  ok(await wochen() === 'KW 51, KW 52' && await page.$$eval(B + '.plan2 thead tr:nth-child(2) th', l => l.length) === 11, 'Zeitraum aus der Prüfung, Mo bis Fr: ' + await wochen());
  ok(await page.$$eval(B + 'tbody th.wer', l => l.map(t => t.innerText).join()) === 'Besonderheiten,Anna Beispiel,Bernd Muster,Carla Probe,Dieter Vorlage', 'Team und wer Stunden hat');
  ok(await page.$$eval(B + '.z.ist', l => l.map(t => t.innerText).filter(Boolean).join()).then(t => /^7,5,2/.test(t)) && !await page.$(feld(1, '2026-12-15')), 'Stunden kommen aus dem Stundenblatt und sind nicht anklickbar');
  await klick(page, feld(1, '2026-12-16')); await klick(page, feld(2, '2026-12-16')); await klick(page, feld(2, '2026-12-16'));
  let d = await stand(page); ok(d.planung.filter(e => !e.geloescht).length === 1 && await page.$eval(feld(1, '2026-12-16'), b => b.innerText) === '✓' && await page.$eval(feld(2, '2026-12-16'), b => b.innerText) === '', 'Klick = geplant, zweiter Klick = leer');
  await page.focus(feld(1, '2026-12-16')); for (const k of ['ArrowDown', 'ArrowRight', 'Space', 'ArrowLeft', 'ArrowUp', 'ArrowLeft']) await page.keyboard.press(k); await page.waitForTimeout(80);
  ok((await page.evaluate(() => document.activeElement.dataset.d)) === '2026-12-14' && await page.$eval(feld(2, '2026-12-17'), b => b.getAttribute('aria-pressed')) === 'true', 'Tastatur: Pfeile gehen über Stunden hinweg, Leertaste plant');
  const bes = async (art, tag, bis, text) => { await klick(page, '.planwerk [data-a="planBesNeu"]'); await page.selectOption('#plArt', art); await page.fill('#plTag', tag); if (bis) await page.fill('#plBis', bis); await page.fill('#plText', text || ''); await klick(page, '#dialog .btn.primaer'); };
  await bes('tuev', '2026-12-16'); await bes('anst', '2026-12-16', '2026-12-17', 'Aufzüge');
  ok(/Mi 16\.12\. TÜV · Mi 16\.12\. bis Do 17\.12\. Ansteuerungen \(Aufzüge\)/.test(await page.innerText('.besliste')) && await page.$$eval('.z.bes', l => l.length) === 3, 'Besonderheiten, mehrere an einem Tag: ' + await page.innerText('.besliste'));
  await klick(page, '.z.bes[data-d="2026-12-17"]'); await page.fill('#plText', 'Lüftung'); await klick(page, '#dialog .btn.primaer'); ok(/Lüftung/.test(await page.innerText('.besliste')), 'Besonderheit ändern');
  await klick(page, '.z.bes[data-d="2026-12-17"]'); await klick(page, '#dialog .btn.loeschen'); ok(!/Ansteuerungen/.test(await page.innerText('.besliste')), 'Besonderheit löschen');

  // Zeitraum und Lücke
  await page.fill('[data-plan$=":bis"]', '2027-01-15'); await page.keyboard.press('Tab'); await page.waitForTimeout(80);
  ok(await wochen() === 'KW 51, KW 52, KW 53, KW 1, KW 2' && await page.evaluate(id => MXApp.daten.pruefungen.find(p => p.id === id).ende, P.id) === '2026-12-23', 'Zeitraum verlängert, Prüfung unverändert; leere Wochen am Ende bleiben offen');
  await klick(page, feld(1, '2027-01-12')); ok(await wochen() === 'KW 51, KW 52, KW 53–1, KW 2' && /2 Wochen nichts geplant/.test(await page.textContent('.plan2 .luek')), 'Lücke wird eine schmale Spalte, laufende Woche bleibt offen: ' + await wochen());
  await klick(page, '.plan2 .luek'); ok(await wochen() === 'KW 51, KW 52, ‹ KW 53, KW 1, KW 2', 'Lücke aufklappen'); await klick(page, '.plan2 .luek');
  await page.fill('[data-plan$=":bis"]', '2026-12-23'); await page.keyboard.press('Tab'); await page.waitForTimeout(80);
  ok(await page.inputValue('[data-plan$=":bis"]') === '2027-01-12' && /bleibt bis 12\.01\.2027/.test(await page.innerText('#toastStapel')), 'Zeitraum lässt nichts Eingetragenes verschwinden');
  await page.evaluate(id => { MXApp.daten.auftraege.find(a => a.id === id).zeiten.push({ id: 'z3', datum: '2027-01-23', mitarbeiterId: 'test-ma-2', von: '07:00', bis: '10:00', pauseMin: 0, std: 3, notiz: '', geaendert: 1 }); neuZeichnen(); }, AU[0].id);
  ok(/Sa/.test(await page.innerText('.plan2 thead')) && await wochen() === 'KW 51, KW 52, KW 53–1, KW 2, KW 3', 'Zeitraum wächst mit gebuchten Zeiten, Samstag nur mit Eintrag');
  await page.screenshot({ path: OUT + '/planung.png', fullPage: true });

  // Ausdruck, Abschluss, wieder öffnen
  await page.evaluate(() => { window.print = () => { window.__druck = document.querySelector('#druck').innerText; window.__hell = !document.documentElement.classList.contains('dunkel'); window.dispatchEvent(new Event('afterprint')); }; designSetzen('dunkel'); });
  const drucken = async () => { await klick(page, '[data-a="planDrucken"]'); return page.evaluate(() => [window.__druck, window.__hell && document.documentElement.classList.contains('dunkel') && !document.querySelector('#druck')]); };
  let dr = await drucken(); if (process.env.ZEIG) console.log(dr);
  ok(/Planung Papierwerk/.test(dr[0]) && /✓ = geplant/.test(dr[0]) && /TÜV/.test(dr[0]) && dr[1], 'Ausdruck hell, danach wieder dunkel');
  await klick(page, '[data-a="pruefungAbschliessen"]'); ok(/An 3 geplanten Tagen fehlen noch Zeiten/.test(await page.innerText('.planfehlt')) && !/Anna|Bernd/.test(await page.innerText('.planfehlt')), 'Abschließen: Info ohne Namen: ' + (await page.innerText('.planfehlt')).split('\n')[0]);
  await klick(page, '.planfehlt a'); ok(await page.evaluate(() => location.hash) === '#/stunden/' + P.id + '/test-ma-1' && !await page.$('dialog[open]') && await page.$('.stdblatt [data-d="2026-12-16"]') !== null, 'Link öffnet das Stundenblatt am ersten fehlenden Tag');
  await geh(page, '#/pruefung/' + P.id); await klick(page, '[data-a="pruefungAbschliessen"]'); await klick(page, '#dialog .btn.primaer');
  ok(await page.$$eval(B + 'tbody .z.offen', l => l.length) === 3 && !await page.$(B + 'tbody button.z') && !await page.$('[data-plan]') && /war geplant, keine Zeiten/.test(await page.innerText(B)), 'Rückblick: „geplant“ ohne Zeiten, nur ansehen');
  dr = await drucken(); ok(!/geplant|✓/.test(dr[0]) && /7,5/.test(dr[0]) && !/KW\s*2\b/.test(dr[0]), 'Ausdruck danach nur mit Gebuchtem');
  await klick(page, '[data-a="pruefungWiederOeffnen"]'); await klick(page, '#dialog .btn.primaer'); ok(await page.$$eval(B + 'tbody .z.plan', l => l.length) === 3, 'Wieder öffnen: geplant ist wieder blau');

  // ---- 3. Überschneidende Zeiten ----
  const zelle = (a, t, f) => `tr[data-auf="${a}"] .sv[data-d="${t}"][data-f="${f}"]`;
  const eintragen = async (a, t, von, bis) => { await page.fill(zelle(a, t, 'von'), von); await page.fill(zelle(a, t, 'bis'), bis); await page.keyboard.press('Tab'); await page.waitForTimeout(60); };
  const box = () => page.$eval('#ueberBox', b => b.innerText.replace(/\s+/g, ' '));
  await geh(page, '#/stunden/' + P.id + '/test-ma-1'); await klick(page, '[data-a="stdWoche"][data-v="0"]');
  await eintragen(AU[0].id, '2026-12-17', '7', '12'); await eintragen(AU[1].id, '2026-12-17', '12', '15'); ok(await box() === '', '07–12 und 12–15 Uhr: kein Hinweis');
  await eintragen(AU[1].id, '2026-12-17', '1130', '15'); const t1 = await box();
  ok(/Do 17\.12\. Anna Beispiel: .*07:00–12:00 und .*11:30–15:00 · 30 Minuten doppelt/.test(t1) && await page.$$eval('td.kollision', l => l.length) === 6 && await page.$('.mareiter .aktivbtn .warnz') !== null, 'Hinweis: ' + t1);
  d = await stand(page); ok(d.auftraege.find(a => a.id === AU[1].id).zeiten.some(z => z.von === '11:30'), 'gespeichert wird trotzdem');
  const vorher = kopie(d); await klick(page, '[data-a="ueberOk"]'); ok(await box() === '' && !await page.$('td.kollision,.warnz'), '„Ist richtig so“ blendet den Fall aus');
  await page.evaluate(d => { MXApp.zusammenfuehren(d); neuZeichnen(); }, vorher); await page.waitForTimeout(80); ok(await box() === '', 'auch nach dem Import der alten Datei');
  await page.selectOption(zelle(AU[1].id, '2026-12-17', 'pause'), '45'); await page.waitForTimeout(60); ok(await box() === '', 'andere Pause: weiter ausgeblendet');
  await eintragen(AU[1].id, '2026-12-17', '11', '15'); ok(/1 Stunde doppelt/.test(await box()), 'andere Uhrzeit: Hinweis kommt wieder');
  await klick(page, '[data-a="stdVortag"][data-d="2026-12-18"]'); ok(/Fr 18\.12\./.test(await box()), 'auch nach „wie Vortag“');
  const fremd = D0.auftraege.find(a => a.kundeId === D0.kunden[1].id);
  await page.evaluate(([id, t]) => { MXApp.daten.auftraege.find(a => a.id === id).zeiten.push({ id: 'zf', datum: '2026-12-21', mitarbeiterId: 'test-ma-2', von: '08:00', bis: '10:00', pauseMin: 0, std: 2, notiz: '', geaendert: t }); }, [fremd.id, T]);
  await geh(page, '#/stunden/' + P.id + '/test-ma-2'); await eintragen(AU[0].id, '2026-12-21', '7', '9'); ok((await box()).includes(D0.kunden[1].name), 'Zeiten bei einem anderen Kunden zählen mit und nennen ihn');
  await page.screenshot({ path: OUT + '/ueberschneidung.png' }); await page.context().close();

  // ---- 4. Tempo: 80.000 Zeiteinträge (20 Mitarbeiter, 200 Prüfungen), gemessen im Programm ----
  const G = JSON.parse(H.lies('testdaten.json')); let n = 0; const tag = i => { const x = new Date(Date.UTC(2022, 0, 3)); x.setUTCDate(x.getUTCDate() + Math.floor(i / 5) * 7 + i % 5); return x.toISOString().slice(0, 10); };
  for (let m = 5; m <= 20; m++) G.mitarbeiter.push({ id: 'test-ma-' + m, name: 'Test Person ' + m, vorname: 'Test', nachname: 'Person ' + m, kuerzel: 'P' + m, aktiv: true, geaendert: 1 });
  for (let q = 0; q < 200; q++) { // je Prüfung 5 Tage × 4 Aufträge × 20 Mitarbeiter = 400
    G.pruefungen.push({ id: 'gp' + q, kundeId: G.kunden[q % 4].id, jahr: 2022 + Math.floor(q / 52), quartal: 1 + Math.floor(q % 52 / 13), art: 'Wartung', beginn: tag(q * 5), ende: tag(q * 5 + 4), status: 'offen', mitarbeiter: G.mitarbeiter.map(m => m.id), geaendert: 1 });
    for (let a = 0; a < 4; a++) { const z = []; for (let t = 0; t < 5; t++) for (let m = 1; m <= 20; m++) z.push({ id: 'g' + (++n), datum: tag(q * 5 + t), mitarbeiterId: 'test-ma-' + m, von: ['07:00', '09:00', '11:00', '13:00'][a], bis: ['09:00', '11:00', '13:00', '15:00'][a], pauseMin: 0, std: 2, notiz: '', geaendert: 1 });
      G.auftraege.push({ id: 'ga' + q + '_' + a, kundeId: G.kunden[q % 4].id, zentraleId: '', pruefungId: 'gp' + q, auftragsnummer: '91' + q + a, art: 'Wartung', richtzeit: '200', beginn: '', ende: '', status: 'in Arbeit', notiz: '', mitarbeiter: [], zeiten: z, geaendert: 1 }); }
  }
  const gross = await auf(JSON.parse(H.lies('testdaten.json'))); await gross.evaluate(g => { D = MXApp.normalisieren(g); }, G);
  const mess = await gross.evaluate(async () => {
    const mittel = l => l.sort((a, b) => a - b)[Math.floor(l.length / 2)], uhr = f => { const t = performance.now(); f(); return performance.now() - t; }, pause = () => new Promise(r => setTimeout(r, 30));
    const n = MXApp.daten.auftraege.reduce((t, a) => t + a.zeiten.length, 0), au = MXApp.daten.auftraege.filter(a => a.pruefungId === 'gp199');
    location.hash = '#/stunden/gp199/test-ma-1'; await pause(); await pause();
    const suche = [], eingabe = [], seite = [], planung = []; let treffer = 0;
    for (let i = 0; i < 9; i++) suche.push(uhr(() => { treffer = zeitenDoppelt(au).length; }));
    const e = document.querySelector('tr[data-auf="ga199_0"] .sv[data-f="bis"]');
    for (let i = 0; i < 9; i++) { e.value = i % 2 ? '09:00' : '09:30'; eingabe.push(uhr(() => e.dispatchEvent(new Event('change', { bubbles: true })))); }
    const hinweis = document.querySelectorAll('#ueberBox .wzeile').length;
    for (let i = 0; i < 5; i++) seite.push(uhr(() => { neuZeichnen(); ueberAnzeigen(); }));
    MXApp.daten.pruefungen.find(p => p.id === 'gp199').plan = { an: true }; location.hash = '#/pruefung/gp199'; await pause(); await pause();
    for (let i = 0; i < 5; i++) planung.push(uhr(() => neuZeichnen()));
    return { n, treffer, hinweis, suche: mittel(suche), eingabe: mittel(eingabe), seite: mittel(seite), planung: mittel(planung) };
  });
  const ms = x => x.toFixed(1).replace('.', ',') + ' ms';
  ok(mess.n >= 80000 && mess.treffer === 0 && mess.hinweis === 1, mess.n + ' Zeiteinträge, Hinweis erscheint nur beim überschneidenden Tag');
  ok(mess.suche < 150 && mess.eingabe < 300, 'Tempo: Suche ' + ms(mess.suche) + ', eine Eingabe im Stundenblatt ' + ms(mess.eingabe) + ', Stundenblatt neu aufbauen ' + ms(mess.seite) + ', Prüfungsseite mit Planung ' + ms(mess.planung));
  ok(!log.length, 'Keine Fehler im Browser ' + log.join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
