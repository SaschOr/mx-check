// Tabs im Kundenblatt und in der Prüfung (1.10.0): Adresse, Merken, Zurück, Drucken, Knopf „Stundenblatt“, Hinweise in einer Zeile,
// offene Prüfungen im neuen Jahr und der Hinweis auf nicht abgeschlossene Prüfungen
const H = require('./hilfe.js'); const { ok, ende } = H.zaehler();

(async () => {
  const srv = await H.server(), browser = await H.browserStarten(), log = [];
  const ctx = await H.kontext(browser), page = await ctx.newPage();
  page.on('pageerror', e => log.push(e.message)); page.on('dialog', d => d.accept());
  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00+01:00')); await H.starten(page, srv, H.lies('testdaten.json'));
  const warte = ms => page.waitForTimeout(ms || 120), adresse = () => page.evaluate(() => location.hash);
  const geh = async h => { await page.evaluate(h => { location.hash = h; }, h); await warte(); }, tab = async t => { await page.click('.ktabs [data-tab="' + t + '"]'); await warte(); };
  const tabs = () => page.$$eval('.ktabs .tab', l => l.map(t => t.textContent.trim()).join(' | ')), aktiv = () => page.$$eval('.ktabs .tab.aktiv', l => l.map(t => t.dataset.tab).join());
  const teile = () => page.$$eval('#main [data-bereich]', l => l.map(b => b.dataset.bereich.split(':')[1]).join(' ')), text = s => page.textContent(s).then(t => t.replace(/\s+/g, ' ').trim());
  const X = await page.evaluate(() => {
    const D = MXApp.daten, z = D.anlagen.filter(z => !z.geloescht).sort((a, b) => b.melder.length - a.melder.length)[0], l = D.pruefungen.filter(p => p.kundeId === z.kundeId && !p.geloescht), p = l.find(p => p.status === 'offen' && p.jahr === 2026 && p.quartal === 4);
    const zeit = { beginn: '2026-12-14', ende: '2027-01-15', mitarbeiter: D.mitarbeiter.slice(0, 2).map(m => m.id) }; Object.assign(p, zeit); // läuft über den Jahreswechsel
    D.pruefungen = D.pruefungen.filter(x => x === p || x.kundeId !== p.kundeId || x.status === 'abgeschlossen'); neuZeichnen(); // sonst keine offene
    return { k: z.kundeId, z: z.id, p: p.id, art: p.art };
  }), K = '#/kunde/' + X.k, P = '#/pruefung/' + X.p;

  // ---- 1. Aufteilung ----
  await geh(K); let t = await tabs(); ok(/^Prüfungen und Aufträge \| Zentralen \(\d+\) \| Akkus und Fristen( \d+ überfällig)? \| Kundendaten$/.test(t), 'Kundenblatt: ' + t);
  ok(await aktiv() === 'pruefungen' && await teile() === 'pruefungen auftraege', 'beginnt mit „Prüfungen und Aufträge“, nur dieser Teil ist zu sehen: ' + await teile());
  await geh(P); t = await tabs(); ok(/^Prüflisten \d+\/\d+ \| Akkus( \d+\/\d+)? \| Planung und Stunden \| Abschluss$/.test(t) && await aktiv() === 'listen', 'Prüfung: ' + t);
  await tab('stunden'); ok(await teile() === 'team stunden planung auftraege', 'Planung und Stunden: ' + await teile());
  await tab('abschluss'); ok(await teile() === 'offen export abschliessen', 'Abschluss: ' + await teile());
  ok(!await page.$('[data-a^="bereich"], .berpfeil') && !/bereicheZurueck/.test(await page.evaluate(() => Object.keys(AKT).join())), 'kein Zuklappen und Verschieben mehr');

  // ---- 2. Adresse, Merken, Zurück ----
  ok(await adresse() === P + '/abschluss', 'Der Tab steht in der Adresse'); await geh('#/menu'); await geh(P); ok(await aktiv() === 'abschluss', 'Beim nächsten Öffnen ist derselbe Tab offen');
  await geh(K); ok(await aktiv() === 'pruefungen', 'je Seite getrennt gemerkt'); await tab('zentralen'); await tab('daten'); await page.goBack(); await warte(); ok(await adresse() === P, '„Zurück“ im Browser geht zur Seite davor, nicht durch die Tabs: ' + await adresse());
  await geh(K); ok(await aktiv() === 'daten', 'Kundenblatt: „Kundendaten“ gemerkt'); await page.evaluate(() => jetztSpeichern()); await page.reload(); await H.lokalKlick(page); await page.waitForFunction(() => window.MXApp && MXApp.daten); await warte(400); await H.fensterZu(page);
  await geh('#/menu'); await geh(K); ok(await aktiv() === 'daten', 'auch nach F5'); ok(!/mxcheck-tabs|"tab"/.test(await page.evaluate(() => JSON.stringify(MXApp.daten) + JSON.stringify(ES))), 'steht nicht in den Daten und Einstellungen');
  await page.evaluate(() => sessionStorage.clear()); await geh('#/menu'); await geh(K); ok(await aktiv() === 'pruefungen', 'Browser neu gestartet: wieder der erste Tab'); await geh(K + '/gibtsnicht'); ok(await aktiv() === 'pruefungen' && !log.length, 'unbekannter Tab: der erste');
  await page.focus('.ktabs [data-tab="zentralen"]'); await page.keyboard.press('Enter'); await warte(); ok(await aktiv() === 'zentralen' && await page.evaluate(() => document.activeElement.dataset.tab) === 'zentralen', 'Tastatur: Enter öffnet den Tab, der Fokus bleibt darauf');
  // Links aus anderen Teilen
  await geh(P + '/abschluss'); const ziele = await page.$$eval('.offentab a', l => l.map(a => a.dataset.tab).join(' ')); ok(/^listen/.test(ziele), 'Abschluss: Knöpfe zu ' + ziele); await page.click('.offentab a[data-tab="listen"]'); await warte(); ok(await aktiv() === 'listen', '„Zu den Prüflisten“ öffnet den Tab');
  const tote = await page.evaluate(async ([K, P]) => { const s = new Set(); for (const h of [K, P, '#/faelligkeiten', '#/menu', '#/auftraege']) for (const t of h === K ? ['/pruefungen', '/zentralen', '/fristen', '/daten'] : h === P ? ['/listen', '/akkus', '/stunden', '/abschluss'] : ['']) { location.hash = h + t; await new Promise(r => setTimeout(r, 60)); document.querySelectorAll('#main a[href^="#/kunde/"], #main a[href^="#/pruefung/"]').forEach(a => { const x = a.getAttribute('href').split('/')[3]; if (x) s.add(a.getAttribute('href').split('/')[1] + '/' + x); }); } return [...s].filter(x => !/^(kunde\/(pruefungen|zentralen|fristen|daten)|pruefung\/(listen|akkus|stunden|abschluss))$/.test(x)); }, [K, P]); ok(!tote.length, 'Alle Links zeigen auf vorhandene Tabs ' + tote);

  // ---- 3. Knopf „Stundenblatt“ ----
  await page.setViewportSize({ width: 1280, height: 600 });
  await geh(P + '/listen'); ok(await page.getAttribute('.ktabs .stdknopf', 'href') === '#/stunden/' + X.p && await page.$eval('.ktabs .stdknopf', b => b.matches('.primaer')), 'Prüfung: roter Knopf „' + await text('.ktabs .stdknopf') + '“');
  await geh(P + '/stunden'); await page.evaluate(() => scrollTo(0, 500)); await warte(); const lage = await page.evaluate(() => { const r = document.querySelector('.stdknopf').getBoundingClientRect(); return { y: scrollY, da: document.elementFromPoint(r.left + 20, r.top + r.height / 2).closest('.stdknopf') !== null, oben: Math.round(r.top) }; }); ok(lage.y > 50 && lage.da && lage.oben < 160, 'bleibt beim Scrollen stehen ' + JSON.stringify(lage));
  await geh(K); await page.evaluate(() => scrollTo(0, 0)); ok(await text('.ktabs .stdknopf') === 'Stundenblatt ' + X.art + ' 2026 Q4', 'Kundenblatt: „' + await text('.ktabs .stdknopf') + '“'); await page.click('.ktabs .stdknopf'); await warte(); ok(await adresse() === '#/stunden/' + X.p, 'ein Klick bis zum Stundenblatt');
  await geh('#/pruefliste/' + X.z + '/2026/' + X.p); ok(await page.getAttribute('.stdknopf', 'href') === '#/stunden/' + X.p, 'auch in der Prüfliste'); await geh('#/menu'); ok(!await page.$('.stdknopf'), 'nicht im Hauptmenü');

  // ---- 4. Zeitraum und Team ----
  await geh(P + '/stunden'); ok(await page.$('.teamzeile') !== null && !await page.$('[data-b="pruefung:' + X.p + ':beginn"]'), 'Zeitraum und Team in einer Zeile: ' + await text('.teamzeile'));
  await page.click('[data-a="teamAendern"]'); await warte(); await page.fill('[data-b="pruefung:' + X.p + ':notiz"]', 'Tor 3'); await page.keyboard.press('Tab'); await page.click('[data-a="teamFertig"]'); await warte(); ok(/Notiz: Tor 3/.test(await text('.teamzeile')), '„Ändern …“, „Fertig“: Notiz steht in der Zeile');
  await page.click('[data-a="teamAendern"]'); await geh('#/menu'); await geh(P + '/stunden'); ok(await page.$('.teamzeile') !== null, 'Seite verlassen: wieder eine Zeile');
  const neu = await page.evaluate(k => { D.pruefungen.push({ id: 'pneu', kundeId: k, jahr: 2027, quartal: 1, art: 'Inspektion', status: 'offen', mitarbeiter: [], beginn: '', ende: '', notiz: '', geaendert: 1 }); return 'pneu'; }, X.k);
  await geh('#/pruefung/' + neu); ok(await aktiv() === 'stunden' && await page.$('[data-b="pruefung:pneu:beginn"]') !== null, 'Neue Prüfung ohne Zeitraum und Team: „Planung und Stunden“ mit offenen Feldern'); await page.evaluate(() => { D.pruefungen = D.pruefungen.filter(p => p.id !== 'pneu'); });
  await page.evaluate(() => { D.kunden.push({ id: 'kneu', name: 'Neubau Beispielhausen', ort: 'Beispielhausen', plz: '', kontakte: [], geaendert: 1 }); }); await geh('#/kunde/kneu'); ok(await aktiv() === 'zentralen' && !await page.$('.stdknopf'), 'Neuer Kunde ohne Zentrale: „Zentralen“, kein Knopf „Stundenblatt“');

  // ---- 5. Hinweise in einer Zeile ----
  const lang = 'Schlüssel beim Pförtner, Halle 3 nur mit Hubsteiger. '.repeat(8).trim(); await page.evaluate(([k, z, l]) => { finde('kunden', k).hinweise = l; finde('anlagen', z).hinweise = 'Kurz'; }, [X.k, X.z, lang]);
  for (const s of [K, P + '/listen', '#/pruefliste/' + X.z + '/2026/' + X.p, '#/zentrale/' + X.z]) { await geh('#/menu'); await geh(s); const b = page.locator('.hwbox').first(), h = await b.evaluate(e => e.getBoundingClientRect().height); await b.locator('summary').click(); await warte(); const h2 = await b.evaluate(e => e.getBoundingClientRect().height); ok(h < 50 && h2 > h + 15 && (await b.textContent()).includes(lang), 'Hinweis: eine Zeile, aufgeklappt ganz ' + s.split('/')[1] + ' ' + Math.round(h) + ' → ' + Math.round(h2)); await b.locator('summary').click(); }
  await geh(K); await page.click('.hwbox [data-a="hinweisNeu"]'); await warte(); await page.fill('#hinweisText', 'Neuer Text'); await page.keyboard.press('Tab'); await page.click('[data-a="hinweisFertig"]'); await warte(); ok(/Neuer Text/.test(await text('.hwbox')) && !await page.$('#hinweisText'), 'bearbeiten und Fertig');

  await geh(P + '/listen'); const hz = await page.$$eval('.hwz', l => l.map(e => [e.querySelector('.hwt').textContent, e.querySelector('a').offsetWidth > 0, e.querySelector('.hwmehr').offsetWidth > 0])); ok(hz.some(x => x[0] === 'Kurz' && x[1] && !x[2]), 'Zentrale mit kurzem Hinweis: „bearbeiten“, aber kein „mehr“ ' + JSON.stringify(hz));
  // Balken: jede Farbe hat eine Höhe und hebt sich vom leeren Rest ab, auch in der Zeile „Gesamt“ (1.10.0-vorab.1 hatte unsichtbare gelbe Balken)
  const balken = async (h, d) => { await page.evaluate(d => designSetzen(d), d); await geh(h); return page.evaluate(() => { document.querySelectorAll('details.augruppe').forEach(d => { d.open = true; }); return [...document.querySelectorAll('.balken')].filter(b => b.offsetWidth).map(b => { const i = b.firstElementChild, s = getComputedStyle(i), g = getComputedStyle(b); let z = b.parentElement; while (z && /rgba\(0, 0, 0, 0\)/.test(getComputedStyle(z).backgroundColor)) z = z.parentElement; return { art: i.className || b.className, hoch: i.getBoundingClientRect().height, farbe: s.backgroundColor !== g.backgroundColor, rest: g.backgroundColor !== getComputedStyle(z).backgroundColor }; }); }); };
  await page.evaluate(X => { D.auftraege.filter(a => a.pruefungId === X.p).slice(0, 3).forEach((a, i) => { if (!ist(a)) a.zeiten.push({ mitarbeiterId: 'x', datum: '2026-12-15', std: 8 }); a.richtzeit = Math.round(ist(a) / [.5, .93, 1.2][i] * 100) / 100; }); }, X);
  for (const d of ['hell', 'dunkel']) for (const s of [K + '/pruefungen', P + '/stunden', '#/auftraege']) { const l = await balken(s, d), schlecht = l.filter(b => b.hoch < 3 || !b.farbe || !b.rest); ok(l.length > (s.startsWith(P) ? 0 : 2) && !schlecht.length, d + ' ' + s.split('/')[1] + ': ' + l.length + ' Balken sichtbar, auch gelbe und der leere Rest ' + JSON.stringify(schlecht.slice(0, 2)) + [...new Set(l.map(b => b.art))]); }
  await page.evaluate(() => designSetzen('hell'));

  // ---- 6. Drucken: nur der offene Tab, mit Kunde und Name des Tabs ----
  await geh(K + '/zentralen'); const knoepfe = () => page.$$eval('#main .btn', l => l.filter(b => b.offsetHeight).map(b => b.textContent.trim()).join()); await page.emulateMedia({ media: 'print' }); ok(await knoepfe() === '' && await page.$$eval('#main h2, #main .drucktitel', l => l.filter(e => e.offsetHeight && /zentralen/i.test(e.textContent)).length) === 1, 'Druck: keine Knöpfe, „Zentralen“ steht nur einmal da ' + await knoepfe()); const druck = await page.innerText('#main'), kn = await page.evaluate(k => finde('kunden', k).name, X.k); ok(druck.includes(kn) && await page.isVisible('.drucktitel') && await text('.drucktitel') === 'Zentralen' && !await page.isVisible('.ktabs') && !/Kunde verwalten|Inspektion und Wartung/.test(druck), 'Druck: Kunde, „Zentralen“ und nur dieser Teil');
  await page.emulateMedia({ media: 'screen' }); ok(!await page.isVisible('.drucktitel'), 'am Bildschirm steht der Titel nicht doppelt');

  // ---- 7. Neues Jahr: Die laufende Prüfung bleibt sichtbar ----
  const am = async tag => { await page.clock.setFixedTime(new Date(tag + 'T09:00:00+01:00')); await geh('#/auftraege'); }, karte = () => text('.kundenkarte[href="' + K + '"]'), warnung = () => page.$$eval('#main > .hinweisbox.pruefen', l => l.map(e => e.textContent.replace(/\s+/g, ' ')).filter(t => /noch nicht abgeschlossen/.test(t)).join(' || '));
  await geh('#/menu'); ok(!/nicht abgeschlossen/.test(await karte()), 'Vor dem Ende: kein Hinweis');
  await am('2027-01-11'); await geh('#/menu'); let c = await karte(); ok(new RegExp('Q4/2026: ' + X.art).test(c) && !/nicht abgeschlossen|keine Prüfung/.test(c), 'Hauptmenü am 11.01.: ' + c.slice(-60));
  await geh(K + '/pruefungen'); ok(/Noch offen aus 2026/.test(await text('.qfrueher')) && !!await page.$('.qfrueher + .quartale a[href="' + P + '"]') && !await warnung(), 'Kundenblatt: „Noch offen aus 2026“, noch ohne Hinweis'); ok(new RegExp(X.art + ' 2026 Q4').test(await text('.ktabs .stdknopf')), 'Knopf „Stundenblatt“ führt weiter dorthin');
  await am('2027-01-15'); await geh(K); ok(!await warnung(), 'Am letzten Tag: noch kein Hinweis'); await am('2027-01-16'); await geh(K); let w = await warnung(); ok(/Q4\/2026 noch nicht abgeschlossen ?Geplantes Ende war der 15\.01\.2027/.test(w), 'Am Tag danach: ' + w);
  await geh('#/menu'); c = await karte(); ok(new RegExp('Q4/2026: ' + X.art + ' nicht abgeschlossen').test(c) && (c.match(/Q4\/2026/g) || []).length === 1, 'Karte im Hauptmenü: nur eine Zeile dazu: ' + c.slice(-60));
  // Glocke: erst 14 Tage danach, nur eigene Kunden, eine gemeinsame Zeile
  const glocke = () => page.evaluate(() => infoHinweise().filter(x => /noch nicht abgeschlossen/.test(x.t)).map(x => x.t + ' / ' + x.x + ' / ' + x.z)); await page.evaluate(X => { benutzerSetzen({ maId: finde('pruefungen', X.p).mitarbeiter[0] }); D.pruefungen.filter(p => p.id !== X.p && p.status === 'offen').forEach(p => { p.jahr = 2030; p.beginn = p.ende = ''; }); }, X);
  await am('2027-01-29'); ok(!(await glocke()).length, 'Glocke: 14 Tage danach noch nichts'); await am('2027-01-30'); let g = await glocke(); ok(g.length === 1 && g[0].endsWith(P), 'Glocke am Tag danach: ' + g);
  const doppelt = await page.evaluate(X => { const p = kopie(finde('pruefungen', X.p)); D.pruefungen.push(Object.assign(p, { id: 'pzwei', jahr: 2026, quartal: 3, beginn: '', ende: '', stand: undefined })); return [pruefungEnde(p), endeVorbei(p)]; }, X); ok(doppelt.join() === '2026-09-30,true', 'Ohne Ende zählt das Ende des Quartals: ' + doppelt[0]);
  g = await glocke(); ok(g.length === 1 && /^2 Prüfungen/.test(g[0]) && g[0].endsWith('#/menu'), 'zwei Prüfungen, eine Zeile: ' + g); await geh(K); w = await warnung(); ok(/^2 Prüfungen noch nicht abgeschlossen/.test(w) && await page.$$eval('#main > .hinweisbox.pruefen.einzeilig a', l => l.length) === 2, 'Kundenblatt: beide mit Link');
  await page.evaluate(X => { const m = D.mitarbeiter.find(m => !m.geloescht && !D.auftraege.some(a => a.zeiten.some(z => z.mitarbeiterId === m.id)) && !D.pruefungen.some(p => (p.mitarbeiter || []).includes(m.id)) && !D.auftraege.some(a => (a.mitarbeiter || []).includes(m.id))) || (D.mitarbeiter.push({ id: 'mfremd', vorname: 'Frieda', nachname: 'Fremd', name: 'Frieda Fremd', aktiv: true, geaendert: 1 }), finde('mitarbeiter', 'mfremd')); benutzerSetzen({ maId: m.id }); }, X); ok(!(await glocke()).length, 'Glocke: fremde Kunden zählen nicht');
  // Neue Prüfung schon angelegt: die Karte zeigt beide. Abgeschlossen: alles weg
  await page.evaluate(X => { D.pruefungen = D.pruefungen.filter(p => p.id !== 'pzwei'); D.pruefungen.push({ id: 'q1', kundeId: X.k, jahr: 2027, quartal: 1, art: 'Inspektion', status: 'offen', mitarbeiter: [], beginn: '', ende: '', notiz: '', geaendert: 1 }); }, X); await geh('#/menu'); c = await karte(); ok(/Q1\/2027: Inspektion angelegt.*Q4\/2026: /.test(c), 'Karte zeigt neue und alte Prüfung: ' + c.slice(-110));
  await geh(P + '/abschluss'); await page.click('[data-a="pruefungAbschliessen"]'); await page.click('#dialog button[value="ok"]'); await warte(200);
  ok(/Abgeschlossen am 30\.01\.2027/.test(await text('.standbox.ok')) && await page.$('.standbox [data-a="pruefungWiederOeffnen"]') !== null && !await page.$eval('.stdknopf', b => b.matches('.primaer')) && await teile() === 'export', 'Abgeschlossen: grüne Zeile mit „Wieder öffnen …“, Knopf „Stundenblatt“ nicht mehr rot');
  await geh('#/menu'); c = await karte(); await geh(K + '/pruefungen'); ok(!/Q4\/2026|noch nicht/.test(c) && !await warnung() && !await page.$('.qfrueher'), 'danach sind Hinweis und alte Prüfung weg');

  // ---- Einstellungen merken sich den letzten Tab bis zum Schließen des Browsers, Links springen weiter direkt ----
  const aktivE = () => page.$eval('.tabs .tab.aktiv', a => a.getAttribute('href').split('/').pop());
  await geh('#/einstellungen'); ok(await adresse() === '#/einstellungen/benutzer' && await aktivE() === 'benutzer', 'Einstellungen beginnen bei „Benutzer“');
  await page.click('.tabs a[href="#/einstellungen/update"]'); await warte(); ok(await adresse() === '#/einstellungen/update' && /MX-Check_v\d+\.\d+\.\d+\S*\.zip/.test(await text('#main')) && (await text('#main')).includes('MX-Check_v' + await page.evaluate(() => VERSION) + '.zip'), 'Update: das Beispiel nennt die aktuelle Nummer');
  { // Neue Version da: Herunterladen und Einspielen stehen nebeneinander im gelben Kasten
    await page.evaluate(() => { updateInfo = { version: '99.0.0', url: 'https://example.org/v', zip: 'https://example.org/MX-Check_v99.0.0.zip', zipName: 'MX-Check_v99.0.0.zip', geprueft: new Date() }; neuZeichnen(); updateBandZeigen(true); }); await warte();
    const k = page.locator('#main .hinweisbox:has-text("99.0.0")'), l = await k.locator('.leiste > *').evaluateAll(e => e.map(x => [x.textContent.trim(), x.className, Math.round(x.getBoundingClientRect().top + x.getBoundingClientRect().height / 2)]));
    ok(l.map(x => x[0]).join('|') === 'Herunterladen|Update einspielen …|Seite der Version' && l[0][1] === 'btn primaer' && l[1][1] === 'btn' && l[2][1] === '' && l.every(x => Math.abs(x[2] - l[0][2]) < 2) && /\.zip$/.test(await k.locator('a').first().getAttribute('href')) && await k.locator('input[data-updatezip]').count() === 1, 'Gelber Kasten: „Herunterladen“ und „Update einspielen …“ direkt nebeneinander');
    const meldet = async s => { await page.evaluate(() => { ordnerHandle = null; document.querySelectorAll('.toast').forEach(t => t.remove()); }); await page.locator(s).click(); return /bitte zuerst unter Einstellungen/.test(await page.textContent('.toast')); };
    ok(await meldet('#main .hinweisbox [data-updknopf]') && await meldet('#updateBand [data-updknopf]'), 'Ohne Programmordner sagen beide Knöpfe, was fehlt'); await page.evaluate(() => { updateInfo = null; updateBandZeigen(); neuZeichnen(); }); await warte(); }
  await geh('#/menu'); await page.locator('header [href="#/einstellungen"], header [data-a="einstellungen"]').first().click(); await warte(); ok(await adresse() === '#/einstellungen/update', 'Das Zahnrad öffnet wieder den letzten Tab'); await geh('#/einstellungen/sicherung'); ok(await aktivE() === 'sicherung', 'Ein Link öffnet seinen Tab direkt');

  ok(!log.length, 'keine Fehler im Browser ' + log.join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
