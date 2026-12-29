// Quartalswartung (1.11.0): Verteilung auf vier Termine, Vorschlag bei Inspektionen, Umstellen beim Kunden, Anzeige, Abgleich mit älteren Ständen
const H = require('./hilfe.js'), { ok, ende } = H.zaehler();
(async () => {
  const srv = await H.server(), browser = await H.browserStarten(), ctx = await H.kontext(browser), page = await ctx.newPage(), log = [];
  page.on('pageerror', e => log.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|404/.test(m.text())) log.push(m.text()); }); page.on('dialog', d => d.accept());
  await H.starten(page, srv);
  const warte = (ms = 120) => page.waitForTimeout(ms), geh = async x => { await page.evaluate(x => { if (location.hash === x) neuZeichnen(); else location.hash = x; }, x); await warte(180); }, text = s => page.$eval(s, e => e.textContent.replace(/\s+/g, ' ').trim());

  // ---- Rechnen: Zentrale mit Gruppen verschiedener Größe, jeder Vorschlag wird abgehakt ----
  const rechnen = o => page.evaluate(o => {
    const kid = uid(), k = Object.assign({ id: kid, name: 'Rechenkunde', turnus: 'quartal', kontakte: [] }, o.kunde), z = { id: uid(), kundeId: kid, name: 'Rechnen', melder: [], pruefjahre: {} };
    o.gruppen.forEach((n, g) => { for (let i = 1; i <= n; i++) z.melder.push({ id: 'g' + (g + 1) + 'm' + i, gruppe: String(g + 1), melder: String(i) }); });
    for (let i = 1; i <= (o.steuer || 0); i++) z.melder.push({ id: 's' + i, gruppe: '', stgrp: String(700 + i) });
    D.kunden.push(k); D.anlagen.push(z); if (o.vorjahr) D.pruefungen.push({ id: uid(), kundeId: kid, jahr: 2026, quartal: 4, art: 'Inspektion', status: 'offen' });
    const aus = [];
    (o.termine || [1, 2, 3, 4]).forEach(q => {
      const p = { id: uid(), kundeId: kid, jahr: 2027, quartal: q, status: 'offen' }; pruefungArtSetzen(p, 'Quartalswartung', true); D.pruefungen.push(p); const pj = pruefjahr(z, '2027'); (o.nm || {})[q]?.forEach(r => { (pj.haken[r] = pj.haken[r] || {})[q] = 'nm'; });
      const v = quartalsVorschlag(z, p), dran = Object.keys(v.dran); let schritte = 0, soll = v.soll;
      for (const r of dran) { (pj.haken[r] = pj.haken[r] || {})[q] = true; const n = quartalsVorschlag(z, p); if (n.soll !== soll) soll = 'springt'; schritte++; if (Object.keys(n.dran).length !== dran.length - schritte) soll = 'Vorschlag wandert'; }
      const e = quartalsVorschlag(z, p, true); aus.push({ q, dran, soll, fertig: e.ist === e.soll, gruppen: new Set(dran.map(r => r.split('m')[0])).size });
    });
    const hk = z.pruefjahre['2027'].haken, mal = z.melder.map(r => [1, 2, 3, 4].filter(q => (hk[r.id] || {})[q] === true).length);
    return { aus, nie: mal.filter(x => !x).length, oft: Math.max(...mal), n: z.melder.length, zahlen: aus.map(x => x.dran.length).join() };
  }, o);
  let r = await rechnen({ gruppen: [8, 8, 12, 4], vorjahr: true }); ok(r.zahlen === '8,8,8,8' && !r.nie && r.oft === 1 && r.aus.every(x => x.fertig && x.gruppen === 4), 'Teilbare Gruppen: je Termin ein Viertel, jeder genau einmal (' + r.zahlen + ')');
  r = await rechnen({ gruppen: [10, 7, 5, 9, 6, 1, 2, 3], steuer: 2, vorjahr: true }); ok(!r.nie && r.aus.every(x => x.fertig && Number(x.soll) && x.gruppen === 10), 'Krumme Gruppen: alle im Jahr dran, jede Gruppe bei jedem Termin (' + r.zahlen + ' von ' + r.n + ')');
  r = await rechnen({ gruppen: [10, 7, 5, 9], termine: [1, 3, 4], vorjahr: true }); ok(!r.nie && r.oft === 1 && r.aus.every(x => x.fertig), 'Termin im 2. Quartal ausgefallen: Rest geht in 3 und 4 (' + r.zahlen + ')');
  r = await rechnen({ gruppen: [10, 7, 5, 9], termine: [4], vorjahr: true }); ok(!r.nie, 'Nur der letzte Termin: alle auf einmal (' + r.zahlen + ')');
  r = await rechnen({ gruppen: [8], termine: [3, 4] }); ok(r.zahlen === '2,2', 'Kunde kommt im 3. Quartal dazu: kein Nachholen (' + r.zahlen + ')');
  r = await rechnen({ gruppen: [8], termine: [3, 4], vorjahr: true }); ok(r.zahlen === '4,4', 'Bestandskunde mit zwei ausgefallenen Terminen holt nach (' + r.zahlen + ')');
  r = await rechnen({ gruppen: [1, 1, 1, 1, 1, 1, 1, 1], kunde: { minJeGruppe: false }, vorjahr: true }); ok(r.zahlen === '2,2,2,2' && !r.nie && r.oft === 1, 'Minimum je Gruppe aus: kleine Gruppen einmal im Jahr (' + r.zahlen + ')');
  r = await rechnen({ gruppen: [4], steuer: 8, kunde: { steuerTurnus: 'jahr' }, vorjahr: true }); ok(r.zahlen === '3,3,3,3' && !r.nie && r.oft === 1, 'Steuergruppen einmal im Jahr, verteilt (' + r.zahlen + ')');
  r = await rechnen({ gruppen: [4], steuer: 8, vorjahr: true }); ok(r.zahlen === '9,9,9,9', 'Steuergruppen jedes Quartal (' + r.zahlen + ')');
  r = await rechnen({ gruppen: [8], nm: { 1: ['g1m1'] }, vorjahr: true }); ok(r.aus[0].dran.join() === 'g1m2,g1m3' && r.aus[1].dran[0] === 'g1m1' && !r.nie, '„n.m.“: der nächste rückt nach, der Ausgelassene ist im nächsten Quartal zuerst dran (' + r.aus.map(x => x.dran).join(' | ') + ')');
  r = await rechnen({ gruppen: [2], nm: { 1: ['g1m1', 'g1m2'] }, termine: [1], vorjahr: true }); ok(r.aus[0].fertig && !r.aus[0].dran.length, 'Ganze Gruppe „n.m.“: gilt als erledigt');

  // ---- 4. Quartal: Wer im Jahr fehlt, bleibt dran, auch wenn ein anderer der Gruppe abgehakt wird; Zählung ohne „n.m.“ ----
  const vier = await page.evaluate(() => {
    const kid = uid(), z = { id: uid(), kundeId: kid, name: 'V', melder: [1, 2, 3, 4].map(i => ({ id: 'v' + i, gruppe: '4', melder: String(i) })), pruefjahre: {} }, p = [1, 2, 3, 4].map(q => ({ id: uid(), kundeId: kid, jahr: 2027, quartal: q, art: 'Inspektion', turnus: 'quartal', status: 'offen' })), hk = pruefjahr(z, '2027').haken, aus = [];
    D.kunden.push({ id: kid, name: 'Vierter', turnus: 'quartal', kontakte: [] }); D.anlagen.push(z); D.pruefungen.push(...p); [1, 2, 3].forEach(q => { hk['v' + q] = { [q]: true }; });
    const st = q => { const v = quartalsVorschlag(z, p[q - 1]), n = quartalsVorschlag(z, p[q - 1], true); aus.push(Object.keys(v.dran).join('+') + ' ' + v.ist + '/' + v.soll + (v.nm ? ' ' + v.nm + 'nm' : '') + (n.ist === v.ist && n.soll === v.soll ? '' : ' ungleich')); };
    st(4); hk.v3[4] = true; st(4); hk.v4 = { 4: 'nm' }; st(4); aus.push(pruefungStand(p[3]).text + ' ' + pruefungStand(p[3]).prozent); hk.v4 = { 4: true }; st(4); delete hk.v3[4]; hk.v4 = { 4: 'nm' }; delete hk.v3; hk.v3 = { 3: 'nm', 4: 'nm' }; st(4); return aus;
  });
  ok(vier[0] === 'v4 0/1' && vier[1] === 'v4 0/1' && vier[2] === ' 1/1 1nm' && vier[4] === ' 1/1', '4. Quartal: fehlender Melder bleibt dran (' + vier.join(' | ') + ')');
  const zaehl = await page.evaluate(() => { const p = { id: uid(), kundeId: uid(), jahr: 2027, quartal: 4, art: 'Inspektion', turnus: 'quartal', status: 'offen' }, z = { id: uid(), kundeId: p.kundeId, name: 'Z', melder: [1, 2, 3].map(i => ({ id: 'n' + i, gruppe: String(i), melder: '1' })), pruefjahre: { 2027: { haken: { n1: { 4: true }, n2: { 4: 'nm' } } } } }; D.kunden.push({ id: p.kundeId, name: 'N', kontakte: [] }, ); D.anlagen.push(z); D.pruefungen.push(p); const a = pruefungStand(p); z.pruefjahre[2027].haken = { n1: { 4: 'nm' }, n2: { 4: 'nm' }, n3: { 4: 'nm' } }; const b = pruefungStand(p); return [a.text, a.prozent, b.text, b.prozent].join(); });
  ok(zaehl === '1 / 2 Melder geprüft · 1 n.m.,50,0 / 0 Melder geprüft · 3 n.m.,100', 'Zählung ohne „n.m.“: ' + zaehl);

  // ---- Inspektion: über die Jahre, Wartung zählt nicht ----
  const insp = await page.evaluate(() => {
    const kid = uid(), z = { id: uid(), kundeId: kid, name: 'I', melder: [1, 2, 3, 4].map(i => ({ id: 'i' + i, gruppe: '1', melder: String(i) })).concat({ id: 's1', gruppe: '', stgrp: '9' }), pruefjahre: {} }, aus = [];
    D.kunden.push({ id: kid, name: 'Inspektionskunde', kontakte: [] }); D.anlagen.push(z); let p;
    [2025, 2026, 2027].forEach(j => [1, 2, 3, 4].forEach(q => { p = { id: uid(), kundeId: kid, jahr: j, quartal: q, art: q === 3 ? 'Wartung' : 'Inspektion', status: 'offen' }; D.pruefungen.push(p); const hk = pruefjahr(z, String(j)).haken;
      const d = q === 3 ? z.melder.map(r => r.id) : Object.keys(vorschlagFuer(z, p).dran); d.forEach(r => { (hk[r] = hk[r] || {})[q] = true; }); if (q !== 3) aus.push(d.filter(x => x[0] === 'i').join('+')); }));
    const jetzt = Object.keys(vorschlagFuer(z, p).dran).length, ohne = { ...p, steuerTurnus: 'jahr', jahr: 2028, quartal: 1 }, st = zentraleQuartalStand(z, '2028', 1, 'Inspektion', ohne);
    return { folge: aus.join(), jetzt, steuer: Object.keys(vorschlagFuer(z, ohne).dran).join(), soll: st.soll };
  });
  ok(insp.folge === 'i1,i2,i3,i4,i1,i2,i3,i4,i1', 'Inspektion reihum über drei Jahre, die Wartung zählt nicht: ' + insp.folge); ok(insp.jetzt === 0, 'Gruppe erledigt: niemand mehr dran'); ok(insp.steuer === 'i2' && insp.soll === 1, 'Inspektion: Steuergruppen „einmal im Jahr“ entfallen');

  // ---- Bedienung: Kunde anlegen, umstellen, Prüfung, Prüfliste ----
  await geh('#/menu'); await page.click('[data-a="kundeNeuDialog"]'); ok(await page.$eval('#dKTurnus', e => e.selectedOptions[0].textContent) === '3 Inspektionen + 1 Wartung', 'Neuer Kunde: 3 + 1 vorausgewählt');
  await page.fill('#dKName', 'Testwerk Quartal'); await page.selectOption('#dKTurnus', 'quartal'); await page.fill('#dName', 'Halle'); await page.click('#dialog button[value="ok"]'); await warte(500);
  const X = await page.evaluate(() => { const k = D.kunden.at(-1), z = zentralenVon(k.id)[0]; for (let g = 1; g <= 3; g++) for (let i = 1; i <= 8; i++) z.melder.push({ id: 'x' + g + '-' + i, gruppe: String(g), melder: String(i), typ: 'TMX100', ort: 'Halle ' + g }); speichern(); return { k: k.id, z: z.id, j: aktJahr() }; });
  await geh('#/kunde/' + X.k + '/daten'); ok(await page.isChecked('[data-b$=":minJeGruppe"]') && /Umstellung gilt ab der nächsten neuen Prüfung/.test(await text('#main')), 'Kundendaten: Einstellungen und Hinweis');
  await page.selectOption('[data-b$=":turnus"]', ''); await warte(); ok(!(await page.$('[data-b$=":minJeGruppe"]')), 'Bei 3 + 1 kein Minimum je Gruppe'); await page.selectOption('[data-b$=":turnus"]', 'quartal'); await warte();
  await geh('#/kunde/' + X.k + '/pruefungen'); ok(await page.$$eval('[data-a="pruefungNeu"]', l => l.map(b => b.textContent).join()) === Array(4).fill('+ Quartalswartung').join() && !(await page.$('.jahrzeile')), 'Kundenblatt: „+ Quartalswartung“ je Quartal');
  await page.click('[data-a="pruefungNeu"][data-q="1"]'); ok(/6 von 24 Meldern/.test(await text('#dPVorschlag')), 'Neue Prüfung: ' + await text('#dPVorschlag')); await page.selectOption('#dPArt', 'Wartung'); ok(!await page.isVisible('#dPVorschlag'), 'Bei Wartung kein Vorschlag'); await page.selectOption('#dPArt', 'Quartalswartung'); await page.click('#dialog button[value="ok"]'); await warte(250);
  const p = await page.evaluate(() => D.pruefungen.at(-1)); ok(p.art === 'Inspektion' && p.turnus === 'quartal', 'Gespeichert als Inspektion mit Zusatz, für ältere Versionen');
  ok(/^Quartalswartung 1\. Quartal/.test(await text('h2')), 'Überschrift der Prüfung'); await geh('#/pruefung/' + p.id + '/listen'); ok(/0 \/ 6 Melder · 6 offen/.test(await text('.prtab')) && new RegExp('Jahr ' + X.j + ': 0 von 24 Meldern').test(await text('.prtab')), 'Prüfstand und Stand des Jahres je Zentrale');
  const L = '#/pruefliste/' + X.z + '/' + X.j + '/' + p.id, zeilen = () => page.$$eval('table.pruef tbody tr', l => l.length), dran = () => page.$$eval('.dran', l => l.length), knopf = () => page.$$eval('[data-feld="plModus"]', l => l.map(b => b.textContent).join()), hakenIn = id => page.click('[data-a="haken"][data-r="' + id + '"]').then(() => warte());
  await geh(L); ok(await zeilen() === 6 && await dran() === 6 && await knopf() === 'Vorschlag 6,Alle 24' && await page.$$eval('button.haken.wahl', l => l.length) === 6, 'Prüfliste zeigt den Vorschlag');
  await hakenIn('x1-1'); ok(await zeilen() === 6 && await dran() === 5, 'Abgehakter bleibt stehen'); await page.click('[data-filterchk]'); await warte(); ok(await zeilen() === 5, '„nur offene“ blendet ihn aus'); await page.click('[data-filterchk]'); await warte();
  await page.click('[data-a="nichtMoeglich"][data-r="x2-1"]'); await page.fill('#nmGrund', 'zugestellt'); await page.click('#dialog button[value="ok"]'); await warte(200); ok(await zeilen() === 7 && await page.$$eval('.wahl', l => l.map(b => b.dataset.r).join()) === 'x1-2,x2-2,x2-3,x3-1,x3-2', '„n.m.“: der nächste rückt nach');
  await page.fill('.plleiste .suche', 'Halle 3'); await warte(500); ok(/6 weitere Treffer unter „Alle“/.test(await text('#main')), 'Suche im Vorschlag: Weg zu den übrigen Treffern'); await page.fill('.plleiste .suche', ''); await warte(500);
  await page.click('[data-feld="plModus"][data-v="alle"]'); await warte(); ok(await zeilen() === 24 && await dran() === 5, '„Alle“: ganze Liste, Vorschlag bleibt markiert'); await hakenIn('x3-7'); ok(await dran() === 4, 'Anderer Melder derselben Gruppe zählt genauso');
  await page.click('[data-feld="plModus"][data-v="vorschlag"]'); await warte(); ok(await page.$('[data-a="haken"][data-r="x3-7"]') && await zeilen() === 7, 'und steht auch unter „Vorschlag“');
  await page.emulateMedia({ media: 'print' }); ok(!await page.isVisible('.dran') && !/Blau umrandet/.test(await page.evaluate(() => document.querySelector('#main').innerText)) && await zeilen() === 7, 'Strg+P druckt nur den Vorschlag, ohne Marken'); await page.emulateMedia({ media: 'screen' });
  await page.click('[data-a="alleHaken"][data-v="1"]'); await warte(); ok(await dran() === 0 && /6 \/ 6 Melder geprüft · 1 n\.m\./.test(await text('.plstand')), '„Alle abhaken“ hakt den Vorschlag ab: ' + await text('.plstand'));
  const auf = await page.evaluate(([pid, zid]) => { const p = finde('pruefungen', pid), a = neuerAuftrag(p.kundeId, p.art, { zentraleId: zid, pruefungId: pid }); return [istHauptauftrag(a), aufArt(a)].join(); }, [p.id, X.z]); ok(auf === 'true,Quartalswartung', 'Auftrag der Quartalswartung ist Hauptauftrag und heißt so');
  await geh('#/kunde/' + X.k + '/pruefungen'); ok(await page.$eval('.qkarte.quartalswartung', e => getComputedStyle(e).borderTopColor) === 'rgb(124, 58, 237)' && /6 von 24 Meldern geprüft ?1 war bisher nicht möglich/.test(await text('.jahrzeile')), 'Karte mit violettem Streifen, ' + await text('.jahrzeile')); ok(/Quartalswartung/.test(await text('[data-bereich="kunde:auftraege"]')) && !/Inspektion/.test(await text('#main')), 'Nirgends steht „Inspektion“');
  // Seite „Nicht geprüft“
  await page.click('.jahrzeile a'); await warte(200); const ng = await text('#main'); ok(/Nicht geprüft \d+/.test(await text('h2')) && /18 von 24 Meldern wurden \d+ bisher nicht geprüft/.test(ng) && await page.$$eval('.ngp tbody tr:not(.zkopf)', l => l.length) === 18 && /2\/1 ?TMX100 ?Halle 2 ?n\.m\. ?Q1 zugestellt/.test(ng), '„Nicht geprüft“: 18 Melder, Grund steht dabei');
  const gr = await page.evaluate(() => { const f = (h, g) => { const x = nichtGeprueftGrund({ haken: { a: h }, nmGrund: g || {} }, 'a'); return x.fehlt ? 'fehlt' : x.text; }, n = 'nm'; return [f({ 1: n, 2: n, 3: n, 4: n }, { a_1: 'kein Zutritt', a_2: 'kein Zutritt', a_3: 'kein Zutritt', a_4: 'kein Zutritt' }), f({ 2: n, 3: n, 4: n }, { a_2: 'zu', a_3: 'zugestellt', a_4: 'zugestellt' }), f({ 1: n, 3: n, 4: n }, { a_1: 'x', a_3: 'x', a_4: 'x' }), f({ 1: n, 2: n }, { a_1: 'x' }), f({ 1: n }), f({})].join(' | '); });
  ok(gr === 'Q1 bis Q4 kein Zutritt | Q2 zu, Q3 und Q4 zugestellt | Q1, Q3 und Q4 x | Q1 x, Q2 ohne Grund | fehlt | fehlt', 'Gründe zusammengefasst: ' + gr);
  await page.click('.ngp .zkopf a'); await warte(200); ok(await page.evaluate(([z, p]) => location.hash.startsWith('#/pruefliste/' + z + '/') && location.hash.endsWith('/' + p), [X.z, p.id]) && await page.$('table.pruef button.haken'), '„Nicht geprüft“: Zentrale öffnet die Prüfliste der offenen Prüfung'); await page.goBack(); await page.waitForSelector('.ngp');
  await page.click('[aria-label="Jahr davor"]'); await warte(200); ok(/noch keine Prüfung angelegt/.test(await text('#main')), '„Nicht geprüft“: Jahr ohne Prüfung');
  // Erinnerung an die Akkumessung: bei jeder Quartalswartung, bis im Jahr einmal gemessen ist
  await geh('#/pruefung/' + p.id + '/listen'); ok(/\d+ noch offen ?Akkus messen \(1 von 1\) ?Zu den Akkus$/.test(await text('.erinnerung')), 'Erinnerung: ' + await text('.erinnerung')); await page.click('.erinnerung a'); await warte(); ok(!(await page.$('.erinnerung')) && await page.$('[data-mess]'), 'führt zu den Akkus, dort steht sie nicht');
  await page.evaluate(z => { const v = versorgungen(finde('anlagen', z))[0], x = versHolen(finde('anlagen', z), v.id); messungEintragen(x, (aktJahr() - 1) + '-12-01', 700, 900); }, X.z); await geh('#/pruefung/' + p.id + '/listen'); ok(await page.$('.erinnerung'), 'Messung aus dem Vorjahr zählt nicht');
  await page.evaluate(z => { const v = versorgungen(finde('anlagen', z))[0], x = versHolen(finde('anlagen', z), v.id); messungEintragen(x, aktJahr() + '-01-15', 700, 900); }, X.z); await geh('#/pruefung/' + p.id + '/listen'); ok(!(await page.$('.erinnerung')), 'einmal im Jahr gemessen: Erinnerung weg');
  // Nur die geänderte Zeile neu zeichnen: Ergebnis muss dem ganzen Neuzeichnen gleichen, die übrigen Zeilen bleiben dieselben Elemente
  await page.evaluate(() => { ui.plModus = 'alle'; }); await geh(L); await page.evaluate(() => { neuZeichnen(); document.querySelectorAll('table.pruef tbody tr').forEach(r => { r.__alt = true; }); });
  const gleichWie = () => page.evaluate(() => { const ist = document.querySelector('#main').innerHTML, alt = document.querySelectorAll('table.pruef tbody tr'), n = [...alt].filter(r => r.__alt).length; neuZeichnen(); const w = document.querySelector('#main').innerHTML === ist; document.querySelectorAll('table.pruef tbody tr').forEach(r => { r.__alt = true; }); return [w, n].join(); });
  await hakenIn('x1-8'); const z1 = await gleichWie(); await hakenIn('x1-8'); const z2 = await gleichWie(); await page.click('[data-a="nichtMoeglich"][data-r="x1-8"]'); await page.click('#dialog button[value="ok"]'); await warte(200); const z3 = await gleichWie(); ok([z1, z2, z3].every(x => x === 'true,23'), 'Haken und „n.m.“ zeichnen nur eine Zeile neu: ' + [z1, z2, z3].join(' | ')); await hakenIn('x1-8');
  await page.focus('[data-a="haken"][data-r="x1-8"]'); await page.keyboard.press('Space'); await warte(); ok(await page.evaluate(() => document.activeElement.dataset.r) === 'x1-8', 'Tastatur bleibt auf dem Haken'); await page.keyboard.press('Space'); await warte(); await page.evaluate(() => { ui.plModus = 'vorschlag'; }); await geh(L);
  // Ausdruck des Vorschlags: vom aufgeklappten Kopf nur die eine Zeile
  await page.click('.plkopf summary'); await warte(); await page.emulateMedia({ media: 'print' }); const kopfV = await page.isVisible('.qkopf'); await page.emulateMedia({ media: 'screen' }); await page.click('[data-feld="plModus"][data-v="alle"]'); await warte(); await page.emulateMedia({ media: 'print' }); const kopfA = await page.isVisible('.qkopf'); await page.emulateMedia({ media: 'screen' }); await page.click('.plkopf summary'); await page.click('[data-feld="plModus"][data-v="vorschlag"]'); await warte(); ok(!kopfV && kopfA, 'Ausdruck: unter „Vorschlag“ nur die Kopfzeile, unter „Alle“ alles');
  // Umstellen ändert die laufende Prüfung nicht
  await page.evaluate(k => { const x = finde('kunden', k); delete x.turnus; x.steuerTurnus = 'jahr'; x.minJeGruppe = false; }, X.k); await geh('#/pruefung/' + p.id + '/listen'); ok(/6 \/ 6 Melder/.test(await text('.prtab')) && /Quartalswartung/.test(await text('h2')) && !(await page.evaluate(id => finde('pruefungen', id).steuerTurnus, p.id)), 'Umstellung beim Kunden: laufende Prüfung unverändert');
  // Art in der Prüfung ändern und zurück
  await page.evaluate(id => { ui.teamAuf = id; }, p.id); await geh('#/pruefung/' + p.id + '/stunden'); await page.selectOption('[data-b$=":art"]', 'Wartung'); await warte(); const w = await page.evaluate(id => { const p = finde('pruefungen', id); return [p.art, p.turnus, prArt(p), !!p.feldT.turnus].join(); }, p.id); ok(w === 'Wartung,,Wartung,true', 'Art auf Wartung geändert: ' + w);
  await page.evaluate(id => { const p = finde('pruefungen', id); pruefungArtSetzen(p, 'Quartalswartung'); }, p.id);
  // Abschließen: Stand bleibt, Prüfliste ganz und nur zum Ansehen
  await geh('#/pruefung/' + p.id + '/abschluss'); await page.click('[data-a="pruefungAbschliessen"]'); await warte(); await page.click('#dialog button[value="ok"]'); await warte(300); await geh(L); ok(await zeilen() === 24 && !(await page.$('[data-feld="plModus"]')) && /6 \/ 6 Melder/.test(await text('.plstand')), 'Abgeschlossen: ganze Liste, Stand bleibt 6 / 6');
  const dateien = await page.evaluate(async id => (await pruefungDateien(finde('pruefungen', id))).files.map(f => f.pfad.join('/') + '/' + f.name).join(' | '), p.id), basis = await page.evaluate(id => stundenPruefungBlob(finde('pruefungen', id)).then(x => JSON.stringify(x.name || x)), p.id).catch(e => String(e)); ok(/Melderprüfliste/.test(dateien) && /Quartalswartung/.test(basis), 'Export: ' + basis);
  // Abgleich: Kollege ändert nur den Auftrag, die Angaben bleiben; ältere Fassung ohne Zusatz gewinnt nicht
  const ab = await page.evaluate(id => { const a = kopie(finde('pruefungen', id)), b = kopie(a); b.notiz = 'vom Kollegen'; b.geaendert = a.geaendert + 5; b.feldT = { ...b.feldT, notiz: b.geaendert }; const e = pruefungRecZusammen(a, b), f = pruefungRecZusammen(b, a); return [prArt(e), e.notiz, prArt(f), f.notiz].join(); }, p.id); ok(ab === 'Quartalswartung,vom Kollegen,Quartalswartung,vom Kollegen', 'Abgleich behält die Art: ' + ab);
  ok(!log.length, 'keine Fehler im Browser ' + log.slice(0, 3).join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error('FEHLER', e); process.exit(1); });
