// Gemeinsam arbeiten (1.8.0): zwei „PCs“ auf derselben Datendatei, Hinweis „gerade auch geöffnet“, Suche, „Nur meine Kunden“, Feedback.
// Die zwei PCs sind zwei Fenster mit verschiedenem Profil (kein Abgleich zwischen Tabs), der Ordner liegt im Testspeicher des Browsers.
const H = require('./hilfe.js');
(async () => {
  const srv = await H.server(), br = await H.browserStarten(), { ok, ende } = H.zaehler(), fehler = [];
  const ctx = await H.kontext(br), jahr = await (async () => { const p = await ctx.newPage(); const j = await p.evaluate(() => new Date().getFullYear()); await p.close(); return j; })();
  const pc = async (n, name) => {
    const p = await ctx.newPage(); p.on('dialog', d => d.accept()); p.on('pageerror', e => fehler.push(n + ': ' + e.message));
    await p.addInitScript(n => { Object.defineProperty(window, 'MXCHECK_PROFIL', { get: () => n, set() {} }); }, 'pc' + n);
    await H.starten(p, srv);
    await p.evaluate(async name => {
      if (name) benutzerSetzen({ vorname: name.split(' ')[0], nachname: name.split(' ')[1] });
      const g = await (await navigator.storage.getDirectory()).getDirectoryHandle('prog', { create: true }), d = await g.getDirectoryHandle('daten', { create: true });
      MXApp._test.ordnerSetzen(g); await esAusOrdner(); let f; try { f = await d.getFileHandle(DATEINAME); } catch (e) { f = await dateiSchreiben(d, DATEINAME, ''); }
      await dateiLaden(f);
    }, name);
    await p.waitForTimeout(400); await H.fensterZu(p); return p;
  };
  const inDatei = p => p.evaluate(async () => JSON.parse(await (await fileHandle.getFile()).text()));
  const neuerKunde = (p, id, o) => p.evaluate(async ([id, o]) => { D.kunden.push(Object.assign({ id, name: 'Kunde ' + id, ort: '', kontakte: [], geaendert: Date.now() }, o)); await jetztSpeichern(); }, [id, o || {}]);
  const band = p => p.evaluate(() => { const b = document.querySelector('#offenBand b'); return b ? b.textContent.trim() : ''; });

  // ---- 1. Zusammenführen beim Speichern ----
  const a = await pc('A', 'Anna Beispiel'); await neuerKunde(a, 'k0', { name: 'Papierwerk Musterhafen', plz: '00101', ort: 'Musterhafen' });
  const b = await pc('B', 'Bernd Muster');
  ok(await a.evaluate(() => benutzerName(benutzer())) === 'Anna Beispiel' && await b.evaluate(() => benutzerName(benutzer())) === 'Bernd Muster', 'Jeder PC behält seinen eigenen Benutzer');
  for (let i = 0; i < 6; i++) { await neuerKunde(a, 'a' + i); await neuerKunde(b, 'b' + i); }
  let d = await inDatei(a); ok(d.kunden.length === 13, 'Abwechselnd gespeichert: alle da (' + d.kunden.length + ' von 13)');
  for (let i = 0; i < 4; i++) await Promise.all([neuerKunde(a, 'ra' + i), neuerKunde(b, 'rb' + i)]);
  await a.waitForTimeout(6500); d = await inDatei(a); ok(d.kunden.filter(k => /^r/.test(k.id)).length === 8, 'Im selben Moment gespeichert: Nachkontrolle rettet alle (' + d.kunden.filter(k => /^r/.test(k.id)).length + ' von 8)');
  await a.evaluate(async () => { const k = finde('kunden', 'a0'); k.geloescht = true; k.geloeschtAm = new Date().toISOString(); k.geaendert = Date.now(); await jetztSpeichern(); });
  await neuerKunde(b, 'b9'); d = await inDatei(b); ok(d.kunden.find(k => k.id === 'a0').geloescht === true, 'Gelöschtes bleibt gelöscht, wenn der andere danach speichert');
  // verschiedene Felder: offene Fenster arbeiten am neuen Datensatz weiter statt an einer alten Kopie
  ok(await b.evaluate(async () => { const k = finde('kunden', 'b1'); zusammenfuehren({ kunden: [Object.assign(kopie(k), { ort: 'Neustadt', geaendert: Date.now() + 5 })] }); return finde('kunden', 'b1') === k && k.ort === 'Neustadt'; }), 'Datensatz wird an Ort und Stelle ersetzt');
  await b.evaluate(() => jetztSpeichern());
  // Eingabe während des Speicherns gilt nicht als gespeichert
  ok(await b.evaluate(async () => { const e = browserKopieSchreiben; browserKopieSchreiben = function (j) { browserKopieSchreiben = e; const k = finde('kunden', 'b2'); k.ort = 'Nachgetragen'; touch(k); return e(j); }; dirty = true; await jetztSpeichern(); const offen = dirty; await warten(1200); return offen && !dirty; }), 'Eingabe während des Speicherns wird nachgespeichert');
  d = await inDatei(b); ok(d.kunden.find(k => k.id === 'b2').ort === 'Nachgetragen', 'und steht in der Datei');
  // Wiederherstellen ersetzt die Datei wirklich
  ok(await b.evaluate(async () => { const alt = kopie(D); await neu(); async function neu() { D.kunden.push({ id: 'weg', name: 'Nach der Sicherung', kontakte: [], geaendert: Date.now() }); await jetztSpeichern(); } sichWiederherstellenDialog(JSON.stringify(alt), 'Test'); return true; }), 'Wiederherstellen vorbereitet');
  await b.waitForSelector('#dialog[open]'); await b.click('#dialog button[value="ok"]'); await b.waitForFunction(() => !finde('kunden', 'weg')); await b.waitForTimeout(1500);
  d = await inDatei(b); ok(!d.kunden.find(k => k.id === 'weg'), 'Sicherung wiederherstellen: Neueres aus der Datei kommt nicht zurück');
  // Lesefehler: nicht blind überschreiben
  await neuerKunde(a, 'a7'); await b.evaluate(async () => { const e = dateiNachsehen; window.__e = e; dateiNachsehen = async () => { const x = new Error('gesperrt'); x.name = 'NotReadableError'; throw x; }; D.kunden.push({ id: 'b7', name: 'B7', kontakte: [], geaendert: Date.now() }); await jetztSpeichern(); });
  d = await inDatei(a); ok(d.kunden.find(k => k.id === 'a7') && !d.kunden.find(k => k.id === 'b7') && await b.evaluate(() => dateiWegSeit > 0), 'Datei nicht lesbar: nichts überschrieben, rote Meldung');
  await b.evaluate(async () => { dateiNachsehen = window.__e; await jetztSpeichern(); }); d = await inDatei(a); ok(d.kunden.find(k => k.id === 'a7') && d.kunden.find(k => k.id === 'b7'), 'danach sind beide Einträge da');

  // ---- 2. Hinweis „gerade auch geöffnet“ (Zeiten gerafft) ----
  const raffen = p => p.evaluate(() => { Object.assign(MXApp._test.offenZeit, { schreiben: 300, frist: 2500 }); clearInterval(OFFEN.uhr); OFFEN.uhr = setInterval(umschau, 250); });
  await raffen(a); await raffen(b); await a.waitForTimeout(900);
  ok(await band(a) === 'Bernd Muster hat diese Daten gerade auch geöffnet' && await band(b) === 'Anna Beispiel hat diese Daten gerade auch geöffnet', 'Beide sehen den Namen des anderen: ' + await band(a));
  ok(!/gespeichert|Uhr|PC-/.test(await a.textContent('#offenBand')) && Object.keys(await a.evaluate(async () => (await offenLesen(OFFEN.dir))[0])).sort().join() === 'benutzer,datei,geraet,lm,name,z', 'Vermerk: nur Name, Zähler und zufällige Kennungen');
  await a.evaluate(async () => { D.kunden.push({ id: 'live', name: 'Live', kontakte: [], geaendert: Date.now() }); await jetztSpeichern(); }); await b.waitForFunction(() => finde('kunden', 'live'), null, { timeout: 4000 }).catch(() => {});
  ok(await b.evaluate(() => !!finde('kunden', 'live')), 'Änderungen des anderen erscheinen auch ohne eigenes Speichern');
  const a2 = await ctx.newPage(); await a2.addInitScript(() => { Object.defineProperty(window, 'MXCHECK_PROFIL', { get: () => 'pcA', set() {} }); }); await H.starten(a2, srv);
  await a2.evaluate(async () => { const g = await (await navigator.storage.getDirectory()).getDirectoryHandle('prog'); MXApp._test.ordnerSetzen(g); await dateiLaden(await (await g.getDirectoryHandle('daten')).getFileHandle(DATEINAME)); }); await raffen(a2); await a.waitForTimeout(700);
  ok(await a.evaluate(() => OFFEN.andere.length) === 1 && await band(a2) === 'Bernd Muster hat diese Daten gerade auch geöffnet', 'Eigenes zweites Fenster zählt nicht als jemand anders'); await a2.close();
  await a.click('#offenBandZu'); await a.waitForTimeout(700); ok(await band(a) === '', 'Ausblenden: bleibt weg, solange nur derselbe offen hat');
  ok(await a.isVisible('#offenZeichen') && /Bernd Muster/.test(await a.getAttribute('#offenZeichen', 'title')), 'Stattdessen steht ein kleines Symbol neben dem Namen'); await a.click('#offenZeichen'); ok(/Bernd Muster/.test(await band(a)) && !await a.$('#offenZeichen'), 'Klick auf das Symbol zeigt den Hinweis wieder');
  await a.evaluate(() => { document.body.style.minHeight = '3000px'; scrollTo(0, 900); }); await a.waitForTimeout(100); ok(Math.round(await a.evaluate(() => document.getElementById('offenBand').getBoundingClientRect().top - document.querySelector('header').getBoundingClientRect().bottom)) === 0, 'Beim Scrollen bleibt der Hinweis unter dem Kopf stehen'); await a.evaluate(() => { scrollTo(0, 0); document.body.style.minHeight = ''; });
  await a.click('#offenBandZu');
  const c = await pc('C', 'Carla Probe'); await raffen(c); await a.waitForTimeout(900); ok(await band(a) === 'Bernd Muster und Carla Probe haben diese Daten gerade auch geöffnet', 'Kommt jemand dazu, erscheint er wieder: ' + await band(a));
  const namen = () => a.evaluate(async () => (await offenLesen(OFFEN.dir)).map(x => x.name).join());
  ok(/Carla/.test(await namen()), 'Carla hat einen Vermerk'); await c.close({ runBeforeUnload: true }).catch(() => {}); await a.waitForTimeout(700); ok(!/Carla/.test(await namen()), 'Fenster geschlossen: Vermerk sofort weg');
  await b.evaluate(() => clearInterval(OFFEN.uhr)); await a.waitForTimeout(3300); ok(await a.evaluate(() => OFFEN.andere.length) === 0, 'Absturz: bleibt der Zähler stehen, verschwindet der Hinweis von selbst');
  await b.evaluate(() => offenAbmelden()); ok(await a.evaluate(async () => (await offenLesen(OFFEN.dir)).filter(x => x.name === 'Bernd Muster').length) === 0, 'Abmelden löscht den Vermerk');

  // Verbindung weg, während man nur liest
  await a.evaluate(() => { SICH_TEST.dateiStoerung = true; }); await a.waitForFunction(() => /Keine Verbindung zur Datendatei/.test(document.getElementById('status').textContent), null, { timeout: 5000 }).catch(() => {}); ok(/Keine Verbindung zur Datendatei/.test(await a.textContent('#status')), 'Laufwerk weg: „Keine Verbindung zur Datendatei“ auch ohne Speichern');
  await a.evaluate(() => { SICH_TEST.dateiStoerung = false; }); await a.waitForFunction(() => !/Keine Verbindung/.test(document.getElementById('status').textContent), null, { timeout: 5000 }).catch(() => {}); ok(!/Keine Verbindung/.test(await a.textContent('#status')), 'Verbindung wieder da: Anzeige verschwindet von selbst');

  // ---- 3. Startfenster beim Ordnerwechsel ----
  ok(await a.evaluate(async () => {
    const g = await (await navigator.storage.getDirectory()).getDirectoryHandle('alt', { create: true }), dd = await g.getDirectoryHandle('daten', { create: true }), s = await dd.getDirectoryHandle('sicherungen', { create: true });
    await dateiSchreiben(g, STARTDATEI, 'x'); const t = JSON.stringify(D); for (let i = 1; i < 4; i++) await dateiSchreiben(s, 'mxcheck-daten_taeglich_2026-01-0' + i + '_0800.json', t); const f = await dateiSchreiben(dd, DATEINAME, t);
    let gesehen = false; const m = new MutationObserver(() => { if (document.getElementById('startFenster')) gesehen = true; }); m.observe(document.body, { childList: true });
    showDirectoryPicker = async () => g; const fertig = AKT.ordnerVerbinden(); while (!document.querySelector('#dialog[open] button[value="ok"]')) await warten(30); document.querySelector('#dialog button[value="ok"]').click(); await fertig; m.disconnect(); return gesehen && !document.getElementById('startFenster') && (await fileHandle.isSameEntry(f));
  }), 'Ordnerwechsel mit alten Sicherungen: Fenster „MX Check startet …“ geht wieder zu');
  await H.fensterZu(a);

  // ---- 4. Suche und „Nur meine Kunden“ ----
  await a.evaluate(j => {
    const ich = benutzerMa(benutzer()) || (() => { const m = { id: 'mAnna', name: 'Anna Beispiel', vorname: 'Anna', nachname: 'Beispiel', aktiv: true, geaendert: 1 }; D.mitarbeiter.push(m); return m; })();
    D.kunden = [['k1', 'Papierwerk Musterhafen', '00101', 'Musterhafen'], ['k2', 'Klinikum Beispielfeld', '00202', 'Beispielfeld'], ['k3', 'Kaufhaus <b>Testlingen', '00303', 'Testlingen'], ['k4', 'Molkerei Altstand', '00404', 'Altstand']].map(x => ({ id: x[0], name: x[1], plz: x[2], ort: x[3], kontakte: [], geaendert: 1 }));
    D.anlagen = [{ id: 'z1', kundeId: 'k1', name: 'Papiermaschine', rolleArt: 'UZ', rolleNr: 3, tp: '6-000101-000-01-003', melder: [], gwAnzahl: {}, pruefjahre: {}, geaendert: 1 }];
    D.pruefungen = [{ id: 'p2', kundeId: 'k2', art: 'Wartung', jahr: j + 1, quartal: 1, status: 'offen', mitarbeiter: [], geaendert: 1 }];
    D.auftraege = [{ id: 'au1', kundeId: 'k1', zentraleId: 'z1', auftragsnummer: '900000142', art: 'Wartung', status: 'offen', mitarbeiter: [], zeiten: [{ id: 't1', mitarbeiterId: ich.id, datum: j + '-01-10', std: 2 }], geaendert: 1 }, { id: 'au2', kundeId: 'k4', auftragsnummer: '900000777', art: 'Reparatur', status: 'abgeschlossen', mitarbeiter: [], zeiten: [{ id: 't2', mitarbeiterId: ich.id, datum: (j - 2) + '-12-31', std: 2 }], geaendert: 1 }];
    D.planung = [{ id: 'pl1', pruefungId: 'p2', mitarbeiterId: ich.id, datum: (j + 1) + '-02-01', kat: 'geplant', geaendert: 1 }]; location.hash = '#/kunde/k3'; neuZeichnen();
  }, jahr); await a.waitForTimeout(200);
  const treffer = () => a.$$eval('#kopfSuchListe h5,#kopfSuchListe a', l => l.map(x => x.tagName === 'H5' ? x.textContent + ':' : x.firstChild ? x.childNodes.length && Array.from(x.childNodes).filter(n => n.tagName !== 'SMALL').map(n => n.textContent).join('') : '').join(' '));
  const suche = async t => { await a.fill('#kopfSuche input', t); await a.waitForTimeout(220); return treffer(); };
  let t = await suche('papier'); ok(t === 'Kunden: Papierwerk Musterhafen Zentralen: UZ3 · Papiermaschine Offene Aufträge bei Papierwerk Musterhafen: 900000142 · Wartung', 'Suche im Kopf nach Name: ' + t);
  ok(await a.$eval('#kopfSuchListe mark', m => m.textContent) === 'Papier' && await a.$eval('#kopfSuchListe a.an', x => x.getAttribute('href')) === '#/kunde/k1', 'Treffer hervorgehoben, erster gewählt');
  await a.keyboard.press('ArrowDown'); await a.keyboard.press('Enter'); await a.waitForTimeout(150); ok(await a.evaluate(() => location.hash) === '#/zentrale/z1' && await a.inputValue('#kopfSuche input') === '', 'Pfeil und Enter öffnen die Zentrale, Feld ist wieder leer');
  ok(/UZ3/.test(await suche('000101-000-01-003')), 'Suche nach Technischem Platz'); ok(/900000777 · Reparatur \(abgeschlossen\)/.test(await suche('0777')), 'Suche nach Auftragsnummer, auch abgeschlossene');
  t = await suche('testl'); ok(/Kaufhaus <b>Testlingen/.test(t) && !(await a.$('#kopfSuchListe b')), 'Sonderzeichen im Namen bleiben Text'); await suche('gibtesnicht'); ok(/Nichts gefunden/.test(await a.textContent('#kopfSuchListe')), 'Nichts gefunden');
  await a.keyboard.press('Escape'); ok(!(await a.isVisible('#kopfSuchListe')), 'Esc schließt die Liste'); await suche('klinik'); await a.click('#kopfSuchListe a'); await a.waitForTimeout(150); ok(await a.evaluate(() => location.hash) === '#/kunde/k2', 'Klick öffnet den Kunden');
  for (const w of [1400, 1100, 933]) { await a.setViewportSize({ width: w, height: 900 }); await suche('papier'); await a.waitForTimeout(100); ok(await a.evaluate(() => { kopfAnpassen(); const l = document.querySelector('#kopfSuchListe').getBoundingClientRect(), e = document.documentElement; return l.right <= e.clientWidth && l.left >= 0 && e.scrollWidth <= e.clientWidth && document.querySelector('#status').getBoundingClientRect().right <= e.clientWidth + 1; }), 'Kopfzeile und Liste passen bei ' + w + ' px'); }
  await a.setViewportSize({ width: 1400, height: 900 }); await a.keyboard.press('Escape'); await a.evaluate(() => { location.hash = '#/menu'; }); await a.waitForTimeout(200);
  const karten = () => a.$$eval('.kundenkarte b', l => l.map(x => x.textContent).join());
  ok(!(await a.isVisible('#kopfSuche')) && (await karten()).split(',').length === 4, 'Hauptmenü: kein zweites Suchfeld, zuerst alle Kunden');
  await a.click('[data-a="kundenWahl"][data-v="meine"]'); ok(await karten() === 'Klinikum Beispielfeld,Papierwerk Musterhafen', 'Nur meine Kunden: gebucht seit Beginn des letzten Jahres oder eingeplant: ' + await karten());
  ok(/2 Kunden ausgeblendet\. Die Suche findet immer alle\./.test(await a.textContent('.kundenwahl')), 'Zahl der ausgeblendeten Kunden steht dabei');
  await a.fill('.suche.gross', '900000777'); await a.waitForTimeout(400); ok(await karten() === 'Molkerei Altstand' && /900000777/.test(await a.textContent('.suchtreffer')), 'Das große Feld findet Auftragsnummern und auch ausgeblendete Kunden');
  await a.fill('.suche.gross', ''); await a.waitForTimeout(400); await a.click('[data-a="kundenWahl"][data-v="offen"]'); ok(await karten() === 'Papierwerk Musterhafen' && await a.locator('.kundenwahl .aktivbtn').count() === 1, 'Mit offenen Aufträgen: nur Kunden mit offenem Auftrag, ein Umschalter gewählt'); await a.click('[data-a="kundenWahl"][data-v="alle"]'); ok((await karten()).split(',').length === 4, 'Alle Kunden schaltet zurück'); await a.click('[data-a="kundenWahl"][data-v="meine"]'); await a.waitForTimeout(150);
  await a.evaluate(() => { benutzerSetzen({ vorname: 'Zweite', nachname: 'Person', aufnehmen: true }); }); ok((await karten()).split(',').length === 4, 'Anderer Benutzer: wieder alle Kunden');
  await a.evaluate(() => { benutzerSetzen({ benutzerId: ES.benutzer.find(x => x.vorname === 'Anna').id }); }); ok((await karten()).split(',').length === 2, 'Zurück zu Anna: Auswahl gemerkt');

  ok(await a.evaluate(() => { const k = alle('kunden').find(x => x.name === 'Klinikum Beispielfeld'), alt = k.name; k.name = 'Verwaltungsgesellschaft für erfundene Beispielkliniken und Musterheime Nord GmbH & Co. KG'; location.hash = '#/menu'; neuZeichnen(); const b = [...document.querySelectorAll('.kundenkarte b')].find(x => /Verwaltungsges/.test(x.textContent)), z = b.getBoundingClientRect().height / parseFloat(getComputedStyle(b).lineHeight), t = b.title; k.name = alt; neuZeichnen(); return z < 2.2 && /GmbH & Co\. KG$/.test(t); }), 'Langer Kundenname: höchstens zwei Zeilen, ganzer Name beim Darüberfahren');

  // ---- 5. Feedback ----
  await a.evaluate(() => { D.feedback = [['f1', 'Anna Beispiel', false], ['f2', 'Bernd Muster', true], ['f3', 'Anna Beispiel', true]].map(x => ({ id: x[0], zeit: '2026-12-0' + x[0][1] + 'T08:00:00Z', zeitText: '0' + x[0][1] + '.12.2026 09:00', art: 'Fehler', name: x[1], version: 'Version 1.7.2', text: 'Text ' + x[0], seite: 'Hauptmenü', ansicht: '#/menu', erledigt: x[2], geaendert: 1 })); location.hash = '#/daten'; }); await a.waitForTimeout(200);
  const fb = () => a.$$eval('#fbKarte tbody tr', l => l.map(r => r.innerText.replace(/\s+/g, ' ')).join(' | '));
  t = await fb(); ok(/Mein Feedback \(2\)/.test(await a.textContent('#fbKarte h3')) && /f1/.test(t) && !/f2|Bernd/.test(t) && /f3 erledigt/.test(t), 'Mein Feedback: nur eigenes, altes „Erledigt“ zählt weiter: ' + t);
  ok(!(await a.$('#fbKarte select, #fbKarte [data-a="feedbackDatei"]')), 'Stand ist dort nur zu lesen');
  await a.click('header [data-a="feedback"]'); await a.waitForSelector('#fbText'); await a.selectOption('#fbArt', 'Sonstiges'); await a.fill('#fbText', 'Etwas ganz anderes'); await a.click('#fbDialog button[value="ok"]'); await a.waitForFunction(() => MXApp.daten.feedback.length === 4);
  const n4 = await a.evaluate(() => { const f = D.feedback.at(-1); return [f.art, f.stand, f.erledigt, fbBetreff(f), f.benutzerId === ES.aktuell]; }); ok(n4[0] === 'Sonstiges' && n4[1] === 'neu' && n4[2] === false && /^\[MX Check .+\] Sonstiges – Anna Beispiel$/.test(n4[3]) && n4[4], 'Art „Sonstiges“: ' + n4[3]);
  await a.evaluate(() => { location.hash = '#/einstellungen/benutzer'; }); await a.waitForSelector('[data-einst="entwickler"]'); await a.check('[data-einst="entwickler"]'); await a.evaluate(() => { location.hash = '#/daten'; }); await a.waitForSelector('[data-fbstand="f1"]');
  ok(/Feedback von allen \(4\)/.test(await a.textContent('#fbKarte h3')) && (await a.$$('#fbKarte tbody tr')).length === 2 && await a.$eval('#fbKarte .aktivbtn', b => b.textContent) === 'Offen 2', 'Entwicklermodus: zuerst nur Offenes'); await a.click('[data-a="fbFilter"][data-v=""]'); ok((await a.$$('#fbKarte tbody tr')).length === 4, '„Alle“ zeigt auch Erledigtes');
  await a.selectOption('[data-fbstand="f1"]', 'geplant'); await a.fill('[data-b="feedback:f1:standVersion"]', '1.9.0'); await a.press('[data-b="feedback:f1:standVersion"]', 'Tab'); await a.selectOption('[data-fbstand="f2"]', 'abgelehnt');
  ok(await a.evaluate(() => finde('feedback', 'f1').erledigt === false && finde('feedback', 'f2').erledigt === true && fbStand(finde('feedback', 'f2')) === 'abgelehnt' && /GEPLANT IN 1\.9\.0/.test(feedbackText())), 'Stand gesetzt, ältere Versionen sehen „erledigt“');
  await a.click('[data-a="fbFilter"][data-v="geplant"]'); ok((await a.$$('#fbKarte tbody tr')).length === 1, 'Nach Stand filtern');
  await a.evaluate(() => { bEinstSetzen('entwickler', false); neuZeichnen(); }); ok(/geplant in 1\.9\.0/.test(await fb()), 'Kollege sieht „geplant in 1.9.0“');
  ok(await a.evaluate(() => { const f = finde('feedback', 'f1'); f.erledigt = true; return fbStand(f) === 'erledigt'; }), 'Hakt eine ältere Version ab, gilt das');

  // ---- Halbe Zeiten und getippte Felder bleiben stehen, wenn ein Kollege speichert (1.8.0) ----
  const S = await b.evaluate(async () => {
    const m = (id, v, n) => ({ id, vorname: v, nachname: n, name: v + ' ' + n, aktiv: true, geaendert: Date.now() }), ma = m('mA', 'Anna', 'Beispiel'), mb = m('mB', 'Bernd', 'Muster'), mc = m('mC', 'Carla', 'Probe');
    D.mitarbeiter = D.mitarbeiter.filter(x => ['Anna Beispiel', 'Bernd Muster', 'Carla Probe'].indexOf(x.name) < 0).concat(ma, mb, mc);
    D.auftraege.push({ id: 'halb', kundeId: alle('kunden')[0].id, anlageId: '', pruefungId: '', auftragsnummer: '900000777', art: 'Reparatur', beschreibung: '', status: 'in Arbeit', richtzeit: 0, mitarbeiter: ['mA', 'mB', 'mC'], zeiten: [], geaendert: Date.now() }); await jetztSpeichern(); return true; });
  await a.evaluate(() => umschau()); const spaeter = async () => { await a.evaluate(async () => { const x = alle('kunden')[0]; x.ort = 'Ort ' + Date.now(); touch(x); await jetztSpeichern(); }); await b.evaluate(() => umschau()); await b.waitForTimeout(200); await b.mouse.click(3, 700); await b.waitForTimeout(300); };
  await b.evaluate(() => { location.hash = '#/stunden/halb'; }); await b.waitForSelector('table.stdblatt'); ok(S && /Bernd Muster/.test(await b.textContent('.mareiter .aktivbtn')), 'Stundenblatt: Benutzer oben rechts ist vorausgewählt');
  ok(await b.locator('.mareiter [data-a="stdMaWeg"]').count() === 3, '„×“ steht an allen ohne Zeiten');
  const feldS = f => b.locator('table.stdblatt tr[data-auf="halb"] .sv[data-f="' + f + '"]').first();
  await feldS('von').click(); await b.keyboard.type('9'); await spaeter(); ok(await feldS('von').inputValue() === '9' || await feldS('von').inputValue() === '09:00', 'Nur „Von“ getippt: bleibt nach dem Speichern des Kollegen stehen'); ok(await feldS('bis').evaluate(e => e.classList.contains('unvollst')), 'die fehlende Hälfte ist gelb');
  await b.click('[data-a="stdWochen"][data-v="3"]'); await b.waitForTimeout(200); ok(!!await feldS('von').inputValue(), 'auch nach einem Klick auf „3“ Wochen');
  await feldS('bis').click(); await b.keyboard.type('11'); await b.keyboard.press('Tab'); await b.waitForTimeout(200); ok(await b.evaluate(() => { const z = finde('auftraege', 'halb').zeiten; return z.length === 1 && z[0].von === '09:00' && z[0].bis === '11:00'; }) && !await b.locator('.stdblatt .unvollst').count(), 'mit „Bis“ wird daraus eine normale Zeit');
  await b.evaluate(() => neuZeichnen()); await b.waitForTimeout(150); ok(await b.locator('.mareiter [data-a="stdMaWeg"]').count() === 2, 'Wer Zeiten hat, bekommt kein „×“'); await b.click('.mareiter [data-m="mC"]'); await b.waitForTimeout(200); ok(!/Carla/.test(await b.evaluate(() => [...document.querySelectorAll('.mareiter .mareit')].map(e => e.textContent).join())), '„×“ entfernt den Mitarbeiter');
  await b.evaluate(() => { location.hash = '#/einstellungen/mitarbeiter'; }); await b.waitForSelector('#maNeuN'); await b.fill('#maNeuN', 'Tester'); await spaeter(); ok(await b.inputValue('#maNeuN') === 'Tester', '„Mitarbeiter anlegen“: Getipptes bleibt stehen');
  await b.fill('#maNeuV', 'Theo'); await b.click('[data-a="maAnlegen"]'); await b.waitForTimeout(300); ok(await b.inputValue('#maNeuN') === '' && await b.evaluate(() => alle('mitarbeiter').some(m => m.name === 'Theo Tester')), 'nach „Anlegen“ sind die Felder leer');
  // ---- Report nicht lesbar: Fenster bleibt mit allen Eingaben offen ----
  await b.evaluate(() => { location.hash = '#/menu'; }); await b.waitForTimeout(200); await b.click('[data-a="kundeNeuDialog"]'); await b.fill('#dKName', 'Bleibt stehen'); await b.setInputFiles('#dPdf', { name: 'leer.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await b.evaluate(() => { const d = new jspdf.jsPDF(); d.text('Nur Text', 20, 20); return d.output(); }), 'latin1') });
  await b.click('#dialog button[value="ok"]'); await b.waitForSelector('#dialog[open] .dlgfehler'); ok(/keine Melder gefunden/.test(await b.textContent('.dlgfehler')) && await b.inputValue('#dKName') === 'Bleibt stehen' && !await b.evaluate(() => alle('kunden').some(k => k.name === 'Bleibt stehen')), 'Report nicht lesbar: Fenster bleibt offen, Eingaben stehen noch');
  await b.click('.dlgfehler [data-a="hilfe"]'); ok(await b.isVisible('#hilfeDialog') && /^Projektreport/.test(await b.textContent('.hrechts h2')), '„Anleitung öffnen“ zeigt das Thema zum Report'); await b.keyboard.press('Escape');
  await b.setInputFiles('#dPdf', []); await b.click('#dialog button[value="ok"]'); await b.waitForTimeout(400); ok(await b.evaluate(() => alle('kunden').some(k => k.name === 'Bleibt stehen')), 'ohne Report lässt sich der Kunde danach anlegen');

  ok(!fehler.length, 'Keine Programmfehler' + (fehler.length ? ': ' + fehler.join(' / ') : ''));
  await br.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(1); });
