/* MX Check – Aktionen (Knöpfe, data-a="…"), Ereignisse und Start */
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
// ---------- Löschen mit Rückfrage und Papierkorb (1.4.0) ----------
// Kunde und Zentrale nur nach Eintippen des Namens; die Rückfrage zeigt, was alles mit verschwindet.
// Alles Gelöschte liegt 30 Tage im Papierkorb (Einstellungen → Papierkorb).
function inPapierkorb(rec, mitId) { rec.geloescht = true; rec.geloeschtAm = new Date().toISOString(); if (mitId) rec.geloeschtMit = mitId; else delete rec.geloeschtMit; rec.geaendert = Date.now(); }
function stdKurz(n) { return zahl(n) + ' Std.'; }
function mehrzahl(n, eins, viele) { return n + ' ' + (n === 1 ? eins : viele); }
function loeschDialog(titel, umfang, tippen, onOk) {
  dialog('<h3>' + h(titel) + '</h3>' + (umfang.length ? '<p>Damit wird gelöscht:</p><ul class="umfang">' + umfang.map(function (u) { return '<li>' + u + '</li>'; }).join('') + '</ul>' : '') +
    (tippen ? feld('Zum Bestätigen bitte <b>' + h(tippen) + '</b> eintippen', '<input id="dLoeschName" autocomplete="off" spellcheck="false">') : '') +
    '<p class="hinweis">Gelöschtes bleibt ' + PAPIERKORB_TAGE + ' Tage im Papierkorb (Einstellungen → Papierkorb) und lässt sich dort wiederherstellen.</p>' +
    '<div class="leiste"><button class="btn loeschen" value="ok" id="dLoeschOk"' + (tippen ? ' disabled' : '') + '>Löschen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', onOk);
  if (tippen) {
    const i = $('#dLoeschName'), b = $('#dLoeschOk'); const norm = function (t) { return String(t || '').trim().toLowerCase().replace(/\s+/g, ' '); };
    i.oninput = function () { b.disabled = norm(i.value) !== norm(tippen); };
  }
}
AKT.kundeLoeschen = function (b) {
  const id = b.dataset.id; const k = finde('kunden', id);
  const zs = zentralenVon(id), pr = alle('pruefungen').filter(function (p) { return p.kundeId === id; }), au = alle('auftraege').filter(function (a) { return a.kundeId === id; });
  const melder = zs.reduce(function (t, z) { return t + z.melder.length; }, 0);
  loeschDialog('Kunde „' + k.name + '“ löschen?', [mehrzahl(zs.length, 'Zentrale', 'Zentralen') + (melder ? ' mit ' + melder + ' Meldern/Elementen und allen Prüflisten' : ''), mehrzahl(pr.length, 'Prüfung', 'Prüfungen'), mehrzahl(au.length, 'Auftrag', 'Aufträge') + ' mit ' + stdKurz(au.reduce(function (t, a) { return t + ist(a); }, 0)) + ' erfasster Zeit'], k.name, function () {
    inPapierkorb(k);
    ['anlagen', 'pruefungen', 'auftraege'].forEach(function (c) { D[c].forEach(function (x) { if (x.kundeId === id && !x.geloescht) inPapierkorb(x, id); }); });
    speichern(); toast('Kunde „' + k.name + '“ in den Papierkorb verschoben.', 'ok'); location.hash = '#/menu';
  });
};
AKT.zentraleLoeschen = function (b) {
  const z = finde('anlagen', b.dataset.id); const au = alle('auftraege').filter(function (a) { return a.zentraleId === z.id; });
  const jahre = Object.keys(z.pruefjahre || {}).filter(function (j) { return Object.keys((z.pruefjahre[j] || {}).haken || {}).length; }).sort();
  loeschDialog('Zentrale „' + zKurztitel(z) + '“ löschen?', [mehrzahl(z.melder.length, 'Zeile', 'Zeilen') + ' im Aufbau', jahre.length ? 'Prüflisten ' + jahre.join(', ') + ' mit allen Haken' : 'keine ausgefüllten Prüflisten'].concat(au.length ? ['<i>Bleibt erhalten:</i> ' + mehrzahl(au.length, 'Auftrag', 'Aufträge') + ' dieser Zentrale (' + stdKurz(au.reduce(function (t, a) { return t + ist(a); }, 0)) + ')'] : []), String(z.name || '').trim() || zKuerzel(z), function () {
    inPapierkorb(z); speichern(); toast('Zentrale „' + zKurztitel(z) + '“ in den Papierkorb verschoben.', 'ok'); location.hash = '#/kunde/' + z.kundeId;
  });
};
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
  // 1.4.0 Stamm-Team: Team der letzten Prüfung desselben Kunden als Vorschlag (ohne Inaktive, Zeiten werden nicht übernommen)
  const vor = pruefungenVon(kid).filter(function (x) { return prNr(x) <= prNr(p) && (x.mitarbeiter || []).length; })[0];
  if (vor) { p.mitarbeiter = vor.mitarbeiter.filter(function (m) { const x = finde('mitarbeiter', m); return x && !x.geloescht && x.aktiv !== false; }); if (p.mitarbeiter.length) p.teamVorschlag = vor.id; }
  D.pruefungen.push(p); speichern(); location.hash = '#/pruefung/' + p.id;
};
AKT.teamPasst = function (b) { const p = finde('pruefungen', b.dataset.id); delete p.teamVorschlag; touch(p); neuZeichnen(); };
AKT.teamLeeren = function (b) { const p = finde('pruefungen', b.dataset.id); p.mitarbeiter = []; delete p.teamVorschlag; touch(p); neuZeichnen(); };
AKT.pruefungLoeschen = function (b) {
  const p = finde('pruefungen', b.dataset.id); const ag = auftraegeDerPruefung(p); const au = ag.haupt.concat(ag.zusatz);
  loeschDialog(pruefungTitel(p) + ' löschen?', ['die Prüfung mit Team, Zeitraum und Notiz'].concat(au.length ? ['<i>Bleibt erhalten:</i> ' + mehrzahl(au.length, 'zugeordneter Auftrag', 'zugeordnete Aufträge') + ' (' + stdKurz(au.reduce(function (t, a) { return t + ist(a); }, 0)) + ') – steht danach unter „Ohne Prüfung“'] : []).concat(['<i>Bleibt erhalten:</i> die Haken in den Prüflisten']), '', function () {
    inPapierkorb(p); speichern(); location.hash = '#/kunde/' + p.kundeId;
  });
};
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
  if (!d.geprueft && a) { const n = alle('mitarbeiter').filter(function (m) { return a.zeiten.some(function (zz) { return zz.mitarbeiterId === m.id; }) || a.mitarbeiter.indexOf(m.id) >= 0; }).map(function (m) { return m.nachname || m.name.split(' ').slice(-1)[0]; }); if (n.length) d.geprueft = n.join(', '); }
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
AKT.auftragLoeschen = function (b) {
  const a = finde('auftraege', b.dataset.id);
  loeschDialog('Auftrag ' + (a.auftragsnummer || '(ohne Nummer)') + ' löschen?', [a.zeiten.length ? mehrzahl(a.zeiten.length, 'Zeiteintrag', 'Zeiteinträge') + ' mit ' + stdKurz(ist(a)) : 'keine erfassten Zeiten'], '', function () {
    inPapierkorb(a); speichern(); location.hash = '#/kunde/' + a.kundeId;
  });
};
AKT.maVomAuftrag = function (b) {
  const a = finde('auftraege', b.dataset.id); const n = a.zeiten.filter(function (z) { return z.mitarbeiterId === b.dataset.m; }).length;
  if (n && !confirm(maName(b.dataset.m) + ' hat ' + n + ' Tage auf diesem Auftrag. Trotzdem entfernen? Die Zeiten bleiben erhalten.')) return;
  a.mitarbeiter = a.mitarbeiter.filter(function (m) { return m !== b.dataset.m; }); touch(a); neuZeichnen();
};
AKT.maVonPruefung = function (b) { const p = finde('pruefungen', b.dataset.id); p.mitarbeiter = (p.mitarbeiter || []).filter(function (m) { return m !== b.dataset.m; }); delete p.teamVorschlag; touch(p); neuZeichnen(); };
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
// Mitarbeiter (1.4.0): Zeile zum Neuanlegen unter der Tabelle, Spalten sortierbar
AKT.maAnlegen = function () {
  const v = $('#maNeuV').value.trim(), n = $('#maNeuN').value.trim(), k = $('#maNeuK').value.trim();
  if (!v && !n) { $('#maNeuV').focus(); return toast('Bitte Vor- und/oder Nachnamen eintragen.', 'fehler'); }
  const m = { id: uid(), vorname: v, nachname: n, kuerzel: k, aktiv: true, geaendert: Date.now() }; m.name = maNameAus(m);
  const dop = alle('mitarbeiter').find(function (x) { return maSchluessel(x.name) === maSchluessel(m.name); });
  if (dop) return toast('„' + m.name + '“ gibt es schon' + (dop.aktiv === false ? ' (inaktiv – Häkchen „Aktiv“ setzen)' : '') + '.', 'fehler');
  D.mitarbeiter.push(m); speichern(); neuZeichnen(); toast(m.name + ' angelegt.', 'ok');
  const f = $('#maNeuV'); if (f) f.focus();
};
AKT.maSortieren = function (b) { const k = b.dataset.k; ui.maSort = { k: k, ab: ui.maSort && ui.maSort.k === k ? !ui.maSort.ab : false }; neuZeichnen(); };
function maZeitenAnzahl(id) { return alle('auftraege').reduce(function (t, a) { return t + a.zeiten.filter(function (z) { return z.mitarbeiterId === id; }).length; }, 0); }
AKT.maWeg = function (b) {
  const m = finde('mitarbeiter', b.dataset.id); const n = maZeitenAnzahl(m.id);
  if (n) return toast(m.name + ' hat ' + n + ' Zeiteinträge und kann nur auf „inaktiv“ gesetzt werden (Häkchen „Aktiv“ weg).', 'fehler');
  if (!confirm(m.name + ' löschen? (' + PAPIERKORB_TAGE + ' Tage im Papierkorb wiederherstellbar)')) return; inPapierkorb(m); speichern(); neuZeichnen();
};
// Export (1.4.0): Kürzel des Benutzers im Dateinamen; ohne Namen wird beim ersten Export einmal gefragt
AKT.datenExport = function () {
  if (benutzer() || ES.exportOhneName) return datenExportAusfuehren();
  dialog('<h3>Wer exportiert?</h3><p class="hinweis">' + NAME_ZWECK + ' Im Dateinamen steht nur dein Kürzel. Die Frage kommt nur einmal; den Namen kannst du jederzeit oben rechts ändern.</p>' + namensWahlHtml(true, false) +
    '<div class="leiste"><button class="btn primaer" value="ok">Mit Namen exportieren</button><button class="btn" value="ohne">Ohne Namen exportieren</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', (function () {
    const f = function (dlg, wert) {
      if (wert === 'ohne' || !namensWahlLesen()) { ES.exportOhneName = true; esSpeichern(); }
      else { const nb = benutzerSetzen(namensWahlLesen()); if (nb && !nb.hinweisVerstanden && ES.verstandenOhneName) { nb.hinweisVerstanden = ES.verstandenOhneName; esSpeichern(); } }
      return datenExportAusfuehren();
    };
    f.werte = ['ohne']; return f;
  })());
};
async function datenExportAusfuehren() {
  const kz = exportKuerzel(); const name = 'mxcheck-export_' + zeitstempel() + (kz ? '_' + kz : '') + '.json';
  const vorher = D.meta.letzterExport; D.meta.letzterExport = new Date().toISOString();
  const blob = new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' });
  if (window.showSaveFilePicker) {
    try { const hd = await window.showSaveFilePicker({ id: 'mxcheck-export', suggestedName: name, types: JSON_TYP }); const w = await hd.createWritable(); await w.write(blob); await w.close(); toast('Exportiert: ' + hd.name, 'ok'); }
    catch (e) {
      if (e.name === 'AbortError') { D.meta.letzterExport = vorher; return; }
      if (e.name !== 'SecurityError') { D.meta.letzterExport = vorher; throw e; }
      download(blob, name); toast('Exportiert: ' + name + ' (Downloads)', 'ok'); // Dateiauswahl nach dem Namensfenster nicht erlaubt
    }
  } else { download(blob, name); toast('Exportiert: ' + name + ' (Downloads)', 'ok'); }
  speichern(); exportBandZeigen(); neuZeichnen();
}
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

// ---------- Papierkorb: wiederherstellen (1.4.0) ----------
// Gibt es inzwischen einen gleichnamigen Kunden bzw. eine Zentrale mit gleichem Technischen Platz, wird gefragt:
// „Zusammenführen“ (Empfehlung: Stammdaten des neuen Eintrags gewinnen, Leeres wird ergänzt, Aufträge/Prüfungen/Haken
// kommen dazu) oder „Als Kopie“ (Name mit „(wiederhergestellt)“). Wird nur ein Teil wiederhergestellt (z. B. ein Auftrag),
// kommen fehlender Kunde und fehlende Zentrale mit.
function pkNorm(t) { return String(t || '').trim().toLowerCase().replace(/\s+/g, ' '); }
function pkZurueck(rec) { rec.geloescht = false; delete rec.geloeschtAm; delete rec.geloeschtMit; rec.geaendert = Date.now(); }
function felderErgaenzen(ziel, quelle, felder) { felder.forEach(function (f) { if ((ziel[f] == null || ziel[f] === '') && quelle[f] != null && quelle[f] !== '') ziel[f] = quelle[f]; }); }
function zentraleZusammen(alt, neu) {
  D.auftraege.forEach(function (a) { if (a.zentraleId === alt.id) { a.zentraleId = neu.id; a.geaendert = Date.now(); } });
  Object.keys(alt.pruefjahre || {}).forEach(function (j) {
    const qa = alt.pruefjahre[j]; if (!neu.pruefjahre[j]) { neu.pruefjahre[j] = JSON.parse(JSON.stringify(qa)); return; }
    const qn = pruefjahr(neu, j);
    Object.keys(qa.haken || {}).forEach(function (r) { const hn = qn.haken[r] = qn.haken[r] || {}; Object.keys(qa.haken[r]).forEach(function (q) { if (hn[q] == null) hn[q] = qa.haken[r][q]; }); });
    Object.keys(qa.quartale || {}).forEach(function (q) { qn.quartale[q] = qn.quartale[q] || {}; felderErgaenzen(qn.quartale[q], qa.quartale[q], Object.keys(qa.quartale[q])); });
    felderErgaenzen(qn.bem, qa.bem || {}, Object.keys(qa.bem || {}));
    if (qa.nmGrund) { qn.nmGrund = qn.nmGrund || {}; felderErgaenzen(qn.nmGrund, qa.nmGrund, Object.keys(qa.nmGrund)); }
  });
  if (!neu.melder.length && (alt.melder || []).length) ['melder', 'report', 'gwAnzahl', 'gwListe', 'reportName', 'reportDatum'].forEach(function (f) { if (alt[f] != null) neu[f] = alt[f]; });
  felderErgaenzen(neu, alt, ['name', 'zentrale', 'installationsort', 'objekt', 'notiz', 'hinweise']);
  alt.zusammengefuehrtMit = neu.id; alt.geaendert = Date.now(); neu.geaendert = Date.now();
}
function pruefungZusammen(alt, neu) {
  D.auftraege.forEach(function (a) { if (a.pruefungId === alt.id) { a.pruefungId = neu.id; a.geaendert = Date.now(); } });
  neu.mitarbeiter = (neu.mitarbeiter || []).concat((alt.mitarbeiter || []).filter(function (m) { return (neu.mitarbeiter || []).indexOf(m) < 0; }));
  felderErgaenzen(neu, alt, ['beginn', 'ende', 'notiz']);
  alt.zusammengefuehrtMit = neu.id; alt.geaendert = Date.now(); neu.geaendert = Date.now();
}
function zentraleAlsKopie(z) { pkZurueck(z); if (z.tp) z.notiz = [z.notiz, 'TP vorher: ' + z.tp].filter(Boolean).join(' · '); z.tp = ''; z.name = (z.name || zKuerzel(z)) + ' (wiederhergestellt)'; }
function tpDoppelt(z) { return z.tp ? alle('anlagen').find(function (x) { return x.id !== z.id && tpNorm(x.tp) === tpNorm(z.tp); }) : null; }
function prDoppelt(p, kid) { return alle('pruefungen').find(function (x) { return x.id !== p.id && x.kundeId === kid && x.jahr === p.jahr && x.quartal === p.quartal && x.art === p.art; }); }
// eine Zentrale/Prüfung in Kunde kid zurückholen; zusammen = mit vorhandenem Gleichen zusammenführen
function zentraleZurueck(z, kid, zusammen) { z.kundeId = kid; const dop = tpDoppelt(z); if (!dop) { pkZurueck(z); return z; } if (zusammen) { zentraleZusammen(z, dop); return dop; } zentraleAlsKopie(z); return z; }
function pruefungZurueck(p, kid, zusammen) { p.kundeId = kid; const dop = prDoppelt(p, kid); if (dop && zusammen) { pruefungZusammen(p, dop); return dop; } pkZurueck(p); return p; }
function wiederherstellen(k, r, zusammen) {
  if (k === 'mitarbeiter') { pkZurueck(r); return; }
  const kid = k === 'kunden' ? r.id : r.kundeId; const kunde = finde('kunden', kid);
  let ziel = kid;
  if (kunde && kunde.geloescht) {
    const dop = alle('kunden').find(function (x) { return x.id !== kunde.id && pkNorm(x.name) === pkNorm(kunde.name); });
    if (dop && zusammen) {
      ziel = dop.id; felderErgaenzen(dop, kunde, ['strasse', 'plz', 'ort', 'notiz', 'hinweise']);
      (kunde.kontakte || []).forEach(function (c) { if (!(dop.kontakte || []).some(function (x) { return pkNorm(x.name) === pkNorm(c.name) && pkNorm(x.telefon) === pkNorm(c.telefon); })) (dop.kontakte = dop.kontakte || []).push(c); });
      kunde.zusammengefuehrtMit = dop.id; kunde.geaendert = Date.now(); dop.geaendert = Date.now();
    } else { pkZurueck(kunde); if (dop) kunde.name += ' (wiederhergestellt)'; }
  }
  if (k === 'kunden') { // alles, was mit dem Kunden gelöscht wurde
    const zMap = {}, pMap = {};
    D.anlagen.filter(function (z) { return z.geloescht && z.geloeschtMit === r.id && !z.entfernt; }).forEach(function (z) { zMap[z.id] = zentraleZurueck(z, ziel, zusammen).id; });
    D.pruefungen.filter(function (p) { return p.geloescht && p.geloeschtMit === r.id && !p.entfernt; }).forEach(function (p) { pMap[p.id] = pruefungZurueck(p, ziel, zusammen).id; });
    D.auftraege.filter(function (a) { return a.geloescht && a.geloeschtMit === r.id && !a.entfernt; }).forEach(function (a) { pkZurueck(a); a.kundeId = ziel; if (zMap[a.zentraleId]) a.zentraleId = zMap[a.zentraleId]; if (pMap[a.pruefungId]) a.pruefungId = pMap[a.pruefungId]; });
  } else if (k === 'anlagen') { zentraleZurueck(r, ziel, zusammen); D.auftraege.forEach(function (a) { if (a.zentraleId === r.id && a.kundeId !== ziel && !a.geloescht) a.kundeId = ziel; }); }
  else if (k === 'pruefungen') pruefungZurueck(r, ziel, zusammen);
  else if (k === 'auftraege') {
    pkZurueck(r); r.kundeId = ziel;
    const z = r.zentraleId && finde('anlagen', r.zentraleId); if (z && z.geloescht && !z.entfernt) r.zentraleId = zentraleZurueck(z, ziel, zusammen).id; // fehlende Zentrale mitholen
  }
}
// gibt es beim Zurückholen etwas Gleiches? (Text für die Rückfrage, sonst leer)
function pkKonflikte(k, r) {
  const t = []; if (k === 'mitarbeiter') return t;
  const kunde = finde('kunden', k === 'kunden' ? r.id : r.kundeId);
  if (kunde && kunde.geloescht && alle('kunden').some(function (x) { return pkNorm(x.name) === pkNorm(kunde.name); })) t.push('Es gibt schon wieder einen Kunden „' + kunde.name + '“.');
  const zs = k === 'kunden' ? D.anlagen.filter(function (z) { return z.geloescht && z.geloeschtMit === r.id && !z.entfernt; }) : k === 'anlagen' ? [r] : k === 'auftraege' && r.zentraleId ? [finde('anlagen', r.zentraleId)].filter(function (z) { return z && z.geloescht && !z.entfernt; }) : [];
  zs.forEach(function (z) { const d = tpDoppelt(z); if (d) t.push('Den Technischen Platz ' + z.tp + ' hat schon wieder eine Zentrale (' + kundeName(d.kundeId) + ', ' + zKurztitel(d) + ').'); });
  return t;
}
AKT.wiederherstellen = function (b) {
  const k = b.dataset.k, r = finde(k, b.dataset.id); if (!r || !r.geloescht) return;
  const fertig = function () { speichern(); neuZeichnen(); toast(pkTitel(k, r) + ' wiederhergestellt.', 'ok'); };
  if (k === 'mitarbeiter') { if (alle('mitarbeiter').some(function (m) { return maSchluessel(m.name) === maSchluessel(r.name); })) return toast('Es gibt schon einen Mitarbeiter „' + r.name + '“.', 'fehler'); wiederherstellen(k, r); return fertig(); }
  const konf = pkKonflikte(k, r);
  if (!konf.length) { wiederherstellen(k, r, true); return fertig(); }
  const onOk = function (dlg, wert) { wiederherstellen(k, r, wert === 'ok'); fertig(); };
  onOk.werte = ['kopie'];
  dialog('<h3>' + h(pkTitel(k, r)) + ' wiederherstellen</h3>' + konf.map(function (x) { return '<p class="warn">' + h(x) + '</p>'; }).join('') +
    '<p><b>Zusammenführen</b> (empfohlen): Der vorhandene Eintrag bleibt mit seinen Stammdaten, leere Felder werden ergänzt, Prüfungen, Aufträge und Haken des gelöschten kommen dazu.<br><b>Als Kopie</b>: Der gelöschte Eintrag kommt zusätzlich zurück, Name mit „(wiederhergestellt)“' + (k !== 'pruefungen' ? ', eine doppelte Zentrale ohne Technischen Platz (steht dann in der Notiz)' : '') + '.</p>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Zusammenführen</button><button class="btn" value="kopie">Als Kopie</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', onOk);
};

// ---------- Ereignisse ----------
document.addEventListener('click', function (e) {
  const go = e.target.closest('[data-go]'); if (go && !e.target.closest('input,button,select,a')) { location.hash = go.dataset.go; return; }
  const b = e.target.closest('[data-a]'); if (!b || !D) return;
  const f = AKT[b.dataset.a]; if (f) { e.preventDefault(); Promise.resolve(f(b, e)).catch(function (err) { console.error(err); toast('Fehler: ' + err.message, 'fehler'); }); }
});
document.addEventListener('toggle', function (e) { if (!e.target.matches) return; if (e.target.matches('details[data-gw]')) ui.gwOffen = e.target.open; if (e.target.matches('details[data-stamm]')) ui.stammOffen = e.target.open; if (e.target.matches('details[data-prplan]')) ui.prPlanOffen = e.target.open; if (e.target.matches('details[data-augrp]')) { const t = e.target; if (t.open === (t.dataset.std === '1')) delete ui.auOffen[t.dataset.augrp]; else ui.auOffen[t.dataset.augrp] = t.open; } }, true);
let filterTimer = null;
document.addEventListener('input', function (e) {
  const el = e.target;
  if (el.dataset.filter != null) { ui.filter[el.dataset.filter] = el.value; clearTimeout(filterTimer); filterTimer = setTimeout(function () { neuZeichnen(); const n = $('[data-filter="' + el.dataset.filter + '"]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); }
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && e.target.matches && e.target.matches('.suche[data-filter="kunden"]')) { const k = $('.kundenkarte'); if (k) location.hash = k.getAttribute('href'); }
  if (e.key === 'Enter' && e.target.matches && e.target.matches('.maneu input') && D) { e.preventDefault(); AKT.maAnlegen(); }
});
function setzePfad(obj, pfad, wert) { const p = pfad.split('.'); let o = obj; for (let i = 0; i < p.length - 1; i++) o = o[p[i]] = o[p[i]] || {}; o[p[p.length - 1]] = wert; }
document.addEventListener('change', async function (e) {
  const el = e.target; if (!D) return;
  if (el.closest('dialog')) return;
  const val = el.type === 'checkbox' ? el.checked : el.value;
  try {
    if (el.dataset.kontakt) { const t = el.dataset.kontakt.split(':'); const k = finde('kunden', t[0]); const c = k.kontakte[+t[1]]; if (c) { c[t[2]] = val; touch(k); } return; }
    if (el.dataset.stdma) { const id = el.dataset.stdma; const pp = finde('pruefungen', id); const aa = !pp && finde('auftraege', id); if (val) { if (pp) { pp.mitarbeiter = pp.mitarbeiter || []; if (pp.mitarbeiter.indexOf(val) < 0) pp.mitarbeiter.push(val); touch(pp); } else if (aa && aa.mitarbeiter.indexOf(val) < 0) { aa.mitarbeiter.push(val); touch(aa); } } location.hash = '#/stunden/' + id + '/' + val; return; }
    if (el.classList.contains('sv')) { const tr = el.closest('tr[data-auf]'); return stdZelleSpeichern(tr, el.dataset.d, el.closest('table').dataset.ma); }
    if (el.dataset.filterchk === 'stdWE') { ui.stdWE = el.checked; return neuZeichnen(); }
    if (el.dataset.filterchk === 'fbErledigte') { ui.fbErledigte = el.checked; return neuZeichnen(); }
    if (el.dataset.filterchk) { ui.filter[el.dataset.filterchk] = el.checked; return neuZeichnen(); }
    if (el.dataset.mazu) { const a = finde('auftraege', el.dataset.mazu); if (val && a.mitarbeiter.indexOf(val) < 0) { a.mitarbeiter.push(val); touch(a); const pp = a.pruefungId && finde('pruefungen', a.pruefungId); if (pp) { pp.mitarbeiter = pp.mitarbeiter || []; if (pp.mitarbeiter.indexOf(val) < 0) { pp.mitarbeiter.push(val); touch(pp); } } } return neuZeichnen(); }
    if (el.dataset.prma) { const pp = finde('pruefungen', el.dataset.prma); pp.mitarbeiter = pp.mitarbeiter || []; if (val && pp.mitarbeiter.indexOf(val) < 0) { pp.mitarbeiter.push(val); delete pp.teamVorschlag; touch(pp); } return neuZeichnen(); }
    if (el.dataset.tp) {
      const z = finde('anlagen', el.dataset.tp); const tp = tpNorm(val);
      const dop = tpVergeben(tp, z.id); if (dop) { toast('Technischer Platz ' + tp + ' gibt es schon (' + kundeName(dop.kundeId) + ').', 'fehler'); el.value = z.tp; return; }
      if (tp && !TP_RE.test(tp)) toast('Hinweis: Format sollte 6-012345-678-90 oder 6-012345-678-90-001 sein.');
      z.tp = tp; touch(z); return neuZeichnen();
    }
    if (el.dataset.b) {
      const p = el.dataset.b.split(':'); const typ = p[0];
      const coll = { kunde: 'kunden', anlage: 'anlagen', auftrag: 'auftraege', pruefung: 'pruefungen', ma: 'mitarbeiter', feedback: 'feedback' }[typ];
      const rec = coll && finde(coll, p[1]); if (!rec) return;
      setzePfad(rec, p[2], val);
      if (typ === 'anlage' && /^(rolleArt|rolleNr|kuerzel)$/.test(p[2])) { rolleSetzen(rec, rec.rolleArt, rec.rolleNr, rec.kuerzel); touch(rec); return neuZeichnen(); }
      if (typ === 'ma') { if (/^(vorname|nachname|kuerzel)$/.test(p[2])) { rec[p[2]] = String(val).trim(); el.value = rec[p[2]]; rec.name = maNameAus(rec); } touch(rec); kopfBenutzer(); maKzMarkieren(); return; }
      touch(rec);
      if (typ === 'kunde' && p[2] === 'name') kundeImKopf(['kunde', rec.id]);
      if (typ === 'auftrag' || typ === 'pruefung') return neuZeichnen();
      return;
    }
    if (el.dataset.m) { const p = el.dataset.m.split(':'); const z = finde('anlagen', p[0]); const r = z.melder.find(function (x) { return x.id === p[1]; }); if (r) { r[p[2]] = val; touch(z); if (p[2] === 'einbau') { const td = el.closest('td').nextElementSibling; if (td && td.classList.contains('tausch')) td.outerHTML = tauschZelle(r); const ti = $('.tauschinfo'); if (ti) ti.outerHTML = tauschHinweis(z.melder); } } return; }
    if (el.dataset.gw) { const p = el.dataset.gw.split(':'); const z = finde('anlagen', p[0]); z.gwAnzahl[p[1]] = Math.max(0, Math.min(99, parseInt(val, 10) || 0)); if (z.report) melderNeuAufbauen(z); touch(z); return neuZeichnen(); }
    if (el.dataset.q) { const p = el.dataset.q.split(':'); const z = finde('anlagen', p[0]); const pj = pruefjahr(z, p[1]); pj.quartale[p[2]] = pj.quartale[p[2]] || {}; pj.quartale[p[2]][p[3]] = val; touch(z); return; }
    if (el.dataset.bem) { const p = el.dataset.bem.split(':'); const z = finde('anlagen', p[0]); const pj = pruefjahr(z, p[1]); if (val) pj.bem[p[2]] = val; else delete pj.bem[p[2]]; touch(z); return; }
    if (el.dataset.import != null) {
      const file = el.files[0]; el.value = ''; if (!file) return; const z = finde('anlagen', el.dataset.import);
      const res = await reportLesen(file);
      if (z.melder.length && !confirm('Die Zentrale hat bereits ' + z.melder.length + ' Zeilen. Mit dem neuen Report abgleichen?\n\nEinbau, Ebene und Bemerkungen bleiben für gleiche Melder erhalten.')) return;
      reportAnwenden(z, res, file); return neuZeichnen();
    }
    if (el.dataset.updatezip != null) { const file = el.files[0]; el.value = ''; if (file) await updateEinspielen(file); return; }
    if (el.dataset.datenimport != null) {
      const file = el.files[0]; el.value = ''; if (!file) return;
      const fremd = JSON.parse(await file.text());
      // 1.3.2: vor dem Zusammenführen den bisherigen Stand sichern (daten/sicherungen, …_vor-import_…)
      const sich = await sicherungAnlegen(JSON.stringify(D), 'vor-import');
      const st = zusammenfuehren(fremd); speichern(); neuZeichnen(); toast('Import: ' + st.neu + ' neu, ' + st.aktualisiert + ' aktualisiert' + (st.maZusammen ? ', ' + st.maZusammen + ' doppelte Mitarbeiter zusammengeführt' : '') + (sich ? '. Stand vorher gesichert: daten/sicherungen/' + sich : ''), 'ok');
    }
  } catch (err) { console.error(err); toast('Fehler: ' + err.message, 'fehler'); }
});

window.MXApp = { get daten() { return D; }, zusammenfuehren: zusammenfuehren, normalisieren: normalisieren, _test: { updateEinspielen: updateEinspielen, updatePruefen: updatePruefen, ordnerOeffnen: ordnerOeffnen, datendateiImOrdner: datendateiImOrdner, ordnerSetzen: function (hd) { ordnerHandle = hd; }, taeglicheSicherung: taeglicheSicherung, sicherungAnlegen: sicherungAnlegen, sicherungenEinsortieren: sicherungenEinsortieren, sicherungenAlle: sicherungenAlle, sichStoerung: function (x) { SICH_TEST.stoerung = x; }, sichStatus: SICH_STATUS, sich2Setzen: function (hd) { sich2Handle = hd; sich2Geladen = true; }, sich2Nachziehen: sich2Nachziehen, dateiStoerung: function (x) { SICH_TEST.dateiStoerung = x; }, idbStoerung: function (x) { SICH_TEST.idbStoerung = x; }, browserKopieLesen: browserKopieLesen, kvGet: kvGet, fbEml: fbEml, exportBandZeigen: exportBandZeigen, dateiLaden: dateiLaden, wasIstNeu: wasIstNeu, versionVergleich: versionVergleich, stdBerechnen: stdBerechnen, tpTeile: tpTeile, prueflistenDaten: prueflistenDaten, filterPasst: filterPasst } };
document.addEventListener('DOMContentLoaded', startDialog);
