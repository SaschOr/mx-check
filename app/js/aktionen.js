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
  const kid = b.dataset.id, j = +b.dataset.j, q = +b.dataset.q;
  const andere = alle('pruefungen').filter(function (p) { return p.kundeId === kid && p.jahr === j; });
  const warnung = function (art) {
    const n = andere.filter(function (p) { return p.art === art; }).length;
    return art === 'Wartung' && n ? 'Für ' + j + ' gibt es schon eine Wartung.' : art === 'Inspektion' && n >= 3 ? 'Für ' + j + ' gibt es schon 3 Inspektionen.' : '';
  };
  // 1.6.0: kurzes Fenster statt Sofort-Anlage (ein Fehlklick legt nichts mehr an, der Zeitraum steht gleich mit drin)
  dialog('<h3>Neue Prüfung, ' + q + '. Quartal ' + j + '</h3><p class="hinweis">' + h(kundeName(kid)) + '</p>' + feld('Art', sel('', b.dataset.art, ['Inspektion', 'Wartung'], null, 'id="dPArt"')) +
    '<div class="hinweisbox pruefen" id="dPWarn"><b>Bitte prüfen:</b> <span></span></div>' +
    '<div class="raster2">' + feld('Beginn (optional)', '<input type="date" id="dPBeginn">') + feld('Ende (optional)', '<input type="date" id="dPEnde">') + '</div>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Anlegen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', function () {
    const beginn = $('#dPBeginn').value, ende = $('#dPEnde').value;
    const p = { id: uid(), kundeId: kid, jahr: j, quartal: q, art: $('#dPArt').value, status: 'offen', beginn: beginn, ende: ende && beginn && ende < beginn ? beginn : ende, notiz: '', mitarbeiter: [], geaendert: Date.now() };
    // 1.4.0 Stamm-Team: Team der letzten Prüfung desselben Kunden als Vorschlag (ohne Inaktive, Zeiten werden nicht übernommen)
    const vor = pruefungenVon(kid).filter(function (x) { return prNr(x) <= prNr(p) && (x.mitarbeiter || []).length; })[0];
    if (vor) { p.mitarbeiter = vor.mitarbeiter.filter(function (m) { const x = finde('mitarbeiter', m); return x && !x.geloescht && x.aktiv !== false; }); if (p.mitarbeiter.length) p.teamVorschlag = vor.id; }
    D.pruefungen.push(p); speichern(); location.hash = '#/pruefung/' + p.id;
  });
  const zeigen = function () { const w = warnung($('#dPArt').value); $('#dPWarn').hidden = !w; $('#dPWarn span').textContent = w + ' Trotzdem noch eine anlegen?'; };
  $('#dPArt').onchange = zeigen; $('#dPBeginn').onchange = function () { $('#dPEnde').min = this.value; }; zeigen();
};
AKT.teamPasst = function (b) { const p = finde('pruefungen', b.dataset.id); delete p.teamVorschlag; touch(p); neuZeichnen(); };
AKT.teamLeeren = function (b) { const p = finde('pruefungen', b.dataset.id); p.mitarbeiter = []; delete p.teamVorschlag; touch(p); neuZeichnen(); };
AKT.pruefungLoeschen = function (b) {
  const p = finde('pruefungen', b.dataset.id); const ag = auftraegeDerPruefung(p); const au = ag.haupt.concat(ag.zusatz);
  loeschDialog(pruefungTitel(p) + ' löschen?', ['die Prüfung mit Team, Zeitraum und Notiz'].concat(au.length ? ['<i>Bleibt erhalten:</i> ' + mehrzahl(au.length, 'zugeordneter Auftrag', 'zugeordnete Aufträge') + ' (' + stdKurz(au.reduce(function (t, a) { return t + ist(a); }, 0)) + ') – steht danach unter „Ohne Prüfung“'] : []).concat(['<i>Bleibt erhalten:</i> die Haken in den Prüflisten']), '', function () {
    inPapierkorb(p); speichern(); location.hash = '#/kunde/' + p.kundeId;
  });
};
// ---------- 1.5.0: Prüfung abschließen (Stand einfrieren) / wieder öffnen ----------
function standUmfang(zs) { const m = zs.reduce(function (t, z) { return t + z.melder.length; }, 0); return mehrzahl(zs.length, 'Zentrale', 'Zentralen') + ' mit ' + mehrzahl(m, 'Zeile', 'Zeilen'); }
AKT.pruefungAbschliessen = function (b) {
  const p = finde('pruefungen', b.dataset.id); if (!p || eingefroren(p)) return;
  const zs = pruefungZentralen(p); const st = pruefungStand(p);
  dialog('<h3>' + h(pruefungTitel(p)) + ' abschließen?</h3>' +
    '<p>Der heutige Stand wird eingefroren: ' + (p.stand ? 'der schon eingefrorene Melderstand vom ' + h(standDatum(p)) + ' mit den korrigierten Haken' : 'Melderliste, Haken und Kopf der Prüflisten') + ' (' + h(standUmfang(zs)) + ', ' + h(st.text) + ').</p>' +
    '<p>Danach ändert sich die Prüfung und ihr Export nicht mehr, auch wenn die Zentralen später geändert oder neu aus einem Report eingelesen werden. Ansehen und Exportieren geht weiter; ändern lässt sie sich über „Wieder öffnen“.</p>' +
    '<p class="hinweis">Zeiten und Aufträge sind davon nicht betroffen.</p>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Abschließen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', function () {
    if (p.stand) { p.stand.am = new Date().toISOString(); delete p.stand.wiederGeoeffnet; delete p.stand.migriert; } else p.stand = standErzeugen(D, p);
    p.status = 'abgeschlossen'; touch(p); toast(pruefungTitel(p) + ' abgeschlossen – Stand eingefroren.', 'ok'); neuZeichnen();
  });
};
AKT.pruefungWiederOeffnen = function (b) {
  const p = finde('pruefungen', b.dataset.id); if (!eingefroren(p)) return;
  dialog('<h3>' + h(pruefungTitel(p)) + ' wieder öffnen?</h3>' +
    '<label class="chk blockchk"><input type="radio" name="wo" value="haken" checked> <b>Nur Haken und Kopf korrigieren</b> (empfohlen)<br><small class="hinweis">Der eingefrorene Melderstand vom ' + h(standDatum(p)) + ' bleibt. Beim nächsten „Abschließen“ wird er mit den Korrekturen neu eingefroren.</small></label>' +
    '<label class="chk blockchk dezentwahl"><input type="radio" name="wo" value="aufbau"> Aktuellen Aufbau der Zentralen übernehmen<br><small class="hinweis">Nur nötig, wenn der Stand beim Abschließen falsch war. Die Haken bleiben je Melder erhalten; vorher kommt eine Rückfrage mit den Unterschieden.</small></label>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Wieder öffnen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', function (dlg) {
    const wahl = (dlg.querySelector('input[name="wo"]:checked') || {}).value;
    p.status = 'offen'; p.stand.wiederGeoeffnet = new Date().toISOString(); touch(p);
    if (wahl === 'aufbau') { neuZeichnen(); setTimeout(function () { standAktualisierenDialog(p); }, 0); return; }
    toast(pruefungTitel(p) + ' wieder geöffnet – Haken und Kopf sind änderbar.', 'ok'); neuZeichnen();
  });
};
AKT.standAktualisieren = function (b) { const p = finde('pruefungen', b.dataset.id); if (p && p.stand && !eingefroren(p)) standAktualisierenDialog(p); };
function standAktualisierenDialog(p) {
  const v = standVergleich(p);
  const zeilen = v.zeilen.map(function (x) { return '<li>' + h(zKurztitel(x.z)) + ': ' + (x.dazu ? '+' + x.dazu + ' neu' : '') + (x.dazu && x.weg ? ', ' : '') + (x.weg ? '−' + x.weg + ' entfallen' : '') + '</li>'; })
    .concat(v.zDazu.map(function (z) { return '<li>' + h(zKurztitel(z)) + ': Zentrale kommt dazu (' + mehrzahl(z.melder.length, 'Zeile', 'Zeilen') + ')</li>'; }))
    .concat(v.zWeg.map(function (z) { return '<li>' + h(zKurztitel(z)) + ': Zentrale fällt weg (gibt es nicht mehr)</li>'; }));
  dialog('<h3>Aktuellen Aufbau übernehmen?</h3>' +
    (zeilen.length ? '<p>Die ' + h(pruefungTitel(p)) + ' bekommt den heutigen Aufbau der Zentralen: <b>' + mehrzahl(v.dazu, 'Zeile kommt', 'Zeilen kommen') + ' dazu, ' + mehrzahl(v.weg, 'Zeile fällt', 'Zeilen fallen') + ' weg.</b></p><ul>' + zeilen.join('') + '</ul>' : '<p>Der heutige Aufbau der Zentralen ist gleich wie im eingefrorenen Stand. Es ändert sich nichts an der Melderliste.</p>') +
    '<p>Haken, n.m.-Gründe, Bemerkungen und Kopf bleiben je Melder erhalten. Haken entfallener Melder erscheinen nicht mehr in der Liste.</p>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Übernehmen</button><button class="btn dezent" value="abbr">Abbrechen (eingefrorenen Stand behalten)</button></div>', function () {
    const jahr = String(p.jahr); const t = Date.now();
    p.stand.zentralen.forEach(function (e) {
      const z = finde('anlagen', e.id); if (!z || z.geloescht) return; const pj = pruefjahr(z, jahr); const sj = e.pj || {};
      // Einträge des Stands, die in der Zentrale fehlen oder abweichen (z. B. durch einen Import), in die Zentrale übernehmen
      Object.keys(sj.haken || {}).forEach(function (r) { Object.keys(sj.haken[r] || {}).forEach(function (q) { const v = sj.haken[r][q]; if (v && (pj.haken[r] || {})[q] !== v) { (pj.haken[r] = pj.haken[r] || {})[q] = v; const g = (sj.nmGrund || {})[r + '_' + q]; if (v === 'nm' && g) { pj.nmGrund = pj.nmGrund || {}; pj.nmGrund[r + '_' + q] = g; } stempeln(pj, 'h|' + r + '|' + q, t); } }); });
      Object.keys(sj.bem || {}).forEach(function (r) { if (sj.bem[r] && pj.bem[r] == null) { pj.bem[r] = sj.bem[r]; stempeln(pj, 'b|' + r, t); } });
      Object.keys(sj.quartale || {}).forEach(function (q) { pj.quartale[q] = pj.quartale[q] || {}; Object.keys(sj.quartale[q] || {}).forEach(function (f) { const w = sj.quartale[q][f]; if (w && !pj.quartale[q][f]) { pj.quartale[q][f] = w; stempeln(pj, 'k|' + q + '|' + f, t); } }); });
      z.geaendert = t;
    });
    delete p.stand; touch(p); toast('Aktueller Aufbau übernommen. Beim nächsten „Abschließen“ wird neu eingefroren.', 'ok'); neuZeichnen();
  });
}
// Nach dem Import: Liste der Haken, die auf beiden Seiten verschieden waren (abschaltbar unter Einstellungen → Benutzer)
const HAKEN_TEXT = function (v) { return v === true ? 'x' : v === 'nm' ? 'n.m.' : 'leer'; };
function abweichungenDialog(liste) {
  const zeilen = liste.slice().sort(function (a, b) { return String(kundeName(a.kundeId)).localeCompare(String(kundeName(b.kundeId)), 'de') || String(a.zentraleId).localeCompare(String(b.zentraleId)) || String(a.jahr).localeCompare(String(b.jahr)) || a.quartal - b.quartal; }).map(function (x) {
    const z = finde('anlagen', x.zentraleId) || {}; const r = (z.melder || []).find(function (m) { return m.id === x.melderId; }) || {};
    const wer = r.gruppe !== undefined && r.gruppe !== '' ? 'Gr. ' + r.gruppe + (r.melder !== '' && r.melder != null ? ' / M ' + r.melder : '') : r.stgrp ? 'Stgrp ' + r.stgrp : r.relais ? 'Relais ' + r.relais : x.melderId;
    return '<tr><td>' + h(kundeName(x.kundeId)) + '<br><small>' + h(z.id ? zKurztitel(z) : '') + '</small></td><td>' + h(x.jahr) + ' Q' + x.quartal + '</td><td>' + h(wer) + (r.ort ? '<br><small>' + h(r.ort) + '</small>' : '') + '</td><td class="r">' + HAKEN_TEXT(x.hier) + '</td><td class="r">' + HAKEN_TEXT(x.import) + '</td><td class="r"><b>' + HAKEN_TEXT(x.gilt) + '</b></td></tr>';
  });
  dialog('<h3>Abweichende Haken beim Import (' + liste.length + ')</h3>' +
    '<p>Diese Einträge waren hier und in der importierten Datei verschieden. Es gilt jeweils der neuere Eintrag. Alle übrigen Haken beider Seiten bleiben erhalten.</p>' +
    '<div class="tabwrap abwwrap"><table class="liste kompakt"><thead><tr><th>Kunde / Zentrale</th><th>Prüfliste</th><th>Melder</th><th class="r">hier</th><th class="r">Import</th><th class="r">gilt jetzt</th></tr></thead><tbody>' + zeilen.join('') + '</tbody></table></div>' +
    '<label class="chk"><input type="checkbox" id="abwAus"> Diese Liste nach einem Import nicht mehr zeigen (wieder einschaltbar unter Einstellungen → Benutzer)</label>' +
    '<div class="leiste"><button class="btn primaer" value="ok">OK</button></div>', function () { if ($('#abwAus') && $('#abwAus').checked) einstSetzen('importAbweichungen', false); });
}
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
  const jahr = String(p.jahr), q = p.quartal;
  // 1.5.0: mit eigenem Stand nichts vorbelegen (abgeschlossen = schreibgeschützt; wieder geöffnet = Kopf steht schon im Stand)
  if (p.stand || !z) { location.hash = '#/pruefliste/' + b.dataset.z + '/' + jahr + '/' + p.id; return; }
  const vorher = JSON.stringify(z.pruefjahre[jahr]);
  kopfVorbelegen(D, p, z, pruefjahr(z, jahr));
  ui.quartal[z.id] = q;
  // 1.3.2: nur als geändert markieren, wenn der Kopf wirklich ergänzt wurde (sonst gewinnt beim Import ein bloßes Öffnen gegen echte Haken)
  if (JSON.stringify(z.pruefjahre[jahr]) !== vorher) touch(z);
  location.hash = '#/pruefliste/' + z.id + '/' + jahr + '/' + p.id;
};
AKT.quartal = function (b) { ui.quartal[b.dataset.id] = +b.dataset.q; neuZeichnen(); };
// 1.5.0: Ziel einer Änderung in der Prüfliste. Ist die Prüfliste aus einer Prüfung mit eigenem Stand geöffnet (wieder
// geöffnet), geht jede Änderung in den Stand UND in die Prüfliste der Zentrale (je Melder), sonst nur in die Zentrale.
// Jede Änderung bekommt einen Zeitstempel für den Abgleich beim Import (pj.stempel).
function plZiel(zid, jahr) {
  const live = finde('anlagen', zid);
  const m = location.hash.match(/^#\/pruefliste\/([^/]+)\/([^/]+)\/([^/?]+)/);
  const p = m && decodeURIComponent(m[1]) === zid ? finde('pruefungen', decodeURIComponent(m[3])) : null;
  const e = standEintrag(p, zid);
  if (e) { const vz = standZentrale(p, e); return { z: vz, live: live && !live.geloescht ? live : null, p: p, pjs: [pruefjahr(vz, jahr)].concat(live && !live.geloescht ? [pruefjahr(live, jahr)] : []), gesperrt: eingefroren(p) }; }
  const sp = live && standPruefungFuer(live, jahr, ui.quartal[zid] || aktQuartal());
  return { z: live, live: live, p: null, pjs: [pruefjahr(live, jahr)], gesperrt: !!sp, sp: sp };
}
function plGesperrt(ziel) {
  if (!ziel.gesperrt) return false;
  toast(ziel.sp ? 'Dieses Quartal gehört zur ' + pruefungTitel(ziel.sp) + ' mit eigenem Stand – bitte dort ändern.' : 'Die Prüfung ist abgeschlossen. Zum Ändern auf der Prüfungsseite „Wieder öffnen“ wählen.', 'hinweis'); return true;
}
function plFertig(ziel) { if (ziel.p) ziel.p.geaendert = Date.now(); if (ziel.live) touch(ziel.live); else speichern(); }
function hakenSetzen(ziel, rid, q, v, grund, t) {
  t = t || Date.now();
  ziel.pjs.forEach(function (pj) {
    const hk = pj.haken[rid] = pj.haken[rid] || {};
    if (v) hk[q] = v; else delete hk[q];
    if (v === 'nm' && grund) { pj.nmGrund = pj.nmGrund || {}; pj.nmGrund[rid + '_' + q] = grund; } else if (pj.nmGrund) delete pj.nmGrund[rid + '_' + q];
    stempeln(pj, 'h|' + rid + '|' + q, t);
  });
}
AKT.haken = function (b) {
  const ziel = plZiel(b.dataset.id, b.dataset.j); if (plGesperrt(ziel)) return;
  const rid = b.dataset.r, q = b.dataset.q; const an = (ziel.pjs[0].haken[rid] || {})[q];
  hakenSetzen(ziel, rid, q, an ? null : true); plFertig(ziel); neuZeichnen();
};
AKT.nichtMoeglich = function (b) {
  const ziel = plZiel(b.dataset.id, b.dataset.j); if (plGesperrt(ziel)) return; const z = ziel.z; const rid = b.dataset.r, q = b.dataset.q;
  const r = z.melder.find(function (x) { return x.id === rid; }) || {};
  const vorschl = ['nicht zugänglich', 'Raum verschlossen', 'Hubsteiger / Leiter nötig', 'Bereich in Betrieb', 'Melder demontiert', 'auf Betreiberwunsch nicht möglich'];
  dialog('<h3>Prüfen nicht möglich</h3><p class="hinweis">Gruppe ' + h(r.gruppe || r.stgrp || '') + ' / Melder ' + h(r.melder || '') + ' · ' + h(r.ort || '') + ' · ' + q + '. Quartal</p>' +
    feld('Begründung (optional)', '<input id="nmGrund" placeholder="z. B. nicht zugänglich">') +
    '<div class="leiste">' + vorschl.map(function (v) { return '<button type="button" class="btn klein dezent" onclick="document.getElementById(\'nmGrund\').value=this.textContent">' + h(v) + '</button>'; }).join('') + '</div>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Als „nicht möglich“ markieren</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', function () {
    hakenSetzen(ziel, rid, q, 'nm', $('#nmGrund').value.trim()); plFertig(ziel); neuZeichnen();
  });
};
AKT.alleHaken = function (b) {
  const ziel = plZiel(b.dataset.id, b.dataset.j); if (plGesperrt(ziel)) return; const z = ziel.z; const pj = ziel.pjs[0]; const q = +b.dataset.q || ui.quartal[z.id] || aktQuartal();
  const f = (ui.filter['p' + z.id] || '').toLowerCase(); const an = b.dataset.v === '1'; const t = Date.now();
  if (!an && !confirm('Haken in ' + q + 'Q für alle angezeigten Zeilen entfernen?')) return;
  z.melder.forEach(function (r) {
    if (!filterPasst(melderSuchfelder(r), f)) return; const v = (pj.haken[r.id] || {})[q];
    if (an && !v) hakenSetzen(ziel, r.id, q, true, '', t); else if (!an && v) hakenSetzen(ziel, r.id, q, null, '', t);
  });
  plFertig(ziel); neuZeichnen();
};
AKT.exportPLxlsx = async function (b) { const z = plZiel(b.dataset.id, b.dataset.j).z; const d = prueflistenDaten(z, b.dataset.j); download(await MXExport.prueflisteXlsx(d.info, d.quartale, d.zeilen), prueflistenName(z, b.dataset.j) + '.xlsx'); };
AKT.exportPLpdf = function (b) { const z = plZiel(b.dataset.id, b.dataset.j).z; const d = prueflistenDaten(z, b.dataset.j); download(MXExport.prueflistePdf(d.info, d.quartale, d.zeilen), prueflistenName(z, b.dataset.j) + '.pdf'); };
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
AKT.kontaktNeu = function (b) { const k = finde('kunden', b.dataset.id); k.kontakte = k.kontakte || []; k.kontakte.push({ id: uid(), name: '', funktion: '', telefon: '', email: '' }); berOffenSetzen('kunde:daten', true); touch(k); neuZeichnen(); const f = $$('[data-kontakt$=":name"]').pop(); if (f) f.focus(); };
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
  const ali = D.mitarbeiter.find(function (x) { return x.zusammengefuehrtMit && x.zusammenVonHand && maSchluessel(x.name) === maSchluessel(m.name); });
  if (ali) { const zz = finde('mitarbeiter', ali.zusammengefuehrtMit); return toast('„' + m.name + '“ wurde mit ' + (zz ? zz.name : 'einem anderen Mitarbeiter') + ' zusammengeführt und kann nicht neu angelegt werden.', 'fehler'); }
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
// ---------- Mitarbeiter zusammenführen (1.5.1) ----------
// Für Tippfehler-Doppelte (z. B. „M. Muster“ und „Max Muster“): Alles vom Doppelten geht auf den gewählten
// Mitarbeiter über (Zeiten, Teams der Prüfungen, Aufträge, Planung, Benutzer dieses Programmordners). Der Doppelte bleibt als
// Verweis (`zusammengefuehrtMit` + `zusammenVonHand`) in den Daten: ältere Exporte mit seiner ID oder seinem Namen landen
// beim Import automatisch beim richtigen Mitarbeiter (mitarbeiterEntdoppeln), ältere Versionen folgen dem Verweis über die ID.
function maUmfang(id) {
  const u = { zeiten: 0, auftraege: 0, pruefungen: 0, planung: 0, benutzer: 0 };
  alle('auftraege').forEach(function (a) { const n = a.zeiten.filter(function (z) { return z.mitarbeiterId === id; }).length; u.zeiten += n; if (n || a.mitarbeiter.indexOf(id) >= 0) u.auftraege++; });
  alle('pruefungen').forEach(function (p) { if ((p.mitarbeiter || []).indexOf(id) >= 0) u.pruefungen++; });
  alle('planung').forEach(function (p) { if (p.mitarbeiterId === id) u.planung++; });
  u.benutzer = ES.benutzer.filter(function (b) { return b.maId === id; }).length;
  return u;
}
function maUmfangText(u) {
  const t = [];
  const z = function (n, e, m) { if (n) t.push(n + ' ' + (n === 1 ? e : m)); };
  z(u.zeiten, 'Zeiteintrag', 'Zeiteinträge'); z(u.auftraege, 'Auftrag', 'Aufträge'); z(u.pruefungen, 'Prüfungs-Team', 'Prüfungs-Teams'); z(u.planung, 'Planungseintrag', 'Planungseinträge'); z(u.benutzer, 'Benutzer an diesem PC', 'Benutzer an diesem PC');
  return t.length ? t.join(', ') : 'keine Einträge';
}
// gleicher Auftrag + gleicher Tag bei beiden: wird nicht still addiert, sondern nachgefragt
function maKonflikte(wegId, zielId) {
  const k = [];
  alle('auftraege').forEach(function (a) {
    a.zeiten.forEach(function (zw) {
      if (zw.mitarbeiterId !== wegId) return;
      const zz = a.zeiten.find(function (x) { return x.mitarbeiterId === zielId && x.datum === zw.datum; });
      if (zz) k.push({ a: a, weg: zw, ziel: zz });
    });
  });
  return k.sort(function (x, y) { return String(x.weg.datum).localeCompare(String(y.weg.datum)); });
}
function zeitKurz(z) { return (z.von || '?') + '–' + (z.bis || '?') + (z.pauseMin ? ', Pause ' + z.pauseMin + ' min' : '') + ' = ' + zahl(z.std) + ' Std.' + (z.notiz ? ' (' + z.notiz + ')' : ''); }
function maZusammenAusfuehren(weg, ziel, wahl) {
  // 1. doppelte Tage: der nicht gewählte Eintrag wird entfernt (mit Grabstein, damit ein Import ihn nicht zurückholt)
  maKonflikte(weg.id, ziel.id).forEach(function (k, i) {
    const raus = wahl[i] === 'weg' ? k.ziel : k.weg;
    const idx = k.a.zeiten.indexOf(raus); if (idx >= 0) zeitEntfernen(k.a, idx);
    k.a.geaendert = Date.now();
  });
  // 2. übrige Zeiten des Doppelten umschreiben (mit Zeitstempel, damit sie beim Abgleich gelten)
  D.auftraege.forEach(function (a) {
    let n = 0; (a.zeiten || []).forEach(function (z) { if (z.mitarbeiterId === weg.id) { z.mitarbeiterId = ziel.id; z.geaendert = Date.now(); n++; } });
    if (n || (a.mitarbeiter || []).indexOf(weg.id) >= 0) a.geaendert = Date.now();
  });
  (D.pruefungen || []).forEach(function (p) { if ((p.mitarbeiter || []).indexOf(weg.id) >= 0) p.geaendert = Date.now(); });
  // 3. Verweis setzen; Teams, Aufträge und Planung schreibt mitarbeiterEntdoppeln um (wie beim Import)
  if (!String(ziel.kuerzel || '').trim() && String(weg.kuerzel || '').trim()) ziel.kuerzel = weg.kuerzel;
  if (weg.aktiv !== false && ziel.aktiv === false) ziel.aktiv = true;
  ziel.nichtGleich = (ziel.nichtGleich || []).filter(function (x) { return x !== weg.id; }); if (!ziel.nichtGleich.length) delete ziel.nichtGleich;
  D.mitarbeiter.forEach(function (m) { if (m.zusammengefuehrtMit === weg.id) { m.zusammengefuehrtMit = ziel.id; m.geaendert = Date.now(); } }); // frühere Verweise auf den Doppelten
  weg.geloescht = true; weg.zusammengefuehrtMit = ziel.id; weg.zusammenVonHand = true; weg.zusammenAm = new Date().toISOString(); weg.geaendert = Date.now(); ziel.geaendert = Date.now();
  mitarbeiterEntdoppeln(D);
  // gleiche Planung doppelt (beide waren für denselben Tag + Auftrag eingeplant): nur einmal behalten
  const pl = {};
  D.planung.forEach(function (p) {
    if (p.geloescht || p.mitarbeiterId !== ziel.id) return; const s = [p.datum, p.kat, p.auftragId || '', p.text || ''].join('|');
    if (pl[s]) { p.geloescht = true; p.geaendert = Date.now(); } else pl[s] = p;
  });
  // 4. Benutzer dieses Programmordners: Einträge des Doppelten zeigen jetzt auf den richtigen Mitarbeiter
  const bWeg = ES.benutzer.filter(function (b) { return b.maId === weg.id; });
  if (bWeg.length) {
    const bZiel = ES.benutzer.find(function (b) { return b.maId === ziel.id; });
    bWeg.forEach(function (b) {
      if (bZiel) { if (ES.aktuell === b.id) ES.aktuell = bZiel.id; ES.benutzer.splice(ES.benutzer.indexOf(b), 1); return; }
      b.maId = ziel.id; b.vorname = ziel.vorname || ''; b.nachname = ziel.nachname || ''; b.kuerzel = ziel.kuerzel || ''; b.geaendert = Date.now();
    });
    esSpeichern(); kopfBenutzer();
  }
}
AKT.maZusammen = function (b) { maZusammenDialog(b.dataset.id, b.dataset.ziel || ''); };
function maZusammenDialog(wegId, zielId, wahl) {
  const weg = finde('mitarbeiter', wegId); if (!weg || weg.geloescht) return;
  const andere = maSortiert().filter(function (m) { return m.id !== weg.id; });
  const vorschlag = maAehnlichePaare().filter(function (p) { return p[0].id === weg.id || p[1].id === weg.id; }).map(function (p) { return p[0].id === weg.id ? p[1] : p[0]; });
  const ziel = zielId ? finde('mitarbeiter', zielId) : null;
  const u = maUmfang(weg.id); const konf = ziel ? maKonflikte(weg.id, ziel.id) : [];
  wahl = wahl || {};
  const opt = function (m) { return '<option value="' + m.id + '"' + (ziel && ziel.id === m.id ? ' selected' : '') + '>' + h(m.nachname ? m.nachname + (m.vorname ? ', ' + m.vorname : '') : m.name) + (m.aktiv === false ? ' (inaktiv)' : '') + '</option>'; };
  dialog('<h3>Mitarbeiter zusammenführen</h3>' +
    '<p>Doppelter Eintrag (z. B. Tippfehler): <b>' + h(weg.name) + '</b>' + (weg.kuerzel ? ' (' + h(weg.kuerzel) + ')' : '') + '</p>' +
    feld('Zusammenführen mit (dieser Name bleibt)', '<select id="mzZiel"><option value="">– bitte wählen –</option>' +
      (vorschlag.length ? '<optgroup label="Ähnlicher Name">' + vorschlag.map(opt).join('') + '</optgroup>' : '') +
      '<optgroup label="Alle Mitarbeiter">' + andere.filter(function (m) { return vorschlag.indexOf(m) < 0; }).map(opt).join('') + '</optgroup></select>') +
    (ziel ? '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> „' + h(weg.name) + '“ verschwindet aus der Liste. Auf <b>' + h(ziel.name) + '</b> gehen über: ' + h(maUmfangText(u)) + '. Vorher wird eine Sicherung angelegt (Art „Vor Zusammenführen“).' +
      ' Bringt ein Import später noch alte Daten mit „' + h(weg.name) + '“, landen sie automatisch bei ' + h(ziel.name) + '.</div>' : '<p class="hinweis">Übernommen werden: ' + h(maUmfangText(u)) + '.</p>') +
    (konf.length ? '<h4>Gleicher Tag im selben Auftrag – welcher Eintrag gilt?</h4><p class="hinweis">Beide haben an diesen Tagen im selben Auftrag Zeiten. Pro Tag bleibt ein Eintrag, die Stunden werden nicht addiert.</p>' +
      '<div class="tabwrap"><table class="liste mzkonf"><thead><tr><th>Tag · Auftrag</th><th>' + h(ziel.name) + '</th><th>' + h(weg.name) + '</th></tr></thead><tbody>' + konf.map(function (k, i) {
        const nm = 'mzK' + i; const an = wahl[i];
        return '<tr><td>' + h(de(k.weg.datum)) + '<br><small>' + h(kundeName(k.a.kundeId) + ' · ' + k.a.art + (k.a.auftragsnummer ? ' ' + k.a.auftragsnummer : '')) + '</small></td>' +
          '<td><label class="chk"><input type="radio" name="' + nm + '" value="ziel" required' + (an === 'ziel' ? ' checked' : '') + '> ' + h(zeitKurz(k.ziel)) + '</label></td>' +
          '<td><label class="chk"><input type="radio" name="' + nm + '" value="weg" required' + (an === 'weg' ? ' checked' : '') + '> ' + h(zeitKurz(k.weg)) + '</label></td></tr>';
      }).join('') + '</tbody></table></div>' : '') +
    '<div class="leiste"><button class="btn dezent" value="abbr" formnovalidate>Abbrechen</button><button class="btn primaer" value="ok"' + (ziel ? '' : ' disabled') + '>Zusammenführen</button></div>', async function (dlg) {
    const z2 = finde('mitarbeiter', ($('#mzZiel', dlg) || {}).value); if (!z2 || z2.id !== (ziel && ziel.id)) return;
    const w = {}; konf.forEach(function (k, i) { const r = dlg.querySelector('input[name="mzK' + i + '"]:checked'); w[i] = r ? r.value : ''; });
    if (konf.some(function (k, i) { return !w[i]; })) { toast('Bitte für jeden doppelten Tag wählen, welcher Eintrag gilt.', 'fehler'); return maZusammenDialog(weg.id, ziel.id, w); }
    await jetztSpeichern();
    const vorher = JSON.stringify(D); let gesichert = null;
    if (ordnerHandle) { gesichert = await sicherungAnlegen(vorher, 'vor-zusammenfuehren'); if (!gesichert) return toast('Abgebrochen: Der jetzige Stand konnte nicht gesichert werden. Nichts wurde verändert.', 'fehler'); }
    else { gesichert = DATEINAME.replace(/\.json$/i, '') + '_vor-zusammenfuehren_' + sichZeitstempel() + '.json'; download(new Blob([vorher], { type: 'application/json' }), gesichert); }
    const wegName = weg.name;
    maZusammenAusfuehren(weg, z2, w);
    await jetztSpeichern(); neuZeichnen();
    toast('„' + wegName + '“ mit ' + z2.name + ' zusammengeführt. Sicherung: ' + (ordnerHandle ? 'daten/sicherungen/' + gesichert : 'Downloads (' + gesichert + ')') + '.', 'ok');
  });
  // Ziel gewählt: Fenster mit Umfang und doppelten Tagen neu aufbauen
  const s = $('#mzZiel'); if (s) s.addEventListener('change', function () { const d = $('#dialog'); d.onclose = null; d.close(); maZusammenDialog(weg.id, s.value); });
}
// ---------- Ähnliche Namen (1.5.1) ----------
// Hinweis „vielleicht dieselbe Person?“: Nachname gleich oder nur 1–2 Buchstaben anders (Meier/Maier) UND Vornamen passen
// zusammen (gleich, einer fehlt, einer ist nur die Abkürzung wie „M.“ zu „Max“, oder 1 Buchstabe anders).
// Gleicher Vorname bei anderem Nachnamen löst nichts aus. „Ist nicht dieselbe Person“ merkt sich das Paar (`nichtGleich`).
function levenshtein(a, b) {
  if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
  let v = []; for (let j = 0; j <= b.length; j++) v[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const n = [i];
    for (let j = 1; j <= b.length; j++) n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    v = n;
  }
  return v[b.length];
}
function maNorm(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }
function vornamenPassen(a, b) {
  a = maNorm(a); b = maNorm(b);
  if (!a || !b || a === b) return true;
  const abk = function (x) { return /^[^\s.]{1,2}\.?$/.test(x); };
  if (abk(a) || abk(b)) return a[0] === b[0];
  return Math.min(a.length, b.length) >= 4 && levenshtein(a, b) <= 1;
}
function maAehnlich(a, b) {
  if ((a.nichtGleich || []).indexOf(b.id) >= 0 || (b.nichtGleich || []).indexOf(a.id) >= 0) return false;
  const na = maNorm(a.nachname), nb = maNorm(b.nachname); if (!na || !nb) return false;
  if (maSchluessel(a.name) === maSchluessel(b.name)) return true;
  const d = na === nb ? 0 : levenshtein(na, nb); const kurz = Math.min(na.length, nb.length);
  if (d > 2 || (d === 1 && kurz < 4) || (d === 2 && kurz < 7)) return false;
  return vornamenPassen(a.vorname, b.vorname);
}
function maAehnlichePaare() {
  const l = maSortiert(); const p = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (maAehnlich(l[i], l[j])) p.push([l[i], l[j]]);
  return p;
}
AKT.maNichtGleich = function (b) {
  const a = finde('mitarbeiter', b.dataset.a1), c = finde('mitarbeiter', b.dataset.a2); if (!a || !c) return;
  a.nichtGleich = (a.nichtGleich || []).concat([c.id]).filter(function (x, i, arr) { return arr.indexOf(x) === i; });
  touch(a); neuZeichnen(); toast('Gemerkt: ' + a.name + ' und ' + c.name + ' sind verschiedene Personen.', 'ok');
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
  dlg.innerHTML = '<form method="dialog"><h3>' + h(maName(maId)) + ' – ' + WT[parseIso(datum).getDay()] + ', ' + de(datum) + '</h3>' +
    feld('Art', '<select id="pKat">' + Object.keys(KATEGORIEN).map(function (k) { return '<option value="' + k + '"' + ((p ? p.kat : 'auftrag') === k ? ' selected' : '') + '>' + KATEGORIEN[k] + '</option>'; }).join('') + '</select>') +
    feld('Auftrag', '<select id="pAuf"><option value="">– keiner –</option>' + auf.map(function (a) { return '<option value="' + a.id + '"' + (p && p.auftragId === a.id ? ' selected' : '') + '>' + h(kundeName(a.kundeId) + ' ' + (a.auftragsnummer || '') + ' (' + a.art + ')' + (a.beschreibung ? ' – ' + a.beschreibung : '')) + '</option>'; }).join('') + '</select>') +
    feld('Text', '<input id="pText" value="' + h(p ? p.text : '') + '" placeholder="z. B. TÜV beim Kunden, Urlaub …">') +
    (p ? '' : feld('Bis einschließlich (für mehrere Tage)', '<input type="date" id="pBis" value="' + h(datum) + '">')) +
    '<div class="leiste"><button class="btn primaer" value="ok">Speichern</button>' + '<button class="btn dezent" value="abbr">Abbrechen</button></div>' + (p ? '<div class="gefahr"><button class="btn loeschen" value="weg">Eintrag löschen</button></div>' : '') + '</form>'; dlgFeedback(dlg);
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
  dialog('<h3>' + h(pkTitel(k, r)) + ' wiederherstellen</h3>' + konf.map(function (x) { return '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> ' + h(x) + '</div>'; }).join('') +
    '<p><b>Zusammenführen</b> (empfohlen): Der vorhandene Eintrag bleibt mit seinen Stammdaten, leere Felder werden ergänzt, Prüfungen, Aufträge und Haken des gelöschten kommen dazu.<br><b>Als Kopie</b>: Der gelöschte Eintrag kommt zusätzlich zurück, Name mit „(wiederhergestellt)“' + (k !== 'pruefungen' ? ', eine doppelte Zentrale ohne Technischen Platz (steht dann in der Notiz)' : '') + '.</p>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Zusammenführen</button><button class="btn" value="kopie">Als Kopie</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', onOk);
};

// ---------- Ereignisse ----------
document.addEventListener('click', function (e) {
  const go = e.target.closest('[data-go]'); if (go && !e.target.closest('input,button,select,a')) { location.hash = go.dataset.go; return; }
  const b = e.target.closest('[data-a]'); if (!b || !D) return;
  const f = AKT[b.dataset.a]; if (f) { e.preventDefault(); Promise.resolve(f(b, e)).catch(function (err) { console.error(err); toast('Fehler: ' + err.message, 'fehler'); }); }
});
document.addEventListener('toggle', function (e) { if (!e.target.matches) return; if (e.target.matches('details[data-gw]')) ui.gwOffen = e.target.open; if (e.target.matches('details[data-klappe]')) { const k = e.target.dataset.klappe; if (e.target.open !== berOffen(k, e.target.dataset.std === '1')) berOffenSetzen(k, e.target.open); plMessen(); } if (e.target.matches('details[data-augrp]')) { const t = e.target; if (t.open === (t.dataset.std === '1')) delete ui.auOffen[t.dataset.augrp]; else ui.auOffen[t.dataset.augrp] = t.open; } }, true);
let filterTimer = null;
document.addEventListener('input', function (e) {
  const el = e.target;
  if (el.dataset.filter != null) { ui.filter[el.dataset.filter] = el.value; clearTimeout(filterTimer); filterTimer = setTimeout(function () { neuZeichnen(); const n = $('[data-filter="' + el.dataset.filter + '"]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); }
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && e.target.matches && e.target.matches('.suche[data-filter="kunden"]')) { const k = $('.kundenkarte'); if (k) location.hash = k.getAttribute('href'); }
  // Prüfliste (1.6.0): Pfeil hoch/runter springt zum Kästchen derselben Spalte in der Zeile darüber/darunter
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && e.target.matches && e.target.matches('table.pruef button.haken')) {
    e.preventDefault(); const tr = e.target.closest('tr'), n = e.key === 'ArrowUp' ? tr.previousElementSibling : tr.nextElementSibling;
    const k = n && n.querySelector('button.haken[data-q="' + e.target.dataset.q + '"]'); if (k) { k.focus({ preventScroll: true }); k.scrollIntoView({ block: 'nearest' }); }
  }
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
      if (typ === 'kunde' && p[2] === 'name') $$('#main .kname').forEach(function (e) { e.textContent = rec.name; });
      if (typ === 'auftrag' || typ === 'pruefung') return neuZeichnen();
      return;
    }
    if (el.dataset.m) { const p = el.dataset.m.split(':'); const z = finde('anlagen', p[0]); const r = z.melder.find(function (x) { return x.id === p[1]; }); if (r) { r[p[2]] = val; touch(z); if (p[2] === 'einbau') { const td = el.closest('td').nextElementSibling; if (td && td.classList.contains('tausch')) td.outerHTML = tauschZelle(r); const ti = $('.tauschinfo'); if (ti) ti.outerHTML = tauschHinweis(z.melder); } } return; }
    if (el.dataset.gw) { const p = el.dataset.gw.split(':'); const z = finde('anlagen', p[0]); z.gwAnzahl[p[1]] = Math.max(0, Math.min(99, parseInt(val, 10) || 0)); if (z.report) melderNeuAufbauen(z); touch(z); return neuZeichnen(); }
    if (el.dataset.q) { const p = el.dataset.q.split(':'); const ziel = plZiel(p[0], p[1]); if (plGesperrt(ziel)) return neuZeichnen(); const t = Date.now(); ziel.pjs.forEach(function (pj) { pj.quartale[p[2]] = pj.quartale[p[2]] || {}; pj.quartale[p[2]][p[3]] = val; stempeln(pj, 'k|' + p[2] + '|' + p[3], t); }); plFertig(ziel); return; }
    if (el.dataset.bem) { const p = el.dataset.bem.split(':'); const ziel = plZiel(p[0], p[1]); if (plGesperrt(ziel)) return neuZeichnen(); const t = Date.now(); ziel.pjs.forEach(function (pj) { if (val) pj.bem[p[2]] = val; else delete pj.bem[p[2]]; stempeln(pj, 'b|' + p[2], t); }); plFertig(ziel); return; }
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
      const st = zusammenfuehren(fremd); speichern(); neuZeichnen(); toast('Import: ' + st.neu + ' neu, ' + st.aktualisiert + ' aktualisiert' + (st.maZusammen ? ', ' + st.maZusammen + ' doppelte Mitarbeiter zusammengeführt' : '') + (st.abweichungen.length ? ', ' + mehrzahl(st.abweichungen.length, 'abweichender Haken', 'abweichende Haken') + ' abgeglichen (der neuere gilt)' : '') + (sich ? '. Stand vorher gesichert: daten/sicherungen/' + sich : ''), 'ok');
      if (st.abweichungen.length && einst('importAbweichungen') !== false) abweichungenDialog(st.abweichungen);
    }
  } catch (err) { console.error(err); toast('Fehler: ' + err.message, 'fehler'); }
});

window.MXApp = { get daten() { return D; }, zusammenfuehren: zusammenfuehren, normalisieren: normalisieren, _test: { updateEinspielen: updateEinspielen, updatePruefen: updatePruefen, ordnerOeffnen: ordnerOeffnen, datendateiImOrdner: datendateiImOrdner, ordnerSetzen: function (hd) { ordnerHandle = hd; }, taeglicheSicherung: taeglicheSicherung, sicherungAnlegen: sicherungAnlegen, sicherungenEinsortieren: sicherungenEinsortieren, sicherungenAlle: sicherungenAlle, sichStoerung: function (x) { SICH_TEST.stoerung = x; }, sichStatus: SICH_STATUS, sich2Setzen: function (hd) { sich2Handle = hd; sich2Geladen = true; }, sich2Nachziehen: sich2Nachziehen, dateiStoerung: function (x) { SICH_TEST.dateiStoerung = x; }, idbStoerung: function (x) { SICH_TEST.idbStoerung = x; }, browserKopieLesen: browserKopieLesen, kvGet: kvGet, fbEml: fbEml, exportBandZeigen: exportBandZeigen, dateiLaden: dateiLaden, wasIstNeu: wasIstNeu, versionVergleich: versionVergleich, stdBerechnen: stdBerechnen, tpTeile: tpTeile, prueflistenDaten: prueflistenDaten, filterPasst: filterPasst } };
document.addEventListener('DOMContentLoaded', startDialog);
