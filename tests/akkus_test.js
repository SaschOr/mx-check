// Akkus, Meldertausch, Fälligkeiten, Bestellliste, Meldertypen, Infocenter (1.9.0). Bedient wird über die echten Knöpfe,
// danach Abgleich zweier PCs, Einfrieren, Zusammenführen und der Weg über eine Datendatei aus 1.8.1.
const fs = require('fs'), path = require('path');
const H = require('./hilfe.js'); const OUT = H.ausgabe('akkus');
const ExcelJS = require(path.join(H.APP, 'app/lib/exceljs.min.js'));
const { ok, ende } = H.zaehler();
const JETZT = '2026-12-16T09:00:00+01:00';
(async () => {
  const srv = await H.server(), br = await H.browserStarten(), ctx = await H.kontext(br), page = await ctx.newPage(), fehler = [];
  page.on('pageerror', e => fehler.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 4).join(' '))); page.on('dialog', d => d.accept());  page.setDefaultTimeout(15000);
  await page.clock.setFixedTime(new Date(JETZT)); await H.starten(page, srv, H.lies('testdaten.json'));
  const X = await page.evaluate(() => {
    const p = alle('pruefungen').find(p => p.status !== 'abgeschlossen' && zentralenVon(p.kundeId).length > 2), zs = zentralenVon(p.kundeId), haeufig = z => { const n = {}; z.melder.forEach(r => { if (r.art === 'loop' && !typInfo(r.typ).hand) n[r.typ] = (n[r.typ] || 0) + 1; }); return Object.keys(n).find(t => n[t] >= 4); }, z = zs.find(haeufig);
    p.beginn = '2026-12-14'; p.ende = '2027-01-08'; alle('anlagen').forEach(z => z.melder.forEach(r => { r.einbau = ''; })); speichern();
    return { p: p.id, k: p.kundeId, name: kundeName(p.kundeId), z: z.id, typ: haeufig(z), z2: zs.find(y => y !== z).id, hatVers: alle('anlagen').some(a => a.versorgungen) };
  });
  const geh = async h => { await page.evaluate(h => { location.hash = '#/menu'; return new Promise(r => setTimeout(() => { location.hash = h; r(); }, 60)); }, h); await page.waitForFunction(h => location.hash === h && letzteAnsicht === h, h); await page.waitForTimeout(80); };
  const text = s => page.$eval(s, e => e.innerText.replace(/\s+/g, ' ')), toastText = () => page.evaluate(() => MELDUNGEN.length ? MELDUNGEN[MELDUNGEN.length - 1].text : '');
  const vers = (z, n) => page.evaluate(([z, n]) => versorgungen(finde('anlagen', z)).find(v => v.name === n), [z, n]);
  const zeile = n => 'tr:has(td b:text-is("' + n + '"))';
  const dlgKnopf = async t => { await page.click('#dialog button:text-is("' + t + '")'); await page.waitForTimeout(80); };

  // ---- 1. Rechnen ----
  const r = await page.evaluate(() => ({ a: brueckeStd(45, 750, 940).toFixed(2), zahl: ['7,2', '7.2', '26 Ah', '750 mA', 'x', '', '-3', '1,2,3'].map(zahlLesen), frist: ['11/2022', '12/2022', '01/2023', '12/2023', '01/2024'].map(e => { const f = fristInfo(e, 48); return f.text + f.status; }) }));
  ok(r.a === '59.37', '45 Ah, 750 mA, 940 mA: ' + r.a + ' h wie im Protokoll');
  ok(JSON.stringify(r.zahl) === JSON.stringify([7.2, 7.2, 26, 750, null, '', null, null]), 'Zahlen lesen: ' + JSON.stringify(r.zahl));
  ok(r.frist.join() === '11/2026ueber,12/2026ueber,01/2027bald,12/2027bald,01/2028', 'Akkus nach 4 Jahren: ' + r.frist.join(', '));

  // ---- 2. Zentrale: Versorgungen ----
  ok(!X.hatVers, 'Daten aus 1.8.1 kennen keine Versorgungen'); await geh('#/zentrale/' + X.z);
  ok(await page.evaluate(id => !finde('anlagen', id).versorgungen, X.z), 'Ansehen allein ändert die Daten nicht');
  ok(/noch nicht gemessen/.test(await text(zeile('Zentrale'))), 'Ohne Ströme: „noch nicht gemessen“, keine Warnung');
  await page.click(zeile('Zentrale') + ' >> [data-a="versBearbeiten"]');
  await page.fill('#vsAh', 'viel'); await page.click('#dialog .btn.primaer'); await page.waitForTimeout(80); ok(await page.$('#dialog[open]') && !(await vers(X.z, 'Zentrale')).ah, 'Kapazität ohne Zahl: Fenster bleibt offen');
  await page.fill('#vsAh', '45'); await page.fill('#vsEinbau', '13/2023'); await page.click('#dialog .btn.primaer'); await page.waitForTimeout(80); ok(!!(await page.$('#dialog[open]')), 'Herstellungsdatum 13/2023 wird abgelehnt');
  await page.fill('#vsEinbau', '1/2023'); ok(await page.inputValue('#vsBis') === '01/2027', '„Tausch bis“ rechnet beim Tippen mit');
  await page.fill('#vsNetz', 'Testnetzteil 5 A'); await page.fill('#vsArt', '900-45'); await dlgKnopf('Speichern');
  let v = await vers(X.z, 'Zentrale'); ok(v.ah === 45 && v.einbau === '01/2023' && v.netzteil === 'Testnetzteil 5 A' && v.soll === 30, 'Zentrale gespeichert, Soll 30 h voreingestellt');
  await page.click('[data-a="versNeu"]'); ok(await page.inputValue('#vsName') === 'USV 1' && await page.$eval('#vsNetzListe', e => [...e.children].some(o => o.value === 'Testnetzteil 5 A')), 'USV 1 vorbelegt, Netzteil wird vorgeschlagen');
  await page.fill('#vsAh', '45'); ok(await page.inputValue('#vsArt') === '900-45', 'Art.-Nr. gilt für dieselbe Kapazität');
  await page.fill('#vsAh', '7,2'); ok(await page.inputValue('#vsArt') === '', 'andere Kapazität, andere Art.-Nr.'); await page.fill('#vsBest', 'Alarmmittel Nord'); await page.fill('#vsStg', '136/1'); await page.fill('#vsEinbau', '11/2022'); await page.selectOption('#vsSoll', '72'); await dlgKnopf('Anlegen');
  await page.click('[data-a="versNeu"]'); ok(await page.inputValue('#vsName') === 'USV 2', 'nächste heißt USV 2'); await page.fill('#vsAh', '18'); await dlgKnopf('Anlegen');
  v = await vers(X.z, 'USV 1'); ok(v.ah === 7.2 && v.stoergruppe === '136/1' && v.soll === 72, 'USV 1: 7,2 Ah, Störgruppe mit Meldpunkt, Soll 72 h');

  // ---- 3. Prüfung: Messwerte ----
  await geh('#/pruefung/' + X.p + '/akkus'); const feld = (n, f) => '[data-mess="' + X.p + ':' + X.z + ':' + n + ':' + f + '"]', u1 = v.id;
  const eintragen = async (s, w) => { await page.fill(s, w); await page.press(s, 'Tab'); await page.waitForTimeout(80); };
  await eintragen(feld('zentrale', 'ir'), '750'); const nachTab = await page.evaluate(() => document.activeElement.dataset.mess || ''); ok(/:zentrale:ia$/.test(nachTab), 'Mit Tab weiter zum Alarmstrom: ' + nachTab);
  await eintragen(feld('zentrale', 'ia'), '940'); ok(/59,37 h/.test(await text('[data-bereich="pruefung:akkus"]')), 'Überbrückung 59,37 h steht daneben'); ok(/^1\/\d+$/.test(await text('.ktabs [data-tab="akkus"] .anz')) && /^1 von/.test(await text('[data-bereich="pruefung:akkus"] h3 small')), 'Zahl am Tab zählt gleich mit: ' + await text('.ktabs [data-tab="akkus"] .anz'));
  await eintragen(feld(u1, 'ir'), 'abc'); ok(await page.$eval(feld(u1, 'ir'), e => e.classList.contains('fehlerfeld')), 'Kein Zahlenwert: Feld rot, nichts gespeichert');
  await eintragen(feld(u1, 'ir'), '310'); await eintragen(feld(u1, 'ia'), '900'); ok(/21,77 h reicht nicht, Soll 72 h/.test(await text('[data-bereich="pruefung:akkus"]')), 'USV 1 mit 7,2 Ah: reicht nicht für 72 h');
  // nächste Prüfung: leer übernimmt den letzten Wert
  const p2 = await page.evaluate(X => { const p = Object.assign(kopie(finde('pruefungen', X.p)), { id: 'P-NEU', jahr: 2027, quartal: 1, beginn: '2027-01-11', ende: '2027-01-12', geaendert: Date.now() }); D.pruefungen.push(p); return p.id; }, X);
  await page.clock.setFixedTime(new Date('2027-01-12T09:00:00+01:00')); await geh('#/pruefung/' + p2 + '/akkus');
  const f2 = '[data-mess="' + p2 + ':' + X.z + ':zentrale:'; ok(await page.inputValue(f2 + 'ir"]') === '' && await page.getAttribute(f2 + 'ir"]', 'placeholder') === '750', 'Nächste Prüfung: Feld leer, letzter Wert grau');
  await eintragen(f2 + 'ir"]', '800'); let b = await page.evaluate(z => { const v = versorgungen(finde('anlagen', z))[0]; return [versWert(v, 'ir').wert, versWert(v, 'ia').wert, v.messungen.length]; }, X.z); ok(b.join() === '800,940,2', 'Nur Ruhestrom neu, Alarmstrom vom letzten Mal: ' + b);
  await eintragen(f2 + 'ir"]', ''); b = await page.evaluate(z => versWert(versorgungen(finde('anlagen', z))[0], 'ir').wert, X.z); ok(b === 750, 'Feld wieder geleert: letzter Wert gilt');
  await page.evaluate(() => { D.pruefungen = D.pruefungen.filter(p => p.id !== 'P-NEU'); }); await page.clock.setFixedTime(new Date(JETZT));

  // ---- 3b. Ströme im Fenster der Versorgung ----
  const auf = async n => { await page.click(zeile(n) + ' >> [data-a="versBearbeiten"]'); }, werte = n => page.evaluate(([z, n]) => { const v = versorgungen(finde('anlagen', z)).find(v => v.name === n), w = f => (versWert(v, f) || {}).wert; return [w('ir'), w('ia'), v.messungen.filter(m => !messungLeer(m)).length].join(); }, [X.z, n]);
  await geh('#/zentrale/' + X.z); await auf('USV 2'); ok(await page.inputValue('#vsAm') === '2026-12-16' && /noch nicht gemessen/.test(await text('#vsMess')), 'Fenster: Datum heute vorbelegt'); await dlgKnopf('Speichern'); ok(await werte('USV 2') === ',,0', 'Leere Felder: keine Messung angelegt');
  await auf('USV 2'); await page.fill('#vsIr', 'viel'); await page.click('#dialog .btn.primaer'); await page.waitForTimeout(80); ok(!!(await page.$('#dialog[open]')), 'Strom ohne Zahl wird abgelehnt'); await page.fill('#vsIr', '200'); await page.fill('#vsIa', '400'); await page.evaluate(() => $('#vsAm').removeAttribute('max')); await page.fill('#vsAm', '2026-12-17'); await page.click('#dialog .btn.primaer'); await page.waitForTimeout(80); ok(!!(await page.$('#dialog[open]')), 'Messdatum in der Zukunft wird abgelehnt');
  await page.fill('#vsAm', '2026-03-10'); await dlgKnopf('Speichern'); ok(await werte('USV 2') === '200,400,1' && /89,00 h/.test(await text(zeile('USV 2'))) && /10\.03\.2026/.test(await text(zeile('USV 2'))), 'Altes Protokoll nachgetragen: 200/400 mA vom 10.03., Überbrückung 89 h');
  await auf('USV 2'); ok(await page.getAttribute('#vsIr', 'placeholder') === '200' && await page.inputValue('#vsIr') === '', 'letzter Wert steht grau'); await page.fill('#vsAm', '2026-03-10'); await page.fill('#vsIr', '220'); await dlgKnopf('Speichern'); ok(await werte('USV 2') === '220,400,1', 'Gleiches Datum: Tippfehler berichtigt, kein zweiter Eintrag');
  await auf('USV 2'); await page.fill('#vsIr', '999'); await page.fill('#vsAm', '2025-01-05'); ok(/Es gilt weiter die neuere Messung vom 10\.03\.2026/.test(await text('#vsMess')), 'Älteres Datum: Hinweis, welche Messung gilt'); await dlgKnopf('Speichern'); ok(await werte('USV 2') === '220,400,2', 'Ältere Messung steht nur im Verlauf');
  await auf('USV 2'); await page.click('.verl li:has-text("999 mA") [data-a="messungWeg"]'); await dlgKnopf('Entfernen'); ok(await werte('USV 2') === '220,400,1', 'Messung aus dem Verlauf entfernt'); await auf('USV 2'); ok(!/999/.test(await text('#dialog')), 'und nicht mehr zu sehen'); await H.fensterZu(page);
  await auf('Zentrale'); await page.fill('#vsIr', '760'); await dlgKnopf('Speichern'); ok(await werte('Zentrale') === '760,940,1' && (await vers(X.z, 'Zentrale')).messungen.some(m => m.pruefungId === X.p && m.ir === 760), 'Am selben Tag in der offenen Prüfung gemessen: dort berichtigt');
  const nachher = await page.evaluate(X => { const v = versorgungen(finde('anlagen', X.z))[0], m = v.messungen.find(m => m.pruefungId === X.p), vor = kopie(v.messungen), p = finde('pruefungen', X.p); p.stand = standErzeugen(D, p); p.status = 'abgeschlossen'; messungEintragen(v, m.datum, 800, ''); const e = [m.ir, versWert(v, 'ir').wert, versWert(pruefungZentralen(p).find(z => z.id === X.z).versorgungen[0], 'ir').wert]; delete p.stand; p.status = 'offen'; m.datum = '2026-12-01'; neuZeichnen(); v.messungen = v.messungen; return e.join() + '|' + JSON.stringify(vor); }, X);
  ok(nachher.split('|')[0] === '760,800,760', 'Abgeschlossene Prüfung bleibt bei 760, neu gilt 800'); await geh('#/pruefung/' + X.p + '/akkus'); ok(/gemessen 01\.12\.2026, es gilt 800 mA vom 16\.12\.2026/.test(await text('[data-bereich="pruefung:akkus"]')), 'Prüfung nennt die neuere Messung');
  await page.evaluate(([X, m]) => { const v = versorgungen(finde('anlagen', X.z))[0]; v.messungen = JSON.parse(m); v.messungen.find(m => m.pruefungId === X.p).ir = 750; versorgungen(finde('anlagen', X.z)).find(v => v.name === 'USV 2').messungen = []; }, [X, nachher.split('|')[1]]);

  // ---- 4. Akkutausch und zurück ----
  await geh('#/zentrale/' + X.z); await page.click(zeile('USV 1') + ' >> [data-a="akkuTausch"]'); await page.fill('#atAm', '2026-12-20'); await page.evaluate(() => { $('#atAm').removeAttribute('max'); }); await page.click('#dialog .btn.primaer'); await page.waitForTimeout(80);
  ok(!!(await page.$('#dialog[open]')), 'Tausch in der Zukunft wird abgelehnt'); await page.fill('#atAm', '2026-12-15'); await page.fill('#atAh', '26');
  await page.click('#dialog .btn.primaer'); await page.waitForTimeout(80); ok(/Herstellungsdatum der neuen Akkus/.test(await text('.dlgfehler')), 'Ohne Herstellungsdatum wird der Tausch nicht eingetragen');
  await page.fill('#atHerst', '01/2027'); await page.click('#dialog .btn.primaer'); await page.waitForTimeout(80); ok(/liegt nach dem Tausch/.test(await text('.dlgfehler')), 'Hergestellt nach dem Tausch wird abgelehnt');
  await page.fill('#atHerst', '9/2026'); ok(await page.inputValue('#atBis') === '09/2030', 'neue Frist zählt ab der Herstellung: 09/2030'); await dlgKnopf('Tausch eintragen');
  v = await vers(X.z, 'USV 1'); ok(v.einbau === '09/2026' && v.ah === 26 && v.tausche[0].datum === '2026-12-15' && v.tausche[0].neuEinbau === '09/2026' && v.tausche[0].altEinbau === '11/2022' && v.messungen[0].ir === 310, 'getauscht: Herstellungsdatum neu, altes im Verlauf, Ströme bleiben');
  await page.click(zeile('USV 1') + ' >> [data-a="versBearbeiten"]'); ok(/Akkus getauscht: 2 × 12 V 26 Ah \(vorher 2 × 12 V 7,2 Ah, Herstellung 11\/2022\)/.test(await text('#dialog')), 'Verlauf zeigt Tausch und Messung');
  await page.click('[data-a="akkuTauschZurueck"]'); await dlgKnopf('Rückgängig machen'); v = await vers(X.z, 'USV 1'); ok(v.einbau === '11/2022' && v.ah === 7.2 && v.tausche[0].weg, 'Rückgängig: alter Stand');
  await page.click(zeile('USV 1') + ' >> [data-a="versBearbeiten"]'); ok(!(await page.$('[data-a="akkuTauschZurueck"]')), 'Tausch steht nicht mehr im Verlauf'); await H.fensterZu(page);

  // ---- 5. Fälligkeiten und Meldertausch ----
  const M = await page.evaluate(X => { const z = finde('anlagen', X.z), l = z.melder.filter(r => r.art === 'loop'), typ = X.typ, a = l.filter(r => r.typ === typ).slice(0, 4), hand = alle('anlagen').flatMap(z => z.melder).filter(r => typInfo(r.typ).hand); a.forEach((r, i) => { r.einbau = i < 3 ? '05/2016' : '06/2017'; }); hand.forEach(r => { r.einbau = '01/2010'; }); speichern(); neuZeichnen(); return { ids: a.map(r => r.id), typ, hand: hand.length, name: typInfo(typ).name }; }, X);
  await page.click('header a[href="#/faelligkeiten"]'); await page.waitForSelector('details[data-augrp="frist:' + X.k + '"]'); ok(!(await page.$('#main details[open]')) && !(await page.isVisible('.fristtab')), 'Fälligkeiten: am Anfang alles zugeklappt');
  const ohneK = await page.evaluate(() => alle('kunden').filter(k => !fristenVon(k.id).length && melderOhneDatum(k.id)).map(k => k.name)); ok(ohneK.length > 0 && await page.$$eval('details[data-augrp]', l => l.length) === 2 && (await text('details[data-augrp="frist:ohne"]')).includes((ohneK.length === 1 ? '1 Kunde' : ohneK.length + ' Kunden') + ' ohne Einbaudaten'), 'Kunden ohne Einbaudaten in einer Zeile: ' + ohneK.length);
  await page.click('details[data-augrp="frist:ohne"] > summary'); ok((await text('.ohnetab')).includes(ohneK[0]), 'aufgeklappt mit Namen'); await page.click('[data-v="akku"]'); ok(!(await page.$('.ohnetab')), 'bei „Nur Akkus“ fehlt die Zeile'); await page.click('[data-feld="fristArt"][data-v="alles"]');
  await page.click('details[data-augrp="frist:' + X.k + '"] > summary b'); await page.waitForSelector('.fristtab'); let t = await text('#main');
  const fr = await page.$eval('h2 .frage', e => { const s = getComputedStyle(e); return s.fontSize + ' ' + s.lineHeight; }); ok(fr === '12px 12px', 'Fragezeichen neben der Überschrift bleibt klein: ' + fr);
  ok(M.hand > 0 && !(await page.evaluate(() => fristenZahl(alle('kunden').flatMap(k => fristenVon(k.id))).ueber > 5)), M.hand + ' Handmelder von 2010 zählen nicht');
  ok(/5 überfällig 3 in 12 Monaten fällig/.test(t), 'Papierwerk: 3 Melder + 2 Akkus überfällig, 1 Melder + 2 Akkus bald');
  await page.click('[data-v="akku"]'); ok(!(await page.$('[data-a="melderTausch"]')) && await page.$('[data-a="akkuTausch"]'), '„Nur Akkus“'); await page.click('[data-v="melder"]'); ok(!(await page.$('[data-a="akkuTausch"]')), '„Nur Melder“'); await page.click('[data-feld="fristArt"][data-v="alles"]');
  await page.fill('[data-filter="fristen"]', 'gibtsnicht'); await page.waitForFunction(() => /Nichts Fälliges gefunden/.test(document.querySelector('#main').innerText)); ok(true, 'Suche ohne Treffer'); await page.fill('[data-filter="fristen"]', ''); await page.waitForSelector('.fristtab');
  await page.click('[data-a="melderTausch"][data-s="ueber"]'); ok(/3 von 3 ausgewählt/.test(await text('#dialog')), 'Fenster: alle drei überfälligen ausgewählt');
  await page.click('#mtKeine'); await page.click('#dialog .btn.primaer'); await page.waitForTimeout(80); ok(!!(await page.$('#dialog[open]')), 'ohne Auswahl geht es nicht weiter'); await page.click('#mt0'); await page.click('#mt1'); await page.fill('#mtAm', '2026-12-10'); await dlgKnopf('Tausch eintragen');
  const einbau = () => page.evaluate(([z, ids]) => ids.map(i => finde('anlagen', z).melder.find(r => r.id === i).einbau).join(), [X.z, M.ids]);
  ok(await einbau() === '12/2026,12/2026,05/2016,06/2017', 'zwei von drei getauscht: ' + await einbau());
  await geh('#/zentrale/' + X.z + '/bearbeiten'); const ein = '[data-m="' + X.z + ':' + M.ids[1] + ':einbau"]'; await page.fill(ein, '11/2026'); await page.press(ein, 'Tab'); await page.waitForTimeout(80);
  await page.click('[data-a="melderTauschZurueck"]'); ok(/Bei 1 Melder wurde es inzwischen von Hand geändert/.test(await text('#dialog')), 'Rückgängig nennt die Änderung von Hand'); await dlgKnopf('Rückgängig machen');
  ok(await einbau() === '05/2016,11/2026,05/2016,06/2017' && !(await page.$('[data-a="melderTauschZurueck"]')), 'Rückgängig: ' + await einbau());

  // ---- 6. Meldertypen ----
  await geh('#/einstellungen/meldertypen'); const key = await page.evaluate(t => typInfo(t).key, M.typ); await page.click('[data-a="typTausch"][data-v="nein"][data-k="' + key + '"]');
  b = await page.evaluate(k => fristenVon(k).filter(x => x.art === 'melder').length, X.k); ok(b === 0, '„kein Tausch“: Typ fehlt in den Fälligkeiten');
  await geh('#/zentrale/' + X.z); ok(!/über 10 Jahre – Austausch/.test(await text('#main')), 'und in der Zentrale keine Warnung mehr'); await geh('#/einstellungen/meldertypen');
  await page.click('[data-a="typTausch"][data-v="ja"][data-k="' + key + '"]'); b = await page.evaluate(k => fristenVon(k).filter(x => x.art === 'melder').length, X.k); ok(b === 2, 'wieder auf Tausch: beide Zeilen da');

  // ---- 7. Bestellliste ----
  await geh('#/faelligkeiten'); await page.click('[data-a="bestellliste"][data-id="' + X.k + '"]'); t = await text('#dialog');
  ok(/2 × ?.*05\/2026/.test(t) && !/06\/2027/.test(t) && /Akkus mit unzureichender Kapazität/.test(t), 'Bis Prüfungsende: Überfälliges und schwache Akkus'); ok(/Akku 12 V 45 Ah/.test(t) && await page.$$eval('[data-artikel]', l => l.some(e => e.value === '900-45')), 'Akku der Zentrale (01/2027) gehört dazu, Art.-Nr. übernommen');
  const nrFeld = await page.$$eval('#dialog tbody tr', l => l.findIndex(r => /7,2 Ah/.test(r.innerText))); await page.fill('[data-artikel="' + nrFeld + '"]', '900-07'); await page.click('[data-bw="jahr"]'); ok(/06\/2027/.test(await text('#dialog')) || /3 ×/.test(await text('#dialog')), '12 Monate: auch der Melder von 06/2027');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#blExcel')]); const bx = path.join(OUT, 'bestell.xlsx'); await dl.saveAs(bx); const lesen = async f => { const w = new ExcelJS.Workbook(); await w.xlsx.load(fs.readFileSync(f)); const s = []; w.worksheets.forEach(ws => ws.eachRow(r => s.push(r.values.slice(1).map(c => c && c.result !== undefined ? c.result : c && c.richText ? c.richText.map(x => x.text).join('') : c == null ? '' : c).join(' | ')))); return s.join('\n'); };
  t = await lesen(bx); ok(/^Bestellliste_.*2026-12-16\.xlsx$/.test(dl.suggestedFilename()) && /900-07/.test(t) && /900-45/.test(t) && /unzureichender Kapazität/.test(t), 'Excel: ' + dl.suggestedFilename() + ' mit eingetragener Art.-Nr.'); await H.fensterZu(page);

  // ---- 8. Akku-Blatt ----
  await geh('#/kunde/' + X.k + '/fristen'); for (const art of ['xlsx', 'pdf']) { const [d2] = await Promise.all([page.waitForEvent('download'), page.click('[data-a="akkuBlatt"][data-art="' + art + '"]')]); await d2.saveAs(path.join(OUT, 'akku.' + art)); }
  t = await lesen(path.join(OUT, 'akku.xlsx')); ok(/136\/1/.test(t) && /Alarmmittel Nord/.test(t) && /Testnetzteil 5 A/.test(t) && /59[.,]37/.test(t), 'Akku-Blatt Excel: Störgruppe, Bestimmung, Netzteil, 59,37 h'); const wf = new ExcelJS.Workbook(); await wf.xlsx.load(fs.readFileSync(path.join(OUT, 'akku.xlsx'))); const nf = new Set(); wf.worksheets.forEach(ws => ws.eachRow(r => [4, 5].forEach(c => { if (r.getCell(c).numFmt && /yyyy/.test(r.getCell(c).numFmt)) nf.add(r.getCell(c).numFmt); }))); ok([...nf].join() === 'mm"/"yyyy', 'Einbau und Tausch bis immer mit Schrägstrich: ' + [...nf]); ok(fs.readFileSync(path.join(OUT, 'akku.pdf')).slice(0, 5).toString() === '%PDF-', 'Akku-Blatt PDF');

  // ---- 9. Einfrieren ----
  await page.evaluate(pid => { const p = finde('pruefungen', pid); p.stand = standErzeugen(D, p); p.status = 'abgeschlossen'; touch(p); const z = alle('anlagen').find(z => (z.versorgungen || []).length > 1), v = z.versorgungen[0]; v.ah = 65; v.messungen.push({ id: 'p-x', pruefungId: 'x', datum: '2027-02-01', ir: 1, ia: 1, ah: 65, geaendert: Date.now() }); neuZeichnen(); }, X.p);
  await geh('#/pruefung/' + X.p + '/akkus'); t = await text('[data-bereich="pruefung:akkus"]'); ok(/45 Ah/.test(t) && /59,37 h/.test(t) && !/65 Ah/.test(t) && !(await page.$('[data-mess]')) && !(await page.$('[data-bereich="pruefung:akkus"] [data-a="akkuTausch"]')), 'Abgeschlossen: alter Stand, keine Eingabe');
  const alt = await page.evaluate(X => { const p = finde('pruefungen', X.p); p.stand.zentralen.forEach(e => delete e.kopf.versorgungen); neuZeichnen(); return akkuBlattDaten(X.k, p).da; }, X); ok(alt === false && /keine Akkus eingetragen/.test(await text('[data-bereich="pruefung:akkus"]')), 'Vor 1.9.0 abgeschlossen: heutige Akkus tauchen dort nicht auf');
  await page.evaluate(pid => { const p = finde('pruefungen', pid); delete p.stand; p.status = 'offen'; const v = versorgungen(alle('anlagen').find(z => (z.versorgungen || []).length > 1))[0]; v.ah = 45; v.messungen = v.messungen.filter(m => m.id !== 'p-x'); touch(p); }, X.p);

  // ---- 10. Zwei PCs: A misst und tauscht Melder, B tauscht Akkus und löscht USV 2 ----
  const ab = await page.evaluate(([X, ids]) => {
    const G = kopie(D), T = Date.now(), bearb = (d, f, t) => { const z = d.anlagen.find(z => z.id === X.z); f(z, d); z.geaendert = t; };
    const A = kopie(G), B = kopie(G);
    bearb(A, (z, d) => { z.versorgungen[0].messungen.push({ id: 'p-a', pruefungId: 'a', datum: '2026-12-16', ir: 700, ia: 900, ah: 45, geaendert: T + 1 }); const r = z.melder.find(r => r.id === ids[0]); r.einbau = '12/2026'; r.einbauT = T + 1; r.tausche = [{ id: 't1', datum: '2026-12-16', alt: '05/2016', neu: '12/2026', geaendert: T + 1 }]; d.meta.artikel = Object.assign({}, d.meta.artikel, { 'akku|18': { nr: 'A-18', t: T } }); }, T + 1);
    bearb(B, (z, d) => { const v = z.versorgungen[0]; v.einbau = '12/2026'; v.ah = 65; v.einbauT = T + 2; v.geaendert = T + 2; v.tausche = [{ id: 't2', datum: '2026-12-16', altEinbau: '01/2023', altAh: 45, neuEinbau: '12/2026', neuAh: 65, geaendert: T + 2 }]; Object.assign(z.versorgungen.find(v => v.name === 'USV 2'), { geloescht: true, geaendert: T + 2 }); d.meta.meldertypen = { modul: { name: 'Modul', tausch: false, t: T } }; }, T + 2);
    const zus = (x, y) => { D = normalisieren(kopie(x)); zusammenfuehren(normalisieren(kopie(y))); const z = finde('anlagen', X.z), v = z.versorgungen[0]; return JSON.stringify([v.ah, v.einbau, v.messungen.map(m => m.id).sort(), v.tausche.map(t => t.id), versorgungen(z).map(v => v.name), z.melder.find(r => r.id === ids[0]).einbau, z.melder.find(r => r.id === ids[0]).tausche.map(t => t.id), D.meta.artikel['akku|18'], D.meta.meldertypen.modul]); };
    const e = [zus(A, B), zus(B, A)]; D = normalisieren(G); typenVergessen(); neuZeichnen(); return e;
  }, [X, M.ids]);
  ok(ab[0] === ab[1], 'Beide Richtungen gleich'); ok(/^\[65,"12\/2026",\["p-/.test(ab[0]) && /"p-a"/.test(ab[0]) && /\["t2"\],\["Zentrale","USV 1"\],"12\/2026",\[[^\]]*"t1"\]/.test(ab[0]) && /A-18/.test(ab[0]) && /Modul/.test(ab[0]), 'Messung, beide Tausche, Löschen und Artikelnummern bleiben: ' + ab[0].slice(0, 160));

  // ---- 11. Kunden zusammenführen: Akkus und Messwerte ziehen mit um ----
  const zu = await page.evaluate(X => {
    const G = kopie(D), T = Date.now(), k = Object.assign(kopie(finde('kunden', X.k)), { id: 'W', name: 'Doppelt GmbH' }), z = Object.assign(kopie(finde('anlagen', X.z)), { id: 'ZW', kundeId: 'W' }), p = Object.assign(kopie(finde('pruefungen', X.p)), { id: 'PW', kundeId: 'W' });
    z.versorgungen = [Object.assign(versNeu('zentrale', 'Zentrale'), { bemerkung: 'von W', messungen: [{ id: 'p-PW', pruefungId: 'PW', datum: '2026-12-10', ir: 5, ia: 5, ah: '', geaendert: 1 }] }), Object.assign(versNeu('w1', 'usv 1'), {}), Object.assign(versNeu('w3', 'USV 3'), { ah: 12, angelegt: 9 })];
    D.kunden.push(k); D.anlagen.push(z); D.pruefungen.push(p); kundenZusammenAusfuehren(k, finde('kunden', X.k), {});
    const n = finde('anlagen', X.z), e = { namen: versorgungen(n).map(v => v.name).join(), ah: n.versorgungen[0].ah, bem: n.versorgungen[0].bemerkung, mess: n.versorgungen[0].messungen.map(m => m.pruefungId).join(), ir: n.versorgungen[0].messungen[0].ir }; D = normalisieren(G); typenVergessen(); neuZeichnen(); return e;
  }, X);
  ok(zu.namen === 'Zentrale,USV 1,USV 2,USV 3' && zu.ah === 45 && zu.bem === 'von W', 'Zusammengeführt: ' + JSON.stringify(zu)); ok(zu.mess === X.p + ',P-NEU' && zu.ir === 750, 'Messwerte hängen an der bleibenden Prüfung');

  // ---- 12. Report neu einlesen, Speichern, Neuladen ----
  const neu = await page.evaluate(X => { const z = finde('anlagen', X.z); z.melder[0].einbau = '03/2020'; z.melder[0].einbauT = 5; z.melder[0].tausche = [{ id: 'q', datum: '2020-03-01', alt: '', neu: '03/2020', geaendert: 5 }]; const id = z.melder[0].id; melderNeuAufbauen(z); const r = z.melder.find(r => r.id === id); return r && r.einbau === '03/2020' && r.einbauT === 5 && r.tausche.length === 1 && z.versorgungen.length === 3; }, X); ok(neu, 'Neuaufbau der Melderliste behält Tausche und Akkus');
  await page.evaluate(() => { speichern(); jetztSpeichern(); }); await page.waitForTimeout(300); await page.reload(); await H.lokalKlick(page); await page.waitForFunction(() => window.MXApp && MXApp.daten); await H.fensterZu(page); v = await vers(X.z, 'USV 1'); ok(v && v.stoergruppe === '136/1' && await page.evaluate(() => D.meta.artikel['akku|45'].nr === '900-45'), 'Nach dem Neuladen noch alles da');

  // ---- 13. Infocenter, Pause im Stundenblatt, Startfenster ----
  await page.waitForSelector('#glocke'); await page.evaluate(() => { D.meta.letzterExport = '2026-10-01T10:00:00Z'; modus = 'datei'; fileHandle = { name: 'test.json' }; infoGlocke(); }); await page.click('#glocke'); t = await text('#infofeld'); ok(/Letzter Export vor \d+ Tagen/.test(t) && !/älligkeiten|überfällig/.test(t), 'Glocke: Export fällig, keine Fälligkeiten'); ok(await page.$eval('#glocke i', e => +e.textContent) === await page.evaluate(() => infoHinweise().length), 'Zahl an der Glocke = offene Hinweise');
  await page.keyboard.press('Escape'); ok(!(await page.$('#infofeld')) && await page.evaluate(() => document.activeElement.id === 'glocke'), 'Esc schließt, der Fokus ist zurück'); await page.evaluate(() => { D.meta.letzterExport = new Date().toISOString(); infoGlocke(); }); await page.click('#glocke'); ok(/Keine offenen Hinweise/.test(await text('#infofeld')) && !(await page.$('#glocke i')), 'ohne Hinweise: „Keine offenen Hinweise.“'); await page.keyboard.press('Escape');
  await geh('#/kunde/' + X.k + '/fristen'); await page.click('[data-a="fristenZeigen"]'); await page.waitForSelector('.fristtab'); ok(await page.$eval('details[data-augrp]', e => e.open), 'Vom Kundenblatt aus steht die Liste gleich offen da');
  await page.evaluate(() => { modus = 'lokal'; fileHandle = null; });
  // ---- 14. Pause leert sich mit ----
  const st = await page.evaluate(X => { const p = finde('pruefungen', X.p), m = alle('mitarbeiter')[0]; p.mitarbeiter = [m.id]; alle('auftraege').forEach(a => { if (a.pruefungId === p.id) { a.zeiten = []; a.mitarbeiter = [m.id]; } }); return m.id; }, X); await geh('#/stunden/' + X.p); if (await page.$('[data-a="stdMa"][data-m="' + st + '"]')) await page.click('[data-a="stdMa"][data-m="' + st + '"]');
  const von = await page.$('#main input.sv[data-f="von"]'), tag = await von.getAttribute('data-d'), sv = f => '#main tbody tr:has(.sv) >> nth=0 >> .sv[data-d="' + tag + '"][data-f="' + f + '"]';
  for (const [f, w] of [['von', '7'], ['bis', '12']]) { await page.fill(sv(f), w); await page.press(sv(f), 'Tab'); } ok(await page.$eval(sv('pause'), e => e.value) === '30', 'Stundenblatt: Pause mit 30 Minuten vorbelegt');
  for (const f of ['von', 'bis']) { await page.fill(sv(f), ''); await page.press(sv(f), 'Tab'); } ok(await page.$eval(sv('pause'), e => e.value) === '', 'Beginn und Ende gelöscht: Pause leert sich mit');
  ok(!fehler.length, 'keine Fehler im Browser ' + fehler.join(' | '));
  await br.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
