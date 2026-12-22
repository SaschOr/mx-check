// Update einspielen (1.7.1): nur geänderte Dateien, mehrere gleichzeitig, vorbereitete Sicherung, Wartehinweis, Störungen
const fs = require('fs'), path = require('path');
const H = require('./hilfe.js'); const { APP } = H; const OUT = H.ausgabe('update');
const JSZip = require(path.join(APP, 'app/lib/jszip.min.js'));
const { ok, ende } = H.zaehler();
const programm = {}; const rein = rel => { const p = path.join(APP, rel); if (fs.statSync(p).isDirectory()) fs.readdirSync(p).forEach(n => rein(rel + '/' + n)); else programm[rel] = fs.readFileSync(p); };
['app', 'Anleitung.txt', 'Changelog.txt', 'MX Check starten.html'].forEach(rein);
const GESAMT = Object.keys(programm).length - 1; // ohne Startdatei
async function paket(anders) { const z = new JSZip(); for (const n in programm) z.file('MX Check/' + n, anders[n] || programm[n]); for (const n in anders) if (!programm[n]) z.file('MX Check/' + n, anders[n]); return (await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })).toString('base64'); }
const plus = (n, t) => Buffer.concat([programm[n], Buffer.from(t)]);
(async () => {
  const srv = await H.server(), browser = await H.browserStarten();
  const ctx = await H.kontext(browser), page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(srv.adresse); await page.waitForFunction(() => window.MXApp);
  // Programmordner im Browser-Speicher, Schreibzugriffe zählen und auf Wunsch bremsen oder stören
  await page.evaluate(async dateien => {
    const root = await navigator.storage.getDirectory(), prog = await root.getDirectoryHandle('prog', { create: true });
    window.T = { geschrieben: [], jetzt: 0, max: 0, bremse: {}, stoerung: {} };
    const alt = FileSystemFileHandle.prototype.createWritable;
    window.T.ablegen = async (n, inhalt) => { let d = prog; const t = n.split('/'); for (const x of t.slice(0, -1)) d = await d.getDirectoryHandle(x, { create: true }); const w = await alt.call(await d.getFileHandle(t.at(-1), { create: true })); await w.write(inhalt); await w.close(); };
    window.T.lesen = async n => { let d = prog; const t = n.split('/'); for (const x of t.slice(0, -1)) d = await d.getDirectoryHandle(x); return (await d.getFileHandle(t.at(-1))).getFile(); };
    window.T.liste = async () => { const l = []; const d = await (await (await prog.getDirectoryHandle('daten', { create: true })).getDirectoryHandle('sicherungen', { create: true })).getDirectoryHandle('programm', { create: true }); for await (const e of d.values()) l.push(e.name); return l.sort(); };
    for (const n in dateien) await window.T.ablegen(n, Uint8Array.from(atob(dateien[n]), c => c.charCodeAt(0)));
    MXApp._test.ordnerSetzen(prog); D = normalisieren(leer()); // ohne Datendatei: nur der Programmordner zählt hier
    FileSystemFileHandle.prototype.createWritable = async function (...a) {
      const w = await alt.apply(this, a), name = this.name, zu = w.close.bind(w); T.geschrieben.push(name); T.jetzt++; T.max = Math.max(T.max, T.jetzt);
      w.close = async () => { try { const ms = T.bremse[name] || (/\.zip$/.test(name) && T.bremse.zip); if (ms) await new Promise(r => setTimeout(r, ms)); if (T.stoerung[name]) { T.stoerung[name]--; await w.abort(); throw new Error('simulierte Störung'); } await zu(); } finally { T.jetzt--; } };
      return w;
    };
  }, Object.fromEntries(Object.entries(programm).map(([n, b]) => [n, b.toString('base64')])));
  const update = zip => page.evaluate(async b64 => {
    T.geschrieben = []; T.max = 0; const hinweise = new Set(); const uhr = setInterval(() => { const e = document.querySelector('.updhinweis'); if (e && e.textContent) hinweise.add(e.textContent); }, 50);
    const t = performance.now(); let fehler = null; try { await MXApp._test.updateEinspielen(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'x.zip')); } catch (e) { fehler = e.message; }
    clearInterval(uhr); const f = document.querySelector('#updFenster');
    return { fehler, ms: performance.now() - t, geschrieben: T.geschrieben.filter(n => !/\.zip$/.test(n)), zips: T.geschrieben.filter(n => /\.zip$/.test(n)).length, max: T.max, hinweise: [...hinweise], text: f && f.querySelector('.updtext').textContent, sicherungen: await T.liste() };
  }, zip);
  const stimmt = (soll) => page.evaluate(async soll => { for (const n in soll) { const b = new Uint8Array(await (await T.lesen(n)).arrayBuffer()), s = atob(soll[n]); if (b.length !== s.length || b.some((x, i) => x !== s.charCodeAt(i))) return n; } return ''; }, Object.fromEntries(Object.entries(soll).map(([n, b]) => [n, b.toString('base64')])));

  // Sicherung im Hintergrund: einmal je Version, leere Reste werden ersetzt
  const vorab = () => page.evaluate(async () => { const r = await MXApp._test.programmSicherungVorab(); return { r, l: await T.liste() }; });
  await page.evaluate(() => T.ablegen('daten/sicherungen/programm/programm_v' + VERSION + '_2026-01-01_080000.zip', ''));
  const v1 = await vorab(), v2 = await vorab();
  ok(v1.r && v1.l.length === 1 && v1.l[0] === v1.r, 'Sicherung im Hintergrund angelegt, leerer Rest entfernt: ' + v1.l);
  ok(v2.r === v1.r && v2.l.length === 1, 'zweiter Start: keine zweite Sicherung');

  let u = await update(await paket({}));
  ok(!u.fehler && !u.geschrieben.length && !u.zips && u.sicherungen.length === 1, 'gleiche Version: keine Datei geschrieben, vorbereitete Sicherung benutzt');
  ok(new RegExp('^Fertig in .*Sekunden?, 0 von ' + GESAMT + ' Dateien geändert\\.').test(u.text) && u.text.includes(v1.r), 'Fenster am Ende: ' + u.text.replace('\n', ' | '));

  // Geänderte und neue Dateien gleichzeitig, mit Wartezeit wie in Edge
  const anders = { 'app/js/daten.js': plus('app/js/daten.js', '\n// neu'), 'app/js/exporte.js': plus('app/js/exporte.js', '\n// neu'), 'app/style.css': plus('app/style.css', '\n/* neu */'), 'app/js/ganzneu.js': Buffer.from('// neu'), 'app/neu/tief/x.js': Buffer.from('// x') };
  await page.evaluate(() => { T.bremse = { 'daten.js': 4500, 'exporte.js': 4500 }; });
  const lauf = update(await paket(anders)); await page.waitForTimeout(4100); await page.screenshot({ path: path.join(OUT, 'warten.png') }); u = await lauf; await page.screenshot({ path: path.join(OUT, 'fertig.png') });
  ok(!u.fehler && u.geschrieben.sort().join() === 'daten.js,exporte.js,ganzneu.js,style.css,x.js', 'nur geänderte und neue Dateien geschrieben: ' + u.geschrieben);
  ok(u.max >= 3 && u.ms < 8000, 'gleichzeitig geschrieben: ' + u.max + ' Dateien, ' + Math.round(u.ms) + ' ms statt über 9000');
  ok(u.hinweise.includes('Der Browser prüft gerade 2 Dateien, bitte warten.'), 'Hinweis bei Wartezeit: ' + u.hinweise);
  ok(u.text.includes('5 von ' + (GESAMT + 2) + ' Dateien geändert'), 'Zahl der geänderten Dateien: ' + u.text.split('\n')[0]);
  ok(await stimmt(Object.assign({}, programm, anders)) === '', 'Programmordner wie im Paket');
  ok(await page.$eval('.updhinweis', e => e.hidden), 'Wartehinweis am Ende weg');

  // Vorhandene Sicherung passt nicht mehr zum Programmordner → neue, bevor geschrieben wird
  u = await update(await paket({}));
  ok(!u.fehler && u.zips === 1 && u.sicherungen.length === 2 && u.geschrieben.length === 3, 'unpassende Sicherung: neue angelegt (' + u.sicherungen.length + ')');
  const inhalt = await JSZip.loadAsync(Buffer.from(await page.evaluate(async n => { const b = new Uint8Array(await (await T.lesen('daten/sicherungen/programm/' + n)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); }, u.sicherungen.at(-1)), 'base64'));
  ok((await inhalt.file('app/js/daten.js').async('nodebuffer')).equals(anders['app/js/daten.js']) && !!inhalt.file('MX Check starten.html'), 'neue Sicherung enthält den Stand vor dem Update');
  // Beschädigte Sicherung wird nicht benutzt
  await page.evaluate(async l => { for (const n of l) await T.ablegen('daten/sicherungen/programm/' + n, 'kaputt'); T.bremse = { zip: 3700 }; }, u.sicherungen);
  u = await update(await paket({})); ok(!u.fehler && u.zips === 1 && u.hinweise.includes('Der Browser prüft gerade die Datei, bitte warten.'), 'beschädigte Sicherung: neue angelegt, Hinweis auch dabei');
  await page.evaluate(() => { T.bremse = {}; });

  // Sicherung misslingt → Programm bleibt unberührt
  await page.evaluate(async l => { for (const n of l) await T.ablegen('daten/sicherungen/programm/' + n, 'kaputt'); MXApp._test.sichStoerung('fehler'); }, u.sicherungen);
  u = await update(await paket(anders)); await page.evaluate(() => MXApp._test.sichStoerung(null));
  ok(u.fehler && !u.geschrieben.length && u.text === null && await stimmt({ 'app/js/daten.js': programm['app/js/daten.js'] }) === '', 'ohne Sicherung kein Update: ' + u.fehler);
  // Einmalige Störung → zweiter Versuch, dauerhafte → klare Meldung
  await page.evaluate(() => { T.stoerung = { 'daten.js': 1 }; });
  u = await update(await paket(anders)); ok(!u.fehler && await stimmt(anders) === '', 'einmalige Störung: zweiter Versuch klappt');
  await page.evaluate(() => { T.stoerung = { 'exporte.js': 9 }; });
  u = await update(await paket({})); ok(/Update unvollständig, nicht geschrieben: app\/js\/exporte\.js\./.test(u.fehler) && u.text === null, 'dauerhafte Störung: ' + u.fehler);
  await page.evaluate(() => { T.stoerung = {}; });
  u = await update(await paket({})); ok(!u.fehler && u.geschrieben.join() === 'exporte.js' && await stimmt(programm) === '', 'danach noch einmal: nur die fehlende Datei');
  ok(!errs.length, 'keine Fehler im Browser ' + errs.join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
