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
  let f = await fokus(); ok(/^(Trotzdem a|A)bschließen$/.test(f.text) && f.tag === 'BUTTON', 'Fenster ohne Eingabefeld: Fokus auf der Hauptaktion (' + f.text + ')');
  ok(await page.evaluate(() => { const b = document.querySelector('#dialog .dlgfb').getBoundingClientRect(), d = document.querySelector('#dialog').getBoundingClientRect(), p = document.querySelector('#dialog .btn.primaer').getBoundingClientRect(); return b.left > p.right && b.top > d.top + d.height / 2 && !document.querySelector('#dialog .dlgfb').matches('.fb,.loeschen,.primaer'); }), 'Feedback im Fenster dezent unten rechts');
  await page.keyboard.press('Escape'); await warte(); ok(!(await offen()) && await page.evaluate(id => MXApp.daten.pruefungen.find(p => p.id === id).status !== 'abgeschlossen', X.p), 'Esc schließt ohne Änderung');
  await page.click('[data-a="pruefungLoeschen"]'); await warte(); f = await fokus(); ok(f.text === 'Abbrechen', 'Löschen-Fenster: Fokus auf „Abbrechen“');
  await page.keyboard.press('Enter'); await warte(); ok(await page.evaluate(id => !MXApp.daten.pruefungen.find(p => p.id === id).geloescht, X.p), 'Enter im Löschen-Fenster löscht nicht');
  await page.click('[data-a="pruefungAbschliessen"]'); await warte(); await page.keyboard.press('Enter'); await warte(200);
  ok(await page.evaluate(id => MXApp.daten.pruefungen.find(p => p.id === id).status === 'abgeschlossen', X.p) && !(await page.$('#fbDialog[open]')), 'Enter schließt die Prüfung ab, kein Feedback-Fenster');
  await page.click('[data-a="pruefungWiederOeffnen"]'); await warte(); await page.keyboard.press('Enter'); await warte(200);
  ok(await page.evaluate(id => MXApp.daten.pruefungen.find(p => p.id === id).status === 'offen', X.p), 'Wieder öffnen per Enter');

  // ---- Bereiche ----
  ok(await bereiche() === 'team listen akkus stunden planung export', 'Prüfung: Reihenfolge ' + await bereiche());
  ok(await page.$('[data-bereich="pruefung:planung"] [data-a="planAnlegen"]') !== null, 'Prüfung ohne Planung: Frage „Planung anlegen?“');
  ok(await page.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().top; return y('[data-a="exportZip"]') < y('[data-a="pruefungAbschliessen"]') && y('[data-a="pruefungAbschliessen"]') < y('[data-a="pruefungLoeschen"]'); }), 'Export, Abschließen, Löschen stehen am Ende');
  const rot = await page.$$eval('#main .btn.primaer', l => [...new Set(l.map(b => b.textContent.trim()))].join('|')); ok(rot === '', 'Prüfung: kein Knopf ist rot gefüllt (' + rot + ')');
  await geh('#/kunde/' + X.k); ok(await bereiche() === 'pruefungen auftraege zentralen fristen daten', 'Kundenblatt: Reihenfolge ' + await bereiche());
  await page.click('[data-bereich="kunde:auftraege"] [data-a="bereichHoch"]'); await warte();
  ok(await bereiche() === 'auftraege pruefungen zentralen fristen daten', 'Bereich nach oben: ' + await bereiche());
  ok((await fokus()).a === 'bereichRunter', 'Oben angekommen: Fokus auf dem anderen Pfeil');
  const meldung = () => page.$$eval('#toastStapel .toast:not(.weg)', l => l.filter(t => /Reihenfolge geändert/.test(t.textContent)).length), folge0 = await bereiche();
  ok(await meldung() === 1, 'Erstes Verschieben: Meldung mit „Zurücksetzen“');
  await page.click('#toastStapel .toast button'); await warte(600); ok(await bereiche() !== folge0 && await meldung() === 0, '„Zurücksetzen“ stellt die Reihenfolge wieder her');
  await page.click('[data-bereich="kunde:auftraege"] [data-a="bereichHoch"]'); await warte(); ok(await bereiche() === folge0 && await meldung() === 0, 'Zweites Verschieben: keine Meldung mehr');
  await page.focus('[data-k="kunde:zentralen"]'); await page.keyboard.press('Enter'); await warte();
  ok(!(await page.$('[data-bereich="kunde:zentralen"] table')) && (await fokus()).a === 'bereichAuf', 'Bereich per Tastatur eingeklappt, Fokus bleibt');
  await warte(700); await page.reload(); await H.lokalKlick(page); await page.waitForFunction(() => window.MXApp && MXApp.daten); await warte(400); await H.fensterZu(page);
  await geh('#/menu'); await geh('#/kunde/' + X.k);
  ok(await bereiche() === 'auftraege pruefungen zentralen fristen daten' && !(await page.$('[data-bereich="kunde:zentralen"] table')), 'Nach dem Neuladen gemerkt');
  ok(!/mxcheck-bereiche|bereichHoch/.test(await page.evaluate(() => JSON.stringify(MXApp.daten))), 'Bereiche stehen nicht in den Daten');
  // je Benutzer: Anordnung gehört zum Benutzer, ein zweiter beginnt mit der normalen Reihenfolge; alter Stand je PC wird übernommen
  const wechsel = id => page.evaluate(id => { benutzerSetzen({ benutzerId: id }); }, id).then(() => warte());
  const ichId = await page.evaluate(() => { const b = benutzer() || benutzerSetzen({ vorname: 'Erste', nachname: 'Person' }); ES.benutzer.push({ id: 'b2', vorname: 'Zweite', nachname: 'Person', kuerzel: 'ZP' }); return b.id; });
  ok(await bereiche() === folge0 && await page.evaluate(() => !!benutzer().bereiche && !!JSON.parse(localStorage.getItem(ES_KEY)).benutzer[0].bereiche), 'Anordnung steht beim Benutzer');
  await wechsel('b2'); ok(await bereiche() === 'pruefungen auftraege zentralen fristen daten', 'Anderer Benutzer: normale Reihenfolge');
  await page.evaluate(() => { localStorage.setItem(BER_KEY, JSON.stringify({ offen: {}, folge: { kunde: ['daten', 'zentralen', 'pruefungen', 'auftraege'] } })); }); await geh('#/menu'); await geh('#/kunde/' + X.k);
  ok(await bereiche() === 'daten zentralen pruefungen fristen auftraege' && await page.evaluate(() => localStorage.getItem(BER_KEY) === null && !!benutzer().bereiche), 'Anordnung aus vorab.1/2 übernommen');
  await wechsel(ichId); ok(await bereiche() === folge0, 'Zurück zum ersten Benutzer: seine Anordnung');
  // Stick: Datei im Programmordner ist neuer (dort dunkel), kennt aber noch keine Anordnung → beides gilt
  const stick = await page.evaluate(async () => {
    clearTimeout(esTimer); // der Benutzerwechsel eben speichert 300 ms später und schriebe sonst mitten in diese Prüfung
    const vorher = ordnerHandle, dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('stick', { create: true }), daten = await dir.getDirectoryHandle('daten', { create: true });
    const f = JSON.parse(JSON.stringify(ES)), b = f.benutzer.find(x => x.id === f.aktuell); delete b.bereiche; b.design = 'dunkel'; b.geaendert = Date.now() + 1000;
    const lesen = async () => JSON.parse(await (await (await daten.getFileHandle('einstellungen.json')).getFile()).text()), w = await (await daten.getFileHandle('einstellungen.json', { create: true })).createWritable(); await w.write(JSON.stringify(f)); await w.close();
    ordnerHandle = dir; await esAusOrdner(); const erg = await lesen(), e = erg.benutzer.find(x => x.id === erg.aktuell);
    // zweiter PC ohne eigenen Stand liest den Stick
    ES = esNormalisieren({}); await esAusOrdner(); const zweiter = JSON.stringify(ber().folge); ordnerHandle = vorher; designSetzen('hell');
    return { design: e.design, folge: JSON.stringify(e.bereiche && e.bereiche.folge), zweiter };
  });
  ok(stick.design === 'dunkel' && /auftraege/.test(stick.folge) && stick.zweiter === stick.folge, 'Anordnung reist mit dem Stick: ' + JSON.stringify(stick));
  await geh('#/einstellungen/benutzer'); await page.click('[data-a="bereicheZurueck"]'); await geh('#/kunde/' + X.k);
  ok(await bereiche() === 'pruefungen auftraege zentralen fristen daten' && !!(await page.$('[data-bereich="kunde:zentralen"] table')), 'Bereiche zurücksetzen');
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
  await page.evaluate(() => {
    const d = MXApp.daten, jetzt = new Date(), jahr = jetzt.getFullYear(), q = Math.floor(jetzt.getMonth() / 3) + 1, g = { geaendert: 1 };
    const neu = (n, ort) => { d.kunden.push({ id: 'kt' + n, name: 'Testkunde ' + n, plz: '', ort, kontakte: [], ...g }); d.anlagen.push({ id: 'zt' + n, kundeId: 'kt' + n, name: 'A', tp: '', zentrale: '', rolleArt: 'HZ', rolleNr: '1', rolle: 'Hauptzentrale', melder: [{ id: 'm1', art: 'manuell', gruppe: 1, melder: 1 }], gwAnzahl: {}, pruefjahre: {}, ...g }); };
    const pr = (id, n, j, quartal, status) => d.pruefungen.push({ id: 'pt' + id, kundeId: 'kt' + n, art: 'Inspektion', jahr: j, quartal, status: status || 'offen', mitarbeiter: [], ...g });
    const au = (id, n, p, zeiten) => d.auftraege.push({ id: 'at' + id, kundeId: 'kt' + n, zentraleId: 'zt' + n, pruefungId: p, art: 'Inspektion', status: 'in Arbeit', mitarbeiter: [], zeiten, ...g });
    neu(1, ''); neu(2, 'Erfundingen'); neu(3, 'Erfundingen'); neu(4, 'Erfundingen'); neu(5, 'Erfundingen');
    pr(1, 2, jahr + 2, 2); pr(2, 2, jahr + 1, 3); pr(3, 2, jahr - 1, 4); // nur vergangen + künftig
    pr(4, 3, jahr, q); au(1, 3, 'pt4', []); // angelegt
    pr(5, 4, jahr, q); au(2, 4, 'pt5', [{ id: 't1', datum: jahr + '-01-01', mitarbeiterId: 'x', von: '08:00', bis: '09:00' }]); au(3, 4, 'pt5', []); // erste Zeit
    pr(6, 5, jahr, q, 'abgeschlossen');
  });
  await geh('#/auftraege'); await geh('#/menu');
  const karte = n => page.$eval('.kundenkarte[href="#/kunde/kt' + n + '"]', e => ({ z: [...e.children].slice(1).map(x => x.textContent.trim()), f: e.querySelector('.kstreif').className.split(' ')[1], t: e.querySelector('.kstreif').title }));
  const [qt, jz] = await page.evaluate(() => { const d = new Date(); return ['Q' + (Math.floor(d.getMonth() / 3) + 1) + '/' + d.getFullYear(), d.getFullYear()]; }), gleich = (a, b, was) => ok(JSON.stringify(a) === JSON.stringify(b), was + ': ' + JSON.stringify(a));
  let c = await karte(1); gleich([c.f, ...c.z.slice(1)], ['grau', 'Ort fehlt', '1 Zentrale · TP fehlt', qt + ': keine Prüfung angelegt'], 'Karte grau, Ort und TP fehlen');
  c = await karte(2); gleich([c.f, ...c.z.slice(3)], ['grau', qt + ': keine Prüfung angelegt', 'Zuletzt: Inspektion Q4/' + (jz - 1)], 'Karte: Zuletzt, künftige Prüfungen stehen nicht da');
  c = await karte(3); gleich([c.f, ...c.z.slice(3)], ['blau', qt + ': Inspektion angelegt', '1 offener Auftrag'], 'Karte blau, ein offener Auftrag in eigener Zeile');
  c = await karte(4); gleich([c.f, c.t, ...c.z.slice(3)], ['gelb', 'Gelb = Prüfung in diesem Quartal begonnen', qt + ': Inspektion begonnen', '2 offene Aufträge'], 'Karte gelb durch die erste Zeit');
  c = await karte(5); gleich([c.f, c.z[3]], ['gruen', qt + ': Inspektion abgeschlossen'], 'Karte grün');
  await page.evaluate(([j, q]) => { MXApp.daten.anlagen.find(z => z.id === 'zt3').pruefjahre[j] = { haken: { m1: { [q]: true } }, quartale: {}, bem: {} }; }, [jz, +qt[1]]);
  await geh('#/auftraege'); await geh('#/menu'); ok((await karte(3)).f === 'gelb', 'Karte gelb durch den ersten Haken');
  await geh('#/kunde/kt1'); ok(await page.$eval('[data-bereich="kunde:zentralen"] tbody tr', t => t.children[0].textContent === 'TP fehlt' && t.children[3].textContent === 'Typ fehlt'), 'Zentralen-Tabelle: „TP fehlt“, „Typ fehlt“');
  await page.click('[data-bereich="kunde:zentralen"] a.zeilenlink'); await warte(); ok(await page.evaluate(() => location.hash) === '#/zentrale/zt1', '„TP fehlt“ öffnet die Zentrale');
  await page.evaluate(() => { const d = MXApp.daten; ['kunden', 'anlagen', 'pruefungen', 'auftraege'].forEach(k => { d[k] = d[k].filter(x => !/^[kzpa]t\d$/.test(x.id)); }); });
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
  // ---- 1.8.0: Anlegen-Knöpfe, Auftragsköpfe, heute im Stundenblatt, erledigte Gruppen ----
  const stil = (sel, was) => page.$eval(sel, (e, was) => was.map(w => getComputedStyle(e)[w]), was), hoch = sel => page.$eval(sel, e => Math.round(e.getBoundingClientRect().top)), kurzV = await page.evaluate(id => ['beginn', 'ende'].map(f => MXApp.daten.pruefungen.find(p => p.id === id)[f]), X.p);
  for (const d of ['hell', 'dunkel']) {
    await page.evaluate(d => designSetzen(d), d); await geh('#/kunde/' + X.k); await page.evaluate(() => { berOffenSetzen('kunde:zentralen', true); neuZeichnen(); });
    const an = await stil('[data-bereich="kunde:auftraege"] .btn.anlegen', ['backgroundColor', 'borderTopColor']), no = await stil('[data-bereich="kunde:zentralen"] table .btn', ['backgroundColor', 'borderTopColor']);
    ok(an[0] !== no[0] && an[1] !== no[1], d + ': Anlegen-Knöpfe heben sich von normalen Knöpfen ab (' + an + ' / ' + no + ')');
    ok(await hoch('[data-bereich="kunde:auftraege"] .btn.anlegen') < await hoch('[data-bereich="kunde:auftraege"] details') && await hoch('[data-bereich="kunde:zentralen"] .btn.anlegen') < await hoch('[data-bereich="kunde:zentralen"] table'), d + ': Anlegen steht über der Liste');
    await page.evaluate(id => { const p = MXApp.daten.pruefungen.find(p => p.id === id); p.beginn = heute(); p.ende = planTagPlus(heute(), 6); }, X.p); await geh('#/stunden/' + X.p); await page.evaluate(() => { ui.stdWe = true; neuZeichnen(); }); await warte();
    { const h = await stil('th.tagk.heute', ['backgroundColor']), n = await stil('th.tagk:not(.heute)', ['backgroundColor']); ok(h[0] !== n[0], d + ': heute hebt sich ab ' + h + ' / ' + n); }
    await geh('#/pruefung/' + X.p); const ab = (await stil('.btn.abschluss', ['color']))[0].match(/\d+/g).map(Number); ok(ab[1] > ab[0] + 30 && ab[1] > ab[2] + 20, d + ': Abschließen in grüner Schrift ' + ab);
  }
  await page.evaluate(([id, w]) => { const p = MXApp.daten.pruefungen.find(p => p.id === id); p.beginn = w[0]; p.ende = w[1]; designSetzen('hell'); }, [X.p, kurzV]);
  const kanten = () => page.$$eval('.aukopf', l => [...new Set(l.map(k => [...k.querySelectorAll('.auz, small')].map(e => Math.round(e.getBoundingClientRect().right)).join()))].length);
  await geh('#/auftraege'); ok(await page.$$eval('.aukopf', l => l.length) > 1 && await kanten() <= 2, 'Offene Aufträge: Zahlen stehen untereinander');
  // Richtzeit, Ist und Rest der Kopfzeile stehen genau über den Spalten der Tabelle (rechte Kanten)
  const versatz = () => page.$$eval('details.augruppe[open]', l => Math.max(...l.filter(g => g.querySelector('tfoot')).map(g => { const k = [...g.querySelectorAll('.aukopf .auz b')], t = [...g.querySelectorAll('tfoot td.r b')], r = e => e.getBoundingClientRect().right; return k.length === 3 && t.length === 3 ? Math.max(...k.map((e, i) => Math.abs(r(e) - r(t[i])))) : 99; })));
  const breit = page.viewportSize();
  for (const [seite, name] of [['#/auftraege', 'Offene Aufträge'], ['#/kunde/' + X.k, 'Kundenblatt']]) for (const b of [1100, 1400, 1900]) { await page.setViewportSize({ width: b, height: 900 }); await geh(seite); await page.evaluate(() => document.querySelectorAll('details.augruppe').forEach(d => { d.open = true; })); await warte(); const v = await versatz(); ok(v < 1.5, name + ' bei ' + b + ' px: Kopfzeile genau über der Tabelle (' + v.toFixed(1) + ')'); }
  await page.setViewportSize(breit);
  // Hinweise der Zentralen in der Tabelle; hervorgehoben sind alle Zentralen, bei denen noch etwas offen ist
  await page.evaluate(id => { MXApp.daten.anlagen.find(z => z.id === id).hinweise = 'Schlüssel beim Pförtner'; }, X.z); await geh('#/pruefung/' + X.p);
  ok(/Schlüssel beim Pförtner/.test(await page.textContent('tr.hwzeile')) && !await page.$('#main .prtab .btn.primaer'), 'Hinweis steht bei der Zentrale, keine Prüfliste ist rot');
  const pl = () => page.evaluate(id => { const p = MXApp.daten.pruefungen.find(p => p.id === id); return pruefungZentralen(p).map(z => { const s = zentraleQuartalStand(z, String(p.jahr), p.quartal, p.art), b = document.querySelector('[data-a="prueflisteOeffnen"][data-z="' + z.id + '"]'), t = b.closest('tr').querySelector('td:nth-child(3)').textContent; return { offen: Math.max(0, s.soll - s.ist), hervor: b.classList.contains('anlegen'), text: (t.match(/· (\d+) offen/) || [])[1], roh: t.trim() }; }); }, X.p);
  const l1 = await pl(); ok(l1.some(z => z.offen) && l1.every(z => z.hervor === z.offen > 0 && (z.offen ? +z.text === z.offen : z.text === undefined)), 'Prüflisten: offene hervorgehoben, mit Anzahl: ' + l1.map(z => z.roh).join(' | '));
  const fall = await page.evaluate(id => { const p = MXApp.daten.pruefungen.find(p => p.id === id), v = JSON.stringify([p.art, p.status, p.stand]); p.art = p.art === 'Wartung' ? 'Inspektion' : 'Wartung'; neuZeichnen(); return v; }, X.p);
  const l2 = await pl(); ok(l2.every(z => z.hervor === z.offen > 0) && l2[0].roh !== l1[0].roh, 'Andere Art zählt Gruppen statt Melder: ' + l2.map(z => z.roh).join(' | '));
  await page.evaluate(([id, v]) => { const p = MXApp.daten.pruefungen.find(p => p.id === id); [p.art] = JSON.parse(v); p.stand = standErzeugen(MXApp.daten, p); p.status = 'abgeschlossen'; neuZeichnen(); }, [X.p, fall]);
  const l3 = await pl(); ok(l3.some(z => z.offen && z.text) && l3.every(z => !z.hervor), 'Abgeschlossen: „n offen“ bleibt, „Prüfliste ansehen“ ist ein normaler Knopf');
  await page.evaluate(([id, v]) => { const p = MXApp.daten.pruefungen.find(p => p.id === id), a = JSON.parse(v); p.art = a[0]; p.status = a[1]; if (a[2]) p.stand = a[2]; else delete p.stand; neuZeichnen(); }, [X.p, fall]);
  const aktJahr = await page.evaluate(id => finde('pruefungen', id).jahr, X.p);
  // Prüfliste und Zentrale: Die Linie am Beginn einer Meldegruppe ist in beiden Designs kräftiger
  for (const d of ['hell', 'dunkel']) for (const s of ['#/pruefliste/' + X.z + '/' + aktJahr + '/' + X.p, '#/zentrale/' + X.z + '/bearbeiten']) {
    await page.evaluate(d => designSetzen(d), d); await geh(s); const li = await page.evaluate(() => { const f = q => { const e = document.querySelector('#main table.pruef tbody ' + q + ' td, #main table.kompakt tbody ' + q + ' td, #main table.eingabe tbody ' + q + ' td'); if (!e) return null; const c = getComputedStyle(e); return c.borderTopWidth + ' ' + c.borderTopColor; }; return [f('tr.gstart:not(:first-child)'), f('tr:not(.gstart)')]; });
    ok(li[0] && li[1] && parseFloat(li[0]) > parseFloat(li[1]) && li[0].slice(4) !== li[1].slice(4), d + ': Gruppenlinie ist kräftiger ' + s.split('/')[1] + ' ' + li.join(' / '));
  }
  await page.evaluate(() => designSetzen('hell'));
  // Löschen: Name groß im Fenster, bestätigt wird mit dem Wort „löschen“
  for (const [a, id] of [['kundeLoeschen', X.k], ['zentraleLoeschen', X.z]]) {
    await page.evaluate(([a, id]) => AKT[a]({ dataset: { id } }), [a, id]); const zu = () => page.$eval('#dLoeschOk', b => b.disabled), nameK = await page.evaluate(([a, id]) => a === 'kundeLoeschen' ? finde('kunden', id).name : zKurztitel(finde('anlagen', id)), [a, id]);
    ok(await page.textContent('.loeschname b') === nameK && parseFloat((await stil('.loeschname b', ['fontSize']))[0]) >= 20 && await zu(), a + ': Name steht groß im Fenster, Löschen ist gesperrt');
    const r = []; for (const w of [nameK, 'lösche', ' LÖSCHEN ', 'loeschen', 'x', 'Löschen']) { await page.fill('#dLoeschWort', w); r.push(await zu()); } ok(r.join() === 'true,true,false,false,true,false', a + ': nur „löschen“ gibt den Knopf frei ' + r);
    await page.click('#dialog button[value="abbr"]'); await warte();
  }
  // Ältere Prüfungen: nur abgeschlossene, offene bleiben sichtbar
  const altN = await page.evaluate(k => { const D = MXApp.daten, j = aktJahr(); ['abgeschlossen', 'offen'].forEach((st, i) => { D.pruefungen.push({ id: 'alt' + i, kundeId: k, jahr: j - 3 - i, quartal: 2, art: 'Inspektion', status: st, zentralen: [], mitarbeiter: [], geaendert: 1 }); D.auftraege.push({ id: 'aalt' + i, kundeId: k, pruefungId: 'alt' + i, nummer: '77' + i, typ: 'Inspektion', status: 'geplant', zeiten: [], geaendert: 1 }); }); return j; }, X.k);
  await geh('#/menu'); await geh('#/kunde/' + X.k); const alt = await page.textContent('.aualt'); ok(alt.includes('Q2') && alt.includes(String(altN - 3)) && !alt.includes(String(altN - 4)) && (await page.textContent('[data-bereich="kunde:auftraege"]')).includes(String(altN - 4)), 'Ältere Prüfungen eingeklappt, offene ältere bleiben sichtbar');
  await page.evaluate(() => { MXApp.daten.pruefungen = MXApp.daten.pruefungen.filter(p => !/^alt\d/.test(p.id)); MXApp.daten.auftraege = MXApp.daten.auftraege.filter(p => !/^aalt\d/.test(p.id)); });
  // Stundenblatt: Wochenknöpfe passen zur Länge
  const wochen = async n => { await page.evaluate(([id, n]) => { const p = MXApp.daten.pruefungen.find(p => p.id === id), d = new Date(p.beginn + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n * 7 - 3); p.ende = d.toISOString().slice(0, 10); ui.stdWochen = null; }, [X.p, n]); await geh('#/menu'); await geh('#/stunden/' + X.p); return page.$$eval('#main .stdsteuer [data-a="stdWochen"]', l => l.map(b => b.textContent.trim() + (b.classList.contains('aktivbtn') && b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(' ')); };
  const w6 = await wochen(6), w2 = await wochen(2); ok(w6 === '1 2 3 4 5 6*' && w2 === '1 2* 3 4' && await page.getAttribute('[data-a="stdWochen"][data-v="3"]', 'aria-label') === '3 Wochen zeigen', 'Wochenknöpfe: ' + w6 + ' | ' + w2);
  await page.evaluate(([id, w]) => { MXApp.daten.pruefungen.find(p => p.id === id).ende = w[1]; }, [X.p, kurzV]);
  // Mitarbeiter: Inaktive eingeklappt, Anlegen oben
  await page.evaluate(() => { MXApp.daten.mitarbeiter.push({ id: 'inak', vorname: 'Ingo', nachname: 'Inaktiv', name: 'Ingo Inaktiv', aktiv: false, geaendert: 1 }); ui.maInaktive = false; }); await geh('#/einstellungen/mitarbeiter');
  ok(!(await page.$('[data-b^="ma:inak"]')) && /Inaktive \(1\)/.test(await page.textContent('#main')), 'Inaktive Mitarbeiter eingeklappt'); await page.click('[data-a="maInaktive"]'); await warte(); ok(!!(await page.$('[data-b^="ma:inak"]')), 'und ausklappbar');
  // Planung mit allem, was sie zeigen kann (geplant, Stunden, Besonderheit), und überschneidende Zeiten im Stundenblatt
  await page.evaluate(id => { const D = MXApp.daten, p = D.pruefungen.find(p => p.id === id), a = D.auftraege.filter(a => a.pruefungId === id && !a.geloescht && a.zeiten.length); a[1].zeiten[0].von = a[0].zeiten[0].von; a[1].zeiten[0].mitarbeiterId = a[0].zeiten[0].mitarbeiterId; a[1].zeiten[0].datum = a[0].zeiten[0].datum;
    D.planung.push({ id: 'd1', pruefungId: id, mitarbeiterId: p.mitarbeiter[0], datum: p.ende, kat: 'geplant', geaendert: 1 }, { id: 'd2', pruefungId: id, datum: p.beginn, kat: 'bes', was: 'Stillstand der Anlage', text: 'Test', geaendert: 1 }, { id: 'd3', pruefungId: id, mitarbeiterId: p.mitarbeiter[0], datum: planTagPlus(p.ende, 42), kat: 'geplant', geaendert: 1 }); }, X.p);
  await geh('#/stunden/' + X.p); ok(await page.$('.ueberbox') !== null, 'Kontrast-Prüfung sieht auch den Hinweis auf überschneidende Zeiten');
  await page.evaluate(() => { VIEWS.testfehler = () => { throw new Error('Testfehler'); }; }); await geh('#/testfehler'); ok(/konnte nicht angezeigt werden/.test(await page.innerText('#main')), 'Fehlerseite');
  const alleGroessen = new Set(), stunden = '#/stunden/' + X.p;
  for (const d of ['hell', 'dunkel']) {
    await page.evaluate(d => designSetzen(d), d); const schlecht = {};
    for (const s of seiten.concat('#/testfehler', stunden, '#/pruefung/' + X.p, '#/pruefliste/' + X.z + '/' + await page.evaluate(id => MXApp.daten.pruefungen.find(p => p.id === id).jahr, X.p) + '/' + X.p)) { await geh(s); const m = await messen(); Object.assign(schlecht, m.schlecht); m.groessen.forEach(g => alleGroessen.add(g)); }
    ok(!Object.keys(schlecht).length, 'Kontrast ' + d + ' überall mindestens 4,5 ' + JSON.stringify(schlecht));
  }
  ok([...alleGroessen].every(g => [12, 13, 14, 16, 22].includes(g)), 'Schriftgrößen nur 12/13/14/16/22: ' + [...alleGroessen].sort((a, b) => a - b).join(', '));
  ok(log.every(t => t === 'Testfehler'), 'Keine Fehler im Browser ' + log.join(' | '));
  await browser.close(); srv.close(); ende();
})().catch(e => { console.error(e); process.exit(2); });
