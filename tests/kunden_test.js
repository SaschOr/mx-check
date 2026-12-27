// Kunden zusammenführen (1.6.2): Hinweis im Hauptmenü, Fenster mit Fragen, Ergebnis, Import alter Daten in beide Richtungen.
// Dazu die Warnung beim Abschließen einer Prüfung mit Ungeprüftem. Der doppelte Kunde wird aus den erfundenen Testdaten gebaut.
const fs = require('fs'), path = require('path');
const H = require('./hilfe.js'); const OUT = H.ausgabe('kunden');
const { ok, ende } = H.zaehler();
const kopie = x => JSON.parse(JSON.stringify(x)), lebend = (d, k) => d[k].filter(x => !x.geloescht);

// Doppelter Kunde „W“ zu Papierwerk: gleiche HZ (gleicher TP, ein Haken anders, einer zusätzlich, eine Zeile von Hand), eigene UZ5,
// Prüfungen Q3 (beide abgeschlossen), Q4 (andere Art), Q1 (nur hier), ein Auftrag mit gleicher und einer mit eigener Nummer
function mitDoppeltem(d) {
  const k = d.kunden[0], hz = d.anlagen.find(z => z.kundeId === k.id), T = Date.UTC(2026, 11, 2), pr = q => d.pruefungen.find(p => p.kundeId === k.id && p.quartal === q);
  d.kunden.push({ id: 'W', name: 'Papierwerk Musterhaven GmbH & Co. KG', strasse: '', plz: '', ort: 'Musterhafen', notiz: 'Notiz W', hinweise: 'Schlüssel beim Pförtner', kontakte: [{ id: 'k9', name: 'Wanda Werk', funktion: '', telefon: '1', email: '' }], geaendert: T });
  const w = Object.assign(kopie(hz), { id: 'ZW', kundeId: 'W', objekt: 'Papierwerk Musterhaven GmbH & Co. KG', geaendert: T });
  const pj = w.pruefjahre['2026'], q4 = w.melder.filter(m => (pj.haken[m.id] || {})[4]), frei = w.melder.filter(m => !(pj.haken[m.id] || {})[4]);
  pj.haken[q4[0].id][4] = pj.haken[q4[0].id][4] === 'nm' ? true : 'nm'; pj.nmGrund[q4[0].id + '_4'] = 'Raum gesperrt';
  pj.haken[frei[0].id] = Object.assign({}, pj.haken[frei[0].id], { 4: true });
  w.melder.push({ id: 'M-hand', art: 'manuell', relais: '', stgrp: '', gruppe: '77', melder: '1', typ: 'Handmelder', einbau: '', ebene: '', ort: 'Zeile von Hand', modul: '', loop: '', adresse: '', bemerkung: '' });
  pj.haken['M-hand'] = { 4: true };
  const u = Object.assign(kopie(d.anlagen.find(z => z.name === 'Verwaltung')), { id: 'ZU', kundeId: 'W', tp: '6-000101-000-01-005', name: 'Neubau', objekt: 'Papierwerk Musterhaven GmbH & Co. KG', rolle: 'Unterzentrale 5', rolleArt: 'UZ', rolleNr: '5', geaendert: T });
  d.anlagen.push(w, u);
  const p = (id, von, o) => d.pruefungen.push(Object.assign(kopie(von), { id, kundeId: 'W', geaendert: T, stand: undefined }, o));
  p('PW3', pr(3), {}); p('PW4', pr(4), { art: 'Wartung', beginn: '2026-11-10', ende: '2026-11-18', mitarbeiter: ['test-ma-3'] }); p('PW1', pr(3), { quartal: 1, status: 'offen' });
  const a = d.auftraege.find(a => a.zentraleId === hz.id && a.pruefungId === pr(3).id);
  const aw = Object.assign(kopie(a), { id: 'AW', kundeId: 'W', zentraleId: 'ZW', pruefungId: 'PW3', geaendert: T }); aw.zeiten.forEach((z, i) => { z.id = 'zw' + i; });
  Object.assign(aw.zeiten[1], { von: '06:00', bis: '16:00', std: 9.25 }); aw.zeiten.push({ id: 'zwNeu', datum: '2026-09-10', mitarbeiterId: 'test-ma-3', von: '07:00', bis: '09:00', pauseMin: 0, std: 2, notiz: '', geaendert: T });
  d.auftraege.push(aw, { id: 'AX', kundeId: 'W', zentraleId: 'ZU', pruefungId: 'PW4', auftragsnummer: '900999999', beschreibung: 'Nur beim Doppelten', art: 'Wartung', richtzeit: '5', beginn: '', ende: '', status: 'geplant', notiz: '', mitarbeiter: [], zeiten: [{ id: 'zx', datum: '2026-11-12', mitarbeiterId: 'test-ma-1', von: '08:00', bis: '11:00', pauseMin: 0, std: 3, notiz: '', geaendert: T }], geaendert: T });
  d.planung.push({ id: 'PLW', datum: '2026-11-12', mitarbeiterId: 'test-ma-1', kat: 'auftrag', auftragId: 'AW', text: '', geaendert: T });
  return { d, k: k.id, hz: hz.id, a: a.id, p3: pr(3).id, p4: pr(4).id, haken: q4[0].id, extra: frei[0].id, frei: frei[1].id };
}
const klick = (page, sel) => page.click(sel).then(() => page.waitForTimeout(150));
const stand = page => page.evaluate(() => JSON.parse(JSON.stringify(MXApp.daten)));
const importieren = (page, d) => page.evaluate(d => { const s = MXApp.zusammenfuehren(d); return { neu: s.neu, akt: s.aktualisiert }; }, d);
// Bezüge, die ins Leere oder auf einen Verweis zeigen
function kaputt(d) {
  const f = [], da = (k, id) => lebend(d, k).some(x => x.id === id);
  ['anlagen', 'pruefungen', 'auftraege'].forEach(k => lebend(d, k).forEach(r => { if (!da('kunden', r.kundeId)) f.push(k + ' ' + r.id + ' ohne Kunde'); }));
  lebend(d, 'auftraege').forEach(a => { if (a.zentraleId && !da('anlagen', a.zentraleId)) f.push('Auftrag ' + a.id + ' ohne Zentrale'); if (a.pruefungId && !da('pruefungen', a.pruefungId)) f.push('Auftrag ' + a.id + ' ohne Prüfung'); });
  lebend(d, 'pruefungen').forEach(p => ((p.stand || {}).zentralen || []).forEach(e => { if (!da('anlagen', e.id)) f.push('Stand ' + p.id + ' ohne Zentrale ' + e.id); }));
  return f;
}
const std = d => lebend(d, 'auftraege').reduce((s, a) => s + a.zeiten.reduce((t, z) => t + z.std, 0), 0);

(async () => {
  const srv = await H.server(), browser = await H.browserStarten(), log = [];
  const auf = async (daten, opts) => { const ctx = await H.kontext(browser, opts), page = await ctx.newPage(); page.on('pageerror', e => log.push(e.message)); page.on('dialog', d => d.accept()); await H.starten(page, srv, JSON.stringify(daten)); return page; };
  const M = mitDoppeltem(JSON.parse(H.lies('testdaten.json')));
  const page = await auf(M.d); const alt = await stand(page); // alt = Datei eines Kollegen, der noch nicht zusammengeführt hat

  // 1. Hinweis
  const box = '.kdaehnlich';
  ok(await page.$$eval(box + ' .mapaar', l => l.length) === 1 && /gleicher Technischer Platz 6-000101-000-01/.test(await page.innerText(box)), 'Hauptmenü: ein Paar mit gleichem Technischen Platz');
  const aehnlich = await page.evaluate(() => { const t = (a, oa, b, ob) => !!kundeAehnlich({ k: { id: 'a', ort: oa }, w: kundeNameKern(a), tps: [] }, { k: { id: 'b', ort: ob }, w: kundeNameKern(b), tps: [] });
    return [t('Müller GmbH', 'Astadt', 'Müller GmbH & Co. KG', 'Astadt'), t('Holzhandel Süd', 'Astadt', 'Holzhandel Süt', 'Astatd'), t('Holzhandel Süd', '', 'Holzhandel Süd', 'Astadt'),
      t('Müller GmbH', 'Astadt', 'Müller GmbH', 'Bedorf'), t('Lager Werk 1', 'Astadt', 'Lager Werk 2', 'Astadt'), t('Klinik Haus A', 'Astadt', 'Klinik Haus B', 'Astadt'), t('Holzhandel Süd', '', 'Holzhandel Süt', 'Astadt')]; });
  ok(JSON.stringify(aehnlich) === JSON.stringify([true, true, true, false, false, false, false]), 'Ähnlichkeit: Rechtsform und Tippfehler ja, anderer Ort / andere Nummer nein ' + JSON.stringify(aehnlich));
  await page.screenshot({ path: OUT + '/1_hinweis.png', fullPage: true });
  await klick(page, '[data-a="kundeNichtGleich"]');
  ok(!await page.$(box), '„Sind verschiedene Kunden“ blendet das Paar aus');
  const ng = await stand(page), zweit = await auf(alt); await importieren(zweit, ng); await zweit.evaluate(() => neuZeichnen());
  ok(!await zweit.$(box), 'auch auf dem zweiten PC nach dem Abgleich'); await zweit.context().close();

  // 2. Fenster
  await page.evaluate(id => { location.hash = '#/kunde/' + id; }, 'W'); await page.waitForTimeout(150); await klick(page, '.ktabs [data-tab="daten"]');
  ok(!await page.isVisible('[data-a="kundeZusammen"]') && !await page.isVisible('[data-a="kundeLoeschen"]'), '„Kunde verwalten“ ist eingeklappt'); await klick(page, '.verwalten summary');
  ok(await page.isVisible('[data-a="kundeLoeschen"]'), 'Aufgeklappt: Zusammenführen und Löschen'); await page.$eval('.verwalten', x => x.scrollIntoView({ block: 'center' })); await page.screenshot({ path: OUT + '/7_verwalten.png' }); await klick(page, '[data-a="kundeZusammen"]');
  ok(await page.$eval('#dialog button[value="ok"]', b => b.disabled), 'Ohne gewähltes Ziel ist „Zusammenführen“ gesperrt');
  await page.selectOption('#kzZiel', M.k); await page.waitForTimeout(150);
  ok(await page.$eval('#dialog', d => d.scrollHeight > d.clientHeight && d.scrollTop === 0), 'Hohes Fenster beginnt oben');
  const text = await page.innerText('#dialog'), fragen = await page.$$eval('.kzkonf tbody tr', l => l.map(r => r.innerText.replace(/\s+/g, ' ')));
  ok(/2 Zentralen, davon mit gleichem Technischen Platz vereint: HZ7/.test(text) && /3 Prüfungen, davon im selben Quartal zu einer vereint: Q4\/2026, Q3\/2026/.test(text) && /1 Zeiteintrag|2 Zeiteinträge sind auf beiden Seiten gleich/.test(text), 'Umfang im Fenster');
  ok(fragen.length === 4 && /^Aufbau HZ7/.test(fragen[0]) && /^Prüfliste HZ7.*1 Haken.*Q4: x.*Q4: n\.m\./.test(fragen[1]) && /Inspektion Wartung$/.test(fragen[2]) && /06:00–16:00/.test(fragen[3]), 'Vier Fragen: ' + fragen.join(' | '));
  await page.$eval('#dialog', d => { d.scrollTop = 0; }); await page.screenshot({ path: OUT + '/2_fenster.png' }); await page.$eval('#dialog', d => { d.scrollTop = d.scrollHeight; }); await page.screenshot({ path: OUT + '/2_fenster_unten.png' });
  await page.click('#dialog button[value="ok"]'); ok(await page.$eval('#dialog', d => d.open) && lebend(await stand(page), 'kunden').length === 5, 'Ohne Antworten passiert nichts');
  for (const [i, v] of ['ziel', 'weg', 'ziel', 'weg'].entries()) await page.check('input[name="kzF' + i + '"][value="' + v + '"]');
  const [sich] = await Promise.all([page.waitForEvent('download'), page.click('#dialog button[value="ok"]')]); await page.waitForTimeout(400);
  const s0 = JSON.parse(fs.readFileSync(await sich.path(), 'utf8')); ok(/_vor-zusammenfuehren_/.test(sich.suggestedFilename()) && lebend(s0, 'kunden').length === 5, 'Sicherung vorher: ' + sich.suggestedFilename());
  await page.screenshot({ path: OUT + '/3_kundenblatt_danach.png', fullPage: true });

  // 3. Ergebnis
  const e = await stand(page), z = e.anlagen.find(x => x.id === M.hz), pj = z.pruefjahre['2026'], q = n => lebend(e, 'pruefungen').filter(p => p.kundeId === M.k && p.quartal === n);
  ok(await page.evaluate(() => location.hash) === '#/kunde/' + M.k && !kaputt(e).length, 'Kundenblatt des bleibenden Kunden, keine losen Bezüge ' + kaputt(e).join(', '));
  ok(lebend(e, 'kunden').length === 4 && lebend(e, 'anlagen').filter(x => x.kundeId === M.k).length === 4 && lebend(e, 'anlagen').find(x => x.id === 'ZU').objekt === e.kunden[0].name, 'HZ vereint, UZ5 umgezogen, Objekt angepasst');
  ok(pj.haken[M.haken][4] === 'nm' && pj.nmGrund[M.haken + '_4'] === 'Raum gesperrt' && pj.haken[M.extra][4] === true && pj.haken['M-hand'][4] === true && z.melder.some(m => m.id === 'M-hand'), 'Haken: Antwort gilt, zusätzliche Haken und Zeile von Hand bleiben');
  ok(q(1).length === 1 && q(3).length === 1 && q(4).length === 1 && q(4)[0].art === 'Inspektion' && q(4)[0].beginn === '2026-11-10' && q(4)[0].ende === '2026-11-20' && q(4)[0].mitarbeiter.includes('test-ma-3'), 'Je Quartal eine Prüfung, Zeitraum und Team vereint');
  ok(q(3)[0].status === 'abgeschlossen' && q(3)[0].stand.zentralen.length === 4 && new Set(q(3)[0].stand.zentralen.map(x => x.id)).size === 4, 'Q3: beide abgeschlossen → ein eingefrorener Stand mit 4 Zentralen');
  const a = e.auftraege.find(x => x.id === M.a);
  ok(a.zeiten.length === 4 && a.zeiten.some(x => x.von === '06:00') && Math.abs(std(e) - (std(alt) - 8 - 7.5 - 4)) < 0.01 && e.planung.find(x => x.id === 'PLW').pruefungId === M.p3, 'Auftrag vereint: gleiche Zeiten einmal, gewählte Zeit gilt (' + std(alt) + ' → ' + std(e) + ' Std.)');
  const k = e.kunden.find(x => x.id === M.k); ok(k.name === 'Papierwerk Musterhafen GmbH' && /Notiz W/.test(k.notiz) && /Pförtner/.test(k.hinweise) && k.kontakte.length === 2, 'Stammdaten bleiben, Notiz, Hinweis und Ansprechpartner kommen dazu');
  const fehl = []; for (const hsh of ['#/menu', '#/auftraege', '#/daten', '#/einstellungen/papierkorb', '#/kunde/' + M.k].concat(lebend(e, 'pruefungen').flatMap(p => ['#/pruefung/' + p.id, '#/stunden/' + p.id]), lebend(e, 'anlagen').map(x => '#/pruefliste/' + x.id + '/2026'))) { await page.evaluate(x => { location.hash = x; }, hsh); await page.waitForTimeout(60); const t = await page.innerText('#main'); if (/undefined|NaN|nicht gefunden|Musterhaven/.test(t)) fehl.push(hsh); }
  ok(!fehl.length, 'Alle Seiten danach ohne Auffälligkeit ' + fehl.join(', '));
  ok(JSON.stringify(await page.evaluate(d => MXApp.normalisieren(d), kopie(e))) === JSON.stringify(e), 'Neu laden ändert nichts');

  // 4. Kollege hat noch alte Daten und dort weitergearbeitet
  const f = kopie(alt), jetzt = Date.now() + 60000, fz = f.anlagen.find(x => x.id === 'ZW'), fa = f.auftraege.find(x => x.id === 'AW');
  fz.pruefjahre['2026'].haken[M.frei] = { 4: true }; fz.pruefjahre['2026'].stempel = { ['h|' + M.frei + '|4']: jetzt }; fz.geaendert = jetzt; fz.name = 'Umbenannt';
  fa.zeiten.push({ id: 'spaet', datum: '2026-09-11', mitarbeiterId: 'test-ma-2', von: '07:00', bis: '08:00', pauseMin: 0, std: 1, geaendert: jetzt }); fa.geaendert = jetzt;
  f.auftraege.push(Object.assign(kopie(fa), { id: 'ANEU', zentraleId: 'ZW', pruefungId: 'PW4', auftragsnummer: '900888888', zeiten: [], geaendert: jetzt })); f.kunden.find(x => x.id === 'W').geaendert = jetzt;
  const pruefen = (d, wo) => {
    const z = d.anlagen.find(x => x.id === M.hz), n = d.auftraege.find(x => x.id === 'ANEU'), h = z.pruefjahre['2026'].haken;
    ok(!kaputt(d).length && lebend(d, 'kunden').length === 4 && lebend(d, 'anlagen').length === 9 && h[M.frei][4] === true && h[M.haken][4] === 'nm' && z.name !== 'Umbenannt' && Math.abs(std(d) - std(e) - 1) < 0.01 && n.kundeId === M.k && n.zentraleId === M.hz && n.pruefungId === M.p4, wo + ': neuer Haken, neue Zeit, neuer Auftrag beim richtigen Kunden, Entscheidungen bleiben ' + kaputt(d).join(', '));
  };
  await importieren(page, kopie(f)); const e1 = await stand(page); pruefen(e1, 'Alte Datei in zusammengeführten Stand');
  await importieren(page, kopie(f)); ok(JSON.stringify(await stand(page)) === JSON.stringify(e1), 'Zweiter Import derselben Datei ändert nichts');
  const p2 = await auf(f); await importieren(p2, kopie(e)); pruefen(await stand(p2), 'Zusammengeführter Stand in alte Datei');

  // 5. Zwei PCs führen entgegengesetzt zusammen: die spätere Entscheidung gilt, nichts geht verloren
  const p3 = await auf(alt); await p3.evaluate(([w, z]) => { const a = finde('kunden', w), b = finde('kunden', z), wahl = {}; kundenPlan(a, b).fragen.forEach(f => { wahl[f.k] = 'weg'; }); kundenZusammenAusfuehren(a, b, wahl); }, [M.k, 'W']);
  const g = await stand(p3); ok(!kaputt(g).length && lebend(g, 'kunden').some(x => x.id === 'W') && lebend(g, 'anlagen').length === 9, 'Andersherum zusammengeführt ' + kaputt(g).join(', '));
  const p4 = await auf(e); await importieren(p4, kopie(g)); await importieren(p3, kopie(e));
  for (const [d, wo] of [[await stand(p4), 'PC 1'], [await stand(p3), 'PC 2']]) ok(!kaputt(d).length && lebend(d, 'kunden').length === 4 && lebend(d, 'kunden').some(x => x.id === 'W') && lebend(d, 'anlagen').length === 9 && lebend(d, 'anlagen').every(x => x.melder.length) && d.anlagen.find(x => x.id === 'ZW').pruefjahre['2026'].haken['M-hand'][4] === true && Math.abs(std(d) - std(e)) < 2, 'Entgegengesetzt, ' + wo + ': ein Kunde, alle Zentralen und Haken da ' + kaputt(d).join(', '));

  // 6. Anderer Aufbau gewählt: Zeilen mit anderer ID, gleicher Gruppe und Meldernummer behalten ihre Haken
  const b = mitDoppeltem(JSON.parse(H.lies('testdaten.json'))), bz = b.d.anlagen.find(x => x.id === 'ZW'), m0 = bz.melder.find(m => m.gruppe !== '' && m.melder !== '' && m.id !== 'M-hand'), altId = m0.id; m0.id = 'M-anders'; m0.ort = 'Neuer Text';
  const bj = bz.pruefjahre['2026']; delete bj.haken[altId]; b.d.anlagen.find(x => x.id === b.hz).pruefjahre['2026'].haken[altId] = { 4: true };
  for (const wahl of ['weg', 'ziel']) {
    const p5 = await auf(b.d), vor = await stand(p5); await p5.evaluate(([w, z, v]) => { const a = finde('kunden', w), c = finde('kunden', z), wahl = {}; kundenPlan(a, c).fragen.forEach(f => { wahl[f.k] = f.k.startsWith('aufbau') ? v : 'ziel'; }); kundenZusammenAusfuehren(a, c, wahl); }, ['W', b.k, wahl]);
    await importieren(p5, vor); const d = await stand(p5), x = d.anlagen.find(y => y.id === b.hz), id = wahl === 'weg' ? 'M-anders' : altId;
    ok(x.melder.filter(m => m.gruppe === m0.gruppe && m.melder === m0.melder).length === 1 && x.melder.some(m => m.id === id) && x.pruefjahre['2026'].haken[id][4] === true && !kaputt(d).length, 'Aufbau „' + wahl + '“: Haken hängt an der gültigen Zeile, auch nach Import alter Daten'); await p5.context().close();
  }

  // 7. „Ist das dieselbe Zentrale?“: UZ1 beim Doppelten mit vertipptem Technischen Platz, gleicher Auftragsnummer und gleichem Kürzel
  const V = mitDoppeltem(JSON.parse(H.lies('testdaten.json'))), uz = V.d.anlagen.find(x => x.kundeId === V.k && x.tp === '6-000101-000-01-001'), ua = V.d.auftraege.find(x => x.zentraleId === uz.id && x.pruefungId === V.p4), T8 = Date.UTC(2026, 11, 2);
  V.d.kunden.find(x => x.id === 'W').name = V.d.kunden[0].name;
  V.d.anlagen.push(Object.assign(kopie(uz), { id: 'ZT', kundeId: 'W', tp: '6-000191-000-01-001', geaendert: T8 }));
  V.d.pruefungen.find(x => x.id === 'PW4').art = 'Inspektion'; ua.status = 'in Arbeit';
  V.d.auftraege.push(Object.assign(kopie(ua), { id: 'AT', kundeId: 'W', zentraleId: 'ZT', pruefungId: 'PW4', status: 'abgeschlossen', geaendert: T8, zeiten: [{ id: 'zt', datum: '2026-11-13', mitarbeiterId: 'test-ma-3', von: '08:00', bis: '10:00', pauseMin: 0, std: 2, notiz: '', geaendert: T8 }] }));
  V.d.anlagen.push(Object.assign(kopie(uz), { id: 'ZN', kundeId: 'W', tp: '6-000666-000-01-002', rolle: 'Unterzentrale 2', rolleNr: '2', name: 'Andere Halle', geaendert: T8 })); // nur gleiches Kürzel UZ2
  const oeffnen = async (daten, opts) => { const p = await auf(daten, opts); await p.evaluate(([w, z]) => { location.hash = '#/kunde/' + w; kundeZusammenDialog(w, z); }, ['W', V.k]); await p.waitForTimeout(200); return p; };
  for (const seite of ['ziel', 'weg', 'nein']) {
    const p = await oeffnen(V.d, seite === 'weg' ? { colorScheme: 'dark' } : undefined), vor = await stand(p); if (seite === 'weg') await p.evaluate(() => document.documentElement.classList.add('dunkel'));
    const g = await p.$$eval('.kzgleich', l => l.map(x => x.innerText.replace(/\s+/g, ' ')));
    if (seite === 'ziel') {
      ok(g.length === 2 && /^UZ1.*gleiche Auftragsnummer \d+, gleiches Kürzel UZ1.*6-000101-000-01-001.*6-000191-000-01-001.*Nein/.test(g[0]) && /^UZ2.*Grund: gleiches Kürzel UZ2/.test(g[1]) && !/vereint: [^.]*UZ[12]/.test(await p.innerText('#dialog')), 'Nachfrage zu UZ1 (Nummer und Kürzel) und UZ2 (nur Kürzel), ohne Antwort nicht vereint: ' + g.join(' | '));
      ok(/Bleibt: Papierwerk Musterhafen GmbH \(3 Zentralen, \d+ Aufträge\)/i.test(await p.innerText('.kzkonf thead')) && /Doppelt: Papierwerk Musterhafen GmbH \(4 Zentralen, \d+ Aufträge\)/i.test(await p.innerText('.kzkonf thead')) && /zuletzt geändert/.test(await p.innerText('#kzZiel option:checked').catch(() => p.$eval('#kzZiel', s => s.selectedOptions[0].textContent))), 'Gleichnamige Kunden sind unterscheidbar');
      await p.check('input[name="kzF0"][value="ziel"]');
    }
    await p.check('input[name="kzG0"][value="' + seite + '"]'); await p.waitForTimeout(100);
    if (seite === 'ziel') ok(await p.isChecked('input[name="kzG0"][value="ziel"]') && await p.isChecked('input[name="kzF0"][value="ziel"]') && await p.evaluate(() => document.activeElement.name === 'kzG0'), 'Antwort baut das Fenster neu auf, andere Antworten und Fokus bleiben');
    const t = await p.innerText('#dialog');
    ok(!/Danach mehrfach/.test(t), 'Solange eine Antwort fehlt, keine Meldung über Doppeltes');
    if (seite !== 'nein') ok(t.includes('nach deiner Antwort vereint: UZ1 (' + (seite === 'weg' ? '6-000191-000-01-001' : '6-000101-000-01-001') + ')') && t.includes('Auftrag ' + ua.auftragsnummer + ' ist nur bei einem der beiden abgeschlossen und danach wieder „in Arbeit“'), '„' + seite + '“: Umfang und Hinweis auf wieder offenen Auftrag');
    await p.click('#dialog button[value="ok"]'); ok(await p.$eval('#dialog', d => d.open) && lebend(await stand(p), 'kunden').length === 5, 'Offene Nachfrage verhindert das Zusammenführen');
    await p.check('input[name="kzG1"][value="nein"]'); await p.waitForTimeout(100);
    ok(new RegExp('Danach mehrfach vorhanden: Auftragsnummer ' + ua.auftragsnummer).test(await p.innerText('#dialog')) === (seite === 'nein') && /Danach mehrfach vorhanden: [^.]*UZ2/.test(await p.innerText('#dialog')), '„' + seite + '“: was danach doppelt bleibt, steht im Fenster');
    for (const n of await p.$$eval('.kzkonf input[value="ziel"]', l => l.map(x => x.name))) await p.check('input[name="' + n + '"][value="ziel"]');
    await p.$eval('#dialog', d => { d.scrollTop = 0; }); await p.screenshot({ path: OUT + '/5_zentrale_' + seite + '.png' }); await p.$eval('.kzgleich', x => x.scrollIntoView()); await p.screenshot({ path: OUT + '/5_zentrale_' + seite + '_unten.png' });
    await Promise.all([p.waitForEvent('download'), p.click('#dialog button[value="ok"]')]); await p.waitForTimeout(300);
    const pruef = (d, wo) => { const z = d.anlagen.find(x => x.id === uz.id), au = lebend(d, 'auftraege').filter(x => x.auftragsnummer === ua.auftragsnummer), eins = seite !== 'nein';
      ok(!kaputt(d).length && lebend(d, 'anlagen').filter(x => x.kundeId === V.k).length === (eins ? 5 : 6) && z.tp === (seite === 'weg' ? '6-000191-000-01-001' : '6-000101-000-01-001') && au.length === (eins ? 1 : 2) && (!eins || (au[0].status === 'in Arbeit' && au[0].zeiten.some(x => x.id === 'zt'))) && lebend(d, 'anlagen').some(x => x.id === 'ZN'), '„' + seite + '“ ' + wo + ': Zentrale, Technischer Platz, Auftrag und Zeiten ' + kaputt(d).join(', ')); };
    const d1 = await stand(p); pruef(d1, 'nach dem Zusammenführen'); await importieren(p, vor); const d2 = await stand(p); pruef(d2, 'nach Import alter Daten'); ok(std(d1) === std(d2), 'Stunden bleiben gleich (' + std(d1) + ')');
    await p.context().close();
  }

  // 8. Hinweis bei schon vorhandener Auftragsnummer
  await page.evaluate(id => { location.hash = '#/kunde/' + id + '/pruefungen'; }, M.k); await page.waitForTimeout(150); await klick(page, '[data-a="auftragNeu"][data-art="Reparatur"]');
  await page.fill('#dANr', '90000010'); ok(!await page.$('#dialog .nrdoppelt'), 'Neue Nummer: kein Hinweis');
  await page.fill('#dANr', '900000104'); ok(/Auftragsnummer 900000104 gibt es schon[\s\S]*Papierwerk Musterhafen GmbH · HZ7/.test(await page.innerText('#dialog .nrdoppelt')), 'Vorhandene Nummer: Hinweis mit Kunde und Zentrale'); await page.screenshot({ path: OUT + '/6_nummer.png' });
  await klick(page, '#dialog button[value="ok"]'); ok(/gibt es schon/.test(await page.innerText('#main .nrdoppelt')) && !!await page.$('#main .nrdoppelt a[href^="#/auftrag/"]'), 'Anlegen geht trotzdem, Auftragsseite zeigt den Hinweis mit Verweis');
  await page.fill('[data-b$=":auftragsnummer"]', '900777777'); await page.keyboard.press('Tab'); await page.waitForTimeout(150); ok(!await page.$('#main .nrdoppelt'), 'Nach dem Ändern der Nummer ist der Hinweis weg');

  // 9. Überschneidende Zeiten in zwei Aufträgen und verschiedene Richtzeit; die Zeile „Danach“ stimmt mit dem Ergebnis überein
  const U = mitDoppeltem(JSON.parse(H.lies('testdaten.json'))), T9 = Date.UTC(2026, 11, 2), z9 = (id, datum, von, bis, h) => ({ id, datum, mitarbeiterId: 'test-ma-2', von, bis, pauseMin: 0, std: h, notiz: '', geaendert: T9 });
  U.d.auftraege.find(x => x.id === U.a).zeiten.push(z9('b1', '2026-09-21', '07:00', '12:00', 5), z9('b2', '2026-09-22', '07:00', '09:00', 2)); U.d.auftraege.find(x => x.id === 'AW').richtzeit = '99';
  U.d.auftraege.find(x => x.id === 'AX').zeiten.push(z9('d1', '2026-09-21', '08:00', '11:00', 3), z9('d3', '2026-09-22', '09:00', '10:00', 1));
  U.d.auftraege.push(Object.assign(kopie(U.d.auftraege.find(x => x.id === 'AX')), { id: 'AY', auftragsnummer: '900999998', zeiten: [z9('d2', '2026-09-21', '12:00', '13:00', 1)] })); // je Auftrag und Tag gibt es einen Eintrag
  const soll = { ziel: [['b1', 'b2', 'd2', 'd3'], 0], weg: [['b2', 'd1', 'd2', 'd3'], -2], beide: [['b1', 'b2', 'd1', 'd2', 'd3'], 3] }; let basis = null;
  for (const v of ['ziel', 'weg', 'beide']) {
    const p = await auf(U.d), vor = await stand(p); await p.evaluate(([w, z]) => { location.hash = '#/kunde/' + w; kundeZusammenDialog(w, z); }, ['W', U.k]); await p.waitForTimeout(150);
    const zeilen = await p.$$eval('.kzkonf tbody tr', l => l.map(x => x.innerText.replace(/\s+/g, ' ')));
    if (v === 'ziel') ok(zeilen.filter(x => /überschneiden/.test(x)).length === 1 && zeilen.some(x => /^21\.09\.2026.*07:00–12:00.*08:00–11:00/.test(x) && !/12:00–13:00/.test(x)) && zeilen.some(x => /Beide behalten, zusammen 8,00/.test(x)) && zeilen.some(x => /^Richtzeit 900000104.*99,00 Std\. \(Belastung \d+ %\)/.test(x)), 'Fragen zu Überschneidung (nur der betroffene Tag, angrenzende Zeiten nicht) und Richtzeit');
    ok(/vorläufig, 6 Fragen offen/.test(await p.innerText('.kzdanach')), 'Danach-Zeile nennt offene Fragen');
    for (let i = 0; i < 12; i++) { const f = await p.$$eval('.kzkonf input[data-frage]', l => { const g = {}; l.forEach(x => { g[x.dataset.frage] = g[x.dataset.frage] || x.checked; }); return Object.keys(g).find(k => !g[k]); }); if (!f) break; await p.check('input[data-frage="' + f + '"][value="' + (/^ueber/.test(f) ? v : /^richtzeit/.test(f) ? 'weg' : 'ziel') + '"]'); await p.waitForTimeout(60); }
    const zeile = await p.innerText('.kzdanach'); await p.$eval('#dialog', d => { d.scrollTop = d.scrollHeight; }); ok(await p.evaluate(() => $$('.kzkonf tr').pop().getBoundingClientRect().bottom <= $('.kzfuss').getBoundingClientRect().top + 1), 'Ganz unten verdeckt die Fußzeile keine Frage'); if (v === 'beide') await p.evaluate(() => document.documentElement.classList.add('dunkel')); await p.screenshot({ path: OUT + '/8_ueberschneidung_' + v + '.png' });
    await Promise.all([p.waitForEvent('download'), p.click('#dialog button[value="ok"]')]); await p.waitForTimeout(300);
    const pruef = async wo => { const d = await stand(p), l = k => lebend(d, k).filter(x => x.kundeId === U.k), h = l('auftraege').reduce((s, a) => s + a.zeiten.reduce((t, z) => t + z.std, 0), 0), ids = l('auftraege').flatMap(a => a.zeiten.map(z => z.id)).filter(x => /^[bd]\d$/.test(x)).sort(); if (basis === null) basis = h;
      ok(JSON.stringify(ids) === JSON.stringify(soll[v][0]) && Math.abs(h - basis - soll[v][1]) < 0.01 && l('auftraege').find(x => x.id === U.a).richtzeit === '99' && zeile.replace(/\s+/g, ' ').trim() === 'Danach: ' + l('anlagen').length + ' Zentralen, ' + l('pruefungen').length + ' Prüfungen, ' + l('auftraege').length + ' Aufträge, ' + h.toFixed(2).replace('.', ',') + ' Std.', 'Überschneidung „' + v + '“ ' + wo + ': ' + ids.join(' ') + ' | ' + zeile); };
    await pruef('danach'); await importieren(p, vor); await pruef('nach Import alter Daten'); await p.context().close();
  }

  // 10. Warnung beim Abschließen
  const W = await page.evaluate(() => MXApp.daten.pruefungen.filter(p => !p.geloescht && p.status === 'offen').map(p => ({ id: p.id, art: p.art, n: pruefungStand(p).soll - pruefungStand(p).ist })));
  for (const art of ['Inspektion', 'Wartung']) {
    const p = W.find(x => x.art === art && x.n > 1); await page.evaluate(id => { location.hash = '#/pruefung/' + id + '/abschluss'; }, p.id); await page.waitForTimeout(150); await klick(page, '[data-a="pruefungAbschliessen"]');
    const t = await page.innerText('#dialog'); ok(t.includes(p.n + (art === 'Wartung' ? ' Melder' : ' Gruppen') + ' sind noch nicht geprüft. Trotzdem abschließen?') && !!await page.$('#dialog .hinweisbox.pruefen'), art + ': Warnung mit ' + p.n);
    await page.screenshot({ path: OUT + '/4_warnung_' + art + '.png' }); await klick(page, '#dialog button[value="abbr"]');
    await page.evaluate(id => { const p = finde('pruefungen', id); pruefungZentralen(p).forEach((z, i) => { const pj = pruefjahr(z, String(p.jahr)); z.melder.forEach((m, j) => { if (i || j) pj.haken[m.id] = Object.assign({}, pj.haken[m.id], { [p.quartal]: j % 2 ? 'nm' : true }); else delete pj.haken[m.id]; }); }); neuZeichnen(); }, p.id);
    if (art === 'Wartung') { await klick(page, '[data-a="pruefungAbschliessen"]'); ok(/1 Melder ist noch nicht geprüft/.test(await page.innerText('#dialog')), 'Einzahl: 1 Melder ist noch nicht geprüft'); await klick(page, '#dialog button[value="abbr"]'); await page.evaluate(id => { const p = finde('pruefungen', id), z = pruefungZentralen(p)[0]; pruefjahr(z, String(p.jahr)).haken[z.melder[0].id] = { [p.quartal]: true }; }, p.id); }
    else await page.evaluate(id => { const p = finde('pruefungen', id), z = pruefungZentralen(p)[0]; pruefjahr(z, String(p.jahr)).haken[z.melder[0].id] = { [p.quartal]: true }; }, p.id);
    await klick(page, '[data-a="pruefungAbschliessen"]'); ok(!await page.$('#dialog .hinweisbox') && await page.innerText('#dialog button[value="ok"]') === 'Abschließen', art + ': alles erledigt, keine Warnung'); await klick(page, '#dialog button[value="ok"]');
    ok(await page.evaluate(id => finde('pruefungen', id).status, p.id) === 'abgeschlossen', art + ': abgeschlossen');
  }
  ok(!log.length, 'keine Fehler im Browser ' + log.join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
