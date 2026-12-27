// „Geprüft durch“ (1.7.2): aus den gebuchten Stunden je Zentrale, Handeingabe gilt, Abschließen schreibt fest, Import, alte Daten,
// Kürzel in Excel und PDF, wenn die Namen nicht gut lesbar ins Feld passen.
const fs = require('fs'), path = require('path');
const H = require('./hilfe.js'); const OUT = H.ausgabe('geprueft');
const JSZip = require(path.join(H.APP, 'app/lib/jszip.min.js'));
const { ok, ende } = H.zaehler();
const kopie = x => JSON.parse(JSON.stringify(x)), T = Date.UTC(2026, 11, 1, 8);
const D0 = JSON.parse(H.lies('testdaten.json')), P = D0.pruefungen.find(p => p.kundeId === D0.kunden[0].id && p.status === 'offen'), J = String(P.jahr), Q = P.quartal;
const HAUPT = D0.auftraege.filter(a => a.pruefungId === P.id && a.art === P.art), [A1, A2] = HAUPT, Z1 = A1.zentraleId, Z2 = A2.zentraleId;
const zeit = (id, m, std) => ({ id, datum: '2026-11-1' + id.slice(-1), mitarbeiterId: 'test-ma-' + m, von: '07:00', bis: '15:00', pauseMin: 0, std: std == null ? 8 : std, notiz: '', geaendert: T });
P.mitarbeiter = ['test-ma-1', 'test-ma-2', 'test-ma-3', 'test-ma-4']; HAUPT.forEach(a => { a.mitarbeiter = P.mitarbeiter.slice(); a.zeiten = []; });
A1.zeiten = [zeit('t1', 2), zeit('t2', 1), zeit('t3', 3, 0)]; // Carla Probe: Eintrag ohne Stunden
D0.anlagen.forEach(z => { if (z.kundeId === P.kundeId) z.pruefjahre[J].quartale[Q] = {}; });

(async () => {
  const srv = await H.server(), browser = await H.browserStarten(), log = [];
  const auf = async d => { const c = await H.kontext(browser), p = await c.newPage(); p.on('pageerror', e => log.push(e.message)); p.on('dialog', x => x.accept()); await H.starten(p, srv, JSON.stringify(d)); return p; };
  const page = await auf(D0);
  const geh = (h, p) => (p || page).evaluate(h => { location.hash = h; }, h).then(() => (p || page).waitForTimeout(150));
  const klick = (s, p) => (p || page).$eval(s, b => b.click()).then(() => (p || page).waitForTimeout(200));
  const feldSel = z => `input[data-q="${z}:${J}:${Q}:geprueft"]`;
  const oeffnen = async (z, p) => { p = p || page; await geh('#/pruefung/' + P.id + '/listen', p); await klick(`[data-a="prueflisteOeffnen"][data-z="${z}"]`, p); if (!await p.$(feldSel(z))) await klick('.plkopf .klappkopf, .plkopf summary, .plkopf button', p); };
  const feld = async (z, p) => { await oeffnen(z, p); return (p || page).$eval(feldSel(z), e => e.value); };
  const tippen = (z, t) => page.$eval(feldSel(z), (e, t) => { e.value = t; e.dispatchEvent(new Event('change', { bubbles: true })); return e.value; }, t);
  const buchen = (aid, z) => page.evaluate(([aid, z]) => { const a = MXApp.daten.auftraege.find(a => a.id === aid); a.zeiten.push(z); a.geaendert = Date.now(); }, [aid, z]);
  const gespeichert = (z, p) => (p || page).evaluate(([z, j, q]) => MXApp.daten.anlagen.find(a => a.id === z).pruefjahre[j].quartale[q].geprueft, [z, J, Q]);
  const imp = (d, p) => (p || page).evaluate(d => { MXApp.zusammenfuehren(d); }, d), stand = p => (p || page).evaluate(() => JSON.parse(JSON.stringify(MXApp.daten)));
  const laden = async (sel, p) => { const [d] = await Promise.all([(p || page).waitForEvent('download'), (p || page).click(sel)]); return fs.readFileSync(await d.path()); };
  const xlsx = async (p, zelle) => { const b = await laden('[data-a="exportPLxlsx"]', p), x = await (await JSZip.loadAsync(b)).file('xl/worksheets/sheet1.xml').async('string'); const m = x.match(new RegExp('<c r="' + (zelle || ['L', 'N', 'O', 'P'][Q - 1] + 17) + '"[^>]*?(?:/>|>.*?</c>)'))[0]; return (m.match(/<t[^>]*>(.*?)<\/t>/) || ['', ''])[1]; };
  const pdf = async p => { const b = await laden('[data-a="exportPLpdf"]', p); return (p || page).evaluate(async ([b, q]) => { const s = await (await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b), c => c.charCodeAt(0)) }).promise).getPage(1), t = (await s.getTextContent()).items.map(i => ({ t: i.str.trim(), x: i.transform[4] / 72 * 25.4, y: i.transform[5], g: i.height })).filter(i => i.t), y = t.find(i => i.t === 'Geprüft durch').y; const l = t.filter(i => Math.abs(i.y - y) < 6 && i.x > 149 + (q - 1) * 21 && i.x < 150 + q * 21 - 1); return { t: l.map(i => i.t).join(' '), g: Math.min(...l.map(i => i.g)) }; }, [b.toString('base64'), Q]); };

  // ---- aus den Stunden ----
  ok(await feld(Z1) === 'Beispiel, Muster', 'nur wer Stunden auf den Auftrag gebucht hat, nicht das Team: ' + await feld(Z1));
  ok(/Geprüft durch Beispiel, Muster/.test((await page.innerText('.plkopf')).replace(/\s+/g, ' ')), 'auch in der Kopfzeile'); await page.screenshot({ path: path.join(OUT, 'kopf.png') });
  ok(await feld(Z2) === '' && await page.getAttribute(feldSel(Z2), 'placeholder') === 'noch keine Stunden', 'andere Zentrale ohne Stunden: leer mit Hinweis'); await page.screenshot({ path: path.join(OUT, 'leer.png') });
  await buchen(A2.id, zeit('t4', 4)); ok(await feld(Z2) === 'Vorlage', 'erste Buchung: Name steht da');
  await buchen(A1.id, zeit('t5', 3)); ok(await feld(Z1) === 'Beispiel, Muster, Probe', 'weitere Buchung ergänzt den Namen');
  ok(!await gespeichert(Z1), 'nichts davon gespeichert, bis abgeschlossen wird');

  // ---- Handeingabe und Leeren ----
  await tippen(Z1, 'Muster, Fremdfirma'); await buchen(A1.id, zeit('t6', 4)); ok(await feld(Z1) === 'Muster, Fremdfirma', 'Handeingabe bleibt trotz neuer Buchung');
  const vorLeeren = kopie(await stand()); vorLeeren.anlagen.forEach(z => { z.geaendert = 1; });
  ok(await tippen(Z1, '  ') === 'Beispiel, Muster, Probe, Vorlage', 'Leeren füllt sofort wieder aus den Stunden');
  await imp(vorLeeren); ok(await feld(Z1) === 'Beispiel, Muster, Probe, Vorlage', 'Import der Datei von vorher bringt die alte Eingabe nicht zurück');

  // ---- Export/Import zwischen zwei Rechnern ----
  const zwei = await auf(await stand()); await zwei.evaluate(([aid, z]) => { const a = MXApp.daten.auftraege.find(a => a.id === aid); a.zeiten.push(z); a.geaendert = Date.now(); }, [A2.id, zeit('t7', 1)]);
  await imp(await stand(zwei)); ok(await feld(Z2) === 'Beispiel, Vorlage', 'importierte Stunden eines Kollegen stehen drin');
  await oeffnen(Z2); await tippen(Z2, 'Von Hand'); await imp(await stand(), zwei); ok(await feld(Z2, zwei) === 'Von Hand', 'Handeingabe kommt beim anderen an'); await zwei.context().close();
  await tippen(Z2, '');

  // ---- Kürzel im Export ----
  await oeffnen(Z1); let x = await xlsx(), p = await pdf();
  ok(x === 'AB, BM, CP, DV' && p.t === x && p.g >= 4.5, 'vier Namen passen nicht: Kürzel in Excel und PDF: ' + x + ', ' + p.g.toFixed(1) + ' pt');
  await oeffnen(Z2); x = await xlsx(); p = await pdf(); ok(x === 'Beispiel, Vorlage' && p.t === x && p.g >= 4.5, 'zwei Namen bleiben Namen: ' + p.g.toFixed(1) + ' pt');
  await tippen(Z2, 'Muster, Fremdfirma Nord und Vorlage'); x = await xlsx(); ok(x === 'BM, Fremdfirma Nord, DV', 'Unbekannte bleiben ausgeschrieben: ' + x);
  const kurz = await page.evaluate(() => {
    const d = { mitarbeiter: [['1', 'Tina', 'Doppel'], ['2', 'Fritz', 'Doppel'], ['3', 'Lisa', 'Quer', 'LQ'], ['4', 'Lars', 'Quast', 'lq'], ['5', 'Sven', 'Klar']].map(m => ({ id: m[0], vorname: m[1], nachname: m[2], name: m[1] + ' ' + m[2], kuerzel: m[3] || '' })) };
    const p = { id: 'p' }, zeiten = ['1', '2', '5'].map(m => ({ mitarbeiterId: m, std: 1 }));
    return [geprueftKurz(d, 'Doppel, Klar'), geprueftKurz(d, 'T. Doppel, F. Doppel, Sven Klar'), geprueftKurz(d, 'Quer, Quast'), geprueftAusBuchungen({ mitarbeiter: d.mitarbeiter, auftraege: [{ zentraleId: 'z', pruefungId: 'p', art: 'Wartung', zeiten }, { zentraleId: 'z', pruefungId: 'p', art: 'Reparatur', zeiten: [{ mitarbeiterId: '3', std: 2 }] }] }, [p], 'z')];
  });
  ok(JSON.stringify(kurz) === JSON.stringify(['Doppel, SK', 'TD, FD, SK', '', 'F. Doppel, Klar, T. Doppel']), 'gleicher Nachname, doppelte Kürzel, Reparatur zählt nicht: ' + JSON.stringify(kurz));
  await oeffnen(Z2); await tippen(Z2, '');

  // ---- Abschließen, wieder öffnen ----
  const zu = async () => { await geh('#/pruefung/' + P.id + '/abschluss'); await klick('[data-a="pruefungAbschliessen"]'); await klick('#dialog button[value="ok"]'); };
  await zu(); await buchen(A2.id, zeit('t8', 2));
  await page.evaluate(() => { const m = MXApp.daten.mitarbeiter.find(m => m.id === 'test-ma-1'); m.kuerzel = 'XX'; });
  await oeffnen(Z2); ok(await page.$eval(feldSel(Z2), e => e.value) === 'Beispiel, Vorlage' && await gespeichert(Z2) === 'Beispiel, Vorlage', 'abgeschlossen: festgeschrieben, neue Buchung ändert nichts');
  await oeffnen(Z1); x = await xlsx(); ok(x === 'AB, BM, CP, DV' && (await pdf()).t === x, 'abgeschlossen: Export bleibt, auch wenn sich ein Kürzel ändert: ' + x);
  await geh('#/zentrale/' + Z1); await geh('#/pruefliste/' + Z1 + '/' + J); x = await xlsx(); ok(x === 'AB, BM, CP, DV', 'dasselbe in der Prüfliste der Zentrale');
  const fest = JSON.stringify(await stand()); ok(JSON.stringify(await page.evaluate(d => MXApp.normalisieren(JSON.parse(d)), fest)) === fest, 'Neu laden ändert nichts');
  await geh('#/pruefung/' + P.id); await klick('[data-a="pruefungWiederOeffnen"]'); await klick('#dialog button[value="ok"]');
  ok(await feld(Z2) === 'Beispiel, Muster, Vorlage', 'wieder geöffnet: ergänzt sich wieder'); await tippen(Z2, 'Eigene Eingabe');
  await zu(); await page.evaluate(() => { MXApp.daten.auftraege.forEach(a => { a.zeiten = a.zeiten.filter(z => z.id !== 't2'); }); });
  ok(await feld(Z2) === 'Eigene Eingabe' && await feld(Z1) === 'Beispiel, Muster, Probe, Vorlage', 'erneut abgeschlossen: beide Felder fest');
  await page.context().close();

  // ---- alte Datendateien ----
  const alt = kopie(D0); alt.anlagen.find(z => z.id === Z1).pruefjahre[J].quartale[Q].geprueft = 'Beispiel, Muster, Probe, Vorlage';
  const alteZu = alt.pruefungen.find(p => p.status === 'abgeschlossen' && p.kundeId === P.kundeId), lang = 'Beispiel, Muster, Probe, Vorlage';
  alt.anlagen.filter(z => z.kundeId === P.kundeId).forEach(z => { z.pruefjahre[alteZu.jahr].quartale[alteZu.quartal].geprueft = z.id === Z1 ? lang : ''; });
  const zs = alt.anlagen.filter(z => z.kundeId === P.kundeId);
  alteZu.stand = { am: '2026-06-12T10:00:00.000Z', zentralen: zs.map(z => ({ id: z.id, kopf: { kundeId: z.kundeId, tp: z.tp, name: z.name }, melder: kopie(z.melder), pj: kopie(z.pruefjahre[alteZu.jahr]) })) };
  const p2 = await auf(alt);
  ok(await feld(Z1, p2) === lang && await feld(Z2, p2) === '', 'offene Prüfliste: vorhandener Text bleibt, leeres Feld kommt aus den Stunden');
  const wert = z => p2.$eval(`input[data-q="${z}:${alteZu.jahr}:${alteZu.quartal}:geprueft"]`, e => e.value);
  const alteListe = z => geh('#/pruefliste/' + z + '/' + alteZu.jahr + '/' + alteZu.id, p2);
  await alteListe(Z1); x = await xlsx(p2, ['L', 'N', 'O', 'P'][alteZu.quartal - 1] + 17); ok(await wert(Z1) === lang && x === lang, 'vor 1.7.2 abgeschlossen: Text und Export unverändert');
  await alteListe(Z2); ok(await wert(Z2) === '', 'vor 1.7.2 abgeschlossen und leer: bleibt leer');
  // offene Prüfung löschen: die Namen bleiben in der Prüfliste
  await p2.evaluate(([aid, z]) => { MXApp.daten.auftraege.find(a => a.id === aid).zeiten.push(z); }, [A2.id, zeit('t9', 4)]);
  await geh('#/pruefung/' + P.id + '/abschluss', p2); await klick('[data-a="pruefungLoeschen"]', p2); await klick('#dialog button[value="ok"]', p2);
  ok(await gespeichert(Z2, p2) === 'Vorlage', 'Prüfung gelöscht: „Geprüft durch“ bleibt in der Prüfliste');
  ok(!log.length, 'keine Fehler im Browser ' + log.join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
