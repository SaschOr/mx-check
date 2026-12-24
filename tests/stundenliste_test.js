// Uhrzeiten, die es nicht gibt (99:99), Steuerleiste im Stundenblatt und die Stundenliste als Excel (1.8.1)
const fs = require('fs'), path = require('path');
const H = require('./hilfe.js'); const OUT = H.ausgabe('stundenliste');
const JSZip = require(path.join(H.APP, 'app/lib/jszip.min.js'));
const { ok, ende } = H.zaehler();
(async () => {
  const srv = await H.server(), br = await H.browserStarten(), ctx = await H.kontext(br), page = await ctx.newPage(), fehler = [];
  page.on('pageerror', e => fehler.push(e.message)); page.on('dialog', d => d.accept());
  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00+01:00')); await H.starten(page, srv, H.lies('testdaten.json'));
  const X = await page.evaluate(() => {
    const p = alle('pruefungen').find(p => p.status !== 'abgeschlossen' && auftraegeDerPruefung(p).haupt.length > 1), au = auftraegeDerPruefung(p).haupt, ma = alle('mitarbeiter').filter(m => m.aktiv !== false).slice(0, 2);
    alle('auftraege').forEach(a => { if (a.pruefungId === p.id) { a.zeiten = []; a.mitarbeiter = ma.map(m => m.id); } });
    p.mitarbeiter = ma.map(m => m.id); p.beginn = '2026-12-14'; p.ende = '2027-01-08'; ui.stdWochen = null;
    return { p: p.id, a: au[0].id, b: au[1].id, ma: p.mitarbeiter, namen: ma.map(m => m.name), z: finde('anlagen', au[0].zentraleId).name, kurz: zKuerzel(finde('anlagen', au[0].zentraleId)) };
  });
  const geh = async h => { await page.evaluate(h => { location.hash = '#/menu'; return new Promise(r => setTimeout(() => { location.hash = h; r(); }, 60)); }, h); await page.waitForFunction(() => letzteAnsicht === location.hash && !ui.stdSprung && !ui.stdZiel); await page.waitForTimeout(80); };

  // ---- 1. Eingaben ----
  const norm = await page.evaluate(() => ['99:99', '24:01', '12:60', '9999', '25', '7', '730', '16.15', '7:5', '24', '2400', '24:00', '23:59', ''].map(v => zeitNorm(v)));
  ok(JSON.stringify(norm) === JSON.stringify([null, null, null, null, null, '07:00', '07:30', '16:15', '07:05', '00:00', '00:00', '00:00', '23:59', '']), 'Uhrzeiten beim Eintippen: ' + JSON.stringify(norm));
  await geh('#/stunden/' + X.p); const feld = (a, d, f) => page.locator('tr[data-auf="' + a + '"] [data-d="' + d + '"][data-f="' + f + '"]');
  const tippe = async (a, d, f, v) => { await feld(a, d, f).fill(v); await feld(a, d, f).press('Tab'); await page.waitForTimeout(60); };
  await tippe(X.a, '2026-12-16', 'von', '7'); await tippe(X.a, '2026-12-16', 'bis', '99:99');
  ok(await feld(X.a, '2026-12-16', 'bis').evaluate(e => e.classList.contains('fehlerfeld')) && await page.evaluate(a => finde('auftraege', a).zeiten.length, X.a) === 0, '99:99 eingetippt: Feld rot, nichts gespeichert');
  await tippe(X.a, '2026-12-16', 'bis', '1130'); ok(await page.evaluate(a => finde('auftraege', a).zeiten[0].std, X.a) === 4, 'berichtigt: 07:00 bis 11:30 mit 30 min Pause sind 4 Stunden');

  // ---- 2. Unmögliche Uhrzeit steht schon in den Daten ----
  const alt = await page.evaluate(([a, m]) => normalisieren({ kunden: [], auftraege: [Object.assign(kopie(finde('auftraege', a)), { zeiten: [['x', '07:00', '99:99', 92.5], ['y', '20:00', '24:00', 4], ['z', '', '', 3]].map(z => ({ id: z[0], datum: '2026-12-1' + (z[0] === 'x' ? 7 : 5), mitarbeiterId: m, von: z[1], bis: z[2], pauseMin: 0, std: z[3] })) })] }).auftraege[0].zeiten.map(z => z.std), [X.a, X.ma[0]]);
  ok(alt.join() === '0,4,3', 'Beim Laden: 07:00 bis 99:99 zählt nicht mit, 24:00 und Stunden ohne Uhrzeit bleiben (' + alt + ')');
  await page.evaluate(([a, m]) => { finde('auftraege', a).zeiten.push({ id: 'x', datum: '2026-12-17', mitarbeiterId: m, von: '07:00', bis: '99:99', pauseMin: 0, std: 92.5 }); D = normalisieren(D); }, [X.a, X.ma[0]]); await geh('#/stunden/' + X.p);
  ok(await feld(X.a, '2026-12-17', 'bis').evaluate(e => e.classList.contains('fehlerfeld') && e.value === '99:99') && await page.textContent('tr[data-auf="' + X.a + '"] [data-std="2026-12-17"]') === '' && await page.textContent('tr[data-auf="' + X.a + '"] .zsum') === '4,00', 'Alter Eintrag bleibt sichtbar, rot und zählt nicht');
  await tippe(X.a, '2026-12-17', 'von', '8'); ok(await page.evaluate(a => { const z = finde('auftraege', a).zeiten.find(z => z.id === 'x'); return z && z.von === '08:00' && z.bis === '99:99' && z.std === 0; }, X.a), 'Nur das richtige Feld geändert: Eintrag bleibt stehen');
  const xlsxFalsch = await liste(); ok(xlsxFalsch.blaetter.Einzelzeiten.some(r => r.includes('99:99')) && xlsxFalsch.summe === 4, 'Excel: 99:99 steht als Text darin und zählt nicht');
  await tippe(X.a, '2026-12-17', 'bis', '1000'); ok(await page.evaluate(a => finde('auftraege', a).zeiten.find(z => z.id === 'x').std, X.a) === 2, 'Berichtigt: zählt wieder mit');

  // ---- 3. Steuerleiste ----
  ok(await page.locator('.stdsteuer .sgr').count() === 2 && await page.locator('.stdsteuer .btn').allTextContents().then(t => t.join('|')) === 'Beginn|← Woche|Heute|Woche →|1|2|3|4', 'Steuerleiste: links blättern, rechts die Wochen');
  await page.click('.stdsteuer [data-v="2"][data-a="stdWochen"]'); await page.waitForTimeout(150); ok(await page.locator('.stdsteuer [aria-pressed="true"]').allTextContents().then(t => t.join()) === '2' && await page.locator('th.woche').count() === 2, '„2“ zeigt zwei Wochen');
  for (const breite of [1400, 900, 600]) { await page.setViewportSize({ width: breite, height: 900 }); await page.waitForTimeout(80); ok(await page.evaluate(() => { const b = document.querySelector('.stdsteuer').getBoundingClientRect(); return b.right <= innerWidth + 1 && [...document.querySelectorAll('.stdsteuer .btn, .stdsteuer label')].every(e => { const r = e.getBoundingClientRect(); return r.right <= innerWidth && r.height < 50; }); }), 'Steuerleiste passt bei ' + breite + ' Pixeln'); }
  await page.setViewportSize({ width: 1400, height: 900 });

  // ---- 4. Stundenliste als Excel ----
  async function liste(id) {
    const r = await page.evaluate(async ([p, auftrag]) => {
      const dt = auftrag ? stundenDaten([finde('auftraege', auftrag)]) : stundenDaten(auftraegeDerPruefung(finde('pruefungen', p)).alle, 'Test'), blob = await MXExport.stundenXlsx(dt), buf = await blob.arrayBuffer(), w = new ExcelJS.Workbook(); await w.xlsx.load(buf);
      const blaetter = {}, formeln = []; let summe = null;
      w.worksheets.forEach(s => { const l = blaetter[s.name] = []; s.eachRow((z, nr) => { const v = []; z.eachCell({ includeEmpty: true }, c => { if (c.master !== c) return; const x = c.value; if (x && x.formula) formeln.push([s.name, c.address, x.formula, x.result]); v.push(x && x.formula ? x.result : x instanceof Date ? x.toISOString() : x); }); l.push(v); if (s.name === 'Übersicht' && v[0] === 'Gesamt' && summe == null) summe = z.getCell(5).value.result; }); });
      let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return { blaetter, formeln, summe, b64: btoa(s) };
    }, [X.p, id || '']); return r;
  }
  await page.evaluate(([a, b, m]) => {
    finde('auftraege', a).zeiten = []; finde('auftraege', b).zeiten = []; const z = (id, au, d, ma, von, bis, p, std) => finde('auftraege', au).zeiten.push({ id, datum: d, mitarbeiterId: ma, von, bis, pauseMin: p, std });
    z('1', a, '2026-12-14', m[0], '07:00', '15:30', 30, 8); z('2', b, '2026-12-15', m[0], '07:00', '11:00', 0, 4); z('3', a, '2026-12-15', m[0], '11:00', '15:00', 0, 4); z('4', a, '2027-01-04', m[1], '08:00', '10:15', 0, 2.25); z('5', b, '2027-01-04', 'gibtsnicht', '08:00', '09:00', 0, 1);
    finde('auftraege', a).richtzeit = 20; finde('auftraege', b).richtzeit = 0; }, [X.a, X.b, X.ma]);
  const L = await liste(); fs.writeFileSync(path.join(OUT, 'stundenliste.xlsx'), Buffer.from(L.b64, 'base64'));
  ok(Object.keys(L.blaetter).join() === 'Übersicht,Tage,Einzelzeiten', 'Drei Blätter: ' + Object.keys(L.blaetter).join(', '));
  ok(L.summe === 19.25, 'Gebucht insgesamt 19,25 Stunden: ' + L.summe);
  const ueb = L.blaetter['Übersicht'], name = X.kurz && X.kurz !== X.z ? X.kurz + ' · ' + X.z : X.z; ok(ueb.some(r => r[0] === name && r[4] === 14.25 && r[5] === 5.75), 'Zentrale mit Kürzel davor, Gebucht und Rest: ' + name);
  ok(ueb.some(r => r[0] === X.namen[0] && r[1] === 2 && r[2] === 16) && ueb.some(r => r[0] === 'Unbekannt' && r[2] === 1), 'Mitarbeiter mit Arbeitstagen, auch gelöschte zählen mit');
  ok(L.blaetter.Tage.some(r => r[0] === 'Summe KW 51') && L.blaetter.Tage.some(r => r[0] === 'Summe KW 1'), 'Tage: Summe je Kalenderwoche, auch über den Jahreswechsel');
  const zip = await JSZip.loadAsync(Buffer.from(L.b64, 'base64')), xml = (await Promise.all([1, 2, 3].map(n => zip.file('xl/worksheets/sheet' + n + '.xml').async('string')))).join('');
  ok(L.formeln.length > 30 && (xml.match(/<f>/g) || []).length === (xml.match(/<\/f><v>-?\d[\d.eE+-]*<\/v>/g) || []).length, 'Alle ' + L.formeln.length + ' Formeln haben schon ein Ergebnis (geschützte Ansicht)');
  ok(L.formeln.some(f => f[0] === 'Einzelzeiten' && f[3] === 16), 'Einzelzeiten: Summe je Mitarbeiter');
  ok(Object.keys((await liste(X.a)).blaetter).length === 3, 'Einzelner Auftrag: gleiche Liste');
  await page.evaluate(([a, b]) => { finde('auftraege', a).zeiten = []; finde('auftraege', b).zeiten = []; }, [X.a, X.b]); const leer = await liste();
  ok(Object.keys(leer.blaetter).join() === 'Übersicht' && leer.blaetter['Übersicht'].some(r => r[0] === 'Noch keine Zeiten gebucht.'), 'Ohne Zeiten: nur die Übersicht');

  // ---- 5. Hauptknopf steht in jedem Fenster links ----
  const quellen = ['app.js', 'ansichten.js', 'aktionen.js', 'einstellungen.js', 'werkzeuge.js', 'planung.js', 'gemeinsam.js'].map(f => path.join(H.APP, 'app/js', f)).filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
  ok(!/class="btn dezent" value="abbr"[^>]*>Abbrechen<\/button><button class="btn primaer"/.test(quellen), 'Hauptknopf links, „Abbrechen“ rechts daneben');
  ok(!fehler.length, 'Keine Programmfehler ' + fehler.join(' / '));
  await br.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(1); });
