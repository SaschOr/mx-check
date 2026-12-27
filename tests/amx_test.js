// AMX und Löschanlagen (1.10.0). Bedient wird über die echten Knöpfe, danach Betriebsbuch, Fälligkeiten, Einfrieren, Abgleich zweier PCs,
// Zusammenführen und das Einlesen eines Reports mit Löschbereichen.
const fs = require('fs'), path = require('path');
const H = require('./hilfe.js'); const OUT = H.ausgabe('amx'); const { reportPdf } = require('./daten/report_pdf.js');
const ExcelJS = require(path.join(H.APP, 'app/lib/exceljs.min.js'));
const { ok, ende } = H.zaehler();
const JETZT = '2026-12-16T09:00:00+01:00';
(async () => {
  const srv = await H.server(), br = await H.browserStarten(), ctx = await H.kontext(br), page = await ctx.newPage(), fehler = [];
  page.on('pageerror', e => fehler.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 4).join(' '))); page.on('dialog', d => d.accept()); page.setDefaultTimeout(15000);
  await page.clock.setFixedTime(new Date(JETZT)); await H.starten(page, srv, H.lies('testdaten.json'));
  const X = await page.evaluate(() => {
    const p = alle('pruefungen').find(p => p.status !== 'abgeschlossen' && zentralenVon(p.kundeId).length > 2), zs = zentralenVon(p.kundeId); p.art = 'Wartung'; p.beginn = '2026-12-14'; p.ende = '2027-01-08';
    alle('anlagen').forEach(z => z.melder.forEach(r => { r.einbau = ''; })); speichern(); return { p: p.id, k: p.kundeId, z: zs[0].id, z2: zs[1].id, ma: aktiveMA()[0].id, kz: maKuerzel(aktiveMA()[0]) };
  });
  const geh = async h => { await page.evaluate(h => { location.hash = '#/menu'; return new Promise(r => setTimeout(() => { location.hash = h; r(); }, 60)); }, h); await page.waitForFunction(h => location.hash === h && letzteAnsicht === h, h); await page.waitForTimeout(60); };
  const text = s => page.$eval(s, e => e.innerText.replace(/\s+/g, ' ')), offen = () => page.$('#dialog[open]'), wert = w => page.click('#dialog button[value="' + w + '"]').then(() => page.waitForTimeout(100));
  const amx = (z, nr) => page.evaluate(([z, nr]) => amxListe(finde('anlagen', z)).find(a => a.nr === nr), [z, nr]), setz = async o => { for (const k in o) if (typeof o[k] === 'boolean') await page.setChecked(k, o[k]); else await page.fill(k, o[k]); };

  // ---- 1. Anlegen ----
  await geh('#/pruefung/' + X.p); ok(!(await page.$('.ktabs [data-tab="amx"]')), 'Ohne AMX gibt es den Tab nicht');
  await geh('#/zentrale/' + X.z); ok(await page.evaluate(id => !finde('anlagen', id).amx, X.z), 'Ansehen allein ändert die Daten nicht');
  await page.click('[data-a="amxNeu"]'); ok(await page.inputValue('#axNr') === '1' && !(await page.isVisible('#axAnderer')), 'System-Nr. 1 vorgeschlagen, „Anderer Typ“ ist versteckt');
  await setz({ '#axOrt': 'Serverraum', '#axEinbau1': '13/2020' }); await page.selectOption('#axTyp', '5002'); await wert('ok'); ok(await offen() && /MM\/JJJJ/.test(await text('.dlgfehler')), 'Einbaudatum 13/2020 wird abgelehnt, Fenster bleibt offen');
  await setz({ '#axEinbau1': '3/2017', '#axEinbau2': '06/2021', '#axEmpf1': '0,5', '#axGruppe1': '110', '#axGruppe2': '111', '#axStg': '112', '#axVerzug': '300 s', '#axVersion': '21.05.01', '#axLuefter': 'III' }); ok(await text('#axBis1') === 'Tausch bis 03/2027', '„Tausch bis“ rechnet beim Tippen mit');
  await page.selectOption('#axSsd1', '5010'); await page.selectOption('#axSsd2', '5020'); await wert('ok'); let a = await amx(X.z, '1');
  ok(a && a.typ === '5002' && a.r1.empf === 0.5 && a.r1.einbau === '03/2017' && a.r2.ssd === '5020' && a.konfig === 'X01', 'AMX 1 gespeichert, Konfiguration X01 vorbelegt');
  await page.click('[data-a="amxNeu"]'); await page.fill('#axNr', '1'); await wert('ok'); ok(/gibt es in dieser Zentrale schon/.test(await text('.dlgfehler')), 'Gleiche System-Nr. wird abgelehnt');
  await page.fill('#axNr', 'AMX 2'); await page.selectOption('#axTyp', '5001'); ok(!(await page.isVisible('#axSsd2')) && await page.isVisible('#axEinRohr'), 'AMX 5001: nur ein Rohr'); await page.fill('#axEinbau1', '01/2015'); await wert('ok');
  await geh('#/zentrale/' + X.z2); await page.click('[data-a="amxNeu"]'); ok(await page.inputValue('#axNr') === '3', 'Nächste Nummer zählt über alle Zentralen des Kunden'); await page.selectOption('#axTyp', 'x'); await wert('ok'); ok(/Typ eintippen/.test(await text('.dlgfehler')), 'Anderer Typ ohne Text wird abgelehnt'); await page.fill('#axAnderer', '5004C'); await wert('ok');
  a = await amx(X.z, '2'); ok(a.nr === '2' && !!(await amx(X.z2, '3')), '„AMX 2“ wird zu 2, dritte AMX mit eigenem Typ da');

  // ---- 2. In der Prüfung eintragen ----
  await geh('#/pruefung/' + X.p + '/amx'); ok(await page.$$eval('.ktabs [data-tab]', l => l.map(e => e.dataset.tab).join()) === 'listen,amx,akkus,stunden,abschluss' && await text('.ktabs [data-tab="amx"] .anz') === '0/3', 'Tab „AMX“ steht nach den Prüflisten, 0/3');
  ok((await page.$$('.wmarke.gelb')).length === 3, 'Wartung: bei allen drei steht „Tausch offen“'); const knopf = nr => 'tr:has(td b:text-is("AMX ' + nr + '")) [data-a="amxEintragen"]';
  await page.click(knopf(1)); await wert('ok'); ok(await offen() && /noch nichts eingetragen/.test(await text('.dlgfehler')), 'Leer lässt sich nicht speichern');
  await page.fill('#ae_volt', 'viel'); await wert('ok'); ok(/nur Zahlen/.test(await text('.dlgfehler')) && await page.evaluate(() => document.activeElement.id) === 'ae_volt', 'Text statt Zahl: Feld ist ausgewählt');
  await page.fill('#aeAm', '2027-02-01'); await page.fill('#ae_volt', '26,9'); await wert('ok'); ok(await offen() && !(await amx(X.z, '1')).messungen?.length, 'Datum in der Zukunft wird nicht angenommen');
  await page.selectOption('#aeVon', X.ma); await setz({ '#aeAm': '2026-12-15', '#ae_temp': '-3,5', '#ae_la1': '104', '#ae_la2': '101 %', '#ae_le1': '100', '#ae_le2': '99', '#ae_v1': '0', '#ae_v2': '4', '#ae_alarm1': true, '#ae_alarm2': true, '#ae_stoer1': true, '#ae_filter1': true, '#ae_filter2': true, '#ae_uhr': true, '#aeBem': 'Sieb gereinigt' });
  await wert('naechste'); a = await amx(X.z, '1'); const e1 = a.messungen[0]; ok(e1.volt === 26.9 && e1.temp === -3.5 && e1.la2 === 101 && e1.v1 === 0 && e1.filter2 && !e1.stoer2 && !e1.reset && e1.name === X.kz, 'Werte gespeichert, die 0 bleibt eine 0');
  ok(await offen() && /^AMX 2 prüfen/.test(await text('#dialog h3')) && await page.inputValue('#aeVon') === X.ma, '„Speichern und nächste AMX“ öffnet AMX 2, „Geprüft von“ bleibt'); ok(!(await page.$('#ae_la2')), 'Ein Rohr: nur eine Spalte');
  await wert('nm'); await page.click('#dialog [data-grund]:text-is("Raum verschlossen")'); await wert('ok'); a = await amx(X.z, '2'); ok(a.messungen[0].nm && a.messungen[0].grund === 'Raum verschlossen', 'Nicht möglich mit Grund');
  ok(await text('.ktabs [data-tab="amx"] .anz') === '2/3' && /1 von 3 geprüft, 1 nicht möglich/.test(await text('[data-bereich="pruefung:amx"]')), 'Nicht möglich zählt als erledigt: 2/3'); ok((await page.$$('.wmarke.gelb')).length === 1, 'Filter abgehakt: „Tausch offen“ nur noch bei AMX 3');
  await page.click('[data-filterchk^="ax"]'); await page.waitForTimeout(80); ok((await page.$$('[data-a="amxEintragen"]')).length === 1, '„nur offene“ zeigt eine'); await page.click('[data-filterchk^="ax"]');
  await page.click(knopf(1)); ok(await page.inputValue('#ae_temp') === '-3,5' && !(await page.$('#dialog [value="weg"]') === null), 'Ändern zeigt die eingetragenen Werte'); await wert('abbr');
  await page.click(knopf(2)); await wert('weg'); ok(await text('.ktabs [data-tab="amx"] .anz') === '1/3', 'Eintrag gelöscht: 1/3'); await page.click(knopf(2)); await setz({ '#ae_la1': '98', '#aeAm': '2026-12-15' }); await wert('ok'); ok((await amx(X.z, '2')).messungen.length === 1 && !(await amx(X.z, '2')).messungen[0].weg, 'Neu eingetragen, immer noch nur ein Eintrag je Prüfung');
  await geh('#/pruefung/' + X.p + '/abschluss'); ok(/AMX 2 von 3 geprüft, 1 offen/.test(await text('[data-bereich="pruefung:offen"]')), 'Tab „Abschluss“ nennt die offene AMX');
  await page.click('[data-a="pruefungAbschliessen"]'); ok(/1 AMX ist noch nicht eingetragen/.test(await text('#dialog .amxfehlt')), 'Das Fenster „Abschließen“ auch'); await wert('abbr');
  // nächste Prüfung: Werte nur daneben
  await page.evaluate(X => { D.pruefungen.push(Object.assign(kopie(finde('pruefungen', X.p)), { id: 'P-NEU', jahr: 2027, quartal: 1, art: 'Inspektion', beginn: '2027-01-11', ende: '2027-01-12', geaendert: Date.now() })); }, X); await page.clock.setFixedTime(new Date('2027-01-12T09:00:00+01:00'));
  await geh('#/pruefung/P-NEU/amx'); ok(!(await page.$('.wmarke.gelb')), 'Inspektion: kein „Tausch offen“'); await page.click(knopf(1)); ok(await page.inputValue('#ae_la1') === '' && /zuletzt 104/.test(await text('#dialog table.rohr')) && /zuletzt 15\.12\.2026/.test(await text('#dialog table.rohr')), 'Nächste Prüfung: Felder leer, letzte Werte und Filtertausch blass daneben');
  await setz({ '#ae_la1': '97', '#ae_reset': true }); await wert('ok'); await page.clock.setFixedTime(new Date(JETZT));

  // ---- 3. Betriebsbuch ----
  const buch = async (z, nr) => { const b = await page.evaluate(async ([z, nr]) => { const zz = finde('anlagen', z), f = await MXExport.amxBuchXlsx(amxBuchDaten(zz, amxListe(zz).find(a => a.nr === nr))); return btoa(Array.from(new Uint8Array(await f.arrayBuffer()), c => String.fromCharCode(c)).join('')); }, [z, nr]); const buf = Buffer.from(b, 'base64'); fs.writeFileSync(path.join(OUT, 'amx' + nr + '.xlsx'), buf); const w = new ExcelJS.Workbook(); await w.xlsx.load(buf); return w.worksheets[0]; };
  let w = await buch(X.z, '1'); const v = c => { const x = w.getCell(c).value; return x instanceof Date ? x.toISOString().slice(0, 10) : x; };
  ok(v('P8') === 'x' && !v('P7') && v('U8') === 'x' && v('Z9') === 'x' && v('T10') === '03/2017' && v('Y10') === '06/2021' && v('A14') === 1 && v('F12') === 110 && v('F14') === 112 && v('Y13') === 0.5 && v('Y16') === 'X01', 'Kopf: Typ, SSD, Sensor, Meldegruppen, Einstellungen');
  ok(['A22', 'B22', 'D22', 'E22', 'F22', 'G22', 'H22', 'J22', 'K22', 'L22', 'M22', 'N22', 'O22', 'Q22', 'S22', 'Y22'].map(v).join('|') === '2026-12-15|26.9|-3.5|104|101|100|99|0|4|x|x|x|x|Wartung|Filter I + II getauscht, Sieb gereinigt|' + X.kz, 'Zeile 1: ' + ['A22', 'Q22', 'S22'].map(v).join(' '));
  ok(!v('P22') && v('A23') === '2027-01-12' && v('I23') === 'x' && v('Q23') === 'Inspekt.' && !v('A24'), 'Zeile 2 mit UR-Reset, danach leer'); ok(w.getCell('B52').isMerged && !w.getCell('B53').isMerged, '31 Zeilen passen auf die erste Seite');
  w = await buch(X.z2, '3'); ok(v('A12') === 'AMX 5004C' && !v('A22'), 'Eigener Typ steht über der System-Nummer, offene AMX hat keine Zeile');
  const lang = await page.evaluate(async () => { const f = await MXExport.amxBuchXlsx({ zentrale: 'A & B', ort: '<x>', nr: '7', typ: '', rohr: [{}, {}], zeilen: Array.from({ length: 50 }, (_, i) => ({ datum: '2026-01-01', volt: i, anfang: [], ende: [], schmutz: [], alarm: [], stoerung: [], art: '', bem: '' })) }), z = await JSZip.loadAsync(f); return [await z.file('xl/workbook.xml').async('string'), await z.file('xl/worksheets/sheet1.xml').async('string'), Object.keys(z.files).join()]; });
  ok(/Print_Titles[^>]*>Betriebsbuch!\$18:\$21</.test(lang[0]) && /r="71"/.test(lang[1]) && /A &amp; B/.test(lang[1]), '50 Einträge laufen nach unten weiter, Tabellenkopf wiederholt sich beim Drucken'); ok(!/drawing|media|printerSettings/.test(lang[2]) && !/minimax/i.test(lang[1]), 'Vorlage ohne Firmenlogo');
  const files = await page.evaluate(async id => (await pruefungDateien(finde('pruefungen', id))).files.map(f => f.pfad.slice(2).join('/') + '/' + f.name), X.p), bu = files.filter(f => /Betriebsbuch/.test(f)); ok(bu.length === 3 && bu.every(f => /\/01_Melderprüfliste\/Betriebsbuch_AMX_\d\.xlsx$/.test(f)), 'Export: je AMX eine Datei im Ordner der Zentrale');
  await geh('#/zentrale/' + X.z); await page.click('[data-a="amxBuch"]'); ok(/12\.01\.2027.*UR-Reset.*15\.12\.2026 Wartung 26,9/.test(await text('#dialog')), 'Betriebsbuch im Programm: das Neueste oben'); const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#abExcel')]); ok(/_Betriebsbuch_AMX_1\.xlsx$/.test(dl.suggestedFilename()), 'Einzeln gespeichert: ' + dl.suggestedFilename()); await H.fensterZu(page);

  // ---- 4. Fälligkeiten ----
  await geh('#/kunde/' + X.k + '/fristen'); const fr = () => page.evaluate(k => fristenVon(k).filter(x => x.art === 'amx').map(x => x.was + '|' + x.wo + '|' + x.s + '|' + x.n), X.k); let f = await fr(); ok(f.length === 2 && f[0] === 'Sensor (AMX)|AMX 2|ueber|1' && f[1] === 'Sensor SSD 5010 (AMX)|AMX 1, Serverraum|bald|1', 'Sensoren fällig: ' + f.join('; '));
  ok(await page.evaluate(k => bestellDaten(k, 'jahr').zeilen.filter(x => /AMX/.test(x.name)).length, X.k) === 2, 'Sensoren stehen in der Bestellliste');
  await geh('#/faelligkeiten'); await page.click('[data-feld="fristArt"][data-v="amx"]'); await page.click('details[data-augrp^="frist:"] > summary b'); await page.click('[data-a="amxTausch"]'); ok(await page.isChecked('#as0') && await page.inputValue('#asBis') === '12/2036', 'Tauschfenster: Rohr vorgewählt, neue Frist 12/2036'); await wert('ok');
  f = await fr(); a = await amx(X.z, '2'); ok(f.length === 1 && a.r1.einbau === '12/2026' && a.tausche[0].alt === '01/2015', 'Sensor getauscht, altes Datum im Betriebsbuch'); await page.click('[data-feld="fristArt"][data-v="alles"]');

  // ---- 5. Einfrieren ----
  await geh('#/pruefung/' + X.p + '/abschluss'); await page.click('[data-a="pruefungAbschliessen"]'); await wert('ok'); await page.evaluate(X => { const a = amxListe(finde('anlagen', X.z))[0]; a.ort = 'Umgezogen'; a.messungen[0].volt = 1; }, X);
  await geh('#/pruefung/' + X.p + '/amx'); ok(/Serverraum/.test(await text('.tabinhalt')) && !(await page.$('[data-a="amxEintragen"]')), 'Abgeschlossen: alter Ort bleibt, nichts mehr änderbar'); ok(await page.evaluate(X => amxAlle(finde('pruefungen', X.p))[0].m.volt, X) === 26.9, 'Eingefrorener Wert bleibt 26,9');
  ok(await page.evaluate(X => amxSetzen(X.p, X.z, amxListe(finde('anlagen', X.z))[0].id, { volt: 5 }), X) === false, 'Auch von innen kein Schreiben in eine abgeschlossene Prüfung');

  // ---- 6. Abgleich zweier PCs, Zusammenführen ----
  const ab = await page.evaluate(() => {
    const neu = (id, nr) => Object.assign(amxNeu(id, nr), { angelegt: 1, geaendert: 10 }), m = (p, t, x) => Object.assign({ id: 'p-' + p, pruefungId: p, datum: '2026-01-0' + p, geaendert: t }, x), a = neu('a', '1'), b = kopie(a);
    a.messungen = [m(1, 5, { volt: 1 }), m(2, 9, { weg: true })]; b.messungen = [m(1, 7, { volt: 2 }), m(2, 8, { volt: 8 }), m(3, 3, {})]; b.ort = 'neu'; b.geaendert = 20; a.r1 = { einbau: '01/2026', einbauT: 30, ssd: '' }; b.r1 = { einbau: '02/2016', einbauT: 1, ssd: '5010' };
    const x = amxZusammen([a], [b]), y = amxZusammen([b], [a]), g = l => JSON.stringify(l, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, k) => (o[k] = v[k], o), {}) : v);
    const z = { amx: [kopie(a)] }, w = { amx: [Object.assign(kopie(b), { id: 'c' }), neu('d', '5')] }; amxVereinen(z, w, 99);
    return { gleich: g(x) === g(y), nochmal: g(amxZusammen(x, [b])) === g(x), e: x[0], ver: z.amx.map(q => q.id + (q.geloescht ? '-' : '') + (q.messungen || []).length), ssd: z.amx[0].r1.ssd };
  });
  ok(ab.gleich && ab.nochmal, 'Beide PCs kommen zum selben Ergebnis, ein zweiter Import ändert nichts'); ok(ab.e.ort === 'neu' && ab.e.r1.einbau === '01/2026' && ab.e.r1.ssd === '5010' && ab.e.messungen.map(m => m.volt || (m.weg ? 'weg' : '-')).join() === '2,weg,-', 'Neuere Angaben, neuerer Einbau und alle Einträge, Gelöschtes bleibt gelöscht');
  ok(ab.ver.join() === 'a3,c-0,d0' && ab.ssd === '5010', 'Zwei Zentralen werden eine: gleiche Nummer zusammen, die andere kommt dazu');
  await geh('#/zentrale/' + X.z2); await page.click('[data-a="amxBearbeiten"]'); await page.click('[data-a="amxLoeschen"]'); await page.waitForTimeout(100); await wert('ok'); ok(!(await amx(X.z2, '3')) && await page.evaluate(id => finde('anlagen', id).amx[0].geloescht, X.z2), 'AMX gelöscht, Vermerk bleibt für den Abgleich');

  // ---- 7. Löschanlagen ----
  const pdf = lb => reportPdf({ datei: 'lb.pdf', typ: '5000', name: 'Testwerk', anlage: 'LB', strasse: 'Weg 1', ort: '00001 Test', nummer: 1, projekttyp: 'Zentrale / Unterzentrale - Standard', gw: [], sg: [], rel: [], akt: [], gruppen: [{ nr: 1, text: 'Flur', melder: [[3, 1, 1, 1, 'XP95', 'Optical Smoke Detector TMX100', '900001', 'Kein', 'Flur']] }].concat(lb.map((o, i) => ({ nr: 301 + i, text: o, melder: [1, 2].map(n => [3, 1, 10 + i * 2 + n, n, 'XP95', 'Optical Smoke Detector TMX100', '900001', 'Kein', o + ' ' + n]) }))) });
  const datei = lb => ({ name: 'lb.pdf', mimeType: 'application/pdf', buffer: pdf(lb) });
  ok(await page.evaluate(z => !loeschStand(finde('anlagen', z)).da && loeschHinweisListe(finde('anlagen', z)) === '', X.z2), 'Ohne „LB“ in den Texten kein Hinweis');
  ok(JSON.stringify(await page.evaluate(() => lbVorschlag({ melder: [['LB1 Trafo 1', 5], ['LB 01 Trafo 2', 6], ['Halle LB 14, LB 15', 7], ['ALB 3', 8], ['Lb. 2', 9], ['Löschbereich 4 Lack', 9]].map(x => ({ ort: x[0], gruppe: x[1] })) }).map(b => b.nr + ':' + b.text + ':' + b.gruppen))) === JSON.stringify(['1:Trafo:5, 6', '2::9', '4:Lack:9', '14:Halle:7', '15:Halle:7']), 'Vorschlag: gleiche Nummer zusammen, führende Null egal, „ALB 3“ zählt nicht');
  const z3 = await page.evaluate(async k => { const z = await zentraleAnlegen(k, '', 'Löschtest', null, null, { art: 'SO', nr: '', kuerzel: 'LT' }); neuZeichnen(); return z.id; }, X.k);
  await geh('#/zentrale/' + z3 + '/bearbeiten'); await page.setInputFiles('[data-import="' + z3 + '"]', datei(['LB 1 Trockenhaube', 'LB 2 Schaltraum'])); await page.waitForSelector('#dialog[open]'); ok(/Löschbereiche gefunden/.test(await text('#dialog h3')) && /2 Löschbereiche/.test(await text('#dialog')) && /LB 1 Trockenhaube/.test(await text('#dialog')), 'Nach dem Einlesen: „Löschbereiche gefunden“ mit Beispiel'); await wert('abbr');
  await geh('#/zentrale/' + z3); ok(/Löschbereiche noch nicht geprüft/.test(await text('#main')), '„Später“: an der Zentrale steht „noch nicht geprüft“'); await page.click('[data-a="lbDialog"]'); ok((await page.$$('.latab tbody tr')).length === 2 && !(await page.isVisible('#laAndere')), 'Fenster zeigt beide Vorschläge');
  await page.selectOption('#laArt', 'Gas'); await page.fill('#laHinweis', 'Schlüssel an der Pforte'); await page.click('#laNeu'); await page.fill('.latab tbody tr:last-child [data-l="nr"]', '2'); await wert('ok'); ok(/LB 2 steht doppelt/.test(await text('.dlgfehler')), 'Doppelte Nummer wird abgelehnt');
  await page.fill('.latab tbody tr:last-child [data-l="nr"]', '3'); await page.fill('.latab tbody tr:last-child [data-l="gruppen"]', '1-2, 302'); await wert('ok'); ok(await page.evaluate(id => JSON.stringify(lbGruppen(finde('anlagen', id))), z3) === JSON.stringify({ G301: ['1'], G302: ['2', '3'], G1: ['3'], G2: ['3'] }), 'Gespeichert, Bereiche wie „1-2“ gehen');
  const pid = await page.evaluate(k => alle('pruefungen').find(p => p.id === 'P-NEU').id, X.k); await geh('#/pruefliste/' + z3 + '/2027/' + pid); ok(/Gaslöschanlage, 3 Löschbereiche Schlüssel an der Pforte/.test(await text('.labox')) && await page.$eval('.labox', e => e.offsetHeight) < 40, 'Prüfliste: eine gelbe Zeile mit eigenem Hinweis');
  ok((await page.$$eval('.lbm', l => l.map(e => e.textContent))).join() === 'LB 3,LB 1,LB 2,LB 3', 'Marken einmal je Meldegruppe'); await page.click('.labox summary'); ok(/LB 1 Trockenhaube Gruppe 301/.test(await text('.lbs')) && await text('.labox .lamehr') === 'weniger', 'Aufgeklappt stehen die Bereiche da');
  await geh('#/pruefung/' + pid); ok(/Gaslöschanlage, 3 Löschbereiche/.test(await text('.labox')), 'In der Prüfung auch'); ok(!(await page.$('.labox .btn')), 'Zu bestätigen gibt es nichts');
  page.removeAllListeners('dialog'); page.on('dialog', d => d.accept());
  await geh('#/zentrale/' + z3 + '/bearbeiten'); await page.setInputFiles('[data-import="' + z3 + '"]', datei(['LB 1 Trockenhaube', 'LB 2 Schaltraum'])); await page.waitForTimeout(500); ok(!(await offen()), 'Gleicher Report noch einmal: keine Frage');
  await page.setInputFiles('[data-import="' + z3 + '"]', datei(['LB 1 Trockenhaube', 'LB 2 Schaltraum', 'LB 7 Lackraum'])); await page.waitForSelector('#dialog[open]'); ok(/1 neuer Löschbereich/.test(await text('#dialog')) && /LB 7 Lackraum/.test(await text('#dialog')), 'Neuer Report: gefragt wird nur nach dem neuen'); await wert('ok'); await page.waitForTimeout(80); ok((await page.$$('.latab tbody tr')).length === 4, '„Jetzt prüfen“: alte und neue zusammen'); await wert('keine');
  ok(await page.evaluate(id => { const z = finde('anlagen', id); return !loeschStand(z).da && z.feldT.loeschanlage > 0; }, z3), '„Keine Löschanlage“: Hinweis weg'); await geh('#/pruefliste/' + z3 + '/2027/' + pid); ok(!(await page.$('.labox')) && !(await page.$('.lbm')), 'Auch in der Prüfliste');

  // ---- 8. Export und Import ----
  const rund = await page.evaluate(() => { D.anlagen.forEach(z => { if (z.amx) z.amx = amxZusammen(z.amx, []); }); /* gleiche Uhrzeit im Test: feste Reihenfolge */ const t = JSON.stringify(D), d = normalisieren(JSON.parse(t)); const st = zusammenfuehren(JSON.parse(t)); return { neu: st.neu, amx: d.anlagen.filter(z => (z.amx || []).length).length, anders: D.anlagen.map((z, i) => [JSON.stringify(JSON.parse(t).anlagen[i].amx || 0), JSON.stringify(z.amx || 0)]).filter(x => x[0] !== x[1]) }; }); ok(rund.neu === 0 && rund.amx === 2 && !rund.anders.length, 'Eigenen Export wieder einlesen ändert nichts');
  ok(!fehler.length, 'Keine Fehler im Browser' + (fehler.length ? ': ' + fehler.join(' | ') : '')); await br.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
