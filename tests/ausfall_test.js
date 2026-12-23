// Datensicherheit: Meldungen, Kopie im Browser, Datendatei nicht erreichbar (z. B. Stick abgezogen), zweiter Sicherungsort weg
// oder vertauscht.
const path = require('path');
const H = require('./hilfe.js'); const OUT = H.ausgabe('ausfall'); const daten = H.lies('testdaten.json');
const { ok, ende } = H.zaehler(); const warte = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = await H.server(), base = srv.adresse;
  const browser = await H.browserStarten();
  const ctx = await H.kontext(browser, { viewport: { width: 1300, height: 900 } });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  const toasts = () => page.$$eval('#toastStapel .toast:not(.weg)', l => l.map(t => ({ typ: t.className, text: t.querySelector('.toasttext').textContent })));
  const zu = () => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  await page.goto(base);
  const profil = await page.evaluate(() => window.MXCHECK_PROFIL);
  // --- B: ohne Datendatei, alter Stand in localStorage → IndexedDB
  await page.evaluate(([k, t]) => localStorage.setItem(k, t), ['mxflow-daten-sicherung|' + profil, daten]);
  await page.goto(base); await H.lokalKlick(page); await warte(800); await zu();
  const st = await page.evaluate(async () => ({ ls: localStorage.getItem(LS_KEY), idb: !!(await MXApp._test.kvGet(IDB_DATEN)), kunden: MXApp.daten.kunden.length }));
  ok(st.ls === null && st.idb && st.kunden > 0, 'Browser-Kopie nach IndexedDB umgezogen, localStorage frei (' + st.kunden + ' Kunden)');
  const band = await page.textContent('#lokalBand').catch(() => ''); ok(/Daten liegen nur in diesem Browser/.test(band) && /Datendatei anlegen/.test(band) && /Exportieren/.test(band), 'Warnband ohne Datendatei: ' + band);
  await page.screenshot({ path: path.join(OUT, 'band_ohne_datendatei.png') });
  await page.evaluate(() => { MXApp.daten.kunden[0].name += ' X'; speichern(); }); await warte(900);
  await page.goto(base); const startText = await page.textContent('[data-s="lokal"]'); await H.lokalKlick(page); await warte(800); await zu();
  ok(/letzter Stand im Browser/.test(startText) && await page.evaluate(() => / X$/.test(MXApp.daten.kunden[0].name)), 'Neustart lädt Stand aus IndexedDB');
  // --- A: Meldungen
  await page.evaluate(() => { toast('Normal eins'); toast('Fehler rot', 'fehler'); toast('Gelb Hinweis', 'hinweis'); toast('Normal eins'); });
  let t = await toasts(); ok(t.length === 3, 'Meldungen gestapelt, doppelte nur einmal (' + t.map(x => x.text).join(' | ') + ')');
  const boxen = await page.$$eval('#toastStapel .toast', l => l.map(e => e.getBoundingClientRect()).map(r => [r.top, r.bottom]));
  ok(boxen.every((b, i) => i === 0 || b[0] >= boxen[i - 1][1] - 1), 'Meldungen überlappen nicht');
  await page.screenshot({ path: path.join(OUT, 'meldungen.png') });
  await page.hover('#toastStapel .toast.hinweis'); await warte(4500);
  t = await toasts(); ok(!t.some(x => x.text === 'Normal eins') && t.some(x => x.text === 'Gelb Hinweis') && t.some(x => x.text === 'Fehler rot'), 'nach 4,5 s: normale weg, gelbe (unter Maus) + rote da');
  await page.mouse.move(5, 5); await warte(11000);
  t = await toasts(); ok(!t.some(x => x.text === 'Gelb Hinweis') && t.some(x => x.text === 'Fehler rot'), 'gelbe nach ~10 s weg, rote bleibt');
  await page.click('#toastStapel .toast.fehler .toastzu'); await warte(600); t = await toasts(); ok(!t.length, 'rote mit ✕ geschlossen');
  // Pause bei grün
  await page.evaluate(() => toast('Grün Test', 'ok')); await page.hover('#toastStapel .toast.ok'); await warte(4000);
  ok((await toasts()).some(x => x.text === 'Grün Test'), 'grüne pausiert unter der Maus'); await page.mouse.move(5, 5); await warte(3500); ok(!(await toasts()).length, 'grüne danach weg');
  // --- C: Datendatei im Programmordner, dann „weg“
  await page.evaluate(async d => {
    const root = await navigator.storage.getDirectory(); try { await root.removeEntry('prog', { recursive: true }); } catch (e) {}
    const prog = await root.getDirectoryHandle('prog', { create: true }); const dd = await prog.getDirectoryHandle('daten', { create: true });
    const fh = await dd.getFileHandle(DATEINAME, { create: true }); const w = await fh.createWritable(); await w.write(d); await w.close();
    MXApp._test.ordnerSetzen(prog); await MXApp._test.dateiLaden(fh);
  }, daten); await warte(1500); await zu();
  ok(!(await page.$('#lokalBand')), 'Band verschwindet mit Datendatei');
  await page.evaluate(() => { MXApp._test.dateiStoerung(true); MXApp.daten.kunden[1].name = 'Geändert während weg'; touch(MXApp.daten.kunden[1]); }); await warte(1500);
  t = await toasts(); const rot = t.find(x => /Datendatei nicht erreichbar/.test(x.text));
  ok(rot && /fehler/.test(rot.typ), 'rote Meldung „Datendatei nicht erreichbar“');
  ok(await page.$eval('#toastStapel .toast.fehler', e => /Erneut versuchen/.test(e.textContent)), 'Knopf „Erneut versuchen“');
  ok(/nicht erreichbar/.test(await page.textContent('#status')), 'Status oben: ' + (await page.textContent('#status')).replace(/\s+/g, ' '));
  const idb = await page.evaluate(async () => ({ t: await MXApp._test.kvGet(IDB_DATEN), u: await MXApp._test.kvGet(IDB_UNGESP) }));
  ok(/Geändert während weg/.test(idb.t) && idb.u, 'Änderung im Browser (IndexedDB) gehalten + Merker');
  await page.screenshot({ path: path.join(OUT, 'datei_weg.png') });
  await warte(6000); ok((await toasts()).filter(x => /Datendatei nicht erreichbar/.test(x.text)).length === 1, 'nach Wiederholungen weiter nur eine rote Meldung');
  await page.evaluate(() => MXApp._test.dateiStoerung(false));
  let gruen = false; for (let i = 0; i < 70 && !gruen; i++) { t = await toasts(); gruen = t.some(x => /Wieder verbunden – alle Änderungen gespeichert/.test(x.text)) && !t.some(x => /nicht erreichbar/.test(x.text)); if (!gruen) await warte(100); }
  ok(gruen, 'automatisch nachgespeichert, grün „Wieder verbunden“'); await page.screenshot({ path: path.join(OUT, 'wieder_verbunden.png') });
  const datei = await page.evaluate(async () => { const root = await navigator.storage.getDirectory(); return (await (await (await (await root.getDirectoryHandle('prog')).getDirectoryHandle('daten')).getFileHandle(DATEINAME)).getFile()).text(); });
  ok(/Geändert während weg/.test(datei) && !(await page.evaluate(() => MXApp._test.kvGet(IDB_UNGESP))), 'Datendatei enthält Änderung, Merker gelöscht');
  // ✕ bestätigt → kein erneutes Aufpoppen; Erneut versuchen
  await page.evaluate(() => { MXApp._test.dateiStoerung(true); MXApp.daten.kunden[1].name = 'Zweite Änderung'; touch(MXApp.daten.kunden[1]); }); await warte(1200);
  await page.click('#toastStapel .toast.fehler .toastzu'); await warte(6500);
  ok(!(await toasts()).some(x => /nicht erreichbar/.test(x.text)), 'nach ✕ kommt die rote Meldung nicht alle 5 s wieder');
  // --- D: MX Check schließen, solange die Datei weg ist → nächster Start übernimmt
  await page.evaluate(async () => { const root = await navigator.storage.getDirectory(); await kvSet(ORDNER_KEY, await root.getDirectoryHandle('prog')); });
  page.removeAllListeners('dialog'); page.on('dialog', d => d.accept());
  await page.goto(base); await page.waitForSelector('[data-s="ordner"]'); await page.click('[data-s="ordner"]'); await warte(1500);
  ok(/liegt „MX Check starten.html“ nicht/.test(await page.textContent('#dialog[open]')) && await page.evaluate(() => !D), 'Ordner ohne Startdatei: eigenes Fenster statt Rückfrage des Browsers'); await page.click('#dialog[open] button[value="trotzdem"]'); await warte(2500); await zu();
  const d2 = await page.evaluate(() => MXApp.daten.kunden[1].name); t = await toasts();
  ok(d2 === 'Zweite Änderung' && t.some(x => /Nicht gespeicherte Änderungen vom letzten Mal/.test(x.text)), 'Neustart übernimmt Änderungen aus dem Browser: ' + d2);
  await page.evaluate(() => document.querySelectorAll('#toastStapel .toast').forEach(t => t.remove()));
  // --- E: zweiter Ort
  const e1 = await page.evaluate(async () => { const root = await navigator.storage.getDirectory(); try { await root.removeEntry('zweit', { recursive: true }); } catch (e) {} const zd = await root.getDirectoryHandle('zweit', { create: true }); MXApp._test.sich2Setzen(zd); try { localStorage.removeItem(SICH2_LS); } catch (e) {} const r = await MXApp._test.sich2Nachziehen(); const l = []; for await (const k of zd.keys()) l.push(k); return { r, l, id: sich2Info().id }; });
  ok(e1.r && e1.l.includes('.mxcheck-sicherungsort') && e1.id, 'zweiter Ort: Kennungsdatei angelegt (' + e1.l.join(', ') + ')');
  // Ort weg (Stick abgezogen)
  await page.evaluate(async () => { const root = await navigator.storage.getDirectory(); await root.removeEntry('zweit', { recursive: true }); localStorage.setItem(SICH2_LS, JSON.stringify(Object.assign(sich2Info(), { zuletzt: 0 }))); await MXApp._test.sich2Nachziehen(); });
  await warte(300); t = await toasts();
  const gelb = t.find(x => /nicht erreichbar/.test(x.text));
  ok(gelb && /hinweis/.test(gelb.typ) && !t.some(x => /fehler/.test(x.typ)), 'Ort weg: gelbe Meldung, kein roter Fehler: ' + (gelb && gelb.text));
  ok(await page.$eval('#toastStapel .toast.hinweis', e => /Neu wählen/.test(e.textContent)), 'Knopf „Neu wählen“');
  await page.screenshot({ path: path.join(OUT, 'zweiter_ort_weg.png') });
  await page.evaluate(async () => { location.hash = '#/einstellungen/sicherung'; }); await warte(800);
  ok(/nicht erreichbar/.test(await page.textContent('#main')), 'Sicherungen-Seite zeigt den Zustand');
  // anderer Stick: Ordner wieder da, aber ohne Kennung
  await page.evaluate(() => document.querySelectorAll('#toastStapel .toast').forEach(t => t.remove()));
  const p = page.evaluate(async () => { const root = await navigator.storage.getDirectory(); await root.getDirectoryHandle('zweit', { create: true }); sich2Gemeldet = false; return MXApp._test.sich2Nachziehen(); });
  await page.waitForSelector('#sich2Dialog[open]', { timeout: 5000 }).catch(() => null);
  const frage = await page.textContent('#sich2Dialog').catch(() => ''); ok(/Anderer Sicherungsort\?/.test(frage) && /Hier sichern/.test(frage), 'anderer Stick: Frage „Hier sichern / Abbrechen“');
  await page.screenshot({ path: path.join(OUT, 'anderer_stick.png') });
  await page.click('#sich2Dialog button[value="hier"]'); const r2 = await p;
  const l2 = await page.evaluate(async () => { const root = await navigator.storage.getDirectory(); const zd = await root.getDirectoryHandle('zweit'); const l = []; for await (const k of zd.keys()) l.push(k); return { l, id: await sich2KennungLesen(), soll: sich2Info().id }; });
  ok(r2 && l2.l.some(n => /_taeglich_/.test(n)) && l2.id === l2.soll, '„Hier sichern“: Kopie + Kennung übernommen');
  // Abbrechen-Fall
  const p3 = page.evaluate(async () => { const root = await navigator.storage.getDirectory(); const zd = await root.getDirectoryHandle('zweit'); await dateiSchreiben(zd, '.mxcheck-sicherungsort', JSON.stringify({ id: 'fremd' })); for await (const k of zd.keys()) if (/_taeglich_/.test(k)) await zd.removeEntry(k); return MXApp._test.sich2Nachziehen(); });
  await page.waitForSelector('#sich2Dialog[open]', { timeout: 5000 }).catch(() => null);
  await page.click('#sich2Dialog button[value="abbr"]'); const r3 = await p3;
  const l3 = await page.evaluate(async () => { const root = await navigator.storage.getDirectory(); const zd = await root.getDirectoryHandle('zweit'); const l = []; for await (const k of zd.keys()) l.push(k); return l; });
  ok(!r3 && !l3.some(n => /_taeglich_/.test(n)), '„Abbrechen“: nichts kopiert');
  ok(errs.length === 0, 'keine Fehler im Browser ' + errs.join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
