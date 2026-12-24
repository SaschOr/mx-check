// Programmordner in den Einstellungen wechseln, doppelte Benutzer, Hinweis bei gleichem Namen, Willkommen-Fenster (1.8.0)
// Alles läuft über die echten Knöpfe; nur die Ordnerauswahl des Browsers wird durch Ordner im Testspeicher ersetzt.
const H = require('./hilfe.js');
(async () => {
  const srv = await H.server(), br = await H.browserStarten(), { ok, ende } = H.zaehler(), fehler = [];
  const ctx = await H.kontext(br), leeresD = kunden => ({ meta: { version: 1 }, kunden: kunden.map(n => ({ id: 'k' + n, name: n, kontakte: [], geaendert: 1 })) });
  const seite = async (profil, uebung) => {
    const p = await ctx.newPage(); p.on('pageerror', e => fehler.push(profil + ': ' + e.message)); p.on('dialog', d => { fehler.push(profil + ': Rückfrage des Browsers: ' + d.message()); d.accept(); });
    await p.addInitScript(([n, u]) => { Object.defineProperty(window, 'MXCHECK_PROFIL', { get: () => n, set() {} }); if (u) window.MXCHECK_UEBUNG = true; }, [profil, uebung]); return p;
  };
  // Ordner im Testspeicher: Startdatei ja/nein, Datendatei als Text
  const anlegen = (p, name, start, daten) => p.evaluate(async ([name, start, daten]) => {
    const g = await (await navigator.storage.getDirectory()).getDirectoryHandle(name, { create: true }); if (start) await dateiSchreiben(g, STARTDATEI, 'x');
    if (daten) await dateiSchreiben(await g.getDirectoryHandle('daten', { create: true }), DATEINAME, JSON.stringify(daten));
  }, [name, start, daten]);
  const waehlt = (p, ...namen) => p.evaluate(namen => { const l = namen.slice(); window.showDirectoryPicker = async () => { const n = l.shift(); if (!n) { const e = new Error('abgebrochen'); e.name = 'AbortError'; throw e; } return (await navigator.storage.getDirectory()).getDirectoryHandle(n); }; }, namen);
  const inhalt = (p, name) => p.evaluate(async n => { const l = []; for await (const k of (await (await navigator.storage.getDirectory()).getDirectoryHandle(n)).keys()) l.push(k); return l.sort().join(); }, name);
  const stand = p => p.evaluate(async () => { const g = await kvGet(ORDNER_KEY); return { jetzt: ordnerHandle && ordnerHandle.name, gemerkt: g && g.name, kunden: alle('kunden').map(k => k.name).join() }; });
  const knopf = async p => { await p.evaluate(() => { location.hash = '#/einstellungen/ordner'; }); await p.waitForSelector('[data-a="ordnerVerbinden"]'); await p.click('[data-a="ordnerVerbinden"]'); };
  const fenster = async p => { await p.waitForSelector('#dialog[open]'); return p.$eval('#dialog h3', h => h.textContent); };
  const druecke = async (p, wert) => { await p.click('#dialog[open] button[value="' + wert + '"]'); await p.waitForTimeout(700); };
  // Ordner mit Daten übernehmen: fertig ist es erst, wenn „Willkommen“ kommt (feste Wartezeiten reichen auf langsamen Rechnern nicht)
  const wechseln = async p => { await p.click('#dialog[open] button[value="ok"]'); await p.waitForSelector('#dialog[open] h3:has-text("Willkommen")'); await zu(p); };
  const zu = p => p.waitForTimeout(300).then(() => H.fensterZu(p));

  // ---- 1. Anderen Programmordner wählen (echtes MX Check) ----
  const a = await seite('A'); await H.starten(a, srv);
  await anlegen(a, 'Mein Ordner', true, leeresD(['Eigener Kunde'])); await anlegen(a, 'Fremdes', false); await anlegen(a, 'Zweiter', true, leeresD(['Kunde Zwei', 'Kunde Drei'])); await anlegen(a, 'Leer', true); await anlegen(a, 'Uebungsordner', true, { meta: { version: 1, uebung: true }, kunden: [] }); await anlegen(a, 'Kaputt', true);
  await a.evaluate(async () => dateiSchreiben(await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Kaputt')).getDirectoryHandle('daten', { create: true }), DATEINAME, '{"meta":'));
  // Band „ohne Datendatei“ geht denselben Weg
  await a.evaluate(() => { D.kunden.push({ id: 'nurhier', name: 'Nur im Browser', kontakte: [], geaendert: 1 }); return jetztSpeichern(); });
  await waehlt(a, 'Fremdes'); await a.click('#lokalBandDatei'); ok(await fenster(a) === 'Ist das der richtige Ordner?', 'Band „ohne Datendatei“: falscher Ordner fragt nach'); await druecke(a, 'abbr');
  let s = await stand(a); ok(!s.jetzt && !s.gemerkt && await inhalt(a, 'Fremdes') === '', 'Abbrechen: nichts gemerkt, im Ordner nichts angelegt');
  await waehlt(a, 'Mein Ordner'); await a.click('#lokalBandDatei'); ok(await fenster(a) === 'Zu den Daten in diesem Ordner wechseln?' && /1 Kunde\b/.test(await a.textContent('#dialog')) && /als Sicherung abgelegt/.test(await a.textContent('#dialog')), 'Ordner mit Daten: eigenes Fenster nennt die Zahl der Kunden'); await wechseln(a);
  s = await stand(a); ok(s.jetzt === 'Mein Ordner' && s.gemerkt === 'Mein Ordner' && s.kunden === 'Eigener Kunde', 'Wechseln: Daten aus dem Ordner gelten');
  ok(await a.evaluate(async () => { const d = await (await (await unterordner('daten')).getDirectoryHandle('sicherungen')).getDirectoryHandle('vor-wiederherstellen'); for await (const f of d.values()) if ((await (await f.getFile()).text()).includes('Nur im Browser')) return true; }), 'Der Stand aus dem Browser liegt dort als Sicherung');
  await waehlt(a, 'Fremdes'); await knopf(a); ok(await fenster(a) === 'Ist das der richtige Ordner?', 'Einstellungen: falscher Ordner fragt nach'); await druecke(a, 'abbr'); s = await stand(a); ok(s.jetzt === 'Mein Ordner' && s.gemerkt === 'Mein Ordner' && await inhalt(a, 'Fremdes') === '', 'Abbrechen: alles wie vorher');
  await waehlt(a, 'Zweiter'); await knopf(a); await fenster(a); ok(/2 Kunden/.test(await a.textContent('#dialog')) && /bisherigen Ort erhalten/.test(await a.textContent('#dialog')), 'Ordner mit Daten: Fenster fragt vor dem Wechsel'); await a.keyboard.press('Escape'); await a.waitForTimeout(400); s = await stand(a); ok(s.jetzt === 'Mein Ordner' && s.gemerkt === 'Mein Ordner', 'Esc: der alte Ordner bleibt gemerkt, auch für den nächsten Start');
  await waehlt(a, 'Uebungsordner'); await knopf(a); ok(await fenster(a) === 'Das ist der Übungsordner', 'Übungsordner wird nicht übernommen'); await druecke(a, 'abbr'); ok((await stand(a)).gemerkt === 'Mein Ordner', 'auch nicht gemerkt');
  await waehlt(a, 'Kaputt'); await knopf(a); await a.waitForSelector('.toast.fehler:has-text("beschädigt")'); ok((await stand(a)).gemerkt === 'Mein Ordner', 'Beschädigte Datendatei: nichts geändert');
  await waehlt(a, 'Mein Ordner'); await knopf(a); await a.waitForSelector('.toast:has-text("schon dein Programmordner")'); ok(!await a.$('#dialog[open]'), 'Derselbe Ordner noch einmal: kein Wechsel');
  await waehlt(a, 'Fremdes', 'Zweiter'); await knopf(a); await fenster(a); await a.click('#dialog button[value="anderer"]'); await a.waitForSelector('#dialog[open] h3:has-text("Zu den Daten")'); await wechseln(a); s = await stand(a); ok(s.jetzt === 'Zweiter' && s.gemerkt === 'Zweiter' && s.kunden === 'Kunde Zwei,Kunde Drei', '„Anderen Ordner wählen …“ führt gleich zum nächsten Ordner');
  await waehlt(a, 'Leer'); await knopf(a); await a.waitForSelector('.toast:has-text("übernommen")'); s = await stand(a); ok(s.jetzt === 'Leer' && s.kunden === 'Kunde Zwei,Kunde Drei' && /daten/.test(await inhalt(a, 'Leer')), 'Leerer Programmordner: Daten ziehen um');
  await waehlt(a, 'Fremdes'); await knopf(a); await fenster(a); await druecke(a, 'trotzdem'); await a.waitForFunction(() => ordnerHandle && ordnerHandle.name === 'Fremdes'); for (let i = 0; i < 50 && await inhalt(a, 'Fremdes') !== 'daten,feedback'; i++) await a.waitForTimeout(100); s = await stand(a); ok(s.jetzt === 'Fremdes' && await inhalt(a, 'Fremdes') === 'daten,feedback', '„Trotzdem verwenden“ übernimmt den Ordner');
  // Startfenster: Übungsordner im echten Programm
  await a.goto(srv.adresse); await a.waitForSelector('.startbox [data-s="ordner"]'); await waehlt(a, 'Uebungsordner'); await a.evaluate(() => { document.querySelector('.startbox details').open = true; }); await a.click('[data-s="ordnerNeu"]'); ok(await fenster(a) === 'Das ist der Übungsordner', 'Startfenster: Übungsordner wird erklärt'); await druecke(a, 'abbr'); ok(await a.isVisible('.startbox') && !await a.$('#startFenster') && await a.evaluate(() => kvGet(ORDNER_KEY).then(g => g.name)) === 'Fremdes', 'Abbrechen: zurück im Startfenster, nichts gemerkt');

  // ---- 2. Übungsordner wechselt nicht zu echten Daten ----
  const u = await seite('U', true); await u.goto(srv.adresse); await u.waitForSelector('.startbox'); await waehlt(u, 'Uebungsordner'); await u.click('[data-s="ordnerNeu"]'); await u.waitForSelector('#uebungBand'); await zu(u);
  await waehlt(u, 'Zweiter'); await knopf(u); await u.waitForSelector('.toast.fehler:has-text("nicht der Übungsordner")'); s = await stand(u); ok(s.jetzt === 'Uebungsordner' && s.gemerkt === 'Uebungsordner', 'Übung: echter Ordner abgelehnt und nicht gemerkt');

  // ---- 3. Derselbe Benutzer an zwei PCs ----
  const ma = [['m1', 'Anna', 'Beispiel'], ['m2', 'Bernd', 'Muster'], ['m3', 'Berndt', 'Muster']].map(x => ({ id: x[0], vorname: x[1], nachname: x[2], name: x[1] + ' ' + x[2], aktiv: true, geaendert: 1 }));
  await anlegen(a, 'Gemeinsam', true, Object.assign(leeresD(['Kunde']), { mitarbeiter: ma }));
  const pc = async (n, wer) => { const p = await seite(n); await p.goto(srv.adresse); await p.waitForSelector('.startbox'); await waehlt(p, 'Gemeinsam'); await p.click('[data-s="ordnerNeu"]'); await p.waitForFunction(() => window.D !== null && typeof D !== 'undefined' && D); await p.waitForTimeout(500); if (wer) { await H.fensterZu(p); await p.evaluate(w => { benutzerSetzen(w); }, wer); await p.waitForTimeout(700); } return p; };
  const datei = p => p.evaluate(async () => JSON.parse(await (await (await (await unterordner('daten')).getFileHandle(ES_DATEI)).getFile()).text())), neuLesen = p => p.evaluate(() => esAusOrdner());
  const b1 = await seite('B1'); await b1.goto(srv.adresse); await b1.waitForSelector('.startbox'); await waehlt(b1, 'Gemeinsam'); await b1.click('[data-s="ordnerNeu"]');
  // Willkommen-Fenster: rote Meldungen verschwinden, sobald das Fehlende nachgeholt ist
  await b1.waitForSelector('#dialog[open] #esVerstanden'); await b1.click('#dialog button[value="ok"]'); const rot = t => b1.locator('.toast.fehler:not(.weg):has-text("' + t + '")').count();
  ok(await rot('Verstanden') === 1, 'Willkommen ohne Haken: rote Meldung'); await b1.check('#esVerstanden'); ok(await rot('Verstanden') === 0 && !await b1.$('.verstanden.fehlt'), 'Haken gesetzt: Meldung verschwindet von selbst');
  await b1.click('#dialog button[value="ok"]'); ok(await rot('Namen wählen') === 1, 'Ohne Namen: rote Meldung'); await b1.selectOption('#nwMa', 'm2'); ok(await rot('Namen wählen') === 0, 'Name gewählt: Meldung verschwindet von selbst'); await b1.click('#dialog button[value="ok"]'); await b1.waitForTimeout(700); await H.fensterZu(b1);
  await b1.evaluate(() => { bEinstSetzen('design', 'dunkel'); }); await b1.waitForTimeout(500);
  const b2 = await seite('B2'); await b2.goto(srv.adresse); await b2.waitForSelector('.startbox');
  // B2 hat Bernd unabhängig gewählt, bevor es den gemeinsamen Ordner kannte
  await b2.evaluate(() => { ES.benutzer = [{ id: '0-klein', maId: 'gibtesnicht', vorname: 'Bernd', nachname: 'Muster', schrift: 'gross', bereiche: { x: 1 }, geaendert: 5 }]; ES.aktuell = '0-klein'; ES.aktuellVon = geraet(); lsSchreiben(ES_KEY, JSON.stringify(ES)); }); await b2.reload(); await b2.waitForSelector('.startbox'); await waehlt(b2, 'Gemeinsam'); await b2.click('[data-s="ordnerNeu"]'); await b2.waitForFunction(() => D && document.getElementById('start').hidden); await b2.waitForTimeout(1200);
  let e = await datei(b2); ok(e.benutzer.length === 1 && e.benutzer[0].id === '0-klein' && e.benutzer[0].maId === 'm2', 'Bernd steht nur einmal in der Datei, der Verweis auf den Mitarbeiter stimmt');
  ok(e.benutzer[0].design === 'dunkel' && !!e.benutzer[0].hinweisVerstanden && !!e.benutzer[0].bereiche, 'Neuere Einstellungen gelten, „Verstanden“ und Anordnung bleiben'); ok(!await b2.$('#dialog[open] #esVerstanden'), 'Willkommen kommt am zweiten PC nicht noch einmal');
  await neuLesen(b1); ok(await b1.evaluate(() => ES.benutzer.length === 1 && ES.aktuell === '0-klein' && benutzerName(benutzer()) === 'Bernd Muster'), 'Der andere PC übernimmt denselben Eintrag und bleibt angemeldet');
  // vorhandene Doppelte, auch von einer älteren Version geschrieben
  await b1.evaluate(async () => { const f = JSON.parse(JSON.stringify(ES)); f.benutzer.push({ id: 'zz1', maId: 'm1', vorname: 'Anna', nachname: 'Beispiel', geaendert: 1 }, { id: 'zz2', maId: 'weg', vorname: 'Anna', nachname: 'Beispiel', hinweisVerstanden: 'x', geaendert: 9 }, { id: 'aa3', maId: 'm2', vorname: 'Bernd', nachname: 'Muster', geaendert: 1 }); f.aktuell = 'zz2'; await dateiSchreiben(await unterordner('daten'), ES_DATEI, JSON.stringify(f)); }); await b1.evaluate(() => esSpeichern()); await b1.waitForTimeout(700);
  e = await datei(b1); ok(e.benutzer.map(x => x.maId + x.id).sort().join() === 'm1zz1,m20-klein' && !!e.benutzer.find(x => x.maId === 'm1').hinweisVerstanden, 'Vorhandene Doppelte räumt das nächste Speichern auf: ' + e.benutzer.map(x => x.id).join());
  await b1.evaluate(() => { location.hash = '#/menu'; benutzerWechselnDialog(); }); ok(await b1.locator('#nwMa optgroup[label="Hier schon angemeldet"] option').count() === 2, 'Auswahl „Hier schon angemeldet“ nennt jeden einmal'); await H.fensterZu(b1);
  // Mitarbeiter zusammenführen: der alte Benutzer kommt nicht aus der Datei zurück
  await b1.evaluate(() => { ES.benutzer.push({ id: 'berndt', maId: 'm3', vorname: 'Berndt', nachname: 'Muster', geaendert: 1 }); esSpeichern(); }); await b1.waitForTimeout(600); ok((await datei(b1)).benutzer.length === 3, 'Zwei verschiedene Mitarbeiter bleiben zwei Benutzer');
  await b1.evaluate(() => { maZusammenAusfuehren(finde('mitarbeiter', 'm3'), finde('mitarbeiter', 'm2'), {}); speichern(); }); await b1.waitForTimeout(900); await b1.evaluate(() => esSpeichern()); await b1.waitForTimeout(600); e = await datei(b1); ok(e.benutzer.length === 2 && !e.benutzer.some(x => x.maId === 'm3'), 'Nach „Mitarbeiter zusammenführen“ kommt der alte Benutzer nicht zurück');
  ok(await b1.evaluate(() => { const alt = D.mitarbeiter; D.mitarbeiter = alt.concat([{ id: 'n1', name: 'Max Doppel', aktiv: true }, { id: 'n2', name: 'Max Doppel', aktiv: true }]); const e = { benutzer: [{ id: '1', maId: 'n1' }, { id: '2', maId: 'n2' }], aktuell: '2' }; esEntdoppeln(e); D.mitarbeiter = alt; return e.benutzer.length === 2 && e.aktuell === '2'; }), 'Zwei Kollegen mit gleichem Namen in der Liste bleiben getrennt');

  // ---- 4. Hinweis bei gleichem Namen ----
  const raffen = p => p.evaluate(() => { Object.assign(MXApp._test.offenZeit, { schreiben: 300, frist: 2500 }); clearInterval(OFFEN.uhr); OFFEN.uhr = setInterval(umschau, 250); }), band = p => p.evaluate(() => { const b = document.querySelector('#offenBand b'); return b ? b.textContent.trim() : ''; });
  await b1.evaluate(() => { benutzerSetzen({ maId: 'm2' }); }); await b2.evaluate(() => { benutzerSetzen({ maId: 'm2' }); }); await raffen(b1); await raffen(b2); await b1.waitForTimeout(1200); const ICH = 'Unter deinem Namen ist noch ein anderer PC angemeldet';
  ok(await band(b1) === ICH && /zusammengeführt/.test(await b1.textContent('#offenBand span')), 'Gleicher Name an zwei PCs: ' + await band(b1)); await b1.click('#offenBandZu'); await b1.waitForTimeout(300); ok((await b1.getAttribute('#offenZeichen', 'title')).startsWith(ICH + '. '), 'Auch das Dreieck nennt den Grund'); await b1.click('#offenZeichen');
  const c = await pc('C', { maId: 'm1' }); await raffen(c); await b1.waitForTimeout(1200); ok(await band(b1) === 'Anna Beispiel hat diese Daten gerade auch geöffnet. ' + ICH, 'Dazu ein Kollege: ' + await band(b1)); ok(await band(c) === 'Bernd Muster hat diese Daten gerade auch geöffnet', 'Der Kollege sieht den Namen nur einmal');
  await c.evaluate(() => { benutzerSetzen({ ohne: true }); }); await b1.waitForTimeout(1500); ok(await band(b1) === 'Jemand an einem anderen PC hat diese Daten gerade auch geöffnet. ' + ICH, 'Ohne Namen bleibt „Jemand an einem anderen PC“');
  ok(await b1.evaluate(() => offenArbeitet({ id: 'andereId', maId: 'm2', vorname: 'Bernd', nachname: 'Muster' })), 'Vermerk mit anderer id: der Name zählt');

  // ---- 5. Tägliche Sicherung ausgeschaltet ----
  await b1.evaluate(() => { location.hash = '#/einstellungen/sicherung'; }); await b1.waitForSelector('[data-einst="sicherungAn"]'); ok(!await b1.$('#sichAus'), 'Tägliche Sicherung an: kein Hinweis'); await b1.uncheck('[data-einst="sicherungAn"]'); await b1.waitForTimeout(200); ok(await b1.isVisible('#sichAus.pruefen'), 'Ausgeschaltet: gelber Hinweis'); await b1.check('[data-einst="sicherungAn"]'); await b1.waitForTimeout(200); ok(!await b1.$('#sichAus'), 'Wieder an: Hinweis weg');

  ok(!fehler.length, 'Keine Programmfehler' + (fehler.length ? ': ' + fehler.join(' / ') : ''));
  await br.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(1); });
