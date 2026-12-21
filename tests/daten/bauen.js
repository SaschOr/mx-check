// Baut die erfundenen Testdaten: legt Kunden und Zentralen im echten Programm an (Aufbau per Report-Import), ergänzt
// Prüfungen, Haken, Aufträge und Zeiten und speichert
//   testdaten.json      Datenstand, wie ihn die aktuelle Version schreibt
//   testdaten_alt.json  dieselben Daten im Format von 1.0.4 (für die Migration)
const fs = require('fs');
const { chromium } = require('playwright');
const H = require('../hilfe.js'); const { KUNDEN, MITARBEITER } = require('./zentralen.js'); const { reportPdf } = require('./report_pdf.js');
const { ok, ende } = H.zaehler();
const T0 = Date.UTC(2026, 11, 1, 8); // fester Zeitstempel aller Datensätze
const PRUEFUNGEN = [ // je Kunde: [Jahr, Quartal, Art, Status, Beginn, Ende]
  [[2026, 2, 'Wartung', 'abgeschlossen', '2026-06-08', '2026-06-12'], [2026, 3, 'Inspektion', 'abgeschlossen', '2026-09-07', '2026-09-09'], [2026, 4, 'Inspektion', 'offen', '2026-11-16', '2026-11-20']],
  [[2026, 4, 'Wartung', 'offen', '2026-11-02', '2026-11-06']],
  [[2026, 3, 'Wartung', 'abgeschlossen', '2026-08-03', '2026-08-04']],
  [[2026, 4, 'Inspektion', 'offen', '2026-11-23', '2026-11-24']],
];
function tagPlus(d, n) { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }

function ergaenzen(D, kundenIds) {
  let nr = 900000100, lfd = 0; const id = p => 'test-' + p + '-' + (++lfd); const ma = D.mitarbeiter.map(m => m.id);
  const zeit = (datum, m, von, bis, pauseMin, std) => ({ id: id('z'), datum, mitarbeiterId: ma[m], von, bis, pauseMin, std, notiz: '', geaendert: T0 });
  const auftrag = (kid, zid, pid, art, beschreibung, richtzeit, beginn, ende, status, zeiten) => D.auftraege.push({ id: id('a'), kundeId: kid, zentraleId: zid, pruefungId: pid, auftragsnummer: String(++nr), beschreibung, art, richtzeit: String(richtzeit), beginn, ende, status, notiz: '', mitarbeiter: [...new Set(zeiten.map(z => z.mitarbeiterId))], zeiten, geaendert: T0 });
  kundenIds.forEach((kid, ki) => {
    const zs = D.anlagen.filter(z => z.kundeId === kid);
    PRUEFUNGEN[ki].forEach(([jahr, q, art, status, beginn, ende]) => {
      const pid = id('p'), zu = status === 'abgeschlossen'; D.pruefungen.push({ id: pid, kundeId: kid, jahr, quartal: q, art, status, beginn, ende, notiz: 'Erfundene Testprüfung', mitarbeiter: [ma[0], ma[1]], geaendert: T0 });
      zs.forEach((z, zi) => {
        const pj = z.pruefjahre[jahr] = z.pruefjahre[jahr] || { quartale: {}, haken: {}, bem: {}, nmGrund: {} };
        const gesehen = {};
        z.melder.forEach((r, i) => {
          const g = r.gruppe !== '' ? 'g' + r.gruppe : r.id;
          const dran = art === 'Wartung' ? true : !gesehen[g]; gesehen[g] = true; // Inspektion: ein Melder je Gruppe
          if (!dran || (!zu && i % 3 === 0)) return; // offene Prüfungen sind erst teilweise abgehakt
          const nm = i % 11 === 10; (pj.haken[r.id] = pj.haken[r.id] || {})[q] = nm ? 'nm' : true;
          if (nm) pj.nmGrund[r.id + '_' + q] = 'Bereich gesperrt'; if (i === 1) pj.bem[r.id] = 'Erfundene Bemerkung';
        });
        auftrag(kid, z.id, pid, art, art + ' Q' + q + ' ' + jahr, 16 + zi * 4, beginn, ende, zu ? 'abgeschlossen' : 'in Arbeit',
          [zeit(beginn, 0, '07:00', '15:30', 30, 8), zeit(beginn, 1, '07:00', '15:15', 45, 7.5), zeit(tagPlus(beginn, 1), 0, '08:00', '12:15', 15, 4)]);
        pj.quartale[q] = { jahr: String(jahr), quartal: String(q), zeitraum: beginn.slice(8) + '.' + beginn.slice(5, 7) + '.–' + ende.slice(8) + '.' + ende.slice(5, 7) + '.', arbeitsauftrag: String(nr), geprueft: 'Beispiel, Muster' };
      });
      if (!zu) auftrag(kid, zs[0].id, pid, 'Reparatur', 'Melder getauscht', 3, beginn, ende, 'abgeschlossen', [zeit(ende, 2, '09:00', '11:00', 0, 2)]);
    });
    if (ki < 2) auftrag(kid, zs[1].id, '', 'Erweiterung', 'Zwei Melder ergänzt', 6, '2026-10-05', '2026-10-06', ki ? 'abgeschlossen' : 'geplant', [zeit('2026-10-05', 3, '07:30', '12:00', 0, 4.5)]);
  });
  const fest = a => a.forEach(x => { x.geaendert = T0; }); ['mitarbeiter', 'kunden', 'anlagen'].forEach(k => fest(D[k]));
  D.anlagen.forEach(z => { z.reportDatum = '2026-12-01'; });
  Object.assign(D.meta, { erstellt: new Date(T0).toISOString(), gespeichert: new Date(T0).toISOString() });
  return D;
}
// Format von 1.0.4: Rolle nur als Text, Mitarbeiter ohne Vor-/Nachname, GW-Zeilen ohne Loop/Adresse
function alsAlt(D) {
  const d = JSON.parse(JSON.stringify(D)); d.meta = { version: 2, erstellt: d.meta.erstellt, gespeichert: d.meta.gespeichert, appVersion: '1.0.4' };
  d.mitarbeiter = d.mitarbeiter.map(m => ({ id: m.id, name: m.name, aktiv: true, geaendert: m.geaendert }));
  d.anlagen.forEach(z => { delete z.rolleArt; delete z.rolleNr; delete z.kuerzel; z.melder.forEach(r => { if (r.art === 'grenzwert') { r.loop = ''; r.adresse = ''; } }); });
  Object.keys(d).forEach(k => { if (!['meta', 'mitarbeiter', 'kunden', 'anlagen', 'pruefungen', 'auftraege', 'planung', 'feedback'].includes(k)) delete d[k]; });
  return d;
}
(async () => {
  fs.mkdirSync(H.DATEN, { recursive: true });
  const srv = await H.server(), browser = await chromium.launch(), ctx = await H.kontext(browser), page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  await H.starten(page, srv);
  const kundenIds = [];
  for (const k of KUNDEN) {
    const kid = await page.evaluate(([k, ma]) => {
      if (!D.mitarbeiter.length) ma.forEach((n, i) => { const t = n.split(' '); D.mitarbeiter.push({ id: 'test-ma-' + (i + 1), name: n, vorname: t[0], nachname: t[1], kuerzel: t[0][0] + t[1][0], aktiv: true, geaendert: Date.now() }); });
      const o = { id: uid(), name: k.name, strasse: k.strasse, plz: k.plz, ort: k.ort, kontakte: k.kontakt ? [{ id: 'k1', name: k.kontakt, funktion: 'Haustechnik', telefon: '', email: '' }] : [], geaendert: Date.now() };
      D.kunden.push(o); return o.id;
    }, [k, MITARBEITER]);
    kundenIds.push(kid);
    for (const z of k.zentralen) {
      const pdf = reportPdf(z.report); fs.writeFileSync(H.datei(z.report.datei), pdf);
      const e = await page.evaluate(async ([kid, z, b64]) => {
        const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], z.report.datei, { type: 'application/pdf' });
        const rolle = { art: z.rolle[0], nr: z.rolle[1], kuerzel: z.rolle[2] || '' };
        const a = await zentraleAnlegen(kid, z.tp, z.name, f, null, rolle); return a && { n: a.melder.length, kuerzel: zKuerzel(a), typ: a.zentrale };
      }, [kid, z, pdf.toString('base64')]);
      const soll = z.rolle[2] || z.rolle[0] + z.rolle[1];
      ok(e && e.n > 0 && e.kuerzel === soll && e.typ === 'FMZ ' + z.report.typ, k.name + ', ' + z.name + ': ' + JSON.stringify(e) + ' (soll ' + soll + ')');
    }
  }
  const D = ergaenzen(await page.evaluate(() => JSON.parse(JSON.stringify(D))), kundenIds);
  fs.writeFileSync(H.datei('testdaten.json'), JSON.stringify(D)); fs.writeFileSync(H.datei('testdaten_alt.json'), JSON.stringify(alsAlt(D)));
  ok(D.kunden.length === 4 && D.anlagen.length === 8 && D.pruefungen.length === 6 && D.auftraege.length === 19, 'Testdaten: ' + ['kunden', 'anlagen', 'pruefungen', 'auftraege'].map(k => D[k].length + ' ' + k).join(', '));
  ok(!errs.length, 'keine Fehler im Browser ' + errs.join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
