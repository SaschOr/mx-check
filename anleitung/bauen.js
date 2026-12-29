// Baut aus app/js/hilfetexte.js die Bilder der Hilfe, die ausführliche Anleitung (PDF) und den Spickzettel (PDF, 1 Seite).
// Aufruf (vorher „npm ci“ im Ordner tests):
//   node anleitung/bauen.js bilder [Ordner]   app/js/hilfebilder.js neu erzeugen (nach sichtbaren Änderungen am Programm); Ordner: Bilder zum Ansehen
//   node anleitung/bauen.js pdf <Zielordner>  MX-Check_Anleitung.pdf und MX-Check_Spickzettel.pdf (macht auf GitHub der Release-Workflow)
// Alle Bilder zeigen nur erfundene Kunden (uebung/beispieldaten.js).
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
process.env.LANGUAGE = 'de'; process.env.LANG = 'de_DE.UTF-8'; // Datumsfelder deutsch
const REPO = path.join(__dirname, '..'), H = require(path.join(REPO, 'tests/hilfe.js'));
const TAG = '2026-12-22', JETZT = TAG + 'T09:20:00+01:00', BREITE = 1120; // fester Tag, damit sich die Bilder nur mit dem Programm ändern
const VERSION = fs.readFileSync(path.join(REPO, 'app/js/app.js'), 'utf8').match(/const VERSION = '([^']+)'/)[1];
const laden = (datei, name) => { const window = {}; new Function('window', fs.readFileSync(path.join(REPO, 'app/js', datei), 'utf8'))(window); if (!window[name]) throw new Error(datei + ' ist leer'); return window[name]; };
const T = laden('hilfetexte.js', 'MXCHECK_HILFE');

// ---------- Bilder ----------
async function bilder(zeigen) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mxcheck-bilder-'));
  const r = spawnSync(process.execPath, [path.join(REPO, 'uebung/beispieldaten.js'), tmp, TAG], { env: Object.assign({}, process.env, { BILDER: '1' }), encoding: 'utf8' }); if (r.status !== 0) throw new Error('Beispieldaten: ' + r.stdout + r.stderr);
  const daten = fs.readFileSync(path.join(tmp, 'mxcheck-beispiel_' + TAG + '.json'), 'utf8'), aus = {};
  const srv = await H.server(REPO), br = await H.browserStarten(), ctx = await H.kontext(br, { viewport: { width: BREITE, height: 760 }, deviceScaleFactor: 1.5 }), p = await ctx.newPage();
  p.on('pageerror', e => { console.error('FEHLER im Browser: ' + e.message); process.exitCode = 1; });
  await p.clock.setFixedTime(new Date(JETZT));
  const STIL = '.version{display:none!important}.kopfaus header{display:none!important}*{caret-color:transparent!important}.toast{display:none!important}';
  const nimm = async (name, clip, breite = BREITE) => {
    // Versionsnummern (sonst wären die Bilder mit jeder Version veraltet) und englische Browser-Beschriftung ersetzen
    await p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), l = []; while (w.nextNode()) l.push(w.currentNode); l.forEach(t => { if (t.data.includes(VERSION)) t.data = t.data.replace(/Version \S+( · )?/, ''); });
      document.querySelectorAll('dialog[open] input[type=file]:not([hidden])').forEach(i => { const s = document.createElement('span'); s.textContent = 'Datei auswählen   Keine ausgewählt'; s.style.cssText = 'flex:1;border:1px solid #c9ced6;border-radius:6px;padding:7px 10px;font-size:14px;white-space:pre;color:#1f2328'; i.replaceWith(s); }); });
    await p.mouse.move(breite - 5, 755); await p.waitForTimeout(350);
    let png; if (typeof clip === 'string') png = await (await p.waitForSelector(clip)).screenshot(); else png = await p.screenshot({ clip: Object.assign({ x: 0, y: 0, width: breite }, typeof clip === 'number' ? { height: clip } : clip) });
    aus[name] = await p.evaluate(async u => { const i = new Image(); i.src = u; await i.decode(); const k = document.createElement('canvas'), f = Math.min(1, 1400 / i.width); k.width = Math.round(i.width * f); k.height = Math.round(i.height * f); k.getContext('2d').drawImage(i, 0, 0, k.width, k.height); return k.toDataURL('image/webp', 0.72); }, 'data:image/png;base64,' + png.toString('base64'));
    if (zeigen) { fs.mkdirSync(zeigen, { recursive: true }); fs.writeFileSync(path.join(zeigen, name + '.webp'), Buffer.from(aus[name].split(',')[1], 'base64')); }
  };
  // Startfenster, bevor etwas geladen ist
  await p.goto(srv.adresse); await p.addStyleTag({ content: STIL }); await p.waitForSelector('.startbox'); await nimm('startfenster', '.startbox');
  await H.starten(p, srv, daten); await p.addStyleTag({ content: STIL });
  await p.evaluate(() => { D.meta.letzterExport = '2026-12-21T15:00:00Z'; benutzerSetzen({ maId: alle('mitarbeiter').find(m => m.name === 'Anna Beispiel').id }); fileHandle = { name: 'mxcheck-daten.json' }; modus = 'datei'; dirty = false; hilfeHinweisZu = true; kopfBenutzer(); statusAnzeigen(); neuZeichnen(); });
  const id = await p.evaluate(() => { const k = n => alle('kunden').find(k => k.name.indexOf(n) === 0).id, pr = (n, q) => alle('pruefungen').find(p => p.kundeId === k(n) && p.status === 'offen').id, pa = k('Papierwerk'); return { papier: pa, p: pr('Papierwerk'), klinik: pr('Klinikum'), z: zentralenVon(pa).map(z => z.id), a: alle('auftraege').find(a => a.kundeId === pa && a.art === 'Reparatur' && a.pruefungId === pr('Papierwerk') && a.zeiten.length).id, plan: alle('pruefungen').find(p => p.kundeId === pa && p.status === 'offen').id }; });
  const hin = async h => { await p.evaluate(h => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); location.hash = h; }, h); await p.waitForTimeout(350); await p.evaluate(() => { if (document.activeElement) document.activeElement.blur(); scrollTo(0, 0); }); };
  await hin('#/menu'); await nimm('menu', 520);
  await p.click('[data-a="kundeNeuDialog"]'); await p.fill('#dKName', 'Kaufhaus Testlingen'); await p.fill('#dKStr', 'Marktgasse 3'); await p.fill('#dKPlz', '00303'); await p.fill('#dKOrt', 'Testlingen'); await p.fill('#dTP', '6-000303-000-03'); await p.evaluate(() => document.activeElement.blur()); await nimm('neuerkunde', '#dialog');
  await hin('#/kunde/' + id.papier + '/zentralen'); await p.click('[data-a="zentraleNeuDialog"]'); await p.fill('#dTP', '6-000101-000-01-004'); await p.fill('#dName', 'Sprinklerzentrale'); await p.evaluate(() => document.activeElement.blur()); await nimm('zentraleneu', '#dialog');
  await hin('#/zentrale/' + id.z[1] + '/bearbeiten'); await nimm('zentrale', 700);
  await hin('#/pruefung/' + id.p + '/listen'); await nimm('pruefung', 740);
  await p.evaluate(() => document.documentElement.classList.add('kopfaus')); await hin('#/pruefung/' + id.p + '/abschluss'); await nimm('export', '[data-bereich="pruefung:export"]');
  await hin('#/pruefung/' + id.p + '/stunden'); await nimm('planung', '[data-bereich="pruefung:planung"]'); await hin('#/pruefung/' + id.p + '/akkus'); await p.evaluate(() => { const l = [...document.querySelectorAll('[data-bereich="pruefung:akkus"] tbody tr')], i = l.findIndex((r, n) => r.classList.contains('zkopf') && l.slice(0, n).filter(x => x.classList.contains('zkopf')).length === 2); l.slice(i).forEach(r => r.remove()); }); await nimm('akkus', '[data-bereich="pruefung:akkus"]'); // nur die ersten beiden Zentralen
  await hin('#/pruefung/' + id.p + '/amx'); await p.evaluate(() => { const z = finde('anlagen', document.querySelectorAll('[data-a="amxEintragen"]')[2].dataset.id); document.querySelector('[data-id="' + z.id + '"][data-a="amxEintragen"]').click(); }); await p.selectOption('#aeVon', { label: 'Anna Beispiel' }); for (const [f, w] of [['volt', '26,9'], ['temp', '20,5'], ['la1', '104'], ['la2', '101'], ['le1', '100'], ['le2', '100'], ['v1', '0'], ['v2', '0']]) await p.fill('#ae_' + f, w); for (const f of ['alarm1', 'alarm2', 'stoer1', 'stoer2', 'filter1', 'filter2', 'uhr']) await p.check('#ae_' + f); await p.evaluate(() => document.activeElement.blur()); await nimm('amx', '#dialog');
  await p.evaluate(() => document.documentElement.classList.remove('kopfaus'));
  // breiter als die übrigen, damit Kästchen, „n.m.“ und Bemerkung zusammen zu sehen sind; in Zeile 3 steht ein Grund, in Zeile 5 eine eigene Bemerkung
  await p.evaluate(([zid, pid]) => { const z = finde('anlagen', zid), pj = pruefjahr(z, '2026'), r = z.melder, setzen = (i, v) => { pj.haken[r[i].id] = Object.assign({}, pj.haken[r[i].id], { 4: v }); }; setzen(2, 'nm'); delete pj.bem[r[2].id]; pj.nmGrund = Object.assign({}, pj.nmGrund, { [r[2].id + '_4']: 'Raum verschlossen' }); setzen(3, null); setzen(4, true); pj.bem[r[4].id] = 'Sockel erneuert'; setzen(5, null); }, [id.z[1], id.p]);
  await p.setViewportSize({ width: 1400, height: 760 }); await hin('#/pruefliste/' + id.z[1] + '/2026/' + id.p); await nimm('pruefliste', { y: 145, height: 400 }, 1400); const au = await p.evaluate(() => { const x = alle('pruefungen').find(p => prArt(p) === 'Quartalswartung' && p.status === 'offen'); return [zentralenVon(x.kundeId)[0].id, x.id]; }); await hin('#/pruefliste/' + au[0] + '/2026/' + au[1]); await nimm('quartal', { y: 145, height: 400 }, 1400); await p.setViewportSize({ width: BREITE, height: 760 });
  await hin('#/pruefliste/' + id.z[3] + '/2026/' + id.p); await p.click('.labox summary'); await p.fill('[data-filter="p' + id.z[3] + '"]', 'LB'); await p.waitForTimeout(400); await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await nimm('loeschanlage', 640); await p.fill('[data-filter="p' + id.z[3] + '"]', ''); await p.waitForTimeout(300);
  await hin('#/faelligkeiten'); await p.click('details[data-augrp="frist:' + id.papier + '"] > summary b'); await nimm('fristen', 620); // sonst ist alles zugeklappt
  await hin('#/stunden/' + id.p); await nimm('stunden', 640);
  await hin('#/auftrag/' + id.a); await nimm('auftrag', 640);
  await hin('#/pruefung/' + id.klinik + '/abschluss'); await p.click('[data-a="pruefungAbschliessen"]'); await nimm('abschliessen', '#dialog');
  // Sicherungen gibt es nur mit Programmordner: im Testspeicher des Browsers einen anlegen
  await p.evaluate(async () => { const g = await (await navigator.storage.getDirectory()).getDirectoryHandle('MX Check', { create: true }); ordnerHandle = g; for (const a of ['taeglich', 'manuell', 'vor-import']) await sicherungAnlegen(JSON.stringify(D), a); });
  await hin('#/daten'); await nimm('daten', 560);
  await hin('#/einstellungen/benutzer'); await nimm('einstellungen', 700);
  await hin('#/einstellungen/mitarbeiter'); await nimm('mitarbeiter', '#main .karte');
  await hin('#/einstellungen/meldertypen'); await nimm('meldertypen', '#main .karte');
  await hin('#/einstellungen/sicherung'); await nimm('sicherung', 740);
  await hin('#/kunde/' + id.papier + '/pruefungen'); await p.evaluate(() => { OFFEN.andere = [{ name: 'Bernd Muster', datei: 'x' }]; offenBandZeigen(); }); await nimm('gemeinsam', 330); await p.evaluate(() => { OFFEN.andere = []; offenBandZeigen(); });
  // Papierkorb und doppelter Kunde: erst hier, weil sich die Daten dafür ändern
  await p.evaluate(kid => { inPapierkorb(alle('auftraege').find(a => a.kundeId === kid && a.art === 'Reparatur' && !a.zeiten.length)); const kd = alle('kunden').find(k => k.name.indexOf('Holzhandel') === 0); inPapierkorb(kd); ['anlagen', 'pruefungen', 'auftraege'].forEach(c => D[c].forEach(x => { if (x.kundeId === kd.id) inPapierkorb(x, kd.id); })); const m = { id: 'bild-ma', vorname: 'Theo', nachname: 'Tippfehler', name: 'Theo Tippfehler', aktiv: false, geaendert: 1 }; D.mitarbeiter.push(m); inPapierkorb(m); }, id.papier);
  await hin('#/einstellungen/papierkorb'); await nimm('papierkorb', '#main .karte');
  await p.evaluate(() => { const k = alle('kunden').find(k => k.name.indexOf('Kaufhaus') === 0), n = JSON.parse(JSON.stringify(k)); n.id = 'bild-doppelt'; n.name = 'Kaufhaus Testling'; k.geaendert = n.geaendert = Date.now(); D.kunden.push(n); const z = JSON.parse(JSON.stringify(zentralenVon(k.id)[0])); z.id = 'bild-z'; z.kundeId = n.id; z.pruefjahre = {}; z.geaendert = Date.now(); D.anlagen.push(z); kundeZusammenDialog(n.id, k.id); });
  await nimm('zusammen', '#dialog');
  await br.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
  const fehlt = T.map(t => t.bild).filter(b => b && !aus[b]), zuviel = Object.keys(aus).filter(b => !T.some(t => t.bild === b));
  if (fehlt.length || zuviel.length) throw new Error('Bilder passen nicht zu den Texten, es fehlt: ' + fehlt + ', ungenutzt: ' + zuviel);
  const js = '/* MX Check – Bilder der Hilfe (WebP als Text). Erzeugt von anleitung/bauen.js, nicht von Hand ändern. Nur erfundene Kunden. */\nwindow.MXCHECK_BILDER = {\n' + Object.keys(aus).sort().map(k => JSON.stringify(k) + ': ' + JSON.stringify(aus[k])).join(',\n') + '\n};\n';
  fs.writeFileSync(path.join(REPO, 'app/js/hilfebilder.js'), js); console.log(Object.keys(aus).length + ' Bilder, ' + Math.round(js.length / 1024) + ' KB');
}

// ---------- PDF ----------
const e = s => String(s).replace(/\+ (?=[A-ZÄÖÜ])/g, '+\u00a0').replace(/&/g, '&amp;').replace(/</g, '&lt;'), f = s => e(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/__(.+?)__/g, '<b>$1</b>');
const li = l => l.map(x => '<li>' + f(x) + '</li>').join(''), pp = l => (l || []).map(x => '<p>' + f(x) + '</p>').join('');
const inhalt = (t, B) => (t.satz ? '<p class="hsatz">' + f(t.satz) + '</p>' : '') + (t.id === 'uebung' ? UEBUNG : '') + (t.s ? '<ol>' + li(t.s) + '</ol>' : '') + pp(t.absaetze) + (t.liste ? '<ul>' + li(t.liste) + '</ul>' : '') +
  (t.teile || []).map(x => '<h3>' + e(x.titel) + '</h3>' + (x.satz ? '<p>' + f(x.satz) + '</p>' : '') + (x.s ? '<ol>' + li(x.s) + '</ol>' : '') + (x.liste ? '<ul>' + li(x.liste) + '</ul>' : '') + (x.pfade || []).map(p => '<p class="pfad"><b>' + e(p[0]) + ':</b> <code>' + e(p[1]).replace(/\\/g, '\\<wbr>') + '</code></p>').join('') + (x.nach ? '<p>' + f(x.nach) + '</p>' : '')).join('') +
  (t.fragen || []).map(q => '<div class="ganz"><h3>' + e(q[0]) + '</h3><p>' + f(q[1]) + '</p>' + (q[2] ? '<ul>' + li(q[2]) + '</ul>' : '') + (q[3] ? '<p>' + f(q[3]) + '</p>' : '') + '</div>').join('') +
  (t.aufgaben ? '<h3 class="gross">Die Aufgaben</h3>' : '') + (t.aufgaben || []).map((a, i) => '<div class="aufg ganz"><b class="anr">' + (i + 1) + '</b><div><h3>' + e(a[0]) + '</h3><ol>' + li(a[1]) + '</ol><p class="ziel"><b>Geschafft, wenn:</b> ' + f(a[2]) + '</p></div></div>').join('') +
  (t.warn ? '<p class="hgut warn"><b>Bitte prüfen:</b> ' + f(t.warn) + '</p>' : '') + (t.gut ? '<p class="hgut">' + f(t.gut) + '</p>' : '') +
  (t.mehr ? '<h3>Gut zu wissen</h3>' + pp(t.mehr) : '') + (t.bild ? '<figure><img src="' + B[t.bild] + '" alt="' + e(t.bildText) + '"><figcaption>' + e(t.bildText) + '</figcaption></figure>' : '');
const UEBUNG = '<p>Den Übungsordner bekommst du in MX Check gleich auf der Startseite der __Hilfe__ mit __Übungsordner herunterladen__. Zum Herunterladen ist eine Internetverbindung nötig.</p>'.replace(/__(.+?)__/g, '<b>$1</b>');
const SCHRIFT = '"Segoe UI",Inter,"Liberation Sans",Arial,sans-serif';
const CSS = `@page{size:A4;margin:16mm 17mm 18mm}*{box-sizing:border-box}body{font:10.5pt/1.45 ${SCHRIFT};color:#1f2328;margin:0}h1{font-size:34pt;margin:0;line-height:1.1}h2{font-size:20pt;margin:0 0 3mm;line-height:1.2}h3{font-size:12pt;margin:4mm 0 1mm;break-after:avoid}p{margin:0 0 2.5mm;orphans:3;widows:3}ol,ul{padding-left:7mm;margin:3mm 0}li{margin:1.4mm 0;break-inside:avoid}
figure{margin:3mm 0;break-inside:avoid}img{display:block;max-width:100%;max-height:72mm;border:1px solid #d9dce1;border-radius:2mm}figcaption{font-size:9pt;color:#5f656e;margin-top:1mm}section{break-before:page}.ganz{break-inside:avoid}.logo{background:#e30613;color:#fff;border-radius:2mm;padding:1mm 3mm;font-weight:700}
.titel{padding-top:35mm}.titel img{margin-top:18mm;width:100%;max-height:none}.hsatz{font-size:12.5pt;color:#4b515a}.hgut{border-left:2mm solid #f59e0b;background:#fffbeb;padding:3mm 4mm;border-radius:1.5mm;margin:4mm 0;break-inside:avoid}.warn{background:#fff3c4}.gross{font-size:14pt}.toc a{display:flex;color:inherit;text-decoration:none;padding:.3mm 0;font-size:10pt;border-bottom:1px dotted #b8bcc4}.toc span{margin-left:auto}.toc h3{margin-top:2.2mm;font-size:11pt;margin-bottom:.5mm}
.aufg{display:flex;gap:4mm;margin:4mm 0}.pfad code{font:9.5pt Consolas,"Liberation Mono",monospace}.anr{width:8mm;height:8mm;border-radius:50%;background:#2d2d2d;color:#fff;display:flex;align-items:center;justify-content:center;flex:none}.aufg h3{margin:0}.aufg p{margin:0 0 1mm}.ziel{color:#4b515a}.eng{font-size:10pt;line-height:1.4}.eng img{max-height:56mm}.eng li{margin:1mm 0}.eng p{margin-bottom:2mm}.eng .aufg{margin:3mm 0}.enger{font-size:9.7pt;line-height:1.32}.enger h3{margin-top:3mm;margin-bottom:1mm}.enger img{max-height:36mm}.enger li{margin:.5mm 0}.enger p{margin-bottom:1.5mm}.enger .aufg{margin:3mm 0}.enger .aufg h3{margin:0}.enger .aufg p{margin:0 0 .5mm}`;
const CSS_SPICK = `@page{size:A4;margin:12mm 13mm}*{box-sizing:border-box}body{font:11pt/1.4 ${SCHRIFT};color:#1f2328;margin:0}.logo{background:#e30613;color:#fff;border-radius:2mm;padding:1mm 3mm;font-weight:700}header{display:flex;align-items:center;gap:8mm;border-bottom:1mm solid #2d2d2d;margin-bottom:6mm}h1{font-size:24pt;margin:0 0 2mm}main{display:grid;grid-template-columns:1fr 1fr;gap:6mm}.k{border:1px solid #b8bcc4;border-radius:2.5mm;padding:5mm;min-height:62mm}h2{font-size:14pt;margin:0 0 3mm;display:flex;gap:3mm;align-items:center}h2 i{font-style:normal;background:#2d2d2d;color:#fff;width:8mm;height:8mm;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12pt;flex:none}ol,ul{margin:0;padding-left:6mm}li{margin:1.8mm 0}.m{background:#fffbeb;border-color:#f59e0b}footer{margin-top:4mm;color:#5f656e;font-size:9pt}`;
async function pdfs(ziel) {
  const B = laden('hilfebilder.js', 'MXCHECK_BILDER'), br = await H.browserStarten(); fs.mkdirSync(ziel, { recursive: true });
  const drucken = async (html, css, opt) => {
    const c = await br.newContext(), q = await c.newPage(); await q.setContent('<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>MX Check</title><style>' + css + '</style></head><body>' + html + '</body></html>');
    await q.evaluate(() => Promise.all([...document.images].map(i => i.decode()))); const b = await q.pdf(Object.assign({ preferCSSPageSize: true, printBackground: true }, opt)); await c.close(); return b; };
  // Seitenzahl je Thema: zuerst ohne Zahlen drucken und im fertigen PDF nachsehen, wo die Überschrift steht
  const seiten = async b => { const c = await br.newContext(), q = await c.newPage(); await q.setContent('<html></html>'); for (const d of ['pdf.min.js', 'pdf.worker.min.js']) await q.addScriptTag({ path: path.join(REPO, 'app/lib', d) });
    const l = await q.evaluate(async b64 => { const pdf = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), c => c.charCodeAt(0)), disableWorker: true }).promise, r = []; for (let i = 1; i <= pdf.numPages; i++) r.push((await (await pdf.getPage(i)).getTextContent()).items.map(x => x.str).join('').replace(/[^\p{L}\p{N}]+/gu, '')); return r; }, b.toString('base64')); await c.close(); return l; };
  const gruppen = [...new Set(T.map(t => t.gruppe))];
  const buch = (nr, eng) => '<div class="titel"><p style="font-size:20pt"><span class="logo">MX</span> <b>Check</b></p><h1>Anleitung</h1><p style="font-size:14pt;color:#4b515a">Version ' + e(VERSION) + '</p><img src="' + B.menu + '" alt="Hauptmenü"><p style="margin-top:4mm;font-size:9pt;color:#5f656e">Alle Kunden, Namen und Nummern in dieser Anleitung sind frei erfunden.</p></div><section class="toc"><h2>Inhalt</h2>' + gruppen.map(g => (g === 'Übungsordner' ? '<h3></h3>' : '<h3>' + e(g) + '</h3>') + T.filter(t => t.gruppe === g).map(t => '<a href="#' + t.id + '">' + e(t.titel) + '<span>' + (nr[t.id] || '00') + '</span></a>').join('')).join('') + '</section>' + T.map(t => '<section id="' + t.id + '"' + (eng[t.id] ? ' class="' + eng[t.id] + '"' : '') + '><h2>' + e(t.titel) + '</h2>' + inhalt(t, B) + '</section>').join('');
  const FUSS = { displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8pt;width:100%;padding:0 17mm;color:#5f656e;display:flex;font-family:Arial"><span>MX Check ' + e(VERSION) + ' – Anleitung</span><span style="margin-left:auto" class="pageNumber"></span></div>', outline: true, tagged: true };
  const eng = { uebung: 'eng enger' }; // Themen, die knapp auf eine zweite Seite laufen, etwas enger setzen
  let nr, text;
  const messen = async () => { text = await seiten(await drucken(buch({}, eng), CSS, FUSS)); nr = {}; let ab = text.findIndex((s, i) => i > 0 && s.indexOf('Inhalt') === 0) + 1;
    T.forEach(t => { const i = text.findIndex((s, n) => n >= ab && s.indexOf(e(t.titel).replace(/&amp;/g, '&').replace(/[^\p{L}\p{N}]+/gu, '')) === 0); if (i < 0) throw new Error('Thema im PDF nicht gefunden: ' + t.titel); nr[t.id] = i + 1; ab = i + 1; }); };
  await messen(); for (const stufe of ['eng', 'eng enger']) { let neu = false; T.forEach((t, i) => { if (!t.aufgaben && (T[i + 1] ? nr[T[i + 1].id] : text.length + 1) - nr[t.id] > 1) { eng[t.id] = stufe; neu = true; } }); if (neu) await messen(); }
  const b = await drucken(buch(nr, eng), CSS, FUSS); fs.writeFileSync(path.join(ziel, 'MX-Check_Anleitung.pdf'), b); console.log('Anleitung: ' + text.length + ' Seiten, ' + Math.round(b.length / 1024) + ' KB');
  const kurz = T.filter(t => t.kurz), sp = '<header><p><span class="logo">MX</span> <b>Check</b></p><h1>Spickzettel</h1></header><main>' + kurz.map((t, i) => '<div class="k"><h2><i>' + (i + 1) + '</i>' + e(t.titel) + '</h2><ol>' + li(t.kurz) + '</ol></div>').join('') + '<div class="k m"><h2>Gut zu wissen</h2><ul><li>Gespeichert wird von selbst.</li><li><b>Importieren</b> führt zusammen, <b>Wiederherstellen</b> springt zurück.</li><li>Report immer mit dem Disketten-Symbol als PDF speichern.</li><li>Am besten <b>Chrome</b>, Edge geht auch, Firefox nicht.</li><li>Mehr steht unter <b>Hilfe</b>, Fehler bitte über <b>Feedback</b>.</li></ul></div></main><footer>MX Check ' + e(VERSION) + '</footer>';
  const s = await drucken(sp, CSS_SPICK), n = (await seiten(s)).length; if (n !== 1) throw new Error('Der Spickzettel hat ' + n + ' Seiten statt einer'); fs.writeFileSync(path.join(ziel, 'MX-Check_Spickzettel.pdf'), s); console.log('Spickzettel: 1 Seite, ' + Math.round(s.length / 1024) + ' KB');
  await br.close();
}
const [art, ziel] = process.argv.slice(2);
(art === 'bilder' ? bilder(ziel) : art === 'pdf' && ziel ? pdfs(path.resolve(ziel)) : Promise.reject(new Error('Aufruf: node anleitung/bauen.js bilder [Ordner] | pdf <Zielordner>'))).then(() => process.exit()).catch(x => { console.error(x); process.exit(1); });
