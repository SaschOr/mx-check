// Bedien-Test: lädt die Testdaten (aktuelles Format und Format von 1.0.4), öffnet alle Ansichten, löst alle Exporte aus,
// prüft deren Inhalt und führt eine zweite Datendatei zusammen.
const fs = require('fs'), path = require('path');
const H = require('./hilfe.js'); const { ok, ende } = H.zaehler();
const JSZip = require(path.join(H.APP, 'app/lib/jszip.min.js'));

async function zipText(buf) { // alle Texte einer xlsx/zip, auch aus verschachtelten Dateien
  const z = await JSZip.loadAsync(buf); let out = '';
  for (const n of Object.keys(z.files).sort()) { const e = z.files[n]; if (e.dir) continue; out += '\n=== ' + n + '\n' + (/\.(xlsx|zip)$/i.test(n) ? await zipText(await e.async('nodebuffer')) : await e.async('string')); }
  return out;
}
(async () => {
  const srv = await H.server(), browser = await H.browserStarten();
  for (const name of ['testdaten', 'testdaten_alt']) {
    const dir = H.ausgabe('smoke_' + name), log = [], ctx = await H.kontext(browser), page = await ctx.newPage();
    page.on('pageerror', e => log.push('PAGEERROR ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) log.push('CONSOLE ' + m.text()); });
    page.on('dialog', d => d.accept());
    await H.starten(page, srv, H.lies(name + '.json')); await page.evaluate(() => { ui.plModus = 'alle'; }); // die Prüflisten ganz, den Vorschlag prüft quartal_test.js
    const geh = async h => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(80); await H.fensterZu(page); };
    const D = await page.evaluate(() => JSON.parse(JSON.stringify(MXApp.daten)));
    const lebend = k => D[k].filter(x => !x.geloescht);
    ok(lebend('kunden').length === 4 && lebend('anlagen').length === 8 && lebend('auftraege').length === 19, name + ': Daten vollständig geladen');
    const kuerzel = await page.evaluate(() => MXApp.daten.anlagen.map(zKuerzel).join(' '));
    ok(kuerzel === (name === 'testdaten' ? 'HZ7 UZ1 UZ2 HZ5 UZ3 EZ1 UZ1 LACK' : kuerzel) && /^HZ\d+ UZ1 UZ2 HZ\d+ UZ3 /.test(kuerzel), name + ': Rollen ' + kuerzel);
    ok(D.anlagen.every(z => z.melder.every(r => r.art !== 'grenzwert' || (r.adresse === 'GW' && r.loop !== ''))), name + ': GW-Zeilen haben Linie und „GW“');
    ok(D.mitarbeiter.length === 4 && D.mitarbeiter.every(m => m.vorname && m.nachname), name + ': Mitarbeiter mit Vor- und Nachname');

    // alle Ansichten
    const ansichten = ['#/menu', '#/auftraege', '#/mitarbeiter', '#/daten', '#/einstellungen', '#/einstellungen/benutzer', '#/einstellungen/sicherung'];
    lebend('kunden').forEach(k => ansichten.push('#/kunde/' + k.id, ...['pruefungen', 'zentralen', 'fristen', 'daten'].map(t => '#/kunde/' + k.id + '/' + t)));
    lebend('anlagen').forEach(z => { ansichten.push('#/zentrale/' + z.id, '#/zentrale/' + z.id + '/bearbeiten'); Object.keys(z.pruefjahre || {}).forEach(j => ansichten.push('#/pruefliste/' + z.id + '/' + j)); });
    lebend('pruefungen').forEach(p => ansichten.push('#/pruefung/' + p.id, ...['listen', 'amx', 'akkus', 'stunden', 'abschluss'].map(t => '#/pruefung/' + p.id + '/' + t), '#/stunden/' + p.id));
    lebend('auftraege').forEach(a => { ansichten.push('#/auftrag/' + a.id); if (!a.pruefungId) ansichten.push('#/stunden/' + a.id); });
    let text = ''; const auffaellig = [];
    for (const h of ansichten) {
      await geh(h); const t = await page.evaluate(() => document.querySelector('#main').innerText);
      text += '##### ' + h + '\n' + t + '\n'; const m = t.match(/undefined|NaN|\[object Object\]|nicht gefunden/);
      if (t.trim().length < 20 || m) auffaellig.push(h + ' (' + (m ? m[0] : 'leer') + ')');
    }
    fs.writeFileSync(path.join(dir, 'ansichten.txt'), text);
    ok(!auffaellig.length, name + ': ' + ansichten.length + ' Ansichten ohne Auffälligkeit ' + auffaellig.join(', '));

    // Exporte
    await page.evaluate(() => { window.__download = []; const o = window.download; window.download = (b, n) => { window.__download.push(n + ', ' + b.size + ' Bytes'); return o(b, n); }; });
    // Echter Mausklick: Bei vielen Downloads per Skript-Klick kurz nacheinander verwirft Chrome einzelne (gemessen auf GitHub)
    const laden = async (sel, ziel) => {
      const vor = await page.evaluate(() => window.__download.length);
      const [d] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click(sel)]).catch(async e => {
        // Wo ist es hängen geblieben? Programm hat nichts erzeugt (Fehler im Programm) oder Browser hat nicht gespeichert
        const x = await page.evaluate(v => ({ erzeugt: window.__download.slice(v), seite: location.hash, meldungen: [...document.querySelectorAll('.toast')].map(t => t.textContent), sichtbar: document.visibilityState }), vor);
        throw new Error('Download ' + ziel + ' (' + sel + ') kam nicht an: ' + JSON.stringify(x) + ' ' + log.join(' | ') + ' · ' + e.message.split('\n')[0]);
      });
      const b = fs.readFileSync(await d.path()); fs.writeFileSync(path.join(dir, ziel + '__' + d.suggestedFilename().replace(/[^\w.\-äöüÄÖÜß]/g, '_')), b); return { b, name: d.suggestedFilename() };
    };
    const anzahl = { zip: 0, xlsx: 0, pdf: 0, stunden: 0 }, falsch = [];
    for (const p of lebend('pruefungen')) {
      const zs = lebend('anlagen').filter(z => z.kundeId === p.kundeId);
      await geh('#/pruefung/' + p.id + '/abschluss');
      const zip = await laden('[data-a="exportZip"]', 'pruefung_' + p.id), inhalt = await zipText(zip.b); anzahl.zip++;
      zs.forEach(z => { if (!inhalt.includes(z.tp)) falsch.push('Zip ' + p.id + ' ohne ' + z.tp); });
      await geh('#/pruefung/' + p.id + '/stunden'); const st = await laden('[data-a="exportStundenPruefung"]', 'stunden_' + p.id), stText = await zipText(st.b); anzahl.stunden++;
      D.auftraege.filter(a => a.pruefungId === p.id).forEach(a => { if (!stText.includes(a.auftragsnummer)) falsch.push('Stunden ' + p.id + ' ohne ' + a.auftragsnummer); });
      for (const z of zs) {
        await geh('#/pruefung/' + p.id + '/listen'); await page.$eval('[data-a="prueflisteOeffnen"][data-z="' + z.id + '"]', b => b.click()); await page.waitForTimeout(100); await H.fensterZu(page);
        const zeilen = await page.$$eval('table.pruef tbody tr', t => t.length); if (zeilen < z.melder.length) falsch.push('Prüfliste ' + z.name + ': ' + zeilen + ' von ' + z.melder.length + ' Zeilen');
        const x = await laden('[data-a="exportPLxlsx"]', 'pl_' + p.id), xt = await zipText(x.b); anzahl.xlsx++;
        z.melder.forEach(r => { if (r.ort && !xt.includes(r.ort)) falsch.push('Excel ' + z.name + ' ohne „' + r.ort + '“'); });
        const pdf = await laden('[data-a="exportPLpdf"]', 'pl_' + p.id); anzahl.pdf++; if (pdf.b.slice(0, 4).toString() !== '%PDF' || pdf.b.length < 3000) falsch.push('PDF ' + z.name);
      }
    }
    ok(anzahl.zip === 6 && anzahl.stunden === 6 && anzahl.xlsx === 14 && anzahl.pdf === 14 && !falsch.length, name + ': Exporte ' + JSON.stringify(anzahl) + ' ' + [...new Set(falsch)].slice(0, 8).join('; '));

    // reines Ansehen und Exportieren darf Zentralen und Aufträge nicht als geändert markieren
    const vorher = {}; ['anlagen', 'auftraege'].forEach(k => D[k].forEach(r => { vorher[r.id] = r.geaendert; }));
    const geaendert = await page.evaluate(v => ['anlagen', 'auftraege'].flatMap(k => MXApp.daten[k]).filter(r => v[r.id] !== r.geaendert).map(r => r.id), vorher);
    ok(!geaendert.length, name + ': Ansehen und Exportieren ändert nichts ' + geaendert.join(', '));

    // Datei eines zweiten PCs zusammenführen: neuer Haken, neue Zeit, neuer Kunde – vorhandene Zeiten bleiben
    const imp = await page.evaluate(() => {
      const d = JSON.parse(JSON.stringify(MXApp.daten)); const z = d.anlagen[1], j = '2026', r = z.melder[z.melder.length - 1].id;
      z.pruefjahre[j].haken[r] = Object.assign({}, z.pruefjahre[j].haken[r], { 1: true }); z.geaendert = Date.now() + 1000;
      const a = d.auftraege[0], n = a.zeiten.length; a.zeiten.push({ id: 'imp1', datum: '2026-12-30', mitarbeiterId: d.mitarbeiter[0].id, von: '07:00', bis: '15:00', pauseMin: 30, std: 7.5, geaendert: Date.now() + 1000 }); a.geaendert = Date.now() + 1000;
      d.kunden.push({ id: 'impK', name: 'Importkunde', geaendert: 1 });
      MXApp.zusammenfuehren(d); const E = MXApp.daten;
      return { haken: E.anlagen.find(x => x.id === z.id).pruefjahre[j].haken[r][1] === true, zeiten: E.auftraege.find(x => x.id === a.id).zeiten.length === n + 1, kunden: E.kunden.length === 5, mitarbeiter: E.mitarbeiter.filter(m => !m.geloescht).length === 4 };
    });
    ok(Object.values(imp).every(Boolean), name + ': Zusammenführen ' + JSON.stringify(imp));
    ok(!log.length, name + ': keine Fehler im Browser ' + log.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
