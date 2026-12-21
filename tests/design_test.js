// Bedienung (1.6.0): Bereiche einklappen/verschieben, Tastatur und Fokus, neue Prüfung, Prüfliste sortieren, Kopfzeile, Schriftgröße, Kontraste
const H = require('./hilfe.js'); const { ok, ende } = H.zaehler();

(async () => {
  const srv = await H.server(), browser = await H.browserStarten(), log = [];
  const ctx = await H.kontext(browser), page = await ctx.newPage();
  page.on('pageerror', e => log.push(e.message)); page.on('dialog', d => d.accept());
  await H.starten(page, srv, H.lies('testdaten.json'));
  const warte = ms => page.waitForTimeout(ms || 120);
  const geh = async h => { await page.evaluate(h => { location.hash = h; }, h); await warte(); };
  const fokus = () => page.evaluate(() => { const a = document.activeElement; return { tag: a.tagName, text: (a.textContent || '').trim(), wert: a.getAttribute('value'), a: a.dataset.a || '', r: a.dataset.r || '', id: a.id, filter: a.dataset.filter || '' }; });
  const offen = () => page.$eval('#dialog', d => d.open);
  const bereiche = () => page.$$eval('.bereich[data-bereich]', l => l.map(b => b.dataset.bereich.split(':')[1]).join(' '));
  const X = await page.evaluate(() => {
    const D = MXApp.daten, z = D.anlagen.filter(z => !z.geloescht).sort((a, b) => b.melder.length - a.melder.length)[0];
    const p = D.pruefungen.find(p => p.kundeId === z.kundeId && p.status !== 'abgeschlossen' && !p.geloescht), jahre = D.pruefungen.map(p => p.jahr);
    return { k: z.kundeId, z: z.id, n: z.melder.length, p: (p || {}).id, frei: Math.max(...jahre) + 1 };
  });

  // ---- Fokus und Tastatur ----
  await geh('#/auftraege'); ok((await fokus()).tag === 'H2', 'Neue Seite: Fokus auf der Überschrift im Inhalt');
  await page.keyboard.press('Tab'); ok(await page.evaluate(() => !!document.activeElement.closest('#main')), 'Erster Tab bleibt im Inhalt');
  await geh('#/menu'); ok((await fokus()).filter === 'kunden', 'Hauptmenü: Fokus in der Suche');
  await geh('#/einstellungen/benutzer'); await geh('#/einstellungen/sicherung');
  ok(await page.evaluate(() => document.activeElement.matches('.tab.aktiv')), 'Reiterwechsel: Fokus bleibt auf dem Reiter');
  await geh('#/auftraege');
  const ohneLink = await page.$$eval('tr.klick', l => l.filter(t => !t.querySelector('a.zeilenlink')).length), zeilen = await page.$$eval('tr.klick', l => l.length);
  ok(zeilen > 0 && !ohneLink, 'Aufträge: jede anklickbare Zeile hat einen Link (' + zeilen + ')');
  await page.focus('tr.klick a.zeilenlink'); await page.keyboard.press('Enter'); await warte();
  ok(/^#\/auftrag\//.test(await page.evaluate(() => location.hash)), 'Auftrag per Enter geöffnet');

  // ---- Fenster ----
  await geh('#/pruefung/' + X.p); await page.click('[data-a="pruefungAbschliessen"]'); await warte();
  let f = await fokus(); ok(f.text === 'Abschließen' && f.tag === 'BUTTON', 'Fenster ohne Eingabefeld: Fokus auf der Hauptaktion (' + f.text + ')');
  ok(await page.evaluate(() => { const b = document.querySelector('#dialog .dlgfb').getBoundingClientRect(), d = document.querySelector('#dialog').getBoundingClientRect(), p = document.querySelector('#dialog .btn.primaer').getBoundingClientRect(); return b.left > p.right && b.top > d.top + d.height / 2 && !document.querySelector('#dialog .dlgfb').matches('.fb,.loeschen,.primaer'); }), 'Feedback im Fenster dezent unten rechts');
  await page.keyboard.press('Escape'); await warte(); ok(!(await offen()) && await page.evaluate(id => MXApp.daten.pruefungen.find(p => p.id === id).status !== 'abgeschlossen', X.p), 'Esc schließt ohne Änderung');
  await page.click('[data-a="pruefungLoeschen"]'); await warte(); f = await fokus(); ok(f.text === 'Abbrechen', 'Löschen-Fenster: Fokus auf „Abbrechen“');
  await page.keyboard.press('Enter'); await warte(); ok(await page.evaluate(id => !MXApp.daten.pruefungen.find(p => p.id === id).geloescht, X.p), 'Enter im Löschen-Fenster löscht nicht');
  await page.click('[data-a="pruefungAbschliessen"]'); await warte(); await page.keyboard.press('Enter'); await warte(200);
  ok(await page.evaluate(id => MXApp.daten.pruefungen.find(p => p.id === id).status === 'abgeschlossen', X.p) && !(await page.$('#fbDialog[open]')), 'Enter schließt die Prüfung ab, kein Feedback-Fenster');
  await page.click('[data-a="pruefungWiederOeffnen"]'); await warte(); await page.keyboard.press('Enter'); await warte(200);
  ok(await page.evaluate(id => MXApp.daten.pruefungen.find(p => p.id === id).status === 'offen', X.p), 'Wieder öffnen per Enter');

  // ---- Bereiche ----
  ok(await bereiche() === 'team listen stunden planung export', 'Prüfung: Reihenfolge ' + await bereiche());
  ok(await page.$eval('[data-k="pruefung:planung"]', b => b.getAttribute('aria-expanded')) === 'false', 'Planung am Anfang eingeklappt');
  ok(await page.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().top; return y('[data-a="exportZip"]') < y('[data-a="pruefungAbschliessen"]') && y('[data-a="pruefungAbschliessen"]') < y('[data-a="pruefungLoeschen"]'); }), 'Export, Abschließen, Löschen stehen am Ende');
  const rot = await page.$$eval('#main .btn.primaer', l => [...new Set(l.map(b => b.textContent.trim()))].join('|')); ok(rot === 'Prüfliste bearbeiten', 'Prüfung: rot ist nur „Prüfliste bearbeiten“ (' + rot + ')');
  await geh('#/kunde/' + X.k); ok(await bereiche() === 'pruefungen auftraege zentralen daten', 'Kundenblatt: Reihenfolge ' + await bereiche());
  await page.click('[data-bereich="kunde:auftraege"] [data-a="bereichHoch"]'); await warte();
  ok(await bereiche() === 'auftraege pruefungen zentralen daten', 'Bereich nach oben: ' + await bereiche());
  ok((await fokus()).a === 'bereichRunter', 'Oben angekommen: Fokus auf dem anderen Pfeil');
  const meldung = () => page.$$eval('#toastStapel .toast:not(.weg)', l => l.filter(t => /Reihenfolge geändert/.test(t.textContent)).length), folge0 = await bereiche();
  ok(await meldung() === 1, 'Erstes Verschieben: Meldung mit „Zurücksetzen“');
  await page.click('#toastStapel .toast button'); await warte(600); ok(await bereiche() !== folge0 && await meldung() === 0, '„Zurücksetzen“ stellt die Reihenfolge wieder her');
  await page.click('[data-bereich="kunde:auftraege"] [data-a="bereichHoch"]'); await warte(); ok(await bereiche() === folge0 && await meldung() === 0, 'Zweites Verschieben: keine Meldung mehr');
  await page.focus('[data-k="kunde:zentralen"]'); await page.keyboard.press('Enter'); await warte();
  ok(!(await page.$('[data-bereich="kunde:zentralen"] table')) && (await fokus()).a === 'bereichAuf', 'Bereich per Tastatur eingeklappt, Fokus bleibt');
  await warte(700); await page.reload(); await H.lokalKlick(page); await page.waitForFunction(() => window.MXApp && MXApp.daten); await warte(400); await H.fensterZu(page);
  await geh('#/menu'); await geh('#/kunde/' + X.k);
  ok(await bereiche() === 'auftraege pruefungen zentralen daten' && !(await page.$('[data-bereich="kunde:zentralen"] table')), 'Nach dem Neuladen gemerkt');
  ok(!/mxcheck-bereiche|bereichHoch/.test(await page.evaluate(() => JSON.stringify(MXApp.daten))), 'Bereiche stehen nicht in den Daten');
  await geh('#/einstellungen/benutzer'); await page.click('[data-a="bereicheZurueck"]'); await geh('#/kunde/' + X.k);
  ok(await bereiche() === 'pruefungen auftraege zentralen daten' && !!(await page.$('[data-bereich="kunde:zentralen"] table')), 'Bereiche zurücksetzen');
  ok(await page.$$eval('[data-bereich="kunde:zentralen"] tr.klick', l => l.length > 0 && l.every(t => t.querySelector('a.zeilenlink'))), 'Zentralen: Zeile anklickbar und mit Link');

  // ---- Hinweis: leer nur eine Zeile ----
  const kLeer = await page.evaluate(() => { const k = MXApp.daten.kunden.find(k => !k.geloescht && !k.hinweise); return k && k.id; });
  if (kLeer) {
    await geh('#/kunde/' + kLeer); ok(!(await page.$('#hinweisText')), 'Leerer Hinweis: nur „+ Hinweis eintragen“');
    await page.click('[data-a="hinweisNeu"]'); await warte(); ok((await fokus()).id === 'hinweisText', 'Klick öffnet das Feld mit Fokus');
    await page.keyboard.type('Probehinweis'); await page.keyboard.press('Tab'); await warte();
    ok(await page.evaluate(id => MXApp.daten.kunden.find(k => k.id === id).hinweise === 'Probehinweis', kLeer), 'Hinweis gespeichert');
  }

  // ---- Neue Prüfung mit Fenster ----
  await geh('#/kunde/' + X.k); const anz = () => page.evaluate(() => MXApp.daten.pruefungen.length), vor = await anz();
  while (await page.$eval('.jahr', b => +b.textContent) < X.frei) { await page.click('[data-a="jahrWechsel"][data-v="1"]'); await warte(60); }
  const neu = '[data-a="pruefungNeu"][data-q="1"][data-art="Wartung"]';
  await page.click(neu); await warte(); await page.keyboard.press('Escape'); await warte(); ok(await anz() === vor, 'Neue Prüfung: Esc legt nichts an');
  await page.click(neu); await warte(); ok(await page.$eval('#dPWarn', e => e.hidden) && await page.$eval('#dPArt', e => e.value) === 'Wartung', 'Art vorbelegt, kein Warnhinweis');
  await page.fill('#dPBeginn', X.frei + '-01-11'); await page.fill('#dPEnde', X.frei + '-01-15'); await page.click('#dialog button[value="ok"]'); await warte(200);
  const np = await page.evaluate(() => { const p = MXApp.daten.pruefungen.at(-1); return [p.art, p.quartal, p.beginn, p.ende, location.hash === '#/pruefung/' + p.id].join(' '); });
  ok(np === 'Wartung 1 ' + X.frei + '-01-11 ' + X.frei + '-01-15 true', 'Prüfung mit Zeitraum angelegt: ' + np);
  await geh('#/kunde/' + X.k); await page.click('[data-a="pruefungNeu"][data-q="2"][data-art="Wartung"]'); await warte(); ok(await page.$eval('#dPWarn', e => !e.hidden && /schon eine Wartung/.test(e.textContent)), 'Zweite Wartung im Jahr: Hinweis im Fenster'); await H.fensterZu(page);

  // ---- Prüfliste ----
  await geh('#/pruefung/' + X.p); await page.click('[data-a="prueflisteOeffnen"][data-z="' + X.z + '"]'); await warte(200);
  ok(await page.$eval('.plkopf', d => !d.open && /Arbeitsauftrag/.test(d.querySelector('summary').textContent)), 'Prüflisten-Kopf eingeklappt mit Kurzfassung');
  const gruppen = () => page.$$eval('table.pruef tbody tr', l => l.map(t => t.children[2].textContent.trim())), normal = await gruppen();
  const kl = await page.$$eval('table.pruef tbody tr', l => [l.filter(t => t.classList.contains('gstart')).length, l.filter(t => t.classList.contains('gruppe2')).length, l.length]);
  ok(kl[0] > 1 && kl[1] > 0 && kl[1] < kl[2], 'Gruppen getrennt: ' + kl.join(' / '));
  const kopf = k => page.click('table.pruef th [data-a="melderSortieren"][data-k="' + k + '"]').then(() => warte());
  await kopf('gruppe'); const auf = (await gruppen()).filter(Boolean).map(Number); ok(auf.every((x, i) => !i || auf[i - 1] <= x), 'Nach Gruppe aufsteigend sortiert');
  await kopf('gruppe'); const abw = (await gruppen()).filter(Boolean).map(Number); ok(abw.every((x, i) => !i || abw[i - 1] >= x) && (await gruppen()).length === X.n, 'Zweiter Klick absteigend, alle Zeilen da');
  await kopf('gruppe'); ok(JSON.stringify(await gruppen()) === JSON.stringify(normal), 'Dritter Klick: normale Reihenfolge');
  await page.evaluate(() => { window.scrollTo(0, 900); }); await warte();
  const oben = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { kopf: r('header').bottom, leiste: r('.plleiste'), th: r('table.pruef th').top, y: scrollY }; });
  ok(oben.y > 100 && Math.abs(oben.leiste.top - oben.kopf) < 2 && Math.abs(oben.th - oben.leiste.bottom) < 3, 'Beim Scrollen bleiben Leiste und Tabellenkopf stehen');
  const hoehe = await page.evaluate(() => ['.nmknopf', 'button.haken'].map(s => document.querySelector(s).getBoundingClientRect().height)); ok(hoehe[0] === hoehe[1], '„n.m.“ so hoch wie das Kästchen: ' + hoehe.join(' / '));
  const rid = await page.$eval('button.haken:not(.an):not(.nm)', b => b.dataset.r); await page.focus('button.haken[data-r="' + rid + '"]'); await page.keyboard.press('Space'); await warte();
  f = await fokus(); ok(f.r === rid && await page.$('button.haken.an[data-r="' + rid + '"]') !== null, 'Haken per Leertaste, Fokus bleibt auf dem Kästchen');

  // ---- 1.6.0-vorab.2: Pfeiltasten, Startreihenfolge, Startseite, Darstellung im Feedback ----
  const kasten = () => page.evaluate(() => { const a = document.activeElement, tr = a.closest('tr'); return { i: tr ? [...tr.parentNode.children].indexOf(tr) : -1, q: a.dataset.q, haken: a.matches('button.haken'), frei: a.getBoundingClientRect().top - document.querySelector('table.pruef th').getBoundingClientRect().bottom }; });
  await page.focus('table.pruef tbody tr:nth-child(1) button.haken'); const k0 = await kasten();
  await page.keyboard.press('ArrowUp'); ok((await kasten()).i === 0, 'Pfeil hoch in der ersten Zeile bleibt stehen');
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowDown'); let kx = await kasten(); ok(kx.i === 40 && kx.haken && kx.q === k0.q, 'Pfeil runter: 40 Zeilen weiter, gleiche Quartalsspalte');
  for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowUp'); kx = await kasten(); ok(kx.i === 10 && kx.frei >= 0, 'Pfeil hoch: Zeile 11, nicht unter dem festen Tabellenkopf versteckt (' + Math.round(kx.frei) + ' px)');
  await kopf('adresse'); ok(await page.$('.sorthinweis') !== null, 'Nach Adresse sortiert'); const plHash = await page.evaluate(() => location.hash);
  await geh('#/pruefung/' + X.p); await geh(plHash); ok(await page.$('.sorthinweis') === null && JSON.stringify(await gruppen()) === JSON.stringify(normal), 'Neu geöffnet: wieder normale Reihenfolge');
  const s6 = await page.evaluate(() => { const d = JSON.parse(JSON.stringify(MXApp.daten)), z = d.anlagen.find(a => a.report && a.report.typ === '6000' && a.melder.length > 5); if (!z) return null; const soll = JSON.stringify(z.melder); z.melder.sort((a, b) => a.id < b.id ? 1 : -1); const manuell = { id: 'M-x', art: 'manuell', gruppe: 1, melder: 1 }; z.melder.unshift(manuell); const n = MXApp.normalisieren(d).anlagen.find(a => a.id === z.id).melder; const l = n.filter(r => r.art === 'loop'); return { l: JSON.stringify(l) === JSON.stringify(JSON.parse(soll).filter(r => r.art === 'loop')), m: n.findIndex(r => r.id === 'M-x') > l.length - 1, n: n.length === JSON.parse(soll).length + 1 }; });
  ok(s6 && s6.l && s6.m && s6.n, 'Alte Daten einer FMZ 6000 stehen nach dem Laden nach Gruppe/Melder ' + JSON.stringify(s6));
  await geh('#/pruefung/' + X.p); ok(await page.$eval('.btn.abschluss', b => !!b.querySelector('svg') && /Prüfung abschließen …/.test(b.textContent)), '„Prüfung abschließen …“ grün mit Haken');
  await page.evaluate(() => { const d = MXApp.daten, neu = (id, name, ort) => d.kunden.push({ id, name, plz: '', ort, kontakte: [], geaendert: 1 }), jahr = new Date().getFullYear(); neu('kt1', 'Testkunde ohne Ort', ''); neu('kt2', 'Testkunde Zukunft', 'Erfundingen'); d.anlagen.push({ id: 'zt1', kundeId: 'kt1', name: 'A', tp: '', melder: [], gwAnzahl: {}, pruefjahre: {} });
    [[jahr + 2, 2], [jahr + 1, 3], [jahr - 1, 4]].forEach((x, i) => d.pruefungen.push({ id: 'pt' + i, kundeId: 'kt2', art: 'Inspektion', jahr: x[0], quartal: x[1], status: 'offen', mitarbeiter: [] })); });
  await geh('#/menu'); const karte = id => page.$eval('.kundenkarte[href="#/kunde/' + id + '"]', e => e.innerText), jahr = new Date().getFullYear(), k1 = await karte('kt1'), k2 = await karte('kt2');
  ok(/Ort fehlt/.test(k1) && /1 Zentrale\s*\n/.test(k1) && /noch keine Prüfung/.test(k1), 'Startseite: „Ort fehlt“, kein Punkt ins Leere');
  ok(k2.includes('Zuletzt: Inspektion Q4/' + (await page.evaluate(() => new Date().getFullYear()) - 1) + ' · Nächste: Q3/' + (await page.evaluate(() => new Date().getFullYear()) + 1)), 'Startseite: Zuletzt und Nächste getrennt: ' + k2.split('\n').pop());
  await page.evaluate(() => { const d = MXApp.daten; ['kunden', 'anlagen', 'pruefungen'].forEach(k => { d[k] = d[k].filter(x => !/^[kzp]t\d$/.test(x.id)); }); });
  await page.click('#feedbackKnopf, header [data-a="feedback"]'); await warte(300); ok(/Hell · Schriftgröße Normal · Fenster 1400x900 · Zoom 100 %/.test(await page.$eval('#fbDialog', d => d.textContent)), 'Feedback nennt die Darstellung');
  await page.fill('#fbName', 'Test Person'); await page.fill('#fbText', 'Erfundenes Feedback'); await page.click('#fbDialog button[value="ok"]'); await warte(300);
  ok(await page.evaluate(() => /^Hell · .*Fenster 1400x900/.test(MXApp.daten.feedback.at(-1).darstellung)), 'Darstellung im Feedback gespeichert');

  // ---- Breiten und Schriftgröße ----
  const seiten = ['#/menu', '#/kunde/' + X.k, '#/pruefung/' + X.p, '#/auftraege', '#/stunden/' + X.p, '#/einstellungen/benutzer', '#/daten'];
  for (const [w, schrift] of [[1400, 'normal'], [933, 'normal'], [1400, 'sehrgross']]) {
    await page.setViewportSize({ width: w, height: 800 }); await geh('#/einstellungen/benutzer'); await page.click('input[data-einst="schrift"][value="' + schrift + '"]'); await warte();
    const breit = []; for (const s of seiten) { await geh(s); const u = await page.evaluate(() => { const d = document.documentElement, k = document.querySelector('header'); return [d.scrollWidth - d.clientWidth, k.scrollWidth - k.clientWidth]; }); if (u[0] > 1 || u[1] > 1) breit.push(s + ' ' + u); }
    ok(!breit.length, 'Fenster ' + w + ' px, Schrift ' + schrift + ': nichts ragt heraus ' + breit.join(', '));
  }
  await geh('#/einstellungen/benutzer'); await page.click('input[data-einst="schrift"][value="normal"]'); await page.setViewportSize({ width: 1400, height: 900 });

  // ---- Kontrast und Schriftgrößen ----
  const messen = () => page.evaluate(() => {
    const zahlen = c => { const m = c.match(/[\d.]+/g).map(Number); return m.length < 4 ? m.concat(1) : m; }, misch = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
    const hell = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }, schlecht = {}, groessen = new Set();
    document.querySelectorAll('header *, #main *').forEach(e => {
      const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (!r.width || !r.height || e.disabled || e.tagName === 'OPTION' || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
      const lagen = []; let deckung = 1; for (let x = e; x; x = x.parentElement) { const c = zahlen(getComputedStyle(x).backgroundColor); deckung *= +getComputedStyle(x).opacity; if (c[3] > 0 && (!lagen.length || lagen.at(-1)[3] < 1)) lagen.push(c); }
      let b = [255, 255, 255, 1]; lagen.reverse().forEach(c => { b = misch(c, b); }); const t = zahlen(s.color); t[3] *= deckung; const f = misch(t, b), l = [hell(f), hell(b)].sort((x, y) => y - x), k = (l[0] + .05) / (l[1] + .05);
      groessen.add(parseFloat(s.fontSize)); if (k < 4.5) schlecht[e.tagName + '.' + e.className] = k.toFixed(2);
    });
    return { schlecht, groessen: [...groessen].sort((a, b) => a - b) };
  });
  const alleGroessen = new Set(), planung = '#/planung/' + await page.evaluate(() => ((MXApp.daten.planung || []).find(p => !p.geloescht) || { datum: '2026-12-14' }).datum);
  for (const d of ['hell', 'dunkel']) {
    await page.evaluate(d => designSetzen(d), d); const schlecht = {};
    for (const s of seiten.concat(planung, '#/pruefliste/' + X.z + '/' + await page.evaluate(id => MXApp.daten.pruefungen.find(p => p.id === id).jahr, X.p) + '/' + X.p)) { await geh(s); const m = await messen(); Object.assign(schlecht, m.schlecht); m.groessen.forEach(g => alleGroessen.add(g)); }
    ok(!Object.keys(schlecht).length, 'Kontrast ' + d + ' überall mindestens 4,5 ' + JSON.stringify(schlecht));
  }
  ok([...alleGroessen].every(g => [12, 13, 14, 16, 22].includes(g)), 'Schriftgrößen nur 12/13/14/16/22: ' + [...alleGroessen].sort((a, b) => a - b).join(', '));
  ok(!log.length, 'Keine Fehler im Browser ' + log.join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
