// Abgleich zweier Datenstände (1.9.1): Zwei Kollegen ändern vom selben Stand aus Verschiedenes. Jeder Fall läuft in beide Richtungen und
// ein zweites Mal. Beide PCs müssen auf dasselbe kommen, und ein zweiter Import derselben Datei darf nichts mehr ändern.
const H = require('./hilfe.js'); const OUT = H.ausgabe('abgleich');
const { ok, ende } = H.zaehler(), MIN = 60000, T0 = Date.now() - 60 * MIN;

(async () => {
  const srv = await H.server(), br = await H.browserStarten(), log = [];
  const auf = async opts => { const p = await (await H.kontext(br, opts)).newPage(); p.on('pageerror', e => log.push(e.message)); p.on('dialog', d => d.accept()); await H.starten(p, srv, H.lies('testdaten.json')); return p; };
  const seite = await auf();
  await seite.evaluate(() => {
    const Echt = Date, T = window.T = {};
    T.laden = d => { D = normalisieren(kopie(d)); };
    // Ein Kollege arbeitet zum Zeitpunkt t mit dem Stand d. Rückgabe: sein Stand danach
    T.arbeitet = async (d, t, f) => { T.laden(d); window.Date = class extends Echt { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }; try { await f(); } finally { window.Date = Echt; $$('dialog[open]').forEach(x => { x.onclose = null; x.close(); }); } return kopie(D); };
    T.ansicht = h => { history.replaceState(null, '', h); neuZeichnen(); };
    T.ein = (sel, w) => { const e = $(sel); if (!e) throw new Error('fehlt: ' + sel); e.value = w; e.dispatchEvent(new Event('change', { bubbles: true })); };
    T.haken = (zid, rid, q) => { T.ansicht('#/pruefliste/' + zid + '/2026'); AKT.haken({ dataset: { id: zid, j: '2026', r: rid, q: String(q) } }); };
    T.dazu = (a, b) => { T.laden(a); const st = zusammenfuehren(kopie(b)); return { d: kopie(D), st }; };
    // Reihenfolge von Datensätzen, Feldern und Zeiten ist beim Vergleich zweier PCs egal
    T.gleichform = x => Array.isArray(x) ? x.map(T.gleichform) : x && typeof x === 'object' ? Object.keys(x).sort().reduce((o, k) => { o[k] = T.gleichform(x[k]); return o; }, {}) : x;
    T.text = d => JSON.stringify(KOLLEKTIONEN.map(k => d[k].slice().sort((a, b) => a.id < b.id ? -1 : 1).map(r => T.gleichform(r.zeiten ? Object.assign({}, r, { zeiten: r.zeiten.slice().sort((a, b) => a.id < b.id ? -1 : 1), mitarbeiter: r.mitarbeiter.slice().sort() }) : r))));
    T.anders = (a, b) => KOLLEKTIONEN.flatMap(k => a[k].map((r, i) => [k + ' ' + r.id, r, b[k][i]])).filter(x => JSON.stringify(x[1]) !== JSON.stringify(x[2])).map(x => x[0] + ' ' + Object.keys(Object.assign({}, x[1], x[2])).filter(f => JSON.stringify(x[1][f]) !== JSON.stringify((x[2] || {})[f])).join(',')).slice(0, 4).join('; ') || 'Reihenfolge';
    T.beide = (a, b) => {
      const x = T.dazu(a, b), y = T.dazu(b, a), f = [];
      if (T.text(x.d) !== T.text(y.d)) f.push('PCs verschieden: ' + T.anders(normalisieren(JSON.parse(JSON.stringify(x.d))), Object.assign({}, y.d, KOLLEKTIONEN.reduce((o, k) => { o[k] = x.d[k].map(r => y.d[k].find(q => q.id === r.id)); return o; }, {}))));
      [[b, 'B'], [a, 'A'], [y.d, 'gleich']].forEach(([w, n]) => { const v = T.dazu(x.d, w); if (v.st.aktualisiert) f.push('zweiter Import (' + n + ') ändert etwas: ' + T.anders(x.d, v.d)); });
      if (JSON.stringify(normalisieren(kopie(x.d))) !== JSON.stringify(x.d)) f.push('Neu laden ändert etwas: ' + T.anders(x.d, normalisieren(kopie(x.d))));
      return { d: x.d, st: x.st, f: f.join(', ') };
    };
    // ein Report, wie ihn der Import liefert: die Gruppen der Zentrale mit neuem Text, dazu eine neue Gruppe
    T.report = (z, name) => { const r = kopie(z.report); r.warnungen = []; r.loopMelder = r.loopMelder.concat(Object.assign({}, r.loopMelder[0], { gruppe: 990, melder: 1, text: 'Neuer Raum ' + name, ort: 'Neuer Raum ' + name })); reportAnwenden(z, r, { name }); };
    T.ohneZeiten = d => { const e = kopie(d); ['kunden', 'anlagen', 'pruefungen'].forEach(k => e[k].forEach(r => { delete r.feldT; delete r.zeilenWeg; delete r.kontakteWeg; (r.melder || []).concat(r.kontakte || []).forEach(m => { delete m.feldT; delete m.dazuT; }); })); return e; };
    const B = T.basis = kopie(D), z = B.anlagen.find(a => !a.geloescht && a.report && a.report.typ === '5000' && a.melder.length > 20 && B.pruefungen.some(p => p.kundeId === a.kundeId && p.status === 'offen'));
    T.z = z.id; T.k = z.kundeId; const p = B.pruefungen.find(p => p.kundeId === z.kundeId && p.status === 'offen'); T.p = p.id; T.q = p.quartal; p.jahr = 2026;
    T.r = z.melder.filter(m => m.art === 'loop' && !((z.pruefjahre['2026'] || { haken: {} }).haken[m.id] || {})[p.quartal]).map(m => m.id);
    B.kunden.find(k => k.id === T.k).kontakte = [{ id: 'k1', name: 'Paula Pforte', funktion: 'Pforte', telefon: '1', email: '' }, { id: 'k1', name: 'Karl Keller', funktion: '', telefon: '2', email: '' }]; // doppelte id wie aus alten Daten
    // Der gemeinsame Ausgangsstand ist einen Tag alt und stammt aus Version 1.9.0 (ohne Zeitstempel je Feld)
    const X = T.ohneZeiten(B), alt = Date.now() - 864e5; KOLLEKTIONEN.forEach(k => X[k].forEach(r => { r.geaendert = alt; (r.zeiten || []).forEach(z => { z.geaendert = alt; }); Object.values(r.pruefjahre || {}).forEach(pj => { delete pj.stempel; }); }));
    T.basis = kopie(normalisieren(X));
    T.anl = d => d.anlagen.find(x => x.id === T.z); T.pr = d => d.pruefungen.find(x => x.id === T.p); T.ku = d => d.kunden.find(x => x.id === T.k);
  });
  const f = (fn, arg) => seite.evaluate(fn, arg), zeit = { t: T0, MIN };

  // 1. Neuer Report und geänderte Zentrale auf der einen, Haken auf der anderen Seite
  let e = await f(async ({ t, MIN }) => {
    const A = await T.arbeitet(T.basis, t, () => { const z = finde('anlagen', T.z); T.report(z, 'neu.pdf'); T.ansicht('#/zentrale/' + T.z + '/bearbeiten'); T.ein('[data-b="anlage:' + T.z + ':name"]', 'Umbenannt'); });
    const B = await T.arbeitet(T.basis, t + MIN, () => T.haken(T.z, T.r[0], T.q)), x = T.beide(A, B), z = T.anl(x.d);
    const alt = T.beide(A, T.ohneZeiten(B)), y = T.beide(await T.arbeitet(A, t + 2 * MIN, () => T.haken(T.z, T.r[1], T.q)), await T.arbeitet(B, t + 3 * MIN, () => T.haken(T.z, T.r[2], T.q)));
    return { f: x.f, report: z.reportName, neu: z.melder.some(m => String(m.gruppe) === '990'), name: z.name, h: z.pruefjahre['2026'].haken[T.r[0]][T.q], abw: x.st.abweichungen.length, alt: T.anl(alt.d).reportName + alt.f, y: y.f, yr: T.anl(y.d).reportName, yh: [0, 1, 2].every(i => T.anl(y.d).pruefjahre['2026'].haken[T.r[i]][T.q] === true) };
  }, zeit);
  ok(!e.f && e.report === 'neu.pdf' && e.neu && e.name === 'Umbenannt' && e.h === true && !e.abw, '1. Report, neue Melder und Bezeichnung bleiben, der spätere Haken kommt dazu ' + JSON.stringify(e));
  ok(e.alt === 'neu.pdf' && !e.y && e.yr === 'neu.pdf' && e.yh, '1. Auch wenn der Haken aus Version 1.9.0 kommt und nach weiterem Abhaken auf beiden Seiten');
  e = await f(async ({ t, MIN }) => {
    const A = await T.arbeitet(T.basis, t, () => T.report(finde('anlagen', T.z), 'a.pdf')), z0 = T.anl(T.basis), weg = T.r[3];
    const B = await T.arbeitet(T.basis, t + MIN, () => {
      T.ansicht('#/zentrale/' + T.z + '/bearbeiten'); T.ein('[data-m="' + T.z + ':' + T.r[1] + ':ort"]', 'Neuer Ort'); T.ein('[data-m="' + T.z + ':' + T.r[2] + ':einbau"]', '05/2026');
      AKT.zeileNeu({ dataset: { id: T.z } }); AKT.zeileWeg({ dataset: { id: T.z, r: weg } });
    });
    const x = T.beide(A, B), m = T.anl(x.d).melder, da = id => m.find(r => r.id === id) || {};
    const C = await T.arbeitet(B, t + 5 * MIN, () => T.report(finde('anlagen', T.z), 'c.pdf')), y = T.beide(x.d, C), D2 = await T.arbeitet(x.d, t + 6 * MIN, () => AKT.zeileWeg({ dataset: { id: T.z, r: m.find(r => r.dazuT && r.art === 'manuell').id } })), v = T.beide(D2, C);
    return { f: x.f + y.f + v.f, report: T.anl(x.d).reportName, ort: da(T.r[1]).ort, einbau: da(T.r[2]).einbau, hand: m.filter(r => r.art === 'manuell').length - z0.melder.filter(r => r.art === 'manuell').length, weg: !m.some(r => r.id === weg), c: T.anl(y.d).reportName, wieder: T.anl(y.d).melder.some(r => r.id === weg), handWeg: T.anl(v.d).melder.filter(r => r.art === 'manuell').length === z0.melder.filter(r => r.art === 'manuell').length };
  }, zeit);
  ok(!e.f && e.report === 'a.pdf' && e.ort === 'Neuer Ort' && e.einbau === '05/2026' && e.hand === 1 && e.weg, '1. Einzelne Angaben, Einbaudatum, neue und entfernte Zeile der anderen Seite bleiben neben dem Report ' + JSON.stringify(e));
  ok(e.c === 'c.pdf' && e.wieder && e.handWeg, '1. Der später eingelesene Report gilt und bringt seine Melder zurück, eine entfernte Zeile von Hand bleibt weg');

  // 2. Abgeschlossen bleibt abgeschlossen, bis jemand „Wieder öffnen“ wählt
  e = await f(async ({ t, MIN }) => {
    const zu = async (d, t) => T.arbeitet(d, t, async () => { AKT.pruefungAbschliessen({ dataset: { id: T.p } }); $('#dialog button[value="ok"]').click(); await warten(80); });
    const auf = async (d, t) => T.arbeitet(d, t, async () => { AKT.pruefungWiederOeffnen({ dataset: { id: T.p } }); $('#dialog button[value="ok"]').click(); await warten(80); });
    const A = await zu(T.basis, t), B = await T.arbeitet(T.basis, t + MIN, () => { T.ansicht('#/pruefung/' + T.p + '/stunden'); AKT.teamAendern({ dataset: { id: T.p } }); T.ein('[data-b="pruefung:' + T.p + ':notiz"]', 'Schlüssel fehlt'); }), x = T.beide(A, B), p = T.pr(x.d);
    const alt = T.ohneZeiten(A); T.pr(alt).stand.am = new Date(t).toISOString(); const y = T.beide(alt, T.ohneZeiten(B));
    const O = await auf(x.d, t + 2 * MIN), N = await T.arbeitet(x.d, t + 3 * MIN, () => { finde('pruefungen', T.p).notiz = 'später'; feldStempel(finde('pruefungen', T.p), 'notiz'); touch(finde('pruefungen', T.p)); }), o = T.beide(O, N), Z = await zu(o.d, t + 4 * MIN), w = T.beide(Z, N);
    return { f: x.f + y.f + o.f + w.f, status: p.status, stand: !!p.stand, notiz: p.notiz, alt: T.pr(y.d).status, offen: T.pr(o.d).status + T.pr(o.d).notiz, wieder: T.pr(w.d).status };
  }, zeit);
  ok(!e.f && e.status === 'abgeschlossen' && e.stand && e.notiz === 'Schlüssel fehlt', '2. Notiz auf dem anderen PC: Prüfung bleibt abgeschlossen mit Stand, Notiz kommt dazu ' + JSON.stringify(e));
  ok(e.alt === 'abgeschlossen' && e.offen === 'offenspäter' && e.wieder === 'abgeschlossen', '2. Ebenso mit Daten aus 1.9.0; „Wieder öffnen“ und erneutes Abschließen kommen beim anderen an');
  e = await f(async ({ t, MIN }) => { // beide korrigieren im wieder geöffneten Stand
    const zu = await T.arbeitet(T.basis, t, async () => { AKT.pruefungAbschliessen({ dataset: { id: T.p } }); $('#dialog button[value="ok"]').click(); await warten(80); });
    const auf = await T.arbeitet(zu, t + MIN, async () => { AKT.pruefungWiederOeffnen({ dataset: { id: T.p } }); $('#dialog button[value="ok"]').click(); await warten(80); });
    const h = i => () => { T.ansicht('#/pruefliste/' + T.z + '/2026/' + T.p); AKT.haken({ dataset: { id: T.z, j: '2026', r: T.r[i], q: String(T.q) } }); };
    const x = T.beide(await T.arbeitet(auf, t + 2 * MIN, h(0)), await T.arbeitet(auf, t + 3 * MIN, h(1))), pj = T.pr(x.d).stand.zentralen.find(s => s.id === T.z).pj;
    return { f: x.f, a: pj.haken[T.r[0]][T.q], b: pj.haken[T.r[1]][T.q] };
  }, zeit);
  ok(!e.f && e.a === true && e.b === true, '2. Wieder geöffnet: Korrekturen von beiden Seiten stehen im Stand ' + JSON.stringify(e));

  // 3. Kundendaten einzeln
  e = await f(async ({ t, MIN }) => {
    const an = () => { T.ansicht('#/kunde/' + T.k + '/daten'); };
    const A = await T.arbeitet(T.basis, t, () => { an(); T.ein('[data-b="kunde:' + T.k + ':strasse"]', 'Neue Straße 1'); T.ein('[data-b="kunde:' + T.k + ':hinweise"], [data-b="kunde:' + T.k + ':notiz"]', 'von A'); });
    const B = await T.arbeitet(T.basis, t + MIN, () => { an(); T.ein('[data-kontakt="' + T.k + ':1:telefon"]', '222'); AKT.kontaktNeu({ dataset: { id: T.k } }); T.ein('[data-kontakt="' + T.k + ':2:name"]', 'Nina Neu'); });
    const x = T.beide(A, B), k = T.ku(x.d), W = await T.arbeitet(x.d, t + 2 * MIN, () => { AKT.kontaktWeg({ dataset: { id: T.k, i: '2' } }); }), y = T.beide(W, B);
    return { f: x.f + y.f, str: k.strasse, tel: k.kontakte.map(c => c.name + ' ' + c.telefon).join(', '), weg: T.ku(y.d).kontakte.length };
  }, zeit);
  ok(!e.f && e.str === 'Neue Straße 1' && e.tel === 'Paula Pforte 1, Karl Keller 222, Nina Neu ' && e.weg === 2, '3. Neue Adresse und geänderter Ansprechpartner bleiben beide, ein entfernter kommt nicht wieder ' + JSON.stringify(e));

  // 4. Gelöschter Kunde, an dem noch gearbeitet wurde
  e = await f(async ({ t, MIN }) => {
    const loeschen = (d, t) => T.arbeitet(d, t, async () => { AKT.kundeLoeschen({ dataset: { id: T.k } }); const i = $('#dLoeschWort'); i.value = 'löschen'; i.dispatchEvent(new Event('input')); $('#dLoeschOk').click(); await warten(80); });
    const leb = d => ['anlagen', 'pruefungen', 'auftraege'].map(k => d[k].filter(r => r.kundeId === T.k && !r.geloescht).length).join('/');
    const A = await loeschen(T.basis, t), B = await T.arbeitet(T.basis, t + MIN, () => T.haken(T.z, T.r[0], T.q)), x = T.beide(A, B), k = T.ku(x.d), weg2 = await loeschen(x.d, t + 9 * MIN), y = T.beide(weg2, B), nur = T.dazu(A, T.basis);
    const N = await T.arbeitet(T.basis, t + MIN, () => { const k = finde('kunden', T.k); k.plz = '00999'; feldStempel(k, 'plz'); touch(k); }), n = T.beide(A, N);
    const R = await T.arbeitet(A, t + 2 * MIN, () => wiederherstellen('kunden', finde('kunden', T.k), true)), r = T.beide(R, A);
    const alt = kopie(A); ['kunden', 'anlagen', 'pruefungen', 'auftraege'].forEach(k => alt[k].forEach(r => { if (r.geloescht) r.geloeschtAm = new Date(Date.now() - 40 * 864e5).toISOString(); })); const v = T.beide(normalisieren(alt), B);
    T.zeigen = x.d;
    return { f: x.f + y.f + n.f + r.f + v.f, da: !k.geloescht, was: k.wiederDa && k.wiederDa.was, st: x.st.wiederDa, h: T.anl(x.d).pruefjahre['2026'].haken[T.r[0]][T.q], leb: leb(x.d) === leb(T.basis), wieder: T.ku(y.d).geloescht && leb(y.d), nur: T.ku(nur.d).geloescht && !nur.st.wiederDa, plz: T.ku(n.d).plz + ' ' + (leb(n.d) === leb(T.basis)), r: !T.ku(r.d).wiederDa && !T.ku(r.d).geloescht, name: T.ku(v.d).name === T.ku(T.basis).name && !T.anl(v.d).geloescht && !T.ku(v.d).entfernt && leb(v.d) === leb(T.basis) };
  }, zeit);
  ok(!e.f && e.da && e.st === 1 && /^an der Zentrale /.test(e.was) && e.h === true && e.leb, '4. Kunde kommt mit allen Zentralen, Prüfungen und Aufträgen zurück, der Haken ist da ' + JSON.stringify(e));
  ok(e.wieder === '0/0/0' && e.nur, '4. Noch einmal gelöscht bleibt gelöscht, auch beim Import der alten Dateien; ohne neue Arbeit kommt nichts zurück');
  ok(e.plz === '00999 true' && e.r && e.name, '4. Geänderte Kundendaten zählen auch; Wiederherstellen von Hand gibt keinen Hinweis; geht auch nach 30 Tagen');
  for (const dunkel of [false, true]) {
    await f(async dunkel => { document.documentElement.classList.toggle('dunkel', dunkel); T.laden(T.zeigen); T.ansicht('#/menu'); }, dunkel);
    ok(/Ein gelöschter Kunde ist wieder da/.test(await seite.innerText('#main')), '4. Hinweis im Hauptmenü' + (dunkel ? ' (dunkel)' : '')); await seite.screenshot({ path: OUT + '/4_menu' + (dunkel ? '_dunkel' : '') + '.png' });
    await f(() => T.ansicht('#/kunde/' + T.k)); await seite.screenshot({ path: OUT + '/4_kunde' + (dunkel ? '_dunkel' : '') + '.png' });
  }
  await seite.click('[data-a="wiederDaOk"]'); ok(!/ist wieder da/.test(await seite.innerText('#main')) && await f(() => { const d = kopie(D); return !T.ku(T.beide(d, T.zeigen).d).wiederDa; }), '4. „Kunde behalten“ blendet den Hinweis aus, auch beim anderen PC');

  // 5. Zwei legen dieselbe Prüfung an
  const doppelt = await f(async ({ t, MIN }) => {
    const neu = (id, t, o) => T.arbeitet(T.basis, t, () => {
      D.pruefungen.push(Object.assign({ id, kundeId: T.k, jahr: 2027, quartal: 1, art: 'Inspektion', status: 'offen', beginn: '', ende: '', notiz: '', mitarbeiter: [], geaendert: t }, o));
      D.auftraege.push({ id: 'AU' + id, kundeId: T.k, zentraleId: T.z, pruefungId: id, auftragsnummer: '90077' + id.length, beschreibung: '', art: 'Inspektion', richtzeit: '8', beginn: '', ende: '', status: 'geplant', notiz: '', mitarbeiter: ['test-ma-1'], zeiten: [{ id: 'z' + id, datum: '2027-02-0' + id.length, mitarbeiterId: 'test-ma-1', von: '08:00', bis: '10:00', pauseMin: 0, std: 2, notiz: '', geaendert: t }], geaendert: t });
    });
    T.A5 = await neu('P1', t, { beginn: '2027-02-02', ende: '2027-02-03', mitarbeiter: ['test-ma-1'], notiz: 'von A' }); T.B5 = await neu('P22', t + MIN, { beginn: '2027-02-01', ende: '2027-02-02', mitarbeiter: ['test-ma-2'], art: 'Wartung' });
    const x = T.beide(T.A5, T.B5); T.X5 = x.d; T.laden(x.d); ui.jahr[T.k] = 2027; T.ansicht('#/kunde/' + T.k + '/pruefungen'); return x.f;
  }, zeit);
  // nur das gezeigte Jahr: Ab dem Jahreswechsel stehen darüber noch die offenen Prüfungen aus 2026 („Noch offen aus …“)
  const karten = () => seite.$$eval('.quartale:not(.qfrueher + .quartale) a.qkarte', l => l.map(x => x.getAttribute('href')));
  ok(!doppelt && JSON.stringify(await karten()) === JSON.stringify(['#/pruefung/P1', '#/pruefung/P22']) && await seite.$('[data-a="pruefungZusammen"]') !== null, '5. Das Kundenblatt zeigt beide Prüfungen und bietet Zusammenführen an');
  await seite.$eval('.quartale', x => x.scrollIntoView({ block: 'center' })); await seite.screenshot({ path: OUT + '/5_doppelt_dunkel.png' }); await f(() => document.documentElement.classList.remove('dunkel')); await seite.screenshot({ path: OUT + '/5_doppelt.png' });
  await seite.click('[data-a="pruefungZusammen"]'); await seite.waitForSelector('#dialog[open]'); const frage = await seite.innerText('#dialog'); await seite.screenshot({ path: OUT + '/5_fenster.png' });
  ok(/Welche Art gilt/.test(frage) && /2 Aufträge/.test(frage) && (await karten()).length === 2, '5. Fenster nennt den Umfang und fragt nach der Art, bis dahin ändert sich nichts');
  await seite.selectOption('#pzArt', 'Wartung'); await Promise.all([seite.waitForEvent('download'), seite.click('#dialog button[value="ok"]')]); await seite.waitForTimeout(400);
  e = await f(() => { const d = kopie(D), p = d.pruefungen.find(x => x.id === 'P1'), y = T.beide(d, T.B5), v = T.beide(d, T.X5), g = x => x.auftraege.filter(a => /^AUP/.test(a.id)).every(a => a.pruefungId === 'P1') && x.pruefungen.filter(a => /^P\d+$/.test(a.id) && !a.geloescht).length === 1; return { f: v.f, p: [p.art, p.beginn, p.ende, p.mitarbeiter.join('+'), p.notiz].join(' '), g: g(d) && g(y.d) && g(v.d) && g(T.dazu(T.B5, d).d) }; });
  ok(!e.f && e.p === 'Wartung 2027-02-01 2027-02-03 test-ma-1+test-ma-2 von A' && e.g && (await karten()).length === 1 && await seite.$('[data-a="pruefungZusammen"]') === null, '5. Danach eine Prüfung mit allem von beiden, auch nach dem Import der alten Dateien ' + JSON.stringify(e));
  await f(() => { T.laden(T.X5); T.ansicht('#/kunde/' + T.k + '/pruefungen'); }); await seite.click('[data-a="pruefungNichtGleich"]');
  ok((await karten()).length === 2 && await seite.$('[data-a="pruefungZusammen"]') === null && await f(() => { const n = kopie(D); return (T.beide(T.X5, n).d.pruefungen.find(p => p.id === 'P1').nichtGleich || []).length === 1; }), '5. „Sind verschiedene Prüfungen“ wird gemerkt und kommt beim anderen an');
  e = await f(async ({ t, MIN }) => { // beide abgeschlossen: ein gemeinsamer Stand; eine offen: wieder offen
    const zu = (d, id) => T.arbeitet(d, t + 5 * MIN, async () => { AKT.pruefungAbschliessen({ dataset: { id } }); $('#dialog button[value="ok"]').click(); await warten(80); }), eins = await zu(T.X5, 'P1'), zwei = await zu(eins, 'P22');
    const verein = d => T.arbeitet(d, t + 6 * MIN, () => { const l = ['P1', 'P22'].map(i => finde('pruefungen', i)); pruefungenVereinen(l[1], l[0], { aufbau: () => false, liste: () => false }, Date.now()); verweisSetzen(l[1], l[0], Date.now()); verweiseAnwenden(D, verweiseSammeln(D), null, Date.now()); });
    const s = d => { const p = d.pruefungen.find(x => x.id === 'P1'); return p.status + (p.stand ? ' mit Stand' : ''); }, a = await verein(eins), b = await verein(zwei); return [s(a), s(b), s(T.beide(a, eins).d), s(T.beide(b, eins).d)];
  }, zeit);
  ok(JSON.stringify(e) === JSON.stringify(['offen', 'abgeschlossen mit Stand', 'offen', 'abgeschlossen mit Stand']), '5. Nur wenn beide abgeschlossen sind, bleibt die gemeinsame abgeschlossen ' + JSON.stringify(e));

  // 6. Papierkorb „Zusammenführen“: die neue Zentrale hat schon Melder
  e = await f(async ({ t, MIN }) => {
    const d = kopie(T.basis), alt = d.anlagen.find(x => x.id === T.z), neu = Object.assign(kopie(alt), { id: 'ZNEU', pruefjahre: {} }), m = alt.melder.filter(r => r.art === 'loop' && r.gruppe !== '' && r.melder !== '');
    neu.melder.forEach(r => { r.einbau = ''; r.ebene = ''; r.bemerkung = ''; delete r.einbauT; }); neu.melder.find(r => r.id === m[1].id).ebene = 'neu'; neu.melder.find(r => r.id === m[2].id).id = 'M-andere';
    m.slice(0, 3).forEach((r, i) => Object.assign(r, { einbau: '0' + (i + 1) + '/2020', einbauT: t - 9 * MIN, ebene: 'EG', bemerkung: 'alt ' + i, tausche: [{ id: 'tt' + i, datum: '2020-01-01', alt: '', neu: '01/2020', geaendert: 1 }] }));
    alt.melder.push({ id: 'M-hand', art: 'manuell', gruppe: '', melder: '', typ: '', einbau: '', ebene: '', ort: 'von Hand' }); alt.pruefjahre['2026'] = { quartale: {}, haken: { [m[2].id]: { 1: 'nm' } }, bem: { [m[2].id]: 'Bem' }, nmGrund: { [m[2].id + '_1']: 'Raum zu' }, stempel: { ['h|' + m[2].id + '|1']: t - 9 * MIN } };
    Object.assign(alt, { geloescht: true, geloeschtAm: new Date().toISOString() }); d.anlagen.push(neu);
    const E = await T.arbeitet(d, t, () => wiederherstellen('anlagen', finde('anlagen', T.z), true)), z = E.anlagen.find(x => x.id === 'ZNEU'), r = id => z.melder.find(x => x.id === id), pj = z.pruefjahre['2026'];
    return { a: [r(m[0].id), r(m[1].id), r('M-andere')].map(x => [x.einbau, x.ebene, x.bemerkung, (x.tausche || []).length].join(' ')), hand: !!r('M-hand'), n: z.melder.length === neu.melder.length + 1, pj: pj.haken['M-andere'][1] + ' ' + pj.nmGrund['M-andere_1'] + ' ' + pj.bem['M-andere'] + ' ' + !!pj.stempel['h|M-andere|1'] };
  }, zeit);
  ok(JSON.stringify(e.a) === JSON.stringify(['01/2020 EG alt 0 1', '02/2020 neu alt 1 1', '03/2020 EG alt 2 1']) && e.hand && e.n && e.pj === 'nm Raum zu Bem true', '6. Einbaudatum, Ebene, Bemerkung, Tausche, Zeilen von Hand und Haken kommen mit, Neues bleibt ' + JSON.stringify(e));

  // 7. und 8. Während ein Fenster offen ist, kommt eine Änderung des Kollegen an
  e = await f(async ({ t, MIN }) => {
    const kommt = d => fremdenStandDazu(normalisieren(kopie(d))), ja = async () => { $('#dialog button[value="ok"]').click(); await warten(80); }, erg = {};
    const B = await T.arbeitet(T.basis, t + MIN, () => T.haken(T.z, T.r[5], T.q));
    let d = await T.arbeitet(T.basis, t + 2 * MIN, async () => { T.ansicht('#/pruefliste/' + T.z + '/2026'); ui.quartal[T.z] = T.q; AKT.nichtMoeglich({ dataset: { id: T.z, j: '2026', r: T.r[0], q: String(T.q) } }); $('#nmGrund').value = 'zu'; kommt(B); await ja(); });
    const hk = T.anl(d).pruefjahre['2026']; erg.nm = [hk.haken[T.r[0]][T.q], hk.nmGrund[T.r[0] + '_' + T.q], hk.haken[T.r[5]][T.q]].join(' ');
    const mit = await T.arbeitet(T.basis, t, () => { const z = finde('anlagen', T.z), v = versNeu('u1', 'USV 1'); v.einbau = '01/2026'; v.ah = 26; v.tausche = [{ id: 't1', datum: '2026-01-10', altEinbau: '01/2022', altAh: 24, neuEinbau: '01/2026', neuAh: 26, geaendert: t }]; v.messungen = [{ id: 'm1', datum: '2026-02-01', ir: 500, ia: 700, ah: 26, geaendert: t }]; z.versorgungen = (z.versorgungen || []).concat(v); touch(z); });
    const C = await T.arbeitet(mit, t + MIN, () => { const z = finde('anlagen', T.z), v = versHolen(z, 'u1'); v.bemerkung = 'vom Kollegen'; v.geaendert = Date.now(); touch(z); }), k = { dataset: { id: T.z, vers: 'u1', m: 'm1' } }, usv = d => T.anl(d).versorgungen.find(v => v.id === 'u1');
    const dazwischen = a => T.arbeitet(mit, t + 2 * MIN, async () => { AKT[a](k); await warten(60); kommt(C); await ja(); });
    d = await dazwischen('versLoeschen'); erg.weg = usv(d).geloescht;
    d = await dazwischen('akkuTauschZurueck'); erg.tausch = [usv(d).einbau, usv(d).ah, usv(d).tausche[0].weg, usv(d).bemerkung].join(' ');
    d = await dazwischen('messungWeg'); erg.mess = usv(d).messungen[0].ir === ''; return erg;
  }, zeit);
  ok(e.nm === 'nm zu true', '7. „n.m.“ bleibt, obwohl bei offenem Fenster ein Haken des Kollegen ankam: ' + e.nm);
  ok(e.weg === true && e.tausch === '01/2022 24 true vom Kollegen' && e.mess, '8. USV löschen, „Letzten Tausch rückgängig“ und Messung entfernen wirken trotzdem ' + JSON.stringify(e));

  // Aufbau übernehmen läuft jetzt über denselben Weg wie das übrige Vereinen von Prüflisten
  e = await f(t => { const a = { haken: { x: { 1: true, 2: true }, y: { 1: 'nm' } }, bem: { x: 'hier' }, quartale: { 1: { zeitraum: 'A' } }, nmGrund: { y_1: 'alt' }, stempel: { 'h|x|1': 50, 'h|z|1': 60 } }, b = { haken: { x: { 1: 'nm' }, z: { 1: true }, y: { 1: 'nm' } }, bem: { x: 'dort', y: 'neu' }, quartale: { 1: { zeitraum: 'B', geprueft: 'M' } }, nmGrund: { x_1: 'zu', y_1: 'anders' }, stempel: { 'h|x|2': 90, 'h|z|1': 5 } };
    const e = pjVereinen(a, b, { haken: true }, t), r = pjZusammen(e, b, true), s = o => JSON.stringify(T.gleichform([o.haken, o.bem, o.quartale, o.nmGrund])); return [s(e), s(r)]; }, T0);
  ok(e[0] === JSON.stringify([{ x: { 1: 'nm', 2: true }, y: { 1: 'nm' }, z: { 1: true } }, { x: 'hier', y: 'neu' }, { 1: { geprueft: 'M', zeitraum: 'A' } }, { x_1: 'zu', y_1: 'anders' }]) && e[0] === e[1], 'Prüflisten vereinen: je Teil gilt die gewählte Seite, ein Import der alten Seite ändert daran nichts ' + e[0]);

  // Zufällige Abläufe: zwei PCs, je einige Änderungen, zwischendurch Austausch. Immer dasselbe Ergebnis auf beiden
  e = await f(async ({ t, MIN }) => {
    let s = 4711; const zufall = n => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 65536) % n; }, schlecht = []; let uhr = t, nr = 0;
    const tun = [
      () => T.haken(T.z, T.r[zufall(6)], T.q), () => T.report(finde('anlagen', T.z), 'r' + (++nr) + '.pdf'), () => { AKT.zeileNeu({ dataset: { id: T.z } }); }, () => { const z = finde('anlagen', T.z); AKT.zeileWeg({ dataset: { id: T.z, r: z.melder[zufall(z.melder.length)].id } }); },
      () => { const z = finde('anlagen', T.z), r = z.melder[zufall(5)]; r.ort = 'Ort ' + (++nr); feldStempel(r, 'ort'); touch(z); }, () => { const z = finde('anlagen', T.z); z.name = 'Name ' + (++nr); feldStempel(z, 'name'); touch(z); },
      () => { const k = finde('kunden', T.k); k.plz = String(++nr); feldStempel(k, 'plz'); touch(k); }, () => { AKT.kontaktNeu({ dataset: { id: T.k } }); }, () => { const k = finde('kunden', T.k); if (k.kontakte.length) AKT.kontaktWeg({ dataset: { id: T.k, i: String(zufall(k.kontakte.length)) } }); },
      () => { const p = finde('pruefungen', T.p); p.notiz = 'N ' + (++nr); feldStempel(p, 'notiz'); touch(p); }, () => { const p = finde('pruefungen', T.p); if (eingefroren(p)) { p.status = 'offen'; p.stand.wiederGeoeffnet = new Date(Date.now()).toISOString(); } else { p.stand = standErzeugen(D, p); p.stand.am = new Date(Date.now()).toISOString(); p.status = 'abgeschlossen'; } feldStempel(p, 'status'); touch(p); },
      () => { const k = finde('kunden', T.k); if (k.geloescht) return wiederherstellen('kunden', k, true); inPapierkorb(k); ['anlagen', 'pruefungen', 'auftraege'].forEach(c => D[c].forEach(x => { if (x.kundeId === T.k && !x.geloescht) inPapierkorb(x, T.k); })); }];
    const zeichnen = neuZeichnen; neuZeichnen = () => {};
    try {
      for (let i = 0; i < 40; i++) {
        let A = T.basis, B = T.basis;
        for (let j = 0; j < 3; j++) {
          for (const w of [0, 1]) for (let n = zufall(4); n > 0; n--) { uhr += 1000 + zufall(5000); const g = tun[zufall(tun.length)]; if (w) B = await T.arbeitet(B, uhr, g); else A = await T.arbeitet(A, uhr, g); }
          const x = T.beide(A, B); if (x.f) { schlecht.push(i + '.' + j + ': ' + x.f); break; } A = x.d; if (zufall(3)) B = T.dazu(B, A).d;
        }
      }
    } finally { neuZeichnen = zeichnen; } return schlecht;
  }, zeit);
  ok(!e.length, 'Zufällige Abläufe (40): beide PCs kommen immer auf dasselbe ' + e.slice(0, 5).join(' | '));
  ok(!log.length, 'keine Fehler im Browser ' + log.join(' | '));
  await br.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
