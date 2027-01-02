// Melderprüfliste als Excel und PDF (1.7.1): langer Zeitraum passt ins Feld, Spaltenbreiten im PDF.
// Dazu die Beschriftung der Planung und „Jetzt sichern“ mit fehlendem Zugriff auf den zweiten Sicherungsort.
const fs = require('fs'), path = require('path');
const H = require('./hilfe.js'); const OUT = H.ausgabe('export');
const JSZip = require(path.join(H.APP, 'app/lib/jszip.min.js'));
const { ok, ende } = H.zaehler();
const zeile = (o) => Object.assign({ relais: '', stgrp: '', gruppe: 64001, melder: 1, typ: 'EX', einbau: '05/2019', ebene: 'EG', ort: 'Halle Nord', q: { 4: true }, modul: 'S1-M3', loop: 1, adresse: 40, bemerkung: '' }, o);
const ZEILEN = [zeile(), zeile({ melder: 2, typ: 'OWMX SA-I' }), zeile({ melder: 3, typ: 'IUX SA 100 W-I TWIN Switch Monitor', bemerkung: 'Bemerkung mit etwas mehr Text, damit die Spalte gebraucht wird' }), zeile({ melder: 4, ebene: 'Zwischengeschoss' })];
const Q = (zeitraum, geprueft) => ({ jahr: '2026', quartal: '4', zeitraum, arbeitsauftrag: '991234567', geprueft });
(async () => {
  const srv = await H.server(), browser = await H.browserStarten(), log = [];
  const ctx = await H.kontext(browser), page = await ctx.newPage(); page.on('pageerror', e => log.push(e.message)); page.on('dialog', d => d.accept());
  await H.starten(page, srv, H.lies('testdaten.json'));
  const holen = (f, q, zeilen) => page.evaluate(async ([f, q, z]) => { const b = new Uint8Array(await (await MXExport[f]({ objekt: 'Musterwerk', tp: { nr: '012345', bereich: '-678', suffix: '-90', extra: '' }, installationsort: 'Musterstadt', zentrale: 'FMZ 6000' }, q, z)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); }, [f, q, zeilen]).then(b => Buffer.from(b, 'base64'));
  const quartale = { 1: Q('02.03.–06.03.', 'ST'), 2: Q('01.06.–05.06.', 'ST, MR'), 3: Q('28.08.–02.09.', 'ST, MR, MSt, AB, CD'), 4: Q('14.12.–22.12.', 'ST, MR, MSt, AB, CD, EF') };

  // ---- Excel ----
  const x = await holen('prueflisteXlsx', quartale, ZEILEN); fs.writeFileSync(path.join(OUT, 'liste.xlsx'), x);
  const lies = async b => { const z = await JSZip.loadAsync(b), blatt = await z.file('xl/worksheets/sheet1.xml').async('string'), stile = await z.file('xl/styles.xml').async('string'); const xfs = stile.match(/<cellXfs[\s\S]*?<\/cellXfs>/)[0]; return { blatt, stile, zahl: +xfs.match(/count="(\d+)"/)[1], xf: xfs.match(/<xf\b[^>]*\/>|<xf\b[^>]*>[\s\S]*?<\/xf>/g) }; };
  const vorlage = await lies(Buffer.from(await page.evaluate(() => MX_VORLAGEN.pruefliste), 'base64')), neu = await lies(x);
  const stil = (l, ref) => +l.blatt.match(new RegExp('<c r="' + ref + '"[^>]* s="(\\d+)"'))[1];
  const zellen = await page.evaluate(async b => { const w = new ExcelJS.Workbook(); await w.xlsx.load(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer); const s = w.worksheets[0], r = {}; ['L', 'N', 'O', 'P'].forEach(c => [5, 8, 11, 14, 17].forEach(n => { const a = s.getCell(c + n).alignment || {}; r[c + n] = [a.horizontal, !!a.shrinkToFit]; })); ['J', 'K', 'L', 'M'].forEach(c => { const k = s.getCell(c + 20), x = s.getCell(c + 21); r['Q' + c] = [k.font.color.argb, x.font.color.argb, k.fill.fgColor.argb, x.font.bold]; }); return r; }, x.toString('base64'));
  ok(['L', 'N', 'O', 'P'].every(c => [5, 8, 11, 14, 17].every(n => zellen[c + n][0] === 'center' && zellen[c + n][1] === (n === 11 || n === 17))), 'Kopf in allen Quartalen mittig, Zeitraum und Geprüft durch mit „An Zellgröße anpassen“');
  const hell = f => [2, 4, 6].map(i => parseInt(f.substr(i, 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0), kontrast = (a, b) => { const l = [hell(a), hell(b)].sort((x, y) => y - x); return (l[0] + 0.05) / (l[1] + 0.05); };
  const farben = ['J', 'K', 'L', 'M'].map(c => zellen['Q' + c]); ok(new Set(farben.map(f => f[0])).size === 4 && farben.every(f => f[0] === f[1] && f[2] === 'FFFFFFFF' && f[3] && kontrast(f[1], 'FF83CCEB') >= 4.5), 'Kreuze: je Quartal eine dunkle Farbe, Überschrift gleich auf Weiß, gut lesbar auf der dunkleren Zeile');
  ok(neu.zahl === neu.xf.length && JSON.stringify(neu.xf.slice(0, vorlage.xf.length)) === JSON.stringify(vorlage.xf), 'alle Formate der Vorlage unverändert, ' + (neu.zahl - vorlage.zahl) + ' dazu');
  { const verb = [...neu.blatt.matchAll(/<mergeCell ref="([^"]+)"/g)].map(m => m[1]), mitte = await page.evaluate(async b => { const w = new ExcelJS.Workbook(); await w.xlsx.load(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer); const s = w.worksheets[0]; return ['L3', 'N3', 'O3', 'P3'].map(c => s.getCell(c).text + ':' + (s.getCell(c).alignment || {}).horizontal).join(' '); }, x.toString('base64'));
    ok(verb.includes('L3:M4') && !verb.some(v => /^L3:L4$|^M3/.test(v)) && !/<mergeCells count/.test(neu.blatt) && mitte === 'I.:center II.:center III.:center IV.:center', '„I.“ steht mittig über der ganzen ersten Quartalsspalte wie II. bis IV.: ' + mitte); }
  ok(['D5', 'D8', 'D11', 'D14'].every(f => stil(neu, f) === stil(vorlage, f)) && neu.blatt.match(/<cols>.*<\/cols>/)[0] === vorlage.blatt.match(/<cols>.*<\/cols>/)[0], 'andere Felder und Spaltenbreiten wie in der Vorlage');
  { const z = await JSZip.loadAsync(x); ok(/Print_Titles[^>]*>Tabelle1!\$20:\$20</.test(await z.file('xl/workbook.xml').async('string')) && /Seite &amp;P von &amp;N/.test(await z.file('xl/worksheets/sheet1.xml').async('string')), 'Prüfliste: Tabellenkopf und Seitenzahl auf jeder gedruckten Seite'); }
  ok(await page.evaluate(async b => { const w = new ExcelJS.Workbook(); await w.xlsx.load(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer); const c = w.worksheets[0].getCell('P11'); return c.value === '14.12.–22.12.' && c.alignment.shrinkToFit === true; }, x.toString('base64')), 'Datei lässt sich lesen, Text ungekürzt');

  { // 1.10.1: Eine lange Bemerkung bricht um. Ohne feste Höhe macht Excel beim Öffnen nur diese Zeile höher
    const lang = 'Melder sitzt hinter dem Regal, Zugang nur mit Leiter und nach Anmeldung beim Hausmeister im Erdgeschoss, Schlüssel liegt an der Pforte und muss bis 16 Uhr zurück', l = await holen('prueflisteXlsx', quartale, [zeile({ bemerkung: 'Sockel erneuert' }), zeile({ melder: 2, bemerkung: lang }), zeile({ melder: 3 })]); fs.writeFileSync(path.join(OUT, 'umbruch.xlsx'), l);
    const b = await lies(l), z = [...b.blatt.matchAll(/<row r="(2[1-3])"([^>]*)>/g)], ausr = await page.evaluate(async b => { const w = new ExcelJS.Workbook(); await w.xlsx.load(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer); const s = w.worksheets[0]; return { text: s.getCell('Q22').value, um: 'BCDEFGHIJKLMNOPQ'.split('').filter(c => (s.getCell(c + 22).alignment || {}).wrapText).join(), mitte: 'BCDEFGHIJKLMNOPQ'.split('').every(c => (s.getCell(c + 22).alignment || {}).vertical === 'middle') }; }, l.toString('base64'));
    ok(z.length === 3 && z.every(r => !/ht=|customHeight/.test(r[2])) && ausr.text === lang && ausr.um === 'Q' && ausr.mitte, 'Excel: nur die Bemerkung bricht um, keine feste Zeilenhöhe, Text ungekürzt'); }

  { // 1.10.1: Technischer Platz mit allen Nullen, Fußzeile mit Kunde, keine fast leere letzte Seite
    const r = await page.evaluate(async () => {
      const mach = async (n, bem) => { const l = []; for (let i = 1; i <= n; i++) l.push({ gruppe: 101, melder: i, bemerkung: i === 1 ? bem || '' : '' }); const w = await JSZip.loadAsync(await MXExport.prueflisteXlsx({ objekt: 'Muster', tp: tpTeile('6-000101-000-01-001'), fuss: '3K & Co · UZ1 · Melderprüfliste 2026' }, {}, l)); return { x: await w.file('xl/worksheets/sheet1.xml').async('string'), wb: await w.file('xl/workbook.xml').async('string') }; };
      const a = await mach(3), feld = f => { const m = a.x.match(new RegExp('<c r="' + f + '"([^>]*)>(.*?)</c>')); return (/t="inlineStr"/.test(m[1]) ? '' : 'Zahl:') + m[2].replace(/<[^>]*>/g, ''); }, hoehe = async (n, b) => +(await mach(n, b)).x.match(/fitToHeight="(\d+)"/)[1], lang = 'Zugang nur mit Leiter und nach Anmeldung beim Hausmeister im Erdgeschoss, der Schlüssel liegt an der Pforte und muss bis 16 Uhr zurück';
      const h = []; for (const n of [3, 40, 42, 45, 46, 60, 90, 95, 98, 99]) h.push(n + ':' + await hoehe(n));
      return { tp: ['D8', 'E8', 'G8', 'H8', 'I8'].map(feld).join('|'), fuss: a.x.match(/<oddFooter>(.*?)<\/oddFooter>/)[1], folge: /<pageSetup [^>]*\/><headerFooter scaleWithDoc="0">.*?<\/headerFooter><ignoredErrors>.*?<\/ignoredErrors><tableParts/.test(a.x), druck: /Tabelle1!\$A\$1:\$R\$23</.test(a.wb), h: h.join(' '), um: await hoehe(38, lang) + ':' + await hoehe(39, lang) };
    });
    ok(r.tp === '6-|000101|-000|-01|-001', 'Excel: Technischer Platz genau wie beim Kunden: ' + r.tp);
    ok(r.fuss === '&amp;L&amp;8 3K &amp;&amp; Co · UZ1 · Melderprüfliste 2026&amp;R&amp;8Seite &amp;P von &amp;N' && r.folge && r.druck, 'Excel: Fußzeile mit Kunde, Zentrale, Jahr und Seitenzahl, Druckbereich endet mit der letzten Zeile');
    ok(r.h === '3:0 40:0 42:1 45:1 46:0 60:0 90:0 95:2 98:2 99:0' && r.um === '0:1', 'Excel: nur wenn wenige Zeilen überragen, wird auf die Seiten davor verkleinert, umgebrochene Bemerkung zählt mit: ' + r.h + ', ' + r.um); }

  // ---- Prüfliste in diesem Quartal noch nie geöffnet: Kopf trotzdem vollständig, Daten bleiben unverändert ----
  const nie = await page.evaluate(async () => {
    const p = D.pruefungen.find(p => !p.geloescht && !p.stand && D.auftraege.some(a => !a.geloescht && a.pruefungId === p.id && a.auftragsnummer && (a.art === 'Inspektion' || a.art === 'Wartung') && (finde('anlagen', a.zentraleId) || { melder: [] }).melder.length));
    const a = D.auftraege.find(a => !a.geloescht && a.pruefungId === p.id && a.auftragsnummer && (a.art === 'Inspektion' || a.art === 'Wartung') && finde('anlagen', a.zentraleId).melder.length), z = finde('anlagen', a.zentraleId), j = String(p.jahr);
    p.beginn = j + '-11-02'; p.ende = j + '-11-06'; delete pruefjahr(z, j).quartale[p.quartal]; const vor = JSON.stringify(D), d = prueflistenDaten(z, j), k = d.quartale[p.quartal];
    const blatt = await (await JSZip.loadAsync(await MXExport.prueflisteXlsx(d.info, d.quartale, d.zeilen))).file('xl/worksheets/sheet1.xml').async('string'), sp = ['L', 'N', 'O', 'P'][p.quartal - 1], wert = r => ((blatt.match(new RegExp('<c r="' + sp + r + '"[^>]*>(.*?)</c>')) || ['', ''])[1]).replace(/<[^>]*>/g, '');
    const s = await (await pdfjsLib.getDocument({ data: new Uint8Array(await MXExport.prueflistePdf(d.info, d.quartale, d.zeilen).arrayBuffer()) }).promise).getPage(1), text = (await s.getTextContent()).items.map(i => i.str);
    return { soll: [j, String(p.quartal), '02.11.–06.11.', String(a.auftragsnummer)], excel: [5, 8, 11, 14].map(wert), pdf: text, gleich: JSON.stringify(D) === vor };
  });
  ok(nie.gleich && nie.excel.join('|') === nie.soll.join('|') && nie.soll.every(s => nie.pdf.includes(s)), 'nie geöffnete Prüfliste: Kopf in Excel und PDF vollständig, Daten unverändert: ' + nie.excel.join(' | '));

  // ---- PDF ----
  const texte = b => page.evaluate(async b => { const d = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b), c => c.charCodeAt(0)) }).promise; return (await (await d.getPage(1)).getTextContent()).items.filter(i => i.str.trim()).map(i => ({ t: i.str, x: i.transform[4] / 72 * 25.4, b: i.width / 72 * 25.4, y: i.transform[5] })); }, b.toString('base64'));
  const p = await holen('prueflistePdf', quartale, ZEILEN); fs.writeFileSync(path.join(OUT, 'liste.pdf'), p);
  { const seiten = async b => page.evaluate(async b => { const d = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b), c => c.charCodeAt(0)) }).promise, l = []; for (let i = 1; i <= d.numPages; i++) l.push((await (await d.getPage(i)).getTextContent()).items.filter(x => /^Seite/.test(x.str)).map(x => x.str + (Math.abs((x.transform[4] + x.width) / 72 * 25.4 - 289) < 1 ? '' : ' verrutscht')).join('+')); return l; }, b.toString('base64'));
    const viele = []; for (let i = 1; i <= 120; i++) viele.push(zeile({ melder: i })); const l = await seiten(await holen('prueflistePdf', quartale, viele));
    ok(l.length > 2 && l.every((s, i) => s === 'Seite ' + (i + 1) + ' von ' + l.length) && (await seiten(p)).join() === 'Seite 1 von 1', 'PDF: auf jedem Blatt „Seite x von y“: ' + l.join(', ')); }
  const t = await texte(p), such = s => t.find(i => i.t === s), kopf = such('Typ');
  ok(['EX', 'OWMX SA-I', 'IUX SA 100 W-I TWIN', 'Switch Monitor'].every(s => such(s) && Math.abs(such(s).x - kopf.x) < 0.2), 'Typ linksbündig unter der Überschrift, langer Typ in zwei Zeilen');
  ok(such('Einbau').x - kopf.x < 32 && such('Ort') && Math.abs(such('Halle Nord').x - such('Ort').x) < 0.2, 'Spalte Typ schmal: ' + (such('Einbau').x - kopf.x).toFixed(1) + ' mm bis „Einbau“');
  ok(such('Zwischengeschoss') && 289 - such('Bemerkung').x > 52 && t.every(i => i.x + i.b <= 289.5), 'lange Ebene bleibt in einer Zeile, Bemerkung trotzdem ' + (289 - such('Bemerkung').x).toFixed(0) + ' mm');
  const kurz = await texte(await holen('prueflistePdf', quartale, ZEILEN.slice(0, 3))), b = kurz.find(i => i.t === 'Bemerkung');
  ok(289 - b.x > 64 && kurz.some(i => i.t.startsWith('Bemerkung mit etwas mehr Text, damit die Spalte')), 'ohne lange Ebene: Bemerkung ' + (289 - b.x).toFixed(0) + ' mm (vorher 52)');
  const lang = 'Sehr langer Eintrag ohne Ende', voll = await texte(await holen('prueflistePdf', quartale, [zeile({ relais: lang, stgrp: lang, ebene: lang, modul: lang, loop: lang, adresse: lang, typ: lang, ort: lang, bemerkung: lang })]));
  ok(voll.every(i => i.x + i.b <= 289.5) && 289 - voll.find(i => i.t === 'Bemerkung').x > 38, 'überall lange Einträge: nichts läuft über den Rand');

  const viele = ['ST, MR, MSt, AB, CD, EF', 'ST, MR, MSt, AB, CD, EF, GH, IJ, KL, MN', 'Beispiel, Muster, Probe, Testmann, Vorlage', 'ST'];
  const vp = await holen('prueflistePdf', { 1: Q('02.03.', viele[0]), 2: Q('01.06.', viele[1]), 3: Q('28.08.', viele[2]), 4: Q('14.12.', viele[3]) }, ZEILEN.slice(0, 1)); fs.writeFileSync(path.join(OUT, 'geprueft.pdf'), vp);
  const vt = await texte(vp), feldText = i => vt.filter(e => e.x >= 150 + i * 21 - 0.1 && e.x < 150 + (i + 1) * 21 - 1 && Math.abs(e.y - vt.find(e => e.t === 'Geprüft durch').y) < 6);
  ok(viele.every((v, i) => { const f = feldText(i); return f.map(e => e.t.trim()).join(' ') === v && f.every(e => e.x + e.b <= 150 + i * 21 + 19.9); }), 'Geprüft durch: alle Kürzel lesbar und im Feld: ' + JSON.stringify([0, 1, 2].map(i => feldText(i).map(e => e.t))));

  // ---- Planung: Beschriftung passt auch bei sechs Wochen, am Bildschirm und im Ausdruck ----
  const breite = await page.evaluate(() => {
    const p = MXApp.daten.pruefungen.find(p => p.status === 'offen'); p.beginn = '2026-11-16'; p.ende = '2026-12-23'; p.mitarbeiter = MXApp.daten.mitarbeiter.slice(0, 3).map(m => m.id);
    p.plan = { an: true, von: '2026-11-16', bis: '2026-12-25' }; for (let d = 16; d < 28; d += 3) MXApp.daten.planung.push({ id: 't' + d, pruefungId: p.id, mitarbeiterId: p.mitarbeiter[0], datum: '2026-11-' + d, kat: 'geplant', geaendert: 1 }, { id: 'u' + d, pruefungId: p.id, mitarbeiterId: p.mitarbeiter[0], datum: '2026-12-' + String(d - 14).padStart(2, '0'), kat: 'geplant', geaendert: 1 });
    location.hash = '#/pruefung/' + p.id + '/stunden'; return p.id;
  });
  await page.waitForTimeout(400);
  const passt = sel => page.evaluate(sel => { const e = [...document.querySelectorAll(sel + ' .plan2 tfoot th.wer')].find(e => e.textContent === 'Mitarbeiter vor Ort'); if (!e) return null; const r = document.createRange(); r.selectNodeContents(e); return { frei: Math.floor(e.getBoundingClientRect().right - r.getBoundingClientRect().right), schrift: getComputedStyle(e).fontFamily.split(',')[0], tage: +e.closest('table').dataset.tage, b: e.clientWidth }; }, sel);
  await page.locator('.plan2').first().scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(OUT, 'planung.png') });
  let w = await passt('#main'); ok(w && w.frei >= 0 && w.tage >= 28, 'Planung: „Mitarbeiter vor Ort“ passt, ' + JSON.stringify(w));
  await page.evaluate(() => { window.print = () => {}; }); await page.click('[data-a="planDrucken"]'); await page.emulateMedia({ media: 'print' }); await page.setViewportSize({ width: 1050, height: 740 }); await page.waitForTimeout(200);
  w = await passt('#druck'); ok(w && w.frei >= 0, 'Ausdruck: passt auch, ' + JSON.stringify(w)); await page.screenshot({ path: path.join(OUT, 'druck.png') });
  await page.emulateMedia({ media: 'screen' }); await page.setViewportSize({ width: 1400, height: 900 });

  // ---- „Jetzt sichern“ und zweiter Sicherungsort ohne Zugriff ----
  const sichern = antwort => page.evaluate(async antwort => {
    const root = await navigator.storage.getDirectory(), prog = await root.getDirectoryHandle('prog', { create: true }), zw = await root.getDirectoryHandle('zweit', { create: true });
    let erlaubt = false, gefragt = 0; zw.queryPermission = async () => erlaubt ? 'granted' : 'prompt'; zw.requestPermission = async () => { gefragt++; erlaubt = antwort; return antwort ? 'granted' : 'denied'; };
    MXApp._test.ordnerSetzen(prog); MXApp._test.sich2Setzen(zw); document.querySelectorAll('.toast').forEach(e => e.remove()); location.hash = '#/einstellungen/sicherung'; await new Promise(r => setTimeout(r, 300));
    document.querySelector('[data-a="jetztSichern"]').click(); await new Promise(r => setTimeout(r, 1500));
    const n = []; for await (const k of zw.keys()) n.push(k);
    return { gefragt, kopien: n.filter(x => /_manuell_/.test(x)).length, meldung: [...document.querySelectorAll('.toast')].map(e => e.textContent).join(' | '), art: document.querySelector('.toast').className, knopf: document.querySelector('[data-a="sich2Erlauben"]').textContent, seite: document.querySelector('#main').textContent };
  }, antwort);
  let s = await sichern(false);
  ok(s.gefragt === 1 && !s.kopien && /hinweis/.test(s.art) && /^Gesichert, aber nur im Programmordner\. Für den zweiten Ort fehlt der Zugriff\./.test(s.meldung), 'Zugriff abgelehnt: gelbe Meldung: ' + s.meldung);
  ok(/Kein Zugriff auf den Ordner\. „Jetzt sichern“ und der Knopf/.test(s.seite) && s.knopf === 'Zugriff erlauben und jetzt kopieren', 'Hinweis auf der Seite, Knopf „' + s.knopf + '“');
  await page.screenshot({ path: path.join(OUT, 'gelb.png') });
  s = await sichern(true);
  ok(s.gefragt === 1 && s.kopien === 1 && /ok/.test(s.art) && /auch im zweiten Ort/.test(s.meldung) && !/Kein Zugriff auf den Ordner/.test(s.seite) && s.knopf === 'Jetzt kopieren', 'Zugriff erlaubt: grüne Meldung, Kopie im zweiten Ort, Knopf „' + s.knopf + '“');
  ok(!log.length, 'keine Fehler im Browser ' + log.join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
