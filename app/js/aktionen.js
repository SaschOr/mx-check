/* MX Check – Aktionen (Knöpfe, data-a="…") */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Aktionen ----------
AKT.stdWoche = function (b) { const p = finde('pruefungen', b.dataset.id) || finde('auftraege', b.dataset.id); const v = +b.dataset.v; if (!v) delete ui.stdStart[p.id]; else { const d = new Date(ui.stdStart[p.id] || montag(p.beginn ? parseIso(p.beginn) : new Date())); d.setDate(d.getDate() + v); ui.stdStart[p.id] = d; } neuZeichnen(); };
AKT.stdWochen = function (b) { ui.stdWochen = +b.dataset.v; neuZeichnen(); };
AKT.stdVortag = function (b) {
  const tb = $('table.stdblatt'); const d = b.dataset.d; const maId = tb.dataset.ma;
  let n = 0;
  $$('tr[data-auf]', tb).forEach(function (tr) {
    const a = finde('auftraege', tr.dataset.auf);
    const vor = a.zeiten.filter(function (z) { return z.mitarbeiterId === maId && z.datum < d; }).sort(function (x, y) { return y.datum.localeCompare(x.datum); })[0];
    if (!vor) return;
    $('input[data-d="' + d + '"][data-f="von"]', tr).value = vor.von; $('input[data-d="' + d + '"][data-f="bis"]', tr).value = vor.bis; $('select[data-d="' + d + '"][data-f="pause"]', tr).value = String(vor.pauseMin);
    stdZelleSpeichern(tr, d, maId); n++;
  });
  toast(n ? 'Zeiten vom Vortag übernommen' : 'Keine früheren Zeiten gefunden', n ? 'ok' : 'fehler');
};
AKT.kundeNeuDialog = function () {
  dialog('<h3>Neuen Kunden anlegen</h3>' + zentraleFormular(true) + '<div class="leiste"><button class="btn primaer" value="ok">Anlegen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', async function () {
    const file = $('#dPdf').files[0]; const tp = $('#dTP').value, zn = $('#dName').value.trim();
    const kn = $('#dKName').value.trim(), ks = $('#dKStr').value.trim(), ko = $('#dKOrt').value.trim(), kp = $('#dKPlz').value.trim();
    const res = file ? await reportLesen(file) : null;
    const name = kn || (res && res.projekt.kunde) || 'Neuer Kunde';
    const dop = alle('kunden').find(function (k) { return k.name.trim().toLowerCase() === name.toLowerCase(); });
    if (dop && !confirm('Es gibt bereits einen Kunden „' + dop.name + '“. Trotzdem einen weiteren anlegen?')) { location.hash = '#/kunde/' + dop.id; return; }
    const po = plzOrt(ko || (res && res.projekt.ort) || ''); const k = { id: uid(), name: name, strasse: ks || (res && res.projekt.strasse) || '', plz: kp || po.plz, ort: po.ort, kontakte: [], geaendert: Date.now() };
    D.kunden.push(k); speichern();
    if (tp || file || zn) await zentraleAnlegen(k.id, tp, zn, file, res, dialogRolle());
    location.hash = '#/kunde/' + k.id;
  });
};
AKT.zentraleNeuDialog = function (b) {
  const kid = b.dataset.id;
  dialog('<h3>Brandmeldezentrale hinzufügen</h3>' + zentraleFormular(false, kid) + '<div class="leiste"><button class="btn primaer" value="ok">Hinzufügen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', async function () {
    const z = await zentraleAnlegen(kid, $('#dTP').value, $('#dName').value.trim(), $('#dPdf').files[0], null, dialogRolle());
    if (z) location.hash = '#/zentrale/' + z.id + '/bearbeiten';
  });
};
AKT.kundeLoeschen = function (b) {
  const id = b.dataset.id;
  if (!confirm('Kunde mit allen Zentralen, Prüfungen und Aufträgen löschen?')) return;
  const k = finde('kunden', id); k.geloescht = true; touch(k);
  ['anlagen', 'pruefungen', 'auftraege'].forEach(function (c) { D[c].forEach(function (x) { if (x.kundeId === id && !x.geloescht) { x.geloescht = true; x.geaendert = Date.now(); } }); });
  location.hash = '#/menu';
};
AKT.zentraleLoeschen = function (b) { if (!confirm('Zentrale mit Aufbau und allen Prüflisten löschen?')) return; const z = finde('anlagen', b.dataset.id); z.geloescht = true; touch(z); location.hash = '#/kunde/' + z.kundeId; };
AKT.zeileNeu = function (b) { const z = finde('anlagen', b.dataset.id); z.melder.push({ id: 'M-' + uid(), art: 'manuell', relais: '', stgrp: '', gruppe: '', melder: '', typ: '', einbau: '', ebene: '', ort: '', modul: '', loop: '', adresse: '', bemerkung: '' }); touch(z); neuZeichnen(); };
AKT.zeileWeg = function (b) { const z = finde('anlagen', b.dataset.id); z.melder = z.melder.filter(function (r) { return r.id !== b.dataset.r; }); touch(z); neuZeichnen(); };
AKT.bulkSetzen = function (b) {
  const z = finde('anlagen', b.dataset.id); const f = (ui.filter['m' + z.id] || '').toLowerCase();
  const e = $('#bulkEinbau').value.trim(), eb = $('#bulkEbene').value.trim(); let n = 0;
  z.melder.forEach(function (r) { if (!filterPasst(melderSuchfelder(r, true), f)) return; if (e) r.einbau = e; if (eb) r.ebene = eb; n++; });
  touch(z); neuZeichnen(); toast(n + ' Zeilen aktualisiert', 'ok');
};
AKT.jahrWechsel = function (b) { ui.jahr[b.dataset.id] = (ui.jahr[b.dataset.id] || aktJahr()) + Number(b.dataset.v); neuZeichnen(); };
AKT.pruefungNeu = function (b) {
  const kid = b.dataset.id, j = +b.dataset.j, q = +b.dataset.q, art = b.dataset.art;
  const andere = alle('pruefungen').filter(function (p) { return p.kundeId === kid && p.jahr === j; });
  if (art === 'Wartung' && andere.some(function (p) { return p.art === 'Wartung'; }) && !confirm('Für ' + j + ' gibt es schon eine Wartung. Trotzdem noch eine anlegen?')) return;
  if (art === 'Inspektion' && andere.filter(function (p) { return p.art === 'Inspektion'; }).length >= 3 && !confirm('Für ' + j + ' gibt es schon 3 Inspektionen. Trotzdem anlegen?')) return;
  const p = { id: uid(), kundeId: kid, jahr: j, quartal: q, art: art, status: 'offen', beginn: '', ende: '', notiz: '', mitarbeiter: [], geaendert: Date.now() };
  D.pruefungen.push(p); speichern(); location.hash = '#/pruefung/' + p.id;
};
AKT.pruefungLoeschen = function (b) { if (!confirm('Prüfung löschen?')) return; const p = finde('pruefungen', b.dataset.id); p.geloescht = true; touch(p); location.hash = '#/kunde/' + p.kundeId; };
function neuerAuftrag(kid, art, extra) {
  const a = Object.assign({ id: uid(), kundeId: kid, zentraleId: '', pruefungId: '', auftragsnummer: '', beschreibung: '', art: art || 'Sonstiges', richtzeit: '', beginn: heute(), ende: '', status: 'geplant', notiz: '', mitarbeiter: [], zeiten: [], geaendert: Date.now() }, extra || {});
  D.auftraege.push(a); speichern(); return a;
}
AKT.auftragFuerZentrale = function (b) {
  const p = finde('pruefungen', b.dataset.id);
  dialog('<h3>Auftrag für ' + h(zName(finde('anlagen', b.dataset.z))) + '</h3>' + feld('Auftragsnummer', '<input id="dANr" placeholder="z. B. 991234567">') + feld('Beschreibung', '<textarea id="dABe" rows="2" placeholder="Was steckt hinter der Nummer?"></textarea>') + feld('Richtzeit (Std.)', '<input id="dARz" type="number" step="0.5" min="0">') +
    '<div class="leiste"><button class="btn primaer" value="ok">Anlegen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', function () {
    const a = neuerAuftrag(p.kundeId, p.art, { zentraleId: b.dataset.z, pruefungId: p.id, auftragsnummer: $('#dANr').value.trim(), beschreibung: $('#dABe').value.trim(), richtzeit: $('#dARz').value, beginn: p.beginn || heute(), ende: p.ende || '', mitarbeiter: (p.mitarbeiter || []).slice() });
    location.hash = '#/auftrag/' + a.id;
  });
};
AKT.auftragNeu = function (b) {
  const kid = b.dataset.kunde; const zs = zentralenVon(kid);
  const lauf = b.dataset.pruefung || (laufendePruefung(kid) || {}).id || '';
  dialog('<h3>Neuer ' + h(b.dataset.art) + 'auftrag</h3>' + feld('Auftragsnummer', '<input id="dANr" placeholder="z. B. 991234567">') + feld('Beschreibung', '<textarea id="dABe" rows="2" placeholder="Was steckt hinter der Nummer?"></textarea>') +
    feld('Zentrale', sel('', (zs.length === 1 && b.dataset.art !== 'Sonstiges') ? zs[0].id : '', zs.map(function (z) { return { v: z.id, t: zAuswahlName(z) }; }), '– ohne Zentrale –', 'id="dAZ"')) +
    feld('Gehört zu Prüfung', pruefungAuswahl(kid, lauf, '', 'id="dAP"')) +
    feld('Richtzeit (Std.)', '<input id="dARz" type="number" step="0.5" min="0">') +
    '<div class="leiste"><button class="btn primaer" value="ok">Anlegen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', function () {
    const a = neuerAuftrag(kid, b.dataset.art, { zentraleId: $('#dAZ').value, pruefungId: $('#dAP').value === '__mehr' ? '' : $('#dAP').value, auftragsnummer: $('#dANr').value.trim(), beschreibung: $('#dABe').value.trim(), richtzeit: $('#dARz').value });
    location.hash = '#/auftrag/' + a.id;
  });
};
AKT.zuordnenJa = function (b) {
  const p = finde('pruefungen', b.dataset.p); if (!p) return;
  const ids = b.dataset.ids.split(','); ids.forEach(function (i) { const a = finde('auftraege', i); if (a) { a.pruefungId = p.id; touch(a); } });
  toast(ids.length + (ids.length === 1 ? ' Auftrag' : ' Aufträge') + ' der ' + p.art + ' Q' + p.quartal + '/' + p.jahr + ' zugeordnet.', 'ok'); neuZeichnen();
};
AKT.zuordnenNein = function (b) { b.dataset.ids.split(',').forEach(function (i) { const a = finde('auftraege', i); if (a) { a.zuordnungNein = true; touch(a); } }); neuZeichnen(); };
AKT.prueflisteOeffnen = function (b) {
  const p = finde('pruefungen', b.dataset.id); const z = finde('anlagen', b.dataset.z);
  const jahr = String(p.jahr), q = p.quartal; const vorher = JSON.stringify(z.pruefjahre[jahr]);
  const pj = pruefjahr(z, jahr); const d = pj.quartale[q] = pj.quartale[q] || {};
  const a = auftraegeDerPruefung(p).haupt.find(function (x) { return x.zentraleId === z.id; });
  if (!d.jahr) d.jahr = jahr;
  if (!d.quartal) d.quartal = String(q);
  const beg = p.beginn || (a && a.beginn), end = p.ende || (a && a.ende);
  if (!d.zeitraum && beg) d.zeitraum = de(beg).slice(0, 6) + (end && end !== beg ? '–' + de(end).slice(0, 6) : '');
  if (!d.arbeitsauftrag && a && a.auftragsnummer) d.arbeitsauftrag = a.auftragsnummer;
  if (!d.geprueft && a) { const n = alle('mitarbeiter').filter(function (m) { return a.zeiten.some(function (zz) { return zz.mitarbeiterId === m.id; }) || a.mitarbeiter.indexOf(m.id) >= 0; }).map(function (m) { return m.name.split(' ').slice(-1)[0]; }); if (n.length) d.geprueft = n.join(', '); }
  ui.quartal[z.id] = q;
  // 1.3.2: nur als geändert markieren, wenn der Kopf wirklich ergänzt wurde (sonst gewinnt beim Import ein bloßes Öffnen gegen echte Haken)
  if (JSON.stringify(z.pruefjahre[jahr]) !== vorher) touch(z);
  location.hash = '#/pruefliste/' + z.id + '/' + jahr + '/' + p.id;
};
AKT.quartal = function (b) { ui.quartal[b.dataset.id] = +b.dataset.q; neuZeichnen(); };
AKT.haken = function (b) {
  const z = finde('anlagen', b.dataset.id); const pj = pruefjahr(z, b.dataset.j);
  const hk = pj.haken[b.dataset.r] = pj.haken[b.dataset.r] || {}; const q = b.dataset.q;
  if (hk[q]) { delete hk[q]; if (pj.nmGrund) delete pj.nmGrund[b.dataset.r + '_' + q]; } else hk[q] = true; touch(z); neuZeichnen();
};
AKT.nichtMoeglich = function (b) {
  const z = finde('anlagen', b.dataset.id); const pj = pruefjahr(z, b.dataset.j); const rid = b.dataset.r, q = b.dataset.q;
  const r = z.melder.find(function (x) { return x.id === rid; }) || {};
  const vorschl = ['nicht zugänglich', 'Raum verschlossen', 'Hubsteiger / Leiter nötig', 'Bereich in Betrieb', 'Melder demontiert', 'auf Betreiberwunsch nicht möglich'];
  dialog('<h3>Prüfen nicht möglich</h3><p class="hinweis">Gruppe ' + h(r.gruppe || r.stgrp || '') + ' / Melder ' + h(r.melder || '') + ' · ' + h(r.ort || '') + ' · ' + q + '. Quartal</p>' +
    feld('Begründung (optional)', '<input id="nmGrund" placeholder="z. B. nicht zugänglich">') +
    '<div class="leiste">' + vorschl.map(function (v) { return '<button type="button" class="btn klein dezent" onclick="document.getElementById(\'nmGrund\').value=this.textContent">' + h(v) + '</button>'; }).join('') + '</div>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Als „nicht möglich“ markieren</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', function () {
    const hk = pj.haken[rid] = pj.haken[rid] || {}; hk[q] = 'nm'; pj.nmGrund = pj.nmGrund || {};
    const g = $('#nmGrund').value.trim(); if (g) pj.nmGrund[rid + '_' + q] = g; else delete pj.nmGrund[rid + '_' + q];
    touch(z); neuZeichnen();
  });
};
AKT.alleHaken = function (b) {
  const z = finde('anlagen', b.dataset.id); const pj = pruefjahr(z, b.dataset.j); const q = +b.dataset.q || ui.quartal[z.id] || aktQuartal();
  const f = (ui.filter['p' + z.id] || '').toLowerCase(); const an = b.dataset.v === '1';
  if (!an && !confirm('Haken in ' + q + 'Q für alle angezeigten Zeilen entfernen?')) return;
  z.melder.forEach(function (r) { if (!filterPasst(melderSuchfelder(r), f)) return; const hk = pj.haken[r.id] = pj.haken[r.id] || {}; if (an) { if (!hk[q]) hk[q] = true; } else delete hk[q]; });
  touch(z); neuZeichnen();
};
AKT.exportPLxlsx = async function (b) { const z = finde('anlagen', b.dataset.id); const d = prueflistenDaten(z, b.dataset.j); download(await MXExport.prueflisteXlsx(d.info, d.quartale, d.zeilen), prueflistenName(z, b.dataset.j) + '.xlsx'); };
AKT.exportPLpdf = function (b) { const z = finde('anlagen', b.dataset.id); const d = prueflistenDaten(z, b.dataset.j); download(MXExport.prueflistePdf(d.info, d.quartale, d.zeilen), prueflistenName(z, b.dataset.j) + '.pdf'); };
function exportHinweis(r) { return r.ohneMelder.length ? ' ' + r.ohneMelder.join(', ') + ' ohne Melder übersprungen.' : ''; }
AKT.exportOrdner = async function (b) {
  const p = finde('pruefungen', b.dataset.id);
  try {
    const dir = await window.showDirectoryPicker({ mode: 'readwrite' }); const r = await pruefungDateien(p);
    if (!r.files.length) return toast('Keine Zentrale mit Meldern – nichts zu exportieren.', 'fehler');
    const ziele = [];
    for (const f of r.files) {
      let d = dir; for (const teil of f.pfad) d = await d.getDirectoryHandle(teil, { create: true });
      let da = false; try { await d.getFileHandle(f.name); da = true; } catch (e) { /* neu */ }
      ziele.push({ d: d, f: f, da: da });
    }
    const vorhanden = ziele.filter(function (x) { return x.da; });
    if (vorhanden.length && !confirm(vorhanden.length + ' Datei(en) gibt es dort schon, z. B. „' + vorhanden[0].f.pfad.concat(vorhanden[0].f.name).join('\\') + '“.\n\nMit dem aktuellen Stand überschreiben?')) return;
    for (const x of ziele) { const fh = await x.d.getFileHandle(x.f.name, { create: true }); const w = await fh.createWritable(); await w.write(x.f.blob); await w.close(); }
    toast(r.files.length + ' Dateien gespeichert unter „' + (dir.name ? dir.name + '\\' : '') + r.files[0].pfad.slice(0, 2).join('\\') + '“.' + exportHinweis(r), 'ok');
  } catch (e) { if (e.name !== 'AbortError') { console.error(e); toast('Export fehlgeschlagen: ' + e.message, 'fehler'); } }
};
AKT.exportZip = async function (b) {
  const r = await pruefungDateien(finde('pruefungen', b.dataset.id)); if (!r.files.length) return toast('Keine Zentrale mit Meldern – nichts zu exportieren.', 'fehler');
  const zip = new JSZip(); r.files.forEach(function (x) { zip.file(x.pfad.concat(x.name).join('/'), x.blob); });
  download(await zip.generateAsync({ type: 'blob' }), r.basis + '.zip'); if (r.ohneMelder.length) toast(exportHinweis(r).trim());
};
AKT.exportStundenPruefung = async function (b) { const x = await stundenPruefungBlob(finde('pruefungen', b.dataset.id)); if (!x) return toast('Diese Prüfung hat noch keine Aufträge.', 'fehler'); download(x.blob, x.name); };
AKT.exportStunden = async function (b) { const a = finde('auftraege', b.dataset.id); download(await MXExport.stundenXlsx(stundenDaten([a])), dateiname('Stundenberechnung_' + (a.auftragsnummer || kundeName(a.kundeId))) + '.xlsx'); };
AKT.abschliessen = function (b) { const a = finde('auftraege', b.dataset.id); a.status = 'abgeschlossen'; touch(a); neuZeichnen(); };
AKT.auftragLoeschen = function (b) { if (!confirm('Auftrag mit allen erfassten Zeiten löschen?')) return; const a = finde('auftraege', b.dataset.id); a.geloescht = true; touch(a); location.hash = '#/kunde/' + a.kundeId; };
AKT.maVomAuftrag = function (b) {
  const a = finde('auftraege', b.dataset.id); const n = a.zeiten.filter(function (z) { return z.mitarbeiterId === b.dataset.m; }).length;
  if (n && !confirm(maName(b.dataset.m) + ' hat ' + n + ' Tage auf diesem Auftrag. Trotzdem entfernen? Die Zeiten bleiben erhalten.')) return;
  a.mitarbeiter = a.mitarbeiter.filter(function (m) { return m !== b.dataset.m; }); touch(a); neuZeichnen();
};
AKT.maVonPruefung = function (b) { const p = finde('pruefungen', b.dataset.id); p.mitarbeiter = (p.mitarbeiter || []).filter(function (m) { return m !== b.dataset.m; }); touch(p); neuZeichnen(); };
AKT.teamUebernehmen = function (b) { const a = finde('auftraege', b.dataset.id); const p = finde('pruefungen', a.pruefungId); (p.mitarbeiter || []).forEach(function (m) { if (a.mitarbeiter.indexOf(m) < 0) a.mitarbeiter.push(m); }); touch(a); neuZeichnen(); };
AKT.kontaktNeu = function (b) { const k = finde('kunden', b.dataset.id); k.kontakte = k.kontakte || []; k.kontakte.push({ id: uid(), name: '', funktion: '', telefon: '', email: '' }); ui.stammOffen = true; touch(k); neuZeichnen(); const f = $$('[data-kontakt$=":name"]').pop(); if (f) f.focus(); };
AKT.kontaktWeg = function (b) { const k = finde('kunden', b.dataset.id); const c = k.kontakte[+b.dataset.i]; if (c && (c.name || c.telefon) && !confirm('Ansprechpartner „' + (c.name || c.telefon) + '“ entfernen?')) return; k.kontakte.splice(+b.dataset.i, 1); touch(k); neuZeichnen(); };
AKT.inPlanung = function (b) {
  const a = finde('auftraege', b.dataset.id);
  if (!a.beginn) return toast('Bitte zuerst Beginn eintragen.', 'fehler'); if (!a.mitarbeiter.length) return toast('Bitte zuerst Mitarbeiter hinzufügen.', 'fehler');
  let n = 0; const text = kundeName(a.kundeId) + (a.auftragsnummer ? ' ' + a.auftragsnummer : '');
  arbeitstage(a.beginn, a.ende || a.beginn).forEach(function (d) { a.mitarbeiter.forEach(function (m) {
    if (D.planung.some(function (p) { return !p.geloescht && p.mitarbeiterId === m && p.datum === d && p.auftragId === a.id; })) return;
    D.planung.push({ id: uid(), datum: d, mitarbeiterId: m, auftragId: a.id, kat: 'auftrag', text: text, geaendert: Date.now() }); n++;
  }); });
  speichern(); toast(n + ' Planungseinträge angelegt', 'ok');
};
AKT.planWochen = function (b) { ui.planWochen = +b.dataset.v; ui.planWochenGesetzt = true; neuZeichnen(); };
AKT.prPlanWoche = function (b) { const p = finde('pruefungen', b.dataset.id); const v = +b.dataset.v; if (!v) delete ui.prPlan[p.id]; else { const d = new Date(ui.prPlan[p.id] || (p.beginn ? parseIso(p.beginn) : new Date())); d.setDate(d.getDate() + v); ui.prPlan[p.id] = d; } neuZeichnen(); };
AKT.drucken = function () { window.print(); };
AKT.planZelle = function (b, e) { planDialog(b.dataset.ma, b.dataset.d, e.target.closest('.pe') ? $$('.pe', b).indexOf(e.target.closest('.pe')) : -1); };
AKT.maNeu = function () { D.mitarbeiter.push({ id: uid(), name: 'Neuer Mitarbeiter', aktiv: true, geaendert: Date.now() }); speichern(); neuZeichnen(); };
AKT.maWeg = function (b) {
  const m = finde('mitarbeiter', b.dataset.id);
  const n = alle('auftraege').reduce(function (t, a) { return t + a.zeiten.filter(function (z) { return z.mitarbeiterId === m.id; }).length; }, 0);
  if (n) return toast(m.name + ' hat ' + n + ' Zeiteinträge. Bitte stattdessen auf „inaktiv“ setzen.', 'fehler');
  if (!confirm(m.name + ' löschen?')) return; m.geloescht = true; touch(m); neuZeichnen();
};
AKT.datenExport = async function () {
  const name = 'mxcheck-export_' + zeitstempel() + '.json';
  const vorher = D.meta.letzterExport; D.meta.letzterExport = new Date().toISOString();
  const blob = new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' });
  if (window.showSaveFilePicker) {
    try { const hd = await window.showSaveFilePicker({ id: 'mxcheck-export', suggestedName: name, types: JSON_TYP }); const w = await hd.createWritable(); await w.write(blob); await w.close(); toast('Exportiert: ' + hd.name, 'ok'); }
    catch (e) { D.meta.letzterExport = vorher; if (e.name === 'AbortError') return; throw e; }
  } else { download(blob, name); toast('Exportiert: ' + name + ' (Downloads)', 'ok'); }
  speichern(); exportBandZeigen(); neuZeichnen();
};
AKT.dateiWechseln = async function () { try { await jetztSpeichern(); const [hd] = await window.showOpenFilePicker({ types: JSON_TYP }); if (await hd.requestPermission({ mode: 'readwrite' }) === 'granted') await dateiLaden(hd); } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'fehler'); } };
AKT.dateiSpeichernUnter = async function () { try { const hd = await window.showSaveFilePicker({ suggestedName: DATEINAME, types: JSON_TYP }); fileHandle = hd; modus = 'datei'; await kvSet(HANDLE_KEY, hd); await jetztSpeichern(); neuZeichnen(); toast('Gespeichert als ' + hd.name, 'ok'); } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'fehler'); } };

function planDialog(maId, datum, idx) {
  const eintraege = alle('planung').filter(function (p) { return p.mitarbeiterId === maId && p.datum === datum; });
  const p = idx >= 0 ? eintraege[idx] : null;
  const auf = alle('auftraege').filter(function (a) { return a.status !== 'abgeschlossen'; });
  const dlg = $('#dialog'); dlg.returnValue = '';
  dlg.innerHTML = '<form method="dialog">' + DLG_FB + '<h3>' + h(maName(maId)) + ' – ' + WT[parseIso(datum).getDay()] + ', ' + de(datum) + '</h3>' +
    feld('Art', '<select id="pKat">' + Object.keys(KATEGORIEN).map(function (k) { return '<option value="' + k + '"' + ((p ? p.kat : 'auftrag') === k ? ' selected' : '') + '>' + KATEGORIEN[k] + '</option>'; }).join('') + '</select>') +
    feld('Auftrag', '<select id="pAuf"><option value="">– keiner –</option>' + auf.map(function (a) { return '<option value="' + a.id + '"' + (p && p.auftragId === a.id ? ' selected' : '') + '>' + h(kundeName(a.kundeId) + ' ' + (a.auftragsnummer || '') + ' (' + a.art + ')' + (a.beschreibung ? ' – ' + a.beschreibung : '')) + '</option>'; }).join('') + '</select>') +
    feld('Text', '<input id="pText" value="' + h(p ? p.text : '') + '" placeholder="z. B. TÜV beim Kunden, Urlaub …">') +
    (p ? '' : feld('Bis einschließlich (für mehrere Tage)', '<input type="date" id="pBis" value="' + h(datum) + '">')) +
    '<div class="leiste"><button class="btn primaer" value="ok">Speichern</button>' + (p ? '<button class="btn rot" value="weg">Löschen</button>' : '') + '<button class="btn dezent" value="abbr">Abbrechen</button></div></form>';
  $('#pAuf').onchange = function () { const a = finde('auftraege', this.value); if (a && !$('#pText').value) $('#pText').value = kundeName(a.kundeId) + ' ' + (a.auftragsnummer || ''); };
  dlg.onclose = function () {
    const v = dlg.returnValue;
    if (v === 'weg' && p) { p.geloescht = true; touch(p); }
    if (v === 'ok') {
      const kat = $('#pKat').value, auftragId = $('#pAuf').value, text = $('#pText').value || KATEGORIEN[kat];
      if (p) { Object.assign(p, { kat: kat, auftragId: auftragId, text: text }); touch(p); }
      else { const bis = $('#pBis').value || datum; (bis > datum ? arbeitstage(datum, bis) : [datum]).forEach(function (d) { D.planung.push({ id: uid(), datum: d, mitarbeiterId: maId, kat: kat, auftragId: auftragId, text: text, geaendert: Date.now() }); }); speichern(); }
    }
    neuZeichnen();
  };
  dlg.showModal();
}
