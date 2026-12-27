// Hilfe im Programm (Texte, Suche, Fragezeichen, Hinweis im Hauptmenü) und Übungsordner mit allen sechs Aufgaben
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), H = require('./hilfe.js');
const { ok, ende } = H.zaehler();
const ORDNER = H.ausgabe('uebung');
(async () => {
  // ---- 1. Texte passen zum Programm ----
  const lade = n => { const window = {}; new Function('window', fs.readFileSync(path.join(H.APP, 'app/js', n), 'utf8'))(window); return window; };
  const T = lade('hilfetexte.js').MXCHECK_HILFE, B = lade('hilfebilder.js').MXCHECK_BILDER, eigene = ['hilfetexte.js', 'hilfebilder.js', 'changelog.js'];
  const quelle = fs.readdirSync(path.join(H.APP, 'app/js')).filter(f => !eigene.includes(f)).map(f => fs.readFileSync(path.join(H.APP, 'app/js', f), 'utf8')).join('\n') + fs.readFileSync(path.join(H.APP, 'MX Check starten.html'), 'utf8');
  const knoepfe = [...new Set([...JSON.stringify(T).matchAll(/\*\*(.+?)\*\*/g)].map(m => m[1].replace(/\\"/g, '"')))];
  const namen = ['Export von Bernd Muster.json', 'Grundschule Probstadt', 'Holzhandel Erfundingen', 'Kaufhaus Testlingen', 'Anna Beispiel', '123456789'];
  const zusammengesetzt = /^\+ (Inspektion|Wartung|Reparaturauftrag|Erweiterungsauftrag|Sonstiger Auftrag)$|^Prüfliste bearbeiten$/; // baut das Programm aus zwei Teilen
  const fehlt = knoepfe.filter(k => !namen.includes(k) && !zusammengesetzt.test(k) && !quelle.includes(k.replace(/&/g, '&amp;')) && !quelle.includes(k));
  ok(!fehlt.length, knoepfe.length + ' fett gedruckte Beschriftungen gibt es im Programm' + (fehlt.length ? ', es fehlen: ' + fehlt.join(' | ') : ''));
  const bilder = T.map(t => t.bild).filter(Boolean); ok(bilder.every(b => /^data:image\/webp/.test(B[b])) && Object.keys(B).length === bilder.length, bilder.length + ' Bilder vorhanden, keins übrig');
  ok(new Set(T.map(t => t.id)).size === T.length && T.filter(t => t.kurz).length === 5, T.length + ' Themen, 5 davon auf dem Spickzettel');

  const srv = await H.server(), browser = await H.browserStarten(), ctx = await H.kontext(browser), p = await ctx.newPage(), fehler = [];
  p.on('pageerror', e => fehler.push(e.message));
  await H.starten(p, srv, H.lies('testdaten.json'));

  // ---- 2. Hinweis im Hauptmenü ----
  ok(await p.isVisible('#hilfeHinweis'), 'Hauptmenü: Hinweis auf Hilfe und Übungsordner'); await p.click('#hilfeHinweis [data-v="spaeter"]'); ok(!await p.isVisible('#hilfeHinweis'), '„Später“ blendet ihn aus');
  await p.evaluate(() => jetztSpeichern()); await p.goto(srv.adresse); await H.lokalKlick(p); await p.waitForFunction(() => window.MXApp && MXApp.daten); await p.waitForTimeout(400); await H.fensterZu(p);
  ok(await p.isVisible('#hilfeHinweis'), 'beim nächsten Programmstart ist er wieder da'); await p.click('#hilfeHinweis [data-v="oeffnen"]');
  ok(await p.isVisible('#hilfeDialog') && await p.textContent('.hrechts h2') === 'Hauptmenü und Suche', '„Hilfe öffnen“ öffnet die Hilfe'); await p.click('[data-a="hilfeZu"]');
  await p.evaluate(() => { hilfeHinweisZu = false; neuZeichnen(); }); await p.click('#hilfeHinweis [data-v="nie"]'); await p.evaluate(() => { hilfeHinweisZu = false; neuZeichnen(); }); ok(!await p.isVisible('#hilfeHinweis'), '„Nicht mehr anzeigen“ gilt dauerhaft');

  // ---- 3. Fenster, Suche, passendes Thema ----
  for (const [seite, titel] of [['#/daten', 'Daten mit Kollegen austauschen'], ['#/einstellungen/sicherung', 'Sicherungen und Wiederherstellen'], ['#/einstellungen/papierkorb', 'Löschen und Papierkorb'], ['#/auftraege', 'Reparatur und Erweiterung']]) {
    await p.evaluate(s => { location.hash = s; }, seite); await p.waitForTimeout(150); await p.click('#hilfeKnopf'); const t = await p.textContent('.hrechts h2'); ok(t === titel, 'Hilfe auf ' + seite + ' zeigt „' + t + '“'); await p.keyboard.press('Escape'); }
  await p.click('#hilfeKnopf'); await p.waitForFunction(() => { const i = document.querySelector('.hbild img'); return i && i.naturalWidth > 300; }); ok(true, 'Bild zum Thema wird geladen');
  await p.fill('#hilfeSuche', 'stick abgezogen'); ok(await p.textContent('.hrechts h2') === 'Wenn etwas nicht klappt' && await p.locator('.hlinks button').count() < 4, 'Suche „stick abgezogen“ findet die passende Antwort');
  const gut = T.find(t => (t.mehr || []).length); await p.fill('#hilfeSuche', ''); await p.click('.hlinks [data-id="' + gut.id + '"]'); ok(await p.evaluate(() => !document.querySelector('.hmehr').open), '„Gut zu wissen“ ist zuerst zugeklappt');
  ok(await p.evaluate(() => HILFE.filter(t => t.mehr && t.bild).every(t => { const d = document.createElement('div'); d.innerHTML = hilfeInhalt(t); return d.querySelector('.hmehr').compareDocumentPosition(d.querySelector('.hbild')) & 4 && d.lastElementChild.matches('.hbild'); })), '„Gut zu wissen“ steht überall vor dem Bild, das Bild ganz am Ende');
  const nurMehr = await p.evaluate(() => { for (const t of HILFE) for (const a of t.mehr || []) for (const w of a.toLowerCase().match(/[a-zäöüß]{7,}/g) || []) if (hilfeTrifft(t, w, true) && !HILFE.some(x => hilfeTrifft(x, w)) && HILFE.filter(x => hilfeTrifft(x, w, true)).length === 1) return [t.titel, w]; });
  await p.fill('#hilfeSuche', nurMehr[1]); ok(await p.textContent('.hrechts h2') === nurMehr[0] && await p.evaluate(() => document.querySelector('.hmehr').open), 'Suche „' + nurMehr[1] + '“: Treffer in „Gut zu wissen“ klappt den Teil auf');
  await p.fill('#hilfeSuche', 'xyzzy'); ok(/noch nichts/.test(await p.textContent('.hlinks')), 'Suche ohne Treffer sagt Bescheid'); await p.fill('#hilfeSuche', '');
  for (const t of T) { await p.click('.hlinks [data-id="' + t.id + '"]'); if (await p.textContent('.hrechts h2') !== t.titel || /\*\*|__|undefined/.test(await p.textContent('.hrechts'))) ok(false, 'Thema ' + t.id + ' wird nicht sauber angezeigt'); }
  ok(await p.getAttribute('.hfuss a', 'href') === 'https://github.com/SaschOr/mx-check/releases/' + await p.evaluate(() => istVorab(VERSION) ? 'download/v' + VERSION : 'latest/download') + '/MX-Check_Anleitung.pdf', 'Alle Themen lassen sich öffnen, PDF-Link passt zur Version');
  for (const breite of [1400, 933]) { await p.setViewportSize({ width: breite, height: 640 }); await p.waitForTimeout(400); const b = await p.evaluate(() => { const r = document.getElementById('hilfeDialog').getBoundingClientRect(), h = document.querySelector('header'); return [r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, h.scrollWidth <= h.clientWidth + 1]; }); ok(b[0] && b[1], breite + ' px: Hilfe passt ins Fenster, Kopfzeile läuft nicht über'); }
  await p.setViewportSize({ width: 1400, height: 900 }); await p.click('.hkopf [data-a="feedback"]'); await p.waitForSelector('#fbDialog[open]'); ok(/Hilfe „/.test(await p.textContent('#fbDialog')), 'Feedback aus der Hilfe nennt das Thema'); await H.fensterZu(p);

  // ---- 4. Fragezeichen ----
  await p.evaluate(() => { location.hash = '#/daten'; }); await p.waitForTimeout(150); await p.click('.frage[data-id="import"]'); ok(/führt zusammen/.test(await p.textContent('#tipp')), 'Kleines „?“ erklärt Importieren');
  await p.keyboard.press('Escape'); ok(!await p.$('#tipp'), 'Esc schließt den Tipp'); await p.click('.frage[data-id="import"]'); await p.click('#tipp [data-a="hilfe"]'); ok(await p.textContent('.hrechts h2') === 'Importieren oder Wiederherstellen?', '„Mehr dazu“ führt zum Thema'); await p.keyboard.press('Escape');
  await p.evaluate(() => { location.hash = '#/menu'; }); await p.click('[data-a="kundeNeuDialog"]');
  for (const zoom of [1, 1.3]) { await p.evaluate(z => { document.documentElement.style.zoom = z; document.documentElement.style.setProperty('--zoom', z); }, zoom); await p.click('#dialog .frage[data-id="report"]'); const l = await p.evaluate(() => { const t = document.getElementById('tipp').getBoundingClientRect(), f = document.querySelector('#dialog .frage').getBoundingClientRect(); return [t.left, t.top, t.right, t.bottom, f.left, f.top, innerWidth, innerHeight].map(Math.round); }); ok(l[0] >= 0 && l[1] >= 0 && l[2] <= l[6] && l[3] <= l[7] && Math.abs(l[0] - l[4]) < 60 && (Math.abs(l[1] - l[5]) < 60 || Math.abs(l[3] - l[5]) < 60), 'Tipp im Fenster steht neben dem „?“ (Zoom ' + zoom + '): ' + l.join()); await p.keyboard.press('Escape'); ok(await p.isVisible('#dialog') && !await p.$('#tipp'), 'Esc schließt nur den Tipp, nicht das Fenster'); }
  await H.fensterZu(p); await p.click('#hilfeKnopf'); ok(await p.evaluate(() => { const r = document.getElementById('hilfeDialog').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }), 'Hilfe passt auch bei sehr großer Schrift ins Fenster'); await p.keyboard.press('Escape');

  // ---- 5. Übungsordner bauen und öffnen ----
  const bau = spawnSync(process.execPath, [path.join(H.APP, 'uebung/bauen.js'), ORDNER], { encoding: 'utf8' }); ok(bau.status === 0 && fs.existsSync(path.join(ORDNER, 'MX-Check_Uebungsordner.zip')), 'Übungsordner gebaut: ' + (bau.stdout + bau.stderr).trim().split('\n').pop());
  const WURZEL = path.join(ORDNER, 'MX Check Uebung'), us = await H.server(WURZEL), uc = await H.kontext(browser), u = await uc.newPage(); u.on('pageerror', e => fehler.push('Übung: ' + e.message));
  await u.addInitScript(() => { window.MXCHECK_UEBUNG = true; }); await u.goto(us.adresse); await u.waitForSelector('#startFenster, .startbox');
  ok(/ÜBUNG/.test(await u.textContent('.startbox')) && !await u.$('[data-s="lokal"]'), 'Startfenster: ÜBUNG steht dabei, „Ohne Datendatei“ gibt es nicht');
  const texte = Object.fromEntries(['mxcheck-daten.json', 'uebung-grundstand.json', 'einstellungen.json'].map(f => [f, fs.readFileSync(path.join(WURZEL, 'daten', f), 'utf8')]));
  await u.waitForFunction(() => window.MXApp); await u.click('.startbox .frage[data-id="start"]'); ok(/MX Check Uebung/.test(await u.textContent('#tipp')), 'Startfenster: „?“ neben „Programmordner wählen …“'); await u.click('#tipp [data-a="hilfe"]');
  ok(await u.isVisible('#hilfeDialog') && !await u.isVisible('.hkopf [data-a="feedback"]') && !await u.evaluate(() => !!D), 'Hilfe geht schon im Startfenster, ohne Feedback-Knopf'); await u.click('[data-a="hilfeZu"]');
  await u.evaluate(async texte => {
    const g = await (await navigator.storage.getDirectory()).getDirectoryHandle('Uebung', { create: true }), dd = await g.getDirectoryHandle('daten', { create: true }); await dateiSchreiben(g, 'MX Check starten.html', 'x'); for (const f in texte) await dateiSchreiben(dd, f, texte[f]);
    const fremd = await (await navigator.storage.getDirectory()).getDirectoryHandle('Echt', { create: true }); await dateiSchreiben(fremd, 'MX Check starten.html', 'x'); window.__g = g; window.__f = fremd; }, texte);
  await u.evaluate(() => ordnerOeffnen(__f)); ok(await u.evaluate(() => !ordnerHandle && !D) && /nicht der Übungsordner/.test(await u.textContent('body')), 'Falscher Ordner wird abgelehnt');
  await u.evaluate(() => ordnerOeffnen(__g)); await u.waitForSelector('#uebungBand'); await u.waitForTimeout(500);
  ok(await u.evaluate(() => istUebung() && benutzerMa(benutzer()).name === 'Anna Beispiel') && !await u.$('dialog[open]'), 'Übungsordner offen: blaues Band, Anna Beispiel schon gewählt, kein Fenster im Weg');
  ok(!await u.$('#hilfeHinweis') && !await u.$('#exportBand') && !await u.$('#lokalBand') && await u.isVisible('.uebmarke'), 'Keine störenden Hinweise, „ÜBUNG“ steht im Kopf');
  await u.click('#uebungBand [data-a="hilfe"]'); ok(await u.locator('.aufgabe').count() === 6, 'Band öffnet die sechs Aufgaben'); await u.screenshot({ path: path.join(ORDNER, 'aufgaben.png') }); await u.keyboard.press('Escape');

  // Aufgabenleiste: rechts, einklappbar, bleibt nach dem Neuladen so, in schmalen Fenstern unten
  const lage = () => u.evaluate(() => { const r = document.getElementById('uebLeiste').getBoundingClientRect(), m = document.getElementById('main').getBoundingClientRect(); return { rechts: r.right >= innerWidth - 1 && r.top <= 0, unten: r.left <= 0 && r.bottom >= innerHeight - 1, breit: r.width, frei: m.right <= r.left + 1 }; });
  await u.setViewportSize({ width: 1500, height: 900 }); await u.waitForTimeout(200); let l = await lage(); ok(l.rechts && l.frei && l.breit === 300, 'Leiste steht rechts und verdeckt nichts');
  await u.click('[data-a="uebKlappen"]'); l = await lage(); ok(l.breit < 60 && l.frei, 'Leiste lässt sich einklappen');
  await u.evaluate(() => jetztSpeichern()); await u.reload(); await u.waitForFunction(() => window.MXApp); await u.evaluate(async () => { window.__g = await (await navigator.storage.getDirectory()).getDirectoryHandle('Uebung'); await ordnerOeffnen(__g); }); await u.waitForSelector('#uebLeiste'); await u.waitForTimeout(400); l = await lage(); ok(l.breit < 60, 'und bleibt nach F5 eingeklappt'); await u.click('[data-a="uebKlappen"]');
  await u.setViewportSize({ width: 1000, height: 800 }); await u.waitForTimeout(300); l = await lage(); ok(l.unten, 'schmales Fenster: Leiste unten'); await u.setViewportSize({ width: 1500, height: 900 }); await u.waitForTimeout(300);
  await u.emulateMedia({ media: 'print' }); ok(!await u.isVisible('#uebLeiste'), 'Leiste wird nicht mitgedruckt'); await u.emulateMedia({ media: 'screen' });
  const pruefe = async (nr, gut, text, was) => { await u.click('#uebLeiste [data-a="uebGehe"][data-i="' + (nr - 1) + '"]'); await u.click('[data-a="uebPruefen"]'); await u.waitForSelector('#uebLeiste [role="status"] .hinweisbox'); const m = await u.textContent('#uebLeiste [role="status"]'); ok(text.test(m) && await u.locator('#uebLeiste [data-i="' + (nr - 1) + '"].fertig').count() === (gut ? 1 : 0), 'Überprüfen ' + nr + (was ? ' (' + was + ')' : '') + ': ' + m.trim()); };
  const wie = ['Prüfung anlegen und durchführen', 'Stunden eintragen', 'Melder abhaken und „n.m.“', 'Prüflisten exportieren', 'Daten mit Kollegen austauschen', 'Sicherungen und Wiederherstellen'];
  for (let i = 0; i < 6; i++) { await u.click('#uebLeiste [data-a="uebGehe"][data-i="' + i + '"]'); await u.click('#uebLeiste [data-a="hilfe"]'); const t = await u.textContent('.hrechts h2'); ok(t === wie[i], 'Aufgabe ' + (i + 1) + ': „Zeig mir, wie“ öffnet „' + t + '“'); await u.keyboard.press('Escape'); }

  // ---- 6. Die Aufgaben so durchspielen, wie sie in der Hilfe stehen ----
  const oeffne = async name => { await u.evaluate(() => { location.hash = '#/menu'; }); await u.waitForTimeout(150); await u.click('.kundenkarte:has-text("' + name + '")'); await u.waitForTimeout(200); };
  const anlegen = async () => { await u.click('#dialog[open] button[value="ok"]'); await u.waitForTimeout(250); }, q = await u.evaluate(() => Math.floor(new Date().getMonth() / 3) + 1), kundeSeite = async n => { await oeffne(n); return u.textContent('.quartale .qkarte:nth-child(' + q + ')'); };
  // 1 Prüfung anlegen und abhaken
  await pruefe(1, false, /noch keine Inspektion/); await pruefe(2, false, /fehlt noch/);
  await oeffne('Grundschule Probstadt'); await u.click('[data-a="pruefungNeu"][data-art="Inspektion"][data-q="' + q + '"]'); await anlegen(); await pruefe(1, false, /Auftrag 123456789 fehlt noch/, 'Auftrag fehlt'); ok(await u.locator('.ktabs .tab.aktiv[data-tab="stunden"]').count() === 1, 'Neue Prüfung beginnt bei „Planung und Stunden“'); await u.click('.ktabs [data-tab="listen"]'); await u.click('[data-a="auftragFuerZentrale"]'); await u.fill('#dANr', '123456789'); ok(!(await u.textContent('#dANrHinweis')).trim(), 'Auftrag 123456789 ist noch frei'); await anlegen();
  const pid = await u.evaluate(() => alle('auftraege').find(a => a.auftragsnummer === '123456789').pruefungId), hin = async h => { await u.evaluate(h => { location.hash = h; }, h); await u.waitForTimeout(200); };
  await hin('#/pruefung/' + pid); await u.click('[data-a="prueflisteOeffnen"]'); await u.waitForSelector('table.pruef'); await u.check('[data-filterchk^="po"]'); // „nur Gruppen ohne geprüften Melder“
  await pruefe(1, false, /Noch keine Gruppe/, 'Haken fehlen');
  for (let i = 0; i < 3; i++) { await u.locator('td.akt button.haken:not(.an):not(.nm)').first().click(); await u.waitForTimeout(150); }
  let karte = await kundeSeite('Grundschule Probstadt'); ok(/3 \/ 4 Gruppen geprüft/.test(karte), 'Aufgabe 1: ' + karte.replace(/\s+/g, ' ')); await pruefe(1, true, /Geschafft/);
  await pruefe(2, false, /noch nicht dabei/, 'Anna fehlt im Stundenblatt');
  // 2 Stunden buchen
  await hin('#/stunden/' + pid); await u.selectOption('[data-stdma]', { label: 'Anna Beispiel' }); await u.waitForTimeout(250);
  if (await u.evaluate(() => new Date().getDay() % 6 === 0)) await u.check('[data-filterchk="stdWE"]'); // am Wochenende
  const tag = await u.evaluate(() => heute()), zelle = f => 'table.stdblatt tr[data-auf]:first-child .sv[data-d="' + tag + '"][data-f="' + f + '"]'; ok(!!await u.$(zelle('von')), 'Aufgabe 2: heutiger Tag steht im Stundenblatt');
  if (await u.$(zelle('von'))) { await u.fill(zelle('von'), '7'); await u.press(zelle('von'), 'Tab'); await u.fill(zelle('bis'), '9'); await u.press(zelle('bis'), 'Tab'); await pruefe(2, false, /1,5 Stunden.*Pause/, 'Pause steht auf 30'); await u.selectOption(zelle('pause'), '0'); await u.waitForTimeout(200); }
  await pruefe(2, true, /Geschafft/);
  await hin('#/pruefung/' + pid); await u.click('[data-a="prueflisteOeffnen"]'); await u.waitForSelector('table.pruef'); ok(/Geprüft durch\s*Beispiel/.test(await u.textContent('#main')) && await u.evaluate(() => ist(alle('auftraege').find(a => a.auftragsnummer === '123456789'))) === 2, 'Aufgabe 2: 2 Stunden gebucht, „Geprüft durch Beispiel“');
  // 3 Melder nicht prüfbar
  await pruefe(3, false, /noch kein weiterer Melder/);
  await kundeSeite('Holzhandel Erfundingen'); await u.click('.quartale .qkarte:nth-child(' + q + ')'); await u.click('[data-a="prueflisteOeffnen"]'); await u.waitForSelector('.nmknopf'); const nmVorher = await u.locator('td.akt .haken.nm').count();
  await u.locator('.nmknopf').first().click({ force: true }); await u.fill('#nmGrund', 'Raum verschlossen'); await anlegen(); await u.waitForTimeout(200); ok(await u.locator('td.akt .haken.nm').count() === nmVorher + 1 && await u.locator('td.akt .haken.nm[title*="Raum verschlossen"]').count() === 1, 'Aufgabe 3: „n.m.“ mit Grund beim Darüberfahren');
  ok(await u.locator('.liste.pruef .nmtext:has-text("Q nicht prüfbar: Raum verschlossen")').count() === 1, 'Der Grund steht grau unter der Bemerkung'); await pruefe(3, true, /Geschafft/); await pruefe(4, false, /noch nichts exportiert/);
  // 4 Prüfliste exportieren
  await kundeSeite('Kaufhaus Testlingen'); await u.click('.quartale .qkarte:nth-child(' + q + ')'); await u.evaluate(async () => { const z = await (await navigator.storage.getDirectory()).getDirectoryHandle('ziel', { create: true }); showDirectoryPicker = async () => z; window.__z = z; }); await u.click('[data-a="prueflisteOeffnen"]'); await u.waitForSelector('table.pruef'); await u.click('[data-a="exportPLxlsx"]'); await u.waitForTimeout(500); await pruefe(4, false, /nur eine einzelne Prüfliste/, 'nur „Excel“'); await u.goBack(); await u.click('.ktabs [data-tab="abschluss"]'); await u.waitForSelector('[data-a="exportOrdner"]'); await u.click('[data-a="exportOrdner"]'); await u.waitForSelector('.toast:has-text("gespeichert unter")', { timeout: 20000 });
  const dateien = await u.evaluate(async () => { const l = [], geh = async d => { for await (const [n, x] of d.entries()) if (x.kind === 'directory') await geh(x); else l.push(n); }; await geh(__z); return l.sort(); }); ok(dateien.length === 4 && ['Akku-Blatt', 'EZ1'].every((n, i) => dateien[2 * i].indexOf(n) === 0 && /\.pdf$/.test(dateien[2 * i]) && /\.xlsx$/.test(dateien[2 * i + 1])), 'Aufgabe 4: ' + dateien.join(', ')); await pruefe(4, true, /öffne das PDF/); await pruefe(5, false, /noch nicht exportiert/);

  // ---- 7. Übungsdaten und echte Daten mischen sich nicht ----
  const echt = H.lies('testdaten.json'), ueb = texte['mxcheck-daten.json'], abgelehnt = async (seite, text, art) => { const n = await seite.evaluate(() => alle('kunden').length); await seite.evaluate(([t, a]) => { if (a === 'import') datenImportieren(JSON.parse(t)); else sichWiederherstellenDialog(t, 'Test'); }, [text, art]); await seite.waitForTimeout(200); const da = /Nicht übernommen/.test(await seite.textContent('#dialog')); await H.fensterZu(seite); return da && n === await seite.evaluate(() => alle('kunden').length); };
  ok(await abgelehnt(u, echt, 'wieder') && await abgelehnt(p, ueb, 'wieder'), 'Wiederherstellen: echte Daten nicht in die Übung, Übungsdaten nicht ins echte Programm');

  await u.evaluate(() => { location.hash = '#/daten'; }); await u.waitForTimeout(150); await u.setInputFiles('[data-datenimport]', H.datei('testdaten.json')); await u.waitForTimeout(300); ok(/Nicht übernommen/.test(await u.textContent('#dialog[open]')), 'Importieren: echte Daten nicht in die Übung'); await H.fensterZu(u);
  await p.evaluate(() => { location.hash = '#/daten'; }); await p.waitForTimeout(150); await p.setInputFiles('[data-datenimport]', path.join(WURZEL, 'daten/mxcheck-daten.json')); await p.waitForTimeout(300); ok(/Nicht übernommen/.test(await p.textContent('#dialog[open]')), 'Importieren: Übungsdaten nicht ins echte Programm'); await H.fensterZu(p);

  // 5 Daten mit Kollegen austauschen: Export allein reicht nicht, fehlt Bernds Datei, sagt „Überprüfen“ es
  const BERND = 'Export von Bernd Muster.json', berndText = fs.readFileSync(path.join(WURZEL, BERND), 'utf8'), kunden = () => u.evaluate(() => alle('kunden').map(k => k.name));
  ok(!(await kunden()).includes('Brauerei Musterbach') && JSON.parse(berndText).meta.uebung === true, 'Aufgabe 5: Bernds Kunde fehlt am Anfang, seine Datei ist als Übung gekennzeichnet');
  await u.evaluate(() => { delete window.showSaveFilePicker; location.hash = '#/daten'; }); await u.waitForTimeout(150); const [dl] = await Promise.all([u.waitForEvent('download'), u.click('[data-a="datenExport"]')]); ok(/^mxcheck-uebung-export_/.test(dl.suggestedFilename()), 'Eigene Daten exportiert: ' + dl.suggestedFilename());
  await pruefe(5, false, /fehlt in deinem Übungsordner.*neu herunter/, 'alter Übungsordner ohne Bernds Datei'); await u.evaluate(([n, t]) => dateiSchreiben(ordnerHandle, n, t), [BERND, berndText]); await pruefe(5, false, /noch nicht importiert/, 'Import fehlt');
  await u.setInputFiles('[data-datenimport]', path.join(WURZEL, BERND)); await u.waitForFunction(() => alle('kunden').some(k => k.name === 'Brauerei Musterbach')); await u.waitForTimeout(300); await H.fensterZu(u);
  ok(await u.evaluate(() => alle('auftraege').some(a => a.auftragsnummer === '123456789')), 'Aufgabe 5: eigene Einträge sind nach dem Import noch da'); await pruefe(5, true, /Geschafft.*Brauerei Musterbach/);
  // 6 Sicherung wiederherstellen: der Papierkorb zählt nicht
  const sichern = async () => { await hin('#/einstellungen/sicherung'); await u.click('[data-a="jetztSichern"]'); await u.waitForSelector('.toast:has-text("Gesichert: daten/sicherungen/manuell")'); };
  const loeschen = async () => { await oeffne('Kaufhaus Testlingen'); await u.evaluate(() => { history.replaceState(null, '', location.hash.split('/').slice(0, 3).join('/') + '/daten'); route(); document.querySelector('details.verwalten').open = true; }); await u.locator('[data-a="kundeLoeschen"]').click(); await u.fill('#dLoeschWort', 'Löschen'); await u.click('#dialog[open] .btn.loeschen'); await u.waitForFunction(() => !alle('kunden').some(k => k.name === 'Kaufhaus Testlingen')); };
  await pruefe(6, false, /noch keine eigene Sicherung/); await sichern(); await pruefe(6, false, /Lösche jetzt das Kaufhaus/, 'noch nicht gelöscht'); await loeschen(); await pruefe(6, false, /Stelle jetzt/, 'gelöscht');
  await hin('#/einstellungen/papierkorb'); await u.click('[data-a="wiederherstellen"][data-k="kunden"]'); await u.waitForFunction(() => alle('kunden').some(k => k.name === 'Kaufhaus Testlingen')); await pruefe(6, false, /aus dem Papierkorb/, 'Papierkorb zählt nicht');
  await loeschen(); await hin('#/einstellungen/sicherung'); await u.waitForSelector('[data-pfad^="manuell/"]'); await u.locator('[data-pfad^="manuell/"]').first().click(); await anlegen(); await u.waitForSelector('.toast:has-text("Sicherung wiederhergestellt")'); await u.waitForTimeout(300);
  ok((await kunden()).includes('Kaufhaus Testlingen'), 'Aufgabe 6: Kaufhaus ist aus der Sicherung zurück'); await pruefe(6, true, /aus deiner Sicherung/); await u.click('[data-a="uebWeiter"]');
  ok(await u.locator('#uebLeiste .anr.fertig').count() === 6 && /Alle Aufgaben geschafft/.test(await u.textContent('#uebLeiste')), 'Alle sechs Aufgaben geschafft'); await u.screenshot({ path: path.join(ORDNER, 'geschafft.png') });
  ok(await u.evaluate(() => { const alt = localStorage.getItem(UEB_KEY); localStorage.setItem(UEB_KEY, JSON.stringify({ i: 5, ok: { 0: true, 4: true }, zurueck: true })); const s = uebStand(); localStorage.setItem(UEB_KEY, alt); return s.i === 4 && s.ok[0] && !s.ok[4] && !s.zurueck; }), 'Alter Haken „Zurückspringen“ gilt nicht für die neue Aufgabe 5');
  // Zurücksetzen
  await u.click('[data-a="uebungZurueck"]'); await u.screenshot({ path: path.join(ORDNER, 'zurueck.png') }); await anlegen(); await u.waitForSelector('.toast:has-text("auf Anfang")'); karte = await kundeSeite('Grundschule Probstadt'); ok(/noch nicht angelegt/.test(karte) && await u.evaluate(() => istUebung() && !alle('auftraege').some(a => a.auftragsnummer === '123456789')), 'Zurücksetzen: alles wieder auf Anfang');
  ok(await u.evaluate(async () => { const t = await (await fileHandle.getFile()).text(); return uebungsText(t) && !t.includes('123456789'); }), 'Der Anfangsstand steht auch in der Datendatei');
  ok(!fehler.length, 'keine Fehler im Browser' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
  await browser.close(); srv.close(); us.close(); ende();
})().catch(e => { console.error(e); process.exit(1); });
