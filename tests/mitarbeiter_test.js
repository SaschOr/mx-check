// „Neuen Mitarbeiter anlegen …“ (1.11.1) in jeder Namensauswahl: Team der Prüfung, Auftrag, Stundenblatt und „Geprüft von“ einer AMX.
// Dazu die Rückfrage bei gleichen und ähnlichen Namen, damit keine Doppelten entstehen.
const H = require('./hilfe.js');
const { ok, ende } = H.zaehler();

(async () => {
  const srv = await H.server(), br = await H.browserStarten(), ctx = await H.kontext(br), page = await ctx.newPage();
  page.on('pageerror', e => ok(false, 'Fehler im Browser: ' + e.message)); page.setDefaultTimeout(15000);
  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00+01:00')); await H.starten(page, srv, H.lies('testdaten.json'));
  const X = await page.evaluate(() => {
    const p = alle('pruefungen').find(p => p.status !== 'abgeschlossen' && auftraegeDerPruefung(p).haupt.length > 1), au = auftraegeDerPruefung(p).haupt;
    D.mitarbeiter = []; maErstellen('Matthias', 'Beispielmann', 'MB'); maErstellen('Ida', 'Inaktiv', '').aktiv = false; alle('auftraege').forEach(a => { a.zeiten = []; a.mitarbeiter = []; }); alle('pruefungen').forEach(x => { x.mitarbeiter = []; });
    p.beginn = '2026-12-14'; p.ende = '2026-12-18'; const z = zentralenVon(p.kundeId)[0]; z.amx = [{ id: 'ax1', nr: '1', ort: '', typ: '5001', r1: amxRohrNeu(), r2: amxRohrNeu(), messungen: [], tausche: [], angelegt: 1, geaendert: 1 }]; speichern();
    return { p: p.id, a: au[0].id, b: au[1].id, z: z.id };
  });
  const geh = async h => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForFunction(() => letzteAnsicht === location.hash); await page.waitForTimeout(80); };
  const neu = async (wahl, v, n, k) => { await page.selectOption(wahl, '__neu'); await page.waitForSelector('#maDialog[open]'); await page.fill('#mnV', v); await page.fill('#mnN', n); if (k) await page.fill('#mnK', k); await page.click('#maDialog button[value="ok"]'); await page.waitForTimeout(100); };
  const offen = () => page.evaluate(() => !!document.querySelector('#maDialog[open]')), frage = () => page.$eval('#mnFrage', e => e.innerText.replace(/\s+/g, ' ')), zu = async () => { await page.click('#maDialog button[value="abbr"]'); await page.waitForTimeout(80); };
  const namen = (k, id) => page.evaluate(([k, id]) => finde(k, id).mitarbeiter.map(maName).join(), [k, id]), anzahl = () => page.evaluate(() => alle('mitarbeiter').length), nimm = async n => { await page.click('#mnFrage button:text-is("' + n + ' nehmen")'); await page.waitForTimeout(100); };
  const team = '[data-prma="' + X.p + '"]', auftrag = '[data-mazu="' + X.a + '"]', std = '[data-stdma="' + X.p + '"]', letzte = s => page.$eval(s, e => e.options[e.options.length - 1].textContent);

  // ---- Team der Prüfung ----
  await geh('#/pruefung/' + X.p + '/stunden'); await page.click('[data-a="teamAendern"]'); ok(await letzte(team) === 'Neuen Mitarbeiter anlegen …', 'Team: steht ganz unten in der Auswahl');
  await page.selectOption(team, '__neu'); ok(await page.evaluate(() => document.activeElement.id) === 'mnV' && await page.inputValue(team) === '', 'Fenster offen, Vorname hat den Fokus, Auswahl steht wieder auf „+ Mitarbeiter hinzufügen“'); await page.keyboard.press('Escape'); await page.waitForTimeout(80);
  ok(!(await offen()) && await anzahl() === 2 && await namen('pruefungen', X.p) === '', 'Esc: nichts angelegt');
  await page.selectOption(team, '__neu'); await page.click('#maDialog button[value="ok"]'); ok(await offen() && /Vor- und\/oder Nachnamen/.test(await frage()), 'Ohne Namen geht es nicht weiter'); await page.fill('#mnV', 'Nina'); await page.fill('#mnN', 'Neumuster');
  ok(await page.getAttribute('#mnK', 'placeholder') === 'NN' && await frage() === '', 'Kürzel-Vorschlag aus den Initialen'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  ok(!(await offen()) && await namen('pruefungen', X.p) === 'Nina Neumuster' && await page.evaluate(() => location.hash) === '#/pruefung/' + X.p + '/stunden' && /Nina Neumuster/.test(await page.innerText('[data-bereich="pruefung:team"]')), 'Angelegt, sofort im Team, Seite bleibt');

  // ---- Gleiche und ähnliche Namen ----
  await neu(team, 'Mathias', 'Beispielmann'); ok(await offen() && /Meinst du Matthias Beispielmann\?/.test(await frage()) && !(await page.isVisible('#maDialog button[value="ok"]')), 'Ähnlicher Name: „Meinst du Matthias Beispielmann?“');
  await page.fill('#mnV', 'Mathiasa'); ok(await frage() === '' && await page.isVisible('#maDialog button[value="ok"]'), 'Name geändert: Frage verschwindet'); await page.fill('#mnV', 'Mathias'); await page.click('#maDialog button[value="ok"]'); await nimm('Matthias Beispielmann');
  ok(await namen('pruefungen', X.p) === 'Nina Neumuster,Matthias Beispielmann' && await anzahl() === 3, 'Ja: der Vorhandene kommt ins Team, kein Doppelter');
  await neu(team, 'matthias', 'beispielmann'); ok(/gibt es schon/.test(await frage()) && !(await page.$('[data-doch]')), 'Gleicher Name: nur der Vorhandene'); await zu();
  await neu(team, 'Beispielmann', 'Matthias'); ok(/Meinst du Matthias/.test(await frage()), 'Vor- und Nachname vertauscht'); await zu(); await neu(team, 'Matthias', ''); ok(/Meinst du Matthias/.test(await frage()), 'Nur der Vorname'); await zu(); ok(await anzahl() === 3, 'Abbrechen legt nichts an');
  await neu(team, 'Nin', 'Neumuster'); ok(/Meinst du Nina Neumuster\?/.test(await frage()), 'Kurzer Vorname mit einem Buchstaben Unterschied'); await zu();
  await neu(team, 'Ida', 'Inaktiv'); ok(/\(inaktiv\)/.test(await frage()) && /wieder aktiv/.test(await frage()), "Inaktive sind gekennzeichnet"); await nimm('Ida Inaktiv'); ok(await page.evaluate(() => alle('mitarbeiter').find(m => m.name === 'Ida Inaktiv').aktiv) === true && /Ida Inaktiv$/.test(await namen('pruefungen', X.p)), 'Inaktive wird wieder aktiv und steht im Team');

  // ---- Kürzel schon vergeben ----
  const kz = () => page.$eval('#mnKz', e => e.innerText.replace(/\s+/g, ' ')), tippe = async (v, n, k) => { await page.fill('#mnV', v); await page.fill('#mnN', n); await page.fill('#mnK', k); };
  await page.selectOption(team, '__neu'); await tippe('Nora', '', ''); ok(await kz() === '', 'Kürzel: beim Tippen des Vornamens noch kein Hinweis');
  await tippe('Nora', 'Nebenan', ''); ok(/^NN hat schon Nina Neumuster\./.test(await kz()) && await page.isVisible('#maDialog button[value="ok"]'), 'Leeres Feld: Hinweis aus den Initialen, „Anlegen“ bleibt'); ok(await page.textContent('[data-kz]') === 'NNe nehmen', 'Freier Vorschlag mit weiterem Buchstaben');
  await page.click('[data-kz]'); ok(await page.inputValue('#mnK') === 'NNe' && await kz() === '' && await page.evaluate(() => document.activeElement.id) === 'mnK', 'Vorschlag übernommen, Hinweis weg');
  await page.fill('#mnK', 'mb'); ok(/^mb hat schon Matthias Beispielmann\./.test(await kz()) && await page.textContent('[data-kz]') === 'NNe nehmen', 'Eingetipptes Kürzel: Groß und Klein egal');
  await tippe('Ines', 'Irgendwer', ''); ok(/^II hat schon Ida Inaktiv\./.test(await kz()), 'Kürzel aus den Initialen eines anderen');
  ok(await page.evaluate(() => { const i = alle('mitarbeiter').find(m => m.name === 'Ida Inaktiv'), m = { vorname: 'Ines', nachname: 'Ii', kuerzel: '' }; i.aktiv = false; i.kuerzel = 'IIi'; const a = maMitKuerzel('iii').length, x = maErstellen('Ivo', 'Immer', ''), f = maKuerzelFrei(m); D.mitarbeiter = D.mitarbeiter.filter(y => y !== x); i.aktiv = true; i.kuerzel = ''; return a === 1 && f === 'II2'; }), 'Auch Inaktive zählen; sind die Buchstaben vergeben, kommt eine Zahl');
  await zu(); await page.selectOption(team, '__neu'); ok(await kz() === '', 'Neues Fenster beginnt ohne Hinweis'); await zu(); await neu(team, 'Nora', 'Nebenan');
  ok(!(await offen()) && /Nora Nebenan$/.test(await namen('pruefungen', X.p)) && await page.evaluate(() => alle('mitarbeiter').find(m => m.name === 'Nora Nebenan').kuerzel || '') === '', 'Trotz Hinweis angelegt');

  // ---- Auftrag ----
  await geh('#/auftrag/' + X.a); ok(await letzte(auftrag) === 'Neuen Mitarbeiter anlegen …', 'Auftrag: steht ganz unten'); await neu(auftrag, 'Mathias', 'Beispielmann', 'M2'); await page.click('[data-doch]'); await page.waitForTimeout(100);
  ok(await namen('auftraege', X.a) === 'Mathias Beispielmann' && /Mathias Beispielmann$/.test(await namen('pruefungen', X.p)), '„Nein, neu anlegen“: im Auftrag und im Team');
  ok(await page.evaluate(() => !maAehnlichePaare().length && maKuerzel(alle('mitarbeiter').find(m => m.name === 'Mathias Beispielmann')) === 'M2'), 'Die Einstellungen fragen nicht noch einmal nach, Kürzel übernommen');

  // ---- Stundenblatt ----
  await geh('#/stunden/' + X.p); ok(await letzte(std) === 'Neuen Mitarbeiter anlegen …', 'Stundenblatt: steht ganz unten'); await neu(std, 'Karl', 'Kurzfristig');
  ok(/Karl Kurzfristig/.test(await page.innerText('.mareiter .aktivbtn')) && /Karl Kurzfristig$/.test(await namen('pruefungen', X.p)), 'Stundenblatt: angelegt und gleich ausgewählt');

  // ---- AMX: Fenster über dem Fenster, die Eingaben bleiben stehen ----
  await geh('#/pruefung/' + X.p + '/amx'); await page.click('[data-a="amxEintragen"]'); await page.fill('#ae_volt', '26,9'); ok(await letzte('#aeVon') === 'Neuen Mitarbeiter anlegen …', 'AMX: steht ganz unten'); const vorher = await page.inputValue('#aeVon');
  await page.selectOption('#aeVon', '__neu'); await zu(); ok(await page.inputValue('#aeVon') === vorher && await page.$('#dialog[open]'), 'AMX: Abbrechen lässt die Auswahl stehen');
  await neu('#aeVon', 'Vera', 'Vertretung'); ok(await page.$eval('#aeVon', e => e.selectedOptions[0].textContent) === 'Vera Vertretung' && await page.inputValue('#ae_volt') === '26,9', 'AMX: neu ausgewählt, Eingaben noch da');
  await page.click('#dialog button[value="ok"]'); await page.waitForTimeout(100); ok(await page.evaluate(z => finde('anlagen', z).amx[0].messungen[0].name, X.z) === 'VV', 'AMX: Kürzel im Betriebsbuch');

  // ---- Inzwischen hat ein Kollege die Prüfung abgeschlossen ----
  await geh('#/pruefung/' + X.p + '/stunden'); if (!(await page.$(team))) await page.click('[data-a="teamAendern"]'); const vor = await namen('pruefungen', X.p); await page.selectOption(team, '__neu'); await page.evaluate(id => { const p = finde('pruefungen', id); p.status = 'abgeschlossen'; p.stand = { am: new Date().toISOString(), zentralen: [] }; }, X.p);
  await page.fill('#mnV', 'Spät'); await page.fill('#mnN', 'Dran'); await page.click('#maDialog button[value="ok"]'); await page.waitForTimeout(100); ok(await namen('pruefungen', X.p) === vor, 'Abgeschlossene Prüfung behält ihr Team');
  await br.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(1); });
