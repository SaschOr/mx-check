// Sicherungen: einsortieren und aufräumen, Störungen beim Schreiben, zweiter Sicherungsort, wiederherstellen
// (auch aus altem Format), Update aus einer Zip-Datei einspielen.
const fs = require('fs'), path = require('path');
const H = require('./hilfe.js'); const { APP } = H; const OUT = H.ausgabe('sicherungen');
const JSZip = require(path.join(APP, 'app/lib/jszip.min.js'));
const { ok, ende } = H.zaehler();
(async () => {
  // Update-Paket wie ein Release-Zip (Ordner „MX Check/…“)
  const z = new JSZip(); const add = (rel) => { const p = path.join(APP, rel); if (fs.statSync(p).isDirectory()) fs.readdirSync(p).forEach(n => add(path.join(rel, n))); else z.file('MX Check/' + rel.split(path.sep).join('/'), fs.readFileSync(p)); };
  ['app', 'Anleitung.txt', 'Changelog.txt', 'MX Check starten.html'].forEach(add);
  const updZip = (await z.generateAsync({ type: 'nodebuffer' })).toString('base64');
  const kleinZip = (await new JSZip().file('app/js/app.js', "const VERSION = '1.0.0';").generateAsync({ type: 'nodebuffer' })).toString('base64');
  const daten = H.lies('testdaten.json');
  const alt104 = H.lies('testdaten_alt.json');
  const srv = await H.server(), base = srv.adresse;
  const browser = await H.browserStarten();
  for (const ohneMove of [false, true]) {
    console.log('--- Lauf ' + (ohneMove ? 'ohne move() (Kopieren + Löschen)' : 'mit move()'));
    const ctx = await H.kontext(browser, { viewport: { width: 1300, height: 900 } });
    const page = await ctx.newPage(); const toasts = []; const errs = [];
    page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
    await page.exposeFunction('__toast', t => toasts.push(t));
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('toast')) window.__toast(n.textContent); }))).observe(document.body, { childList: true, subtree: true })));
    await page.goto(base);
    // Programmordner in OPFS mit 25 alten Sicherungen aufbauen
    await page.evaluate(async ([daten, kleinZip, ohneMove, alt104]) => {
      const root = await navigator.storage.getDirectory(); try { await root.removeEntry('prog', { recursive: true }); } catch (e) {} try { await root.removeEntry('zweit', { recursive: true }); } catch (e) {}
      const prog = await root.getDirectoryHandle('prog', { create: true }); const dd = await prog.getDirectoryHandle('daten', { create: true }); const sd = await dd.getDirectoryHandle('sicherungen', { create: true });
      const w = async (dir, n, inhalt) => { const fh = await dir.getFileHandle(n, { create: true }); const s = await fh.createWritable(); await s.write(inhalt); await s.close(); };
      const roh = JSON.parse(daten); roh.meta.appVersion = '1.4.0'; await w(dd, DATEINAME, JSON.stringify(roh));
      await w(prog, 'MX Check starten.html', 'x');
      const zipBytes = Uint8Array.from(atob(kleinZip), c => c.charCodeAt(0));
      const vers = ['1.0.1', '1.0.2', '1.0.3', '1.0.4', '1.1.0', '1.1.1', '1.2.0', '1.2.1', '1.2.2', '1.2.3', '1.2.4', '1.2.5'];
      for (let i = 0; i < vers.length; i++) { const d = '2026-12-' + String(10 + i).padStart(2, '0'); await w(sd, 'programm_v' + vers[i] + '_' + d + '_0800.zip', new Blob([zipBytes])); await w(sd, 'mxcheck-daten_vor-v' + vers[i] + '_' + d + '_0801.json', i === 0 ? alt104 : daten); }
      for (let i = 1; i <= 13; i++) await w(sd, 'mxcheck-daten_taeglich_2026-12-' + String(i).padStart(2, '0') + '_0700.json', daten);
      for (let i = 1; i <= 3; i++) await w(sd, 'mxcheck-daten_vor-import_2026-12-1' + i + '_1200.json', daten);
      await w(sd, 'mxcheck-daten_manuell_2026-12-15_1700.json', daten); await w(sd, 'irgendwas.json', '{}');
      await kvSet(ORDNER_KEY, prog);
    }, [daten, kleinZip, ohneMove, alt104]);
    if (ohneMove) await page.addInitScript(() => { delete FileSystemHandle.prototype.move; delete FileSystemFileHandle.prototype.move; });
    await page.reload(); await page.waitForSelector('[data-s="ordner"]');
    // Doppelklick auf „Starten“: Startfenster muss sofort da sein, Start darf nur einmal laufen
    await page.evaluate(() => {
      window.__startTexte = []; new MutationObserver(() => { const f = document.querySelector('#startFenster'); if (f) window.__startTexte.push(f.textContent); }).observe(document.body, { childList: true, subtree: true, characterData: true });
      const b = document.querySelector('[data-s="ordner"]'); b.click(); b.click();
    });
    await page.waitForTimeout(50);
    ok(await page.$('#startFenster') !== null, 'Startfenster erscheint sofort: ' + (await page.textContent('#startFenster').catch(() => '-')));
    await page.waitForFunction(() => !document.querySelector('#startFenster'), null, { timeout: 60000 });
    const fort = (await page.evaluate(() => window.__startTexte)).filter(t => /neu geordnet/.test(t)).pop() || '';
    ok(/Sicherungen werden neu geordnet \(\d+ von 41\)/.test(fort), 'Fortschritt beim Einsortieren: ' + fort);
    await page.waitForTimeout(4000);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    const stand = () => page.evaluate(async () => { const root = await navigator.storage.getDirectory(); const sd = await (await (await root.getDirectoryHandle('prog')).getDirectoryHandle('daten')).getDirectoryHandle('sicherungen'); const o = {}; for await (const e of sd.values()) { if (e.kind === 'file') (o['/'] = o['/'] || []).push(e.name); else { o[e.name] = []; for await (const f of e.values()) o[e.name].push(f.name); o[e.name].sort(); } } return o; });
    let s = await stand(); fs.writeFileSync(path.join(OUT, 'stand_' + (ohneMove ? 'kopie' : 'move') + '.json'), JSON.stringify(s, null, 1));
    const heute = await page.evaluate(() => heute()); const V = await page.evaluate(() => VERSION);
    ok(s.taeglich.length === 10 && s.taeglich.some(n => n.includes('_taeglich_' + heute)), 'täglich: 10 behalten, heutige neu angelegt (' + s.taeglich.length + ')');
    ok(s['vor-update'].length === 5 && s['vor-update'].filter(n => n.includes('vor-v' + V + '_')).length === 1, 'vor-update: letzte 5 inkl. neuer vor 1.4.1 (' + s['vor-update'].join(', ') + ')');
    ok(s.programm.length === 5 && s.programm.some(n => n.includes('1.2.5')) && !s.programm.some(n => n.includes('1.0.1_')), 'programm: letzte 5 (' + s.programm.join(', ') + ')');
    ok(s['vor-import'].length === 3 && s.manuell.length === 1, 'vor-import 3 und manuell 1 unverändert');
    ok(JSON.stringify(s['/']) === '["irgendwas.json"]', 'unbekannte Datei bleibt im Hauptordner');
    ok(toasts.some(t => /Sicherungen neu geordnet: 41 Dateien/.test(t)), 'Hinweis „neu geordnet“: ' + (toasts.find(t => /neu geordnet/.test(t)) || '-'));
    // Übersicht + Liste
    await page.evaluate(() => { location.hash = '#/einstellungen/sicherung'; }); await page.waitForTimeout(800);
    const info = await page.textContent('#sicherungInfo'); ok(/Letzte Sicherung: .*Täglich|Letzte Sicherung: .*Vor Update/.test(info) && /\d+ Dateien · [\d,]+ (MB|KB)/.test(info), 'Übersicht: ' + info.replace(/\s+/g, ' '));
    const zeilen = await page.$$eval('#sicherungListe tbody tr', t => t.length); ok(zeilen === 10 + 5 + 3 + 1 + 1, 'Liste ohne Programm-Zips: ' + zeilen + ' Zeilen');
    if (!ohneMove) { await page.screenshot({ path: path.join(OUT, 'sicherungen_hell.png'), fullPage: true }); }
    // Störungen beim Schreiben
    for (const st of ['abschneiden', 'fehler']) {
      toasts.length = 0; const r = await page.evaluate(async st => { MXApp._test.sichStoerung(st); const n = await MXApp._test.sicherungAnlegen('{"a":1,"b":"' + 'x'.repeat(5000) + '"}', 'manuell'); MXApp._test.sichStoerung(null); return n; }, st);
      const s2 = await stand();
      ok(r === null && s2.manuell.length === 1 && toasts.some(t => /Sicherung fehlgeschlagen/.test(t)), 'Störung „' + st + '“: Meldung, keine kaputte Datei (' + (toasts[0] || '') + ')');
    }
    const r3 = await page.evaluate(async () => { MXApp._test.sichStoerung('einmal-abschneiden'); const n = await MXApp._test.sicherungAnlegen('{"a":2}', 'manuell'); MXApp._test.sichStoerung(null); return n; });
    s = await stand(); ok(r3 && s.manuell.length === 2, 'einmal abgeschnitten → zweiter Versuch klappt');
    await page.evaluate(() => { location.hash = '#/einstellungen/benutzer'; location.hash = '#/einstellungen/sicherung'; }); await page.waitForTimeout(300);
    ok(!/Sicherung fehlgeschlagen/.test(await page.textContent('#main')), 'Fehlerkasten nach erfolgreicher Sicherung weg');
    // Zweiter Sicherungsort
    const z2 = await page.evaluate(async () => { const root = await navigator.storage.getDirectory(); const zd = await root.getDirectoryHandle('zweit', { create: true }); MXApp._test.sich2Setzen(zd); const r = await MXApp._test.sich2Nachziehen(); const l = []; for await (const e of zd.values()) l.push(e.name); return { r, l }; });
    ok(z2.r && z2.l.filter(n => n.endsWith('.json')).length === 1 && z2.l.some(n => n.includes('_taeglich_' + heute)) && z2.l.includes('.mxcheck-sicherungsort'), 'zweiter Ort: neueste tägliche kopiert + Kennung (' + z2.l.join() + ')');
    // Wiederherstellen: Daten ändern, dann tägliche von heute zurückholen
    const vorher = await page.evaluate(() => MXApp.daten.kunden.filter(k => !k.geloescht).length);
    await page.evaluate(() => { MXApp.daten.kunden.filter(k => !k.geloescht).slice(0, 2).forEach(k => { k.geloescht = true; k.geaendert = Date.now(); }); const z = MXApp.daten.anlagen.find(a => !a.geloescht && a.melder.length); z.pruefjahre['2026'] = z.pruefjahre['2026'] || { haken: {}, quartale: {} }; z.pruefjahre['2026'].haken = z.pruefjahre['2026'].haken || {}; z.pruefjahre['2026'].haken[z.melder[0].id] = Object.assign({}, z.pruefjahre['2026'].haken[z.melder[0].id], { 4: !((z.pruefjahre['2026'].haken[z.melder[0].id] || {})[4]) }); speichern(); location.hash = '#/einstellungen/benutzer'; });
    await page.waitForTimeout(700); await page.evaluate(() => { location.hash = '#/einstellungen/sicherung'; }); await page.waitForTimeout(800);
    await page.locator('#sicherungListe tbody tr', { hasText: 'Täglich' }).first().locator('button').click(); await page.waitForTimeout(500);
    const dlg = await page.textContent('#dialog'); ok(/Sicherung wiederherstellen\?/.test(dlg) && /Kunden/.test(dlg), 'Vergleichsfenster erscheint');
    const anders = await page.$$eval('#dialog tr.anders td:first-child', t => t.map(x => x.textContent)); ok(anders.includes('Kunden') && anders.includes('Prüflisten-Haken'), 'Vergleich markiert Unterschied: ' + anders.join(', '));
    if (!ohneMove) await page.screenshot({ path: path.join(OUT, 'wiederherstellen_dialog.png') });
    await page.click('#dialog button[value="ok"]'); await page.waitForTimeout(1500);
    const nachher = await page.evaluate(() => MXApp.daten.kunden.filter(k => !k.geloescht).length);
    s = await stand(); ok(nachher === vorher && s['vor-wiederherstellen'] && s['vor-wiederherstellen'].length === 1, 'wiederhergestellt (' + nachher + ' Kunden) + Sicherung „vor-wiederherstellen“');
    const dateiOk = await page.evaluate(async () => { const root = await navigator.storage.getDirectory(); const t = await (await (await (await root.getDirectoryHandle('prog')).getDirectoryHandle('daten')).getFileHandle(DATEINAME)).getFile(); const d = JSON.parse(await t.text()); return d.kunden.filter(k => !k.geloescht).length; });
    ok(dateiOk === vorher, 'Datendatei enthält wiederhergestellten Stand');
    // Alte Sicherung (Export aus 1.0.4) wiederherstellen → Migration
    await page.evaluate(() => { location.hash = '#/einstellungen/benutzer'; location.hash = '#/einstellungen/sicherung'; }); await page.waitForTimeout(800);
    const btn = await page.$$eval('#sicherungListe tbody tr', t => t.findIndex(r => /Vor Update auf 1.0.1/.test(r.textContent)));
    ok(btn < 0, 'vor-v1.0.1 wurde aufgeräumt (nicht in Liste)');
    const migr = await page.evaluate(async alt => { const vorM = MXApp.daten.mitarbeiter.length; await sichWiederherstellenDialog(alt, 'Test 1.0.4'); document.querySelector('#dialog button[value="ok"]').click(); await new Promise(r => setTimeout(r, 1500)); const d = MXApp.daten; return { v: d.meta.appVersion, rolle: d.anlagen.filter(a => !a.geloescht).every(a => a.rolleArt), ma: d.mitarbeiter.filter(m => !m.geloescht).every(m => 'nachname' in m) }; }, alt104);
    ok(migr.v === V && migr.rolle && migr.ma, 'alte Sicherung (1.0.4) migriert: ' + JSON.stringify(migr));
    // Browser-Kopie zu groß
    toasts.length = 0;
    await page.evaluate(async () => { MXApp._test.idbStoerung(true); const orig = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/^mxflow-daten-sicherung/.test(k)) throw new DOMException('voll', 'QuotaExceededError'); return orig.call(this, k, v); }; await jetztSpeichern(); await jetztSpeichern(); location.hash = '#/einstellungen/benutzer'; location.hash = '#/einstellungen/sicherung'; });
    await page.waitForTimeout(500);
    ok(toasts.filter(t => /Zusatzkopie im Browser ließ sich nicht speichern/.test(t)).length === 1, 'Browser-Kopie scheitert: Meldung genau einmal');
    ok(/Zusatzkopie im Browser ließ sich nicht speichern/.test(await page.textContent('#main')), 'Browser-Kopie scheitert: Info-Kasten in Sicherungen'); await page.evaluate(() => MXApp._test.idbStoerung(false));
    if (!ohneMove) { await page.evaluate(() => { document.documentElement.classList.add('dunkel'); }); await page.screenshot({ path: path.join(OUT, 'sicherungen_dunkel.png'), fullPage: true }); await page.evaluate(() => document.documentElement.classList.remove('dunkel')); }
    // Update einspielen → Programm-Sicherung im Unterordner, weiter 5
    await page.evaluate(async b64 => { const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const root = await navigator.storage.getDirectory(); const prog = await root.getDirectoryHandle('prog'); const app = await prog.getDirectoryHandle('app', { create: true }); const js = await app.getDirectoryHandle('js', { create: true }); const fh = await js.getFileHandle('app.js', { create: true }); const w = await fh.createWritable(); await w.write("const VERSION = '1.4.1-vorab.1';"); await w.close(); await MXApp._test.updateEinspielen(new File([bytes], 'MX-Check_v1.4.1.zip')); }, updZip);
    await page.waitForTimeout(800); s = await stand();
    ok(s.programm.length === 5 && s.programm.some(n => n.startsWith('programm_v' + V + '_')) && !(s['/'] || []).some(n => /\.zip$/.test(n)), 'Update: Programm-Sicherung in programm/, 5 behalten (' + s.programm.join(', ') + ')');
    ok(errs.length === 0, 'keine Fehler im Browser ' + errs.join(' | '));
    await ctx.close();
  }
  // ---- Große Datendatei (1.11.0): erst nach einer Ruhepause speichern, mehr Zeit für langsame Laufwerke ----
  {
    const ctx = await H.kontext(browser), page = await ctx.newPage(); await H.starten(page, srv);
    const r = await page.evaluate(async () => {
      const warte = ms => new Promise(f => setTimeout(f, ms)), echt = browserKopieSchreiben, aus = {}; let n = 0; browserKopieSchreiben = function (j) { n++; return echt(j); };
      while (saving || dirty) await warte(50); n = 0; aus.klein = speicherPause(); speichern(); await warte(900); aus.kleinN = n;
      const grenze = GROSSE_DATEI.ab; GROSSE_DATEI.ab = 1; n = 0; for (let i = 0; i < 4; i++) { speichern(); await warte(700); } aus.beimTippen = n; await warte(2300); aus.danach = n; aus.sauber = !dirty;
      GROSSE_DATEI.hoechstens = 1500; n = 0; for (let i = 0; i < 5; i++) { speichern(); await warte(500); } aus.hoechstens = n; while (saving || dirty) await warte(50); GROSSE_DATEI.hoechstens = 15000;
      n = 0; speichern(); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); await warte(300); aus.verdeckt = n; delete document.visibilityState;
      GROSSE_DATEI.ab = grenze; browserKopieSchreiben = echt; aus.frist = [dateiFrist(1000), dateiFrist(55e6)].join(); return aus;
    });
    ok(r.klein === 500 && r.kleinN === 1, 'Kleine Datendatei speichert wie bisher nach 0,5 s'); ok(r.beimTippen === 0 && r.danach === 1 && r.sauber, 'Große Datendatei: während zügiger Eingaben nicht, danach einmal'); ok(r.hoechstens >= 1, 'aber spätestens nach der Höchstzeit'); ok(r.verdeckt === 1, 'Fenster verdeckt: sofort'); ok(r.frist === '15000,70000', 'Zeitgrenze wächst mit der Größe: ' + r.frist);
    await ctx.close();
  }
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
