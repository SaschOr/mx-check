// Gemeinsame Helfer für alle Tests: kleiner Webserver, Browser öffnen, Ergebnis zählen.
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const APP = path.resolve(process.env.MXCHECK_APP || path.join(__dirname, '..'));
const OUT = path.resolve(process.env.MXCHECK_TESTAUSGABE || path.join(__dirname, 'ausgabe'));
const DATEN = path.join(OUT, 'daten'); // hier legt daten/bauen.js die erfundenen Testdaten ab
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

function server(root) {
  root = root || APP;
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
      // mitarbeiter.js (echte Namen, nur lokal) wird nie ausgeliefert: die Tests laufen immer mit erfundenen Mitarbeitern
      if (!p.startsWith(root) || path.basename(p) === 'mitarbeiter.js' || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
    }).listen(0, '127.0.0.1', () => { s.adresse = 'http://127.0.0.1:' + s.address().port + '/MX%20Check%20starten.html'; res(s); });
  });
}
// MXCHECK_BROWSER=chrome nimmt das installierte Google Chrome. So läuft es auf GitHub: Die abgespeckte „Headless Shell“ 153
// von Playwright stürzt ab, sobald ein gemerkter Programmordner nach dem Neuladen wieder gelesen wird.
const browserStarten = () => chromium.launch(process.env.MXCHECK_BROWSER ? { channel: process.env.MXCHECK_BROWSER } : {});
function zaehler() {
  const z = { n: 0, fehler: 0 };
  z.ok = (b, t) => { z.n++; if (!b) z.fehler++; console.log((b ? 'OK     ' : 'FEHLER ') + t); return !!b; };
  z.ende = () => { console.log(z.fehler ? z.fehler + ' von ' + z.n + ' FEHLER' : 'Alles grün (' + z.n + ' Prüfungen)'); process.exit(z.fehler ? 1 : 0); };
  return z;
}
const KONTEXT = { acceptDownloads: true, viewport: { width: 1400, height: 900 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' };
// Neuer Browser-Kontext ohne Zugriff auf die Update-Prüfung im Internet
async function kontext(browser, opts) {
  const ctx = await browser.newContext(Object.assign({}, KONTEXT, opts || {}));
  await ctx.route('https://api.github.com/**', r => r.abort());
  // MXCHECK_TAGE=200: Browser-Uhr 200 Tage vorstellen, um zu sehen, ob Tests vom heutigen Datum abhängen
  const tage = +process.env.MXCHECK_TAGE || 0;
  if (tage) await ctx.addInitScript(ms => { const R = Date; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + ms); } static now() { return R.now() + ms; } }; }, tage * 864e5);
  return ctx;
}
const fensterZu = page => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
// Das Startfenster baut sich erst nach dem Laden der Seite auf (liest vorher den Browser-Speicher) → darauf warten
const lokalKlick = page => page.waitForSelector('[data-s="lokal"]', { state: 'attached' }).then(b => b.evaluate(x => x.click()));
// Programm über „Ohne Datendatei arbeiten“ starten, optional mit vorhandenen Daten (JSON-Text)
async function starten(page, srv, daten) {
  await page.goto(srv.adresse);
  if (daten) {
    const profil = await page.evaluate(() => window.MXCHECK_PROFIL);
    await page.evaluate(([k, t]) => localStorage.setItem(k, t), ['mxflow-daten-sicherung|' + profil, daten]);
    await page.goto(srv.adresse);
  }
  await lokalKlick(page);
  await page.waitForFunction(() => window.MXApp && MXApp.daten);
  await page.waitForTimeout(400); await fensterZu(page);
}
const datei = n => path.join(DATEN, n);
const lies = n => fs.readFileSync(datei(n), 'utf8');
function ausgabe(n) { const d = path.join(OUT, n); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); return d; }

module.exports = { APP, OUT, DATEN, server, browserStarten, zaehler, kontext, fensterZu, lokalKlick, starten, datei, lies, ausgabe };
