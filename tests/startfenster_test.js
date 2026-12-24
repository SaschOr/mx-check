// Startfenster mit Schritten und Hinweisen, Schutz der Einstellungsdatei bei gleichzeitigem Zugriff, heller Ausdruck (1.8.1)
const H = require('./hilfe.js');
(async () => {
  const srv = await H.server(), br = await H.browserStarten(), { ok, ende } = H.zaehler(), fehler = [];
  const ctx = await H.kontext(br), page = await ctx.newPage(); page.on('pageerror', e => fehler.push(e.message)); page.on('dialog', d => d.accept());
  await H.starten(page, srv);

  // ---- 1. Startfenster über den echten Knopf: alle fünf Schritte der Reihe nach ----
  await page.evaluate(async () => {
    const g = await (await navigator.storage.getDirectory()).getDirectoryHandle('prog', { create: true }); await dateiSchreiben(g, STARTDATEI, 'x');
    await dateiSchreiben(await g.getDirectoryHandle('daten', { create: true }), DATEINAME, JSON.stringify({ meta: { version: 1 }, kunden: [{ id: 'k1', name: 'Papierwerk Musterhafen', kontakte: [], geaendert: 1 }] })); await kvSet(ORDNER_KEY, g);
  });
  await page.reload(); await page.waitForSelector('[data-s="ordner"]');
  await page.evaluate(() => { window.texte = []; const alt = startFenster; startFenster = function (t, p) { if (t) texte.push(t); return alt(t, p); }; });
  await page.click('[data-s="ordner"]'); await page.waitForFunction(() => window.MXApp && MXApp.daten && alle('kunden').length === 1 && !document.querySelector('#startFenster'));
  const schritte = (await page.evaluate(() => texte)).map(t => (t.match(/^Schritt (\d) von 5: \S/) || [])[1]).filter(Boolean);
  ok([...new Set(schritte)].join('') === '12345' && schritte.join('') === [...schritte].sort().join(''), 'Start nennt alle fünf Schritte der Reihe nach: ' + schritte.join(' '));
  ok(await page.evaluate(() => START.uhr === null), 'Nach dem Start läuft keine Uhr weiter');
  await H.fensterZu(page);

  // ---- 2. Rat und Sekunden erst nach der Geduld, „Neu laden“ nur vor dem ersten Schreiben ----
  const fenster = () => page.evaluate(() => { const el = document.querySelector('#startFenster'), b = el.querySelector('.hinweisbox'); return { text: el.querySelector('.updtext').textContent, zeit: el.querySelector('.zeit').textContent, rat: b.hidden ? '' : b.textContent, knopf: !!b.querySelector('button') }; });
  const faelle = [[1, '', 'auf deine Erlaubnis', true], [1, 'datei', 'auf die Datendatei', true], [1, 'pruefen', 'Der Programmordner antwortet nicht', true], [2, '', 'zweiter Sicherungsort antworten nicht', true], [3, '', 'Die Datendatei antwortet nicht', true], [4, '', 'dauert länger als sonst', false], [5, '', 'Das Speichern dauert länger als sonst', false]];
  await page.evaluate(() => { startLaeuft = true; startSchritt(1); }); let f = await fenster(); ok(f.text === 'Schritt 1 von 5: Zugriff auf den Programmordner' && !f.zeit && !f.rat, 'Zuerst nur der Schritt, kein Rat');
  for (const [nr, art, rat, knopf] of faelle) {
    const g = await page.evaluate(([nr, art]) => { startSchritt(nr, art); const vorher = document.querySelector('#startFenster .hinweisbox').hidden; START.seit = Date.now() - 9000; startUhr(); const neun = document.querySelector('#startFenster .hinweisbox').hidden; START.seit = Date.now() - 12000; startUhr(); return vorher && neun; }, [nr, art]); f = await fenster();
    ok(g && f.rat.includes(rat) && f.knopf === knopf && f.zeit === 'seit 12 Sekunden', 'Schritt ' + nr + (art ? ' (' + art + ')' : '') + ': Rat erst nach 10 Sekunden' + (knopf ? ', mit „Neu laden“' : ', ohne „Neu laden“'));
  }
  ok(f.rat === 'Das Speichern dauert länger als sonstBitte lass den Browser offen und warte noch einen Moment. Beim Zugriff auf externe Speicherorte wie Stick oder Netzlaufwerk kann das vorkommen.', 'Speichern: Wortlaut wie besprochen');
  await page.evaluate(() => { startFenster(); startLaeuft = false; startSchritt(3); }); ok(!await page.$('#startFenster'), 'Ordnerwechsel im laufenden Programm öffnet kein Startfenster');

  // ---- 3. Einstellungsdatei: Einstellungen der Kollegen bleiben ----
  const kollege = () => page.evaluate(async () => { const dd = await unterordner('daten'), f = kopie(ES); f.benutzer = f.benutzer.filter(b => b.id !== 'koll').concat({ id: 'koll', vorname: 'Carla', nachname: 'Probe', design: 'dunkel', geaendert: 5 }); await dateiSchreiben(dd, ES_DATEI, JSON.stringify(f)); ES.benutzer = ES.benutzer.filter(b => b.id !== 'koll'); });
  const inDatei = () => page.evaluate(async () => (await (await (await unterordner('daten')).getFileHandle(ES_DATEI)).getFile()).text());
  // „lesen“ wirft beim Zugriff auf die Einstellungsdatei n-mal den genannten Fehler
  const stoeren = (name, n) => page.evaluate(([name, n]) => { window.rest = n; window.gelesen = 0; const u = window.__u || (window.__u = unterordner); unterordner = async x => { const dd = await u(x); return new Proxy(dd, { get: (z, k) => k !== 'getFileHandle' ? (typeof z[k] === 'function' ? z[k].bind(z) : z[k]) : async (d, o) => { if (d === ES_DATEI && !o) { gelesen++; if (rest-- > 0) throw new DOMException('Test', name); } return z.getFileHandle(d, o); } }); }; }, [name, n]);
  const normal = () => page.evaluate(() => { unterordner = window.__u || unterordner; clearTimeout(esTimer); });
  await page.evaluate(() => { benutzerSetzen({ vorname: 'Anna', nachname: 'Beispiel' }); clearTimeout(esTimer); return esInOrdner(); });
  await kollege(); await stoeren('NotReadableError', 2); await page.evaluate(() => esInOrdner()); const mal = await page.evaluate(() => gelesen); let t = await inDatei(); ok(/Carla/.test(t) && /Anna/.test(t) && mal === 3, 'Datei kurz gesperrt: neuer Versuch, Kollegin und eigener Benutzer stehen drin');
  await kollege(); await page.evaluate(() => { ES_PAUSEN.splice(0, 5, 5, 5, 5, 5, 5); }); await stoeren('NotReadableError', 99); const vorher = await inDatei().catch(() => ''); await normal(); const vor2 = await inDatei();
  await stoeren('NotReadableError', 99); await page.evaluate(() => { esVersuche = 0; return esInOrdner(); }); const geplant = await page.evaluate(() => esVersuche); await normal(); ok(!vorher && await inDatei() === vor2 && geplant === 1, 'Datei bleibt gesperrt: nichts überschrieben, später neuer Versuch');
  await stoeren('NotReadableError', 99); await page.evaluate(() => esAusOrdner()); await normal(); ok(await inDatei() === vor2, 'auch beim Start wird dann nichts überschrieben');
  await page.evaluate(() => esInOrdner()); t = await inDatei(); ok(/Carla/.test(t) && /Anna/.test(t), 'Danach wieder normal zusammengeführt');
  await kollege(); await stoeren('NotFoundError', 1); await page.evaluate(() => esInOrdner()); await normal(); ok(/Carla/.test(await inDatei()), 'Datei einen Augenblick weg (Austausch): Kollegin bleibt');
  await kollege(); await page.evaluate(() => Promise.all([esInOrdner(), esInOrdner(), esInOrdner()])); ok(/Carla/.test(await inDatei()), 'Dreimal zugleich gespeichert: läuft nacheinander');
  // beschädigt: beiseitelegen und neu anlegen, mit Hinweis; leer oder nicht vorhanden: neu anlegen ohne Hinweis
  const liste = () => page.evaluate(async () => { const l = []; for await (const k of (await unterordner('daten')).keys()) l.push(k); return l.filter(k => /beschaedigt/.test(k)); });
  await page.evaluate(async () => dateiSchreiben(await unterordner('daten'), ES_DATEI, '')); await page.evaluate(() => esInOrdner()); ok(/Anna/.test(await inDatei()) && !(await liste()).length, 'Leere Datei: neu geschrieben');
  await page.evaluate(async () => (await unterordner('daten')).removeEntry(ES_DATEI)); await page.evaluate(() => esInOrdner()); ok(/Anna/.test(await inDatei()) && !(await liste()).length, 'Keine Datei: neu angelegt');
  await page.evaluate(async () => dateiSchreiben(await unterordner('daten'), ES_DATEI, '{"benutzer":[{"id":')); await page.evaluate(() => esInOrdner()); const l = await liste();
  ok(/Anna/.test(await inDatei()) && l.length === 1 && await page.evaluate(async n => (await (await (await unterordner('daten')).getFileHandle(n)).getFile()).text(), l[0]) === '{"benutzer":[{"id":' && /beschädigt/.test(await page.textContent('body')), 'Beschädigte Datei: beiseitegelegt, neu angelegt, Hinweis (' + l + ')');

  // ---- 4. Ausdruck ist auch im dunklen Design hell ----
  await page.evaluate(() => designSetzen('dunkel')); const dunkel = () => page.evaluate(() => document.documentElement.classList.contains('dunkel'));
  const d0 = await dunkel(); await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); const d1 = await dunkel(); await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); ok(d0 && !d1 && await dunkel(), 'Strg+P druckt hell, danach wieder dunkel');

  ok(!fehler.length, 'Keine Programmfehler ' + fehler.join(' / '));
  await br.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(1); });
