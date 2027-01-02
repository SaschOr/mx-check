/* MX Check – Aktionen (Knöpfe, data-a="…"), Ereignisse und Start */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Aktionen ----------
AKT.stdWoche = function (b) { const p = finde('pruefungen', b.dataset.id) || finde('auftraege', b.dataset.id); const v = +b.dataset.v; if (!v) { delete ui.stdStart[p.id]; ui.stdSprung = stdBeginn(p.id) ? 'beginn' : 'heute'; } else { const d = new Date(stdStartTag(p.id)); d.setDate(d.getDate() + v); ui.stdStart[p.id] = d; } neuZeichnen(); };
AKT.stdHeute = function (b) { stdAufHeute(b.dataset.id, +b.dataset.w); ui.stdSprung = 'heute'; neuZeichnen(); };
AKT.stdWochen = function (b) { ui.stdWochen = +b.dataset.v; neuZeichnen(); };
AKT.stdVortag = function (b) {
  const tb = $('table.stdblatt'); const d = b.dataset.d; const maId = tb.dataset.ma;
  // 1.7.0: nur der letzte Tag davor, an dem der Mitarbeiter hier Zeiten hat, mit genau dessen Aufträgen (vorher je Auftrag der letzte: Zeiten doppelt)
  const zeilen = $$('tr[data-auf]', tb).map(function (tr) { return { tr: tr, zeiten: finde('auftraege', tr.dataset.auf).zeiten.filter(function (z) { return z.mitarbeiterId === maId && z.datum < d; }) }; });
  const tag = zeilen.reduce(function (t, r) { return r.zeiten.reduce(function (u, z) { return z.datum > u ? z.datum : u; }, t); }, '');
  zeilen.forEach(function (r) {
    const vor = r.zeiten.find(function (z) { return z.datum === tag; }), tr = r.tr; if (!vor) return;
    $('input[data-d="' + d + '"][data-f="von"]', tr).value = vor.von; $('input[data-d="' + d + '"][data-f="bis"]', tr).value = vor.bis; $('select[data-d="' + d + '"][data-f="pause"]', tr).value = String(vor.pauseMin);
    stdZelleSpeichern(tr, d, maId);
  });
  toast(tag ? 'Zeiten vom ' + planTagText(tag) + ' übernommen' : 'Keine früheren Zeiten gefunden', tag ? 'ok' : 'fehler');
};
// Der Report wird gelesen, bevor das Fenster zugeht: Klappt es nicht, bleiben alle Eingaben stehen (1.8.0)
function mitReport(onOk) {
  onOk.pruefen = function () { const f = $('#dPdf').files[0]; return f ? reportLesen(f) : null; };
  onOk.fehlertitel = 'Report nicht eingelesen'; return onOk;
}
AKT.kundeNeuDialog = function () {
  dialog('<h3>Neuen Kunden anlegen</h3>' + zentraleFormular(true) + dlgLeiste('Anlegen'), mitReport(async function (dlg, wert, res) {
    const file = $('#dPdf').files[0]; const tp = $('#dTP').value, zn = $('#dName').value.trim();
    const kn = $('#dKName').value.trim(), ks = $('#dKStr').value.trim(), ko = $('#dKOrt').value.trim(), kp = $('#dKPlz').value.trim();
    const name = kn || (res && res.projekt.kunde) || 'Neuer Kunde';
    const dop = alle('kunden').find(function (k) { return k.name.trim().toLowerCase() === name.toLowerCase(); });
    if (dop && !confirm('Es gibt bereits einen Kunden „' + dop.name + '“. Trotzdem einen weiteren anlegen?')) { location.hash = '#/kunde/' + dop.id; return; }
    const po = plzOrt(ko || (res && res.projekt.ort) || ''); const k = { id: uid(), name: name, strasse: ks || (res && res.projekt.strasse) || '', plz: kp || po.plz, ort: po.ort, kontakte: [], geaendert: Date.now() }; if ($('#dKTurnus').value) k.turnus = $('#dKTurnus').value;
    D.kunden.push(k); speichern();
    if (tp || file || zn) await zentraleAnlegen(k.id, tp, zn, file, res, dialogRolle());
    location.hash = '#/kunde/' + k.id;
  }));
};
AKT.zentraleNeuDialog = function (b) {
  const kid = b.dataset.id;
  dialog('<h3>Brandmeldezentrale hinzufügen</h3>' + zentraleFormular(false, kid) + dlgLeiste('Hinzufügen'), mitReport(async function (dlg, wert, res) {
    const z = await zentraleAnlegen(kid, $('#dTP').value, $('#dName').value.trim(), $('#dPdf').files[0], res, dialogRolle());
    if (z) location.hash = '#/zentrale/' + z.id + '/bearbeiten';
  }));
};
// ---------- Löschen mit Rückfrage und Papierkorb (1.4.0) ----------
// Kunde und Zentrale nur nach Eintippen von „löschen“ (Namen sind oft lang); der Name steht groß im Fenster, dazu, was alles mit verschwindet.
// Alles Gelöschte liegt 30 Tage im Papierkorb (Einstellungen → Papierkorb).
function inPapierkorb(rec, mitId) { rec.geloescht = true; rec.geloeschtAm = new Date().toISOString(); if (mitId) rec.geloeschtMit = mitId; else delete rec.geloeschtMit; feldStempel(rec, 'geloescht'); rec.geaendert = Date.now(); }
function stdKurz(n) { return zahl(n) + ' Std.'; }
// was = null (ohne Eintippen) oder [Name, Zusatz]
function loeschDialog(titel, umfang, was, onOk) {
  dialog('<h3>' + h(titel) + '</h3>' + (was ? '<p class="loeschname"><b>' + h(was[0]) + '</b>' + (was[1] ? '<span>' + h(was[1]) + '</span>' : '') + '</p>' : '') + (umfang.length ? '<p>Damit wird gelöscht:</p><ul class="umfang">' + umfang.map(function (u) { return '<li>' + u + '</li>'; }).join('') + '</ul>' : '') +
    (was ? feld('Zum Bestätigen bitte <b>löschen</b> eintippen', '<input id="dLoeschWort" autocomplete="off" autocapitalize="off" spellcheck="false">') : '') +
    '<p class="hinweis">Gelöschtes bleibt ' + PAPIERKORB_TAGE + ' Tage im Papierkorb (Einstellungen → Papierkorb) und lässt sich dort wiederherstellen.</p>' +
    '<div class="leiste"><button class="btn loeschen" value="ok" id="dLoeschOk"' + (was ? ' disabled' : '') + '>Löschen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', onOk);
  if (was) {
    const i = $('#dLoeschWort'), b = $('#dLoeschOk');
    i.oninput = function () { b.disabled = ['löschen', 'loeschen'].indexOf(normText(i.value)) < 0; };
  }
}
AKT.kundeLoeschen = function (b) {
  const id = b.dataset.id; const k = finde('kunden', id);
  const zs = zentralenVon(id), pr = vonKunde('pruefungen', id), au = vonKunde('auftraege', id);
  const melder = zs.reduce(function (t, z) { return t + z.melder.length; }, 0);
  loeschDialog('Kunde löschen?', [mehrzahl(zs.length, 'Zentrale', 'Zentralen') + (melder ? ' mit ' + melder + ' Meldern/Elementen und allen Prüflisten' : ''), mehrzahl(pr.length, 'Prüfung', 'Prüfungen'), mehrzahl(au.length, 'Auftrag', 'Aufträge') + ' mit ' + stdKurz(summen(au).ist) + ' erfasster Zeit'], [k.name, [k.plz, k.ort].filter(Boolean).join(' ')], function () {
    inPapierkorb(k);
    ['anlagen', 'pruefungen', 'auftraege'].forEach(function (c) { D[c].forEach(function (x) { if (x.kundeId === id && !x.geloescht) inPapierkorb(x, id); }); });
    speichern(); toast('Kunde „' + k.name + '“ in den Papierkorb verschoben.', 'ok'); location.hash = '#/menu';
  });
};
AKT.zentraleLoeschen = function (b) {
  const z = finde('anlagen', b.dataset.id); const au = alle('auftraege').filter(function (a) { return a.zentraleId === z.id; });
  const jahre = Object.keys(z.pruefjahre || {}).filter(function (j) { return Object.keys((z.pruefjahre[j] || {}).haken || {}).length; }).sort();
  loeschDialog('Zentrale löschen?', [mehrzahl(z.melder.length, 'Zeile', 'Zeilen') + ' im Aufbau', jahre.length ? 'Prüflisten ' + jahre.join(', ') + ' mit allen Haken' : 'keine ausgefüllten Prüflisten'].concat(au.length ? ['<i>Bleibt erhalten:</i> ' + mehrzahl(au.length, 'Auftrag', 'Aufträge') + ' dieser Zentrale (' + stdKurz(summen(au).ist) + ')'] : []), [zKurztitel(z), kundeName(z.kundeId) + (z.tp ? ' · ' + z.tp : '')], function () {
    inPapierkorb(z); speichern(); toast('Zentrale „' + zKurztitel(z) + '“ in den Papierkorb verschoben.', 'ok'); location.hash = '#/kunde/' + z.kundeId + '/zentralen';
  });
};
AKT.zeileNeu = function (b) { const z = finde('anlagen', b.dataset.id); z.melder.push({ id: 'M-' + uid(), art: 'manuell', relais: '', stgrp: '', gruppe: '', melder: '', typ: '', einbau: '', ebene: '', ort: '', modul: '', loop: '', adresse: '', bemerkung: '', dazuT: Date.now() }); feldStempel(z, 'aufbau'); touch(z); neuZeichnen(); };
AKT.zeileWeg = function (b) { const z = finde('anlagen', b.dataset.id); z.melder = z.melder.filter(function (r) { return r.id !== b.dataset.r; }); (z.zeilenWeg = z.zeilenWeg || {})[b.dataset.r] = Date.now(); feldStempel(z, 'aufbau'); touch(z); neuZeichnen(); };
AKT.bulkSetzen = function (b) {
  const z = finde('anlagen', b.dataset.id); const f = (ui.filter['m' + z.id] || '').toLowerCase();
  const e = $('#bulkEinbau').value.trim(), eb = $('#bulkEbene').value.trim(); let n = 0;
  z.melder.forEach(function (r) { if (!filterPasst(melderSuchfelder(r, true), f)) return; if (e) { r.einbau = e; r.einbauT = Date.now(); } if (eb) { r.ebene = eb; feldStempel(r, 'ebene'); } n++; });
  touch(z); entwurfLeeren(); neuZeichnen(); toast(n + ' Zeilen aktualisiert', 'ok');
};
AKT.jahrWechsel = function (b) { ui.jahr[b.dataset.id] = (ui.jahr[b.dataset.id] || aktJahr()) + Number(b.dataset.v); neuZeichnen(); };
AKT.pruefungNeu = function (b) {
  const kid = b.dataset.id, j = +b.dataset.j, q = +b.dataset.q;
  const andere = vonKunde('pruefungen', kid).filter(function (p) { return p.jahr === j; });
  const warnung = function (art) {
    const n = andere.filter(function (p) { return prArt(p) === art; }).length;
    return art === 'Wartung' && n ? 'Für ' + j + ' gibt es schon eine Wartung.' : art === 'Inspektion' && n >= 3 ? 'Für ' + j + ' gibt es schon 3 Inspektionen.' : '';
  };
  // 1.6.0: kurzes Fenster statt Sofort-Anlage (ein Fehlklick legt nichts mehr an, der Zeitraum steht gleich mit drin)
  dialog('<h3>Neue Prüfung, ' + q + '. Quartal ' + j + '</h3><p class="hinweis">' + h(kundeName(kid)) + '</p>' + feld('Art', sel('', b.dataset.art, pruefungsArten(kid, b.dataset.art), null, 'id="dPArt"')) + '<p class="hinweis" id="dPVorschlag"></p>' +
    '<div class="hinweisbox pruefen" id="dPWarn"><b>Bitte prüfen:</b> <span></span></div>' +
    '<div class="raster2">' + feld('Beginn (optional)', '<input type="date" id="dPBeginn">') + feld('Ende (optional)', '<input type="date" id="dPEnde">') + '</div>' +
    dlgLeiste('Anlegen'), function () {
    const beginn = $('#dPBeginn').value, ende = $('#dPEnde').value;
    const p = { id: uid(), kundeId: kid, jahr: j, quartal: q, art: '', status: 'offen', beginn: beginn, ende: ende && beginn && ende < beginn ? beginn : ende, notiz: '', mitarbeiter: [], geaendert: Date.now() };
    pruefungArtSetzen(p, $('#dPArt').value, true);
    // 1.4.0 Stamm-Team: Team der letzten Prüfung desselben Kunden als Vorschlag (ohne Inaktive, Zeiten werden nicht übernommen)
    const vor = pruefungenVon(kid).filter(function (x) { return prNr(x) <= prNr(p) && (x.mitarbeiter || []).length; })[0];
    if (vor) { p.mitarbeiter = vor.mitarbeiter.filter(function (m) { const x = finde('mitarbeiter', m); return x && !x.geloescht && x.aktiv !== false; }); if (p.mitarbeiter.length) p.teamVorschlag = vor.id; }
    D.pruefungen.push(p); speichern(); location.hash = '#/pruefung/' + p.id;
  });
  const zeigen = function () { const w = warnung($('#dPArt').value); $('#dPWarn').hidden = !w; $('#dPWarn span').textContent = w + ' Trotzdem noch eine anlegen?'; const v = vorschlagText(kid, j, q, $('#dPArt').value); $('#dPVorschlag').hidden = !v; $('#dPVorschlag').innerHTML = v; };
  $('#dPArt').onchange = zeigen; $('#dPBeginn').onchange = function () { $('#dPEnde').min = this.value; }; zeigen();
};
function teamGeaendert(p) { feldStempel(p, ['mitarbeiter', 'teamVorschlag']); touch(p); }
AKT.teamPasst = function (b) { const p = finde('pruefungen', b.dataset.id); delete p.teamVorschlag; if (p.beginn) ui.teamAuf = ''; teamGeaendert(p); neuZeichnen(); };
AKT.teamAendern = function (b) { ui.teamAuf = b.dataset.id; neuZeichnen(); const f = $('[data-bereich="pruefung:team"] select'); if (f) f.focus({ preventScroll: true }); };
AKT.teamFertig = function () { ui.teamAuf = ''; neuZeichnen(); const f = $('[data-a="teamAendern"]'); if (f) f.focus({ preventScroll: true }); };
AKT.teamLeeren = function (b) { const p = finde('pruefungen', b.dataset.id); p.mitarbeiter = []; delete p.teamVorschlag; teamGeaendert(p); neuZeichnen(); };
AKT.pruefungLoeschen = function (b) {
  const p = finde('pruefungen', b.dataset.id); const au = auftraegeDerPruefung(p).alle;
  loeschDialog(pruefungTitel(p) + ' löschen?', ['die Prüfung mit Team, Zeitraum und Notiz'].concat(au.length ? ['<i>Bleibt erhalten:</i> ' + mehrzahl(au.length, 'zugeordneter Auftrag', 'zugeordnete Aufträge') + ' (' + stdKurz(summen(au).ist) + ') – steht danach unter „Ohne Prüfung“'] : []).concat(['<i>Bleibt erhalten:</i> die Haken in den Prüflisten und die Einträge in den Betriebsbüchern der AMX']), null, function () {
    // „Geprüft durch“ kommt aus den Aufträgen der Prüfung und bliebe ohne sie leer
    if (!eingefroren(p)) zentralenVon(p.kundeId).forEach(function (z) { if ((z.pruefjahre || {})[p.jahr]) geprueftFestschreiben(D, z, z.pruefjahre[p.jahr], p.jahr, p.quartal); });
    inPapierkorb(p); speichern(); location.hash = '#/kunde/' + p.kundeId + '/pruefungen';
  });
};
// ---------- 1.5.0: Prüfung abschließen (Stand einfrieren) / wieder öffnen ----------
function standUmfang(zs) { const m = zs.reduce(function (t, z) { return t + z.melder.length; }, 0); return mehrzahl(zs.length, 'Zentrale', 'Zentralen') + ' mit ' + mehrzahl(m, 'Zeile', 'Zeilen'); }
AKT.pruefungAbschliessen = function (b) {
  const p = finde('pruefungen', b.dataset.id); if (!p || eingefroren(p)) return;
  const zs = pruefungZentralen(p); const st = pruefungStand(p);
  // 1.6.2: deutliche Warnung, solange etwas ungeprüft ist („n.m.“ zählt wie in der Anzeige als erledigt)
  const fehlt = st.soll - st.ist, gr = prArt(p) === 'Inspektion', eine = gr ? 'Gruppe ist' : 'Melder ist', viele = gr ? 'Gruppen sind' : 'Melder sind';
  const warnung = fehlt > 0 ? '<div class="hinweisbox pruefen ungeprueft"><b>Bitte prüfen: ' + mehrzahl(fehlt, eine, viele) + ' noch nicht geprüft. Trotzdem abschließen?</b>' +
    '<ul class="umfang">' + st.offen.map(function (x) { return '<li>' + h(zKurztitel(x.z)) + ': ' + x.n + ' von ' + x.soll + ' offen</li>'; }).join('') + '</ul></div>' : '';
  const ax = amxStand(p), axText = ax.offen.length ? '<div class="hinweisbox pruefen amxfehlt"><b>Bitte prüfen: ' + mehrzahl(ax.offen.length, 'AMX ist', 'AMX sind') + ' noch nicht eingetragen</b><ul class="umfang">' + ax.offen.map(function (x) { return '<li>' + h(amxTitel(x.z, x.a)) + (x.a.ort ? ' (' + h(x.a.ort) + ')' : '') + '</li>'; }).join('') + '</ul></div>' : '';
  // 1.7.0: nur ein Hinweis, ohne Namen; Abschließen geht auch so
  const pf = planOhneZeiten(p);
  const info = pf.tage ? '<div class="hinweisbox planfehlt"><b>An ' + mehrzahl(pf.tage, 'geplantem Tag', 'geplanten Tagen') + ' fehlen noch Zeiten</b><p><a href="#/stunden/' + p.id + '" data-a="planStundenblatt" data-id="' + p.id + '">Stundenblatt öffnen</a> · Abschließen geht auch so.</p></div>' : '';
  dialog('<h3>' + h(pruefungTitel(p)) + ' abschließen?</h3>' + warnung + axText + info +
    '<p>Der heutige Stand wird eingefroren: ' + (p.stand ? 'der schon eingefrorene Melderstand vom ' + h(standDatum(p)) + ' mit den korrigierten Haken' : 'Melderliste, Haken und Kopf der Prüflisten') + ' (' + h(standUmfang(zs)) + (fehlt > 0 ? '' : ', ' + h(st.text)) + ').</p>' +
    '<p>Danach ändert sich die Prüfung und ihr Export nicht mehr, auch wenn die Zentralen später geändert oder neu aus einem Report eingelesen werden. Ansehen und Exportieren geht weiter; ändern lässt sie sich über „Wieder öffnen“.</p>' +
    '<p class="hinweis">Zeiten und Aufträge sind davon nicht betroffen.</p>' +
    dlgLeiste(fehlt > 0 || axText ? 'Trotzdem abschließen' : 'Abschließen'), function () {
    if (p.geloescht || eingefroren(p)) return neuZeichnen(); // inzwischen auf einem anderen PC gelöscht oder abgeschlossen
    if (p.stand) {
      p.stand.zentralen.forEach(function (e) {
        const vz = standZentrale(p, e), live = finde('anlagen', e.id); geprueftFestschreiben(D, vz, e.pj, p.jahr, p.quartal);
        if (live && !live.geloescht) ZENTRALE_LISTEN.forEach(function (l) { if (live[l.feld]) { e.kopf = e.kopf || {}; e.kopf[l.feld] = kopie(live[l.feld]); } }); // Akkus, AMX und ihre Messwerte sind nach „Wieder öffnen“ änderbar
        if (live && !live.geloescht) geprueftFestschreiben(D, live, pruefjahr(live, String(p.jahr)), p.jahr, p.quartal);
      });
      p.stand.am = new Date().toISOString(); delete p.stand.wiederGeoeffnet; delete p.stand.migriert;
    } else p.stand = standErzeugen(D, p);
    p.status = 'abgeschlossen'; feldStempel(p, 'status'); touch(p); toast(pruefungTitel(p) + ' abgeschlossen – Stand eingefroren.', 'ok'); neuZeichnen();
  });
};
AKT.pruefungWiederOeffnen = function (b) {
  const p = finde('pruefungen', b.dataset.id); if (!eingefroren(p)) return;
  dialog('<h3>' + h(pruefungTitel(p)) + ' wieder öffnen?</h3>' +
    '<label class="chk blockchk"><input type="radio" name="wo" value="haken" checked> <b>Nur Haken und Kopf korrigieren</b> (empfohlen)<br><small class="hinweis">Der eingefrorene Melderstand vom ' + h(standDatum(p)) + ' bleibt. Beim nächsten „Abschließen“ wird er mit den Korrekturen neu eingefroren.</small></label>' +
    '<label class="chk blockchk dezentwahl"><input type="radio" name="wo" value="aufbau"> Aktuellen Aufbau der Zentralen übernehmen<br><small class="hinweis">Nur nötig, wenn der Stand beim Abschließen falsch war. Die Haken bleiben je Melder erhalten; vorher kommt eine Rückfrage mit den Unterschieden.</small></label>' +
    dlgLeiste('Wieder öffnen'), function (dlg) {
    const wahl = (dlg.querySelector('input[name="wo"]:checked') || {}).value;
    if (!eingefroren(p)) return neuZeichnen(); // inzwischen auf einem anderen PC geöffnet
    p.status = 'offen'; p.stand.wiederGeoeffnet = new Date().toISOString(); feldStempel(p, 'status'); touch(p);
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
    if (!p.stand || eingefroren(p)) return neuZeichnen();
    const jahr = String(p.jahr); const t = Date.now();
    p.stand.zentralen.forEach(function (e) {
      const z = finde('anlagen', e.id); if (!z || z.geloescht) return;
      // Haken des Stands gehen vor (falls ein Import sie in der Zentrale geändert hat), sonst wird nur Leeres ergänzt
      z.pruefjahre[jahr] = pjVereinen(z.pruefjahre[jahr], e.pj, { haken: true }, t);
      z.geaendert = t;
    });
    delete p.stand; feldStempel(p, 'status', t); touch(p); toast('Aktueller Aufbau übernommen. Beim nächsten „Abschließen“ wird neu eingefroren.', 'ok'); neuZeichnen();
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
// gemeinsame Felder der beiden Fenster „Neuer Auftrag“
function auftragFelder() { return feld('Auftragsnummer', '<input id="dANr" placeholder="z. B. 991234567">') + '<div id="dANrHinweis" aria-live="polite"></div>' + feld('Beschreibung', '<textarea id="dABe" rows="2" placeholder="Was steckt hinter der Nummer?"></textarea>'); }
// 1.6.2: Hinweis, wenn es die eingetragene Nummer schon gibt (nur Hinweis, gesperrt wird nichts). links = Verweise auf die Aufträge
function auftragDoppeltHtml(nummer, ausser, links) {
  const norm = function (x) { return normText(x).replace(/\s+/g, ''); }, nr = norm(nummer); if (!nr) return '';
  const l = alle('auftraege').filter(function (a) { return a.id !== ausser && norm(a.auftragsnummer) === nr; }); if (!l.length) return '';
  const wo = function (a) { const p = a.pruefungId && finde('pruefungen', a.pruefungId), t = h([kundeName(a.kundeId), a.zentraleId ? zName(finde('anlagen', a.zentraleId)) : 'ohne Zentrale', p && !p.geloescht ? pruefungKurz(p) : aufArt(a), a.status].join(' · ')); return '<li>' + (links ? '<a href="#/auftrag/' + a.id + '">' + t + '</a>' : t) + '</li>'; };
  return '<div class="hinweisbox pruefen nrdoppelt"><b>Bitte prüfen: Die Auftragsnummer ' + h(String(nummer).trim()) + ' gibt es schon.</b><ul class="umfang">' + l.slice(0, 5).map(wo).join('') + (l.length > 5 ? '<li>und ' + (l.length - 5) + ' weitere</li>' : '') + '</ul></div>';
}
function richtzeitFeld() { return feld('Richtzeit (Std.)', '<input id="dARz" type="number" step="0.5" min="0">'); }
function auftragFelderLesen() { return { auftragsnummer: $('#dANr').value.trim(), beschreibung: $('#dABe').value.trim(), richtzeit: $('#dARz').value }; }
AKT.auftragFuerZentrale = function (b) {
  const p = finde('pruefungen', b.dataset.id);
  dialog('<h3>Auftrag für ' + h(zName(finde('anlagen', b.dataset.z))) + '</h3>' + auftragFelder() + richtzeitFeld() +
    dlgLeiste('Anlegen'), function () {
    const a = neuerAuftrag(p.kundeId, p.art, Object.assign(auftragFelderLesen(), { zentraleId: b.dataset.z, pruefungId: p.id, beginn: p.beginn || heute(), ende: p.ende || '', mitarbeiter: (p.mitarbeiter || []).slice() }));
    location.hash = '#/auftrag/' + a.id;
  });
};
AKT.auftragNeu = function (b) {
  const kid = b.dataset.kunde; const zs = zentralenVon(kid);
  const lauf = b.dataset.pruefung || (laufendePruefung(kid) || {}).id || '';
  dialog('<h3>Neuer ' + h(b.dataset.art) + 'auftrag</h3>' + auftragFelder() +
    feld('Zentrale', sel('', (zs.length === 1 && b.dataset.art !== 'Sonstiges') ? zs[0].id : '', zs.map(function (z) { return { v: z.id, t: zAuswahlName(z) }; }), '– ohne Zentrale –', 'id="dAZ"')) +
    feld('Gehört zur Prüfung', pruefungAuswahl(kid, lauf, '', 'id="dAP"')) +
    richtzeitFeld() +
    dlgLeiste('Anlegen'), function () {
    const a = neuerAuftrag(kid, b.dataset.art, Object.assign(auftragFelderLesen(), { zentraleId: $('#dAZ').value, pruefungId: $('#dAP').value === '__mehr' ? '' : $('#dAP').value }));
    location.hash = '#/auftrag/' + a.id;
  });
};
AKT.zuordnenJa = function (b) {
  const p = finde('pruefungen', b.dataset.p); if (!p) return;
  const ids = b.dataset.ids.split(','); ids.forEach(function (i) { const a = finde('auftraege', i); if (a) { a.pruefungId = p.id; touch(a); } });
  toast(mehrzahl(ids.length, 'Auftrag', 'Aufträge') + ' der ' + pruefungKurz(p) + ' zugeordnet.', 'ok'); neuZeichnen();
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
  hakenSetzen(ziel, rid, q, an ? null : true); plFertig(ziel); plNeuZeichnen();
};
AKT.nichtMoeglich = function (b) {
  const ziel = plZiel(b.dataset.id, b.dataset.j); if (plGesperrt(ziel)) return; const z = ziel.z; const rid = b.dataset.r, q = b.dataset.q;
  const r = z.melder.find(function (x) { return x.id === rid; }) || {};
  const vorschl = ['nicht zugänglich', 'Raum verschlossen', 'Hubsteiger / Leiter nötig', 'Bereich in Betrieb', 'Melder demontiert', 'auf Betreiberwunsch nicht möglich'];
  dialog('<h3>Prüfen nicht möglich ' + frage('abhaken') + '</h3><p class="hinweis">Gruppe ' + h(r.gruppe || r.stgrp || '') + ' / Melder ' + h(r.melder || '') + ' · ' + h(r.ort || '') + ' · ' + q + '. Quartal</p>' +
    feld('Begründung (optional)', '<input id="nmGrund" placeholder="z. B. nicht zugänglich">') +
    '<div class="leiste besschnell" role="group" aria-label="Schnellauswahl">' + vorschl.map(function (v) { return '<button type="button" class="btn klein" onclick="document.getElementById(\'nmGrund\').value=this.textContent">' + h(v) + '</button>'; }).join('') + '</div>' +
    dlgLeiste('Als „nicht möglich“ markieren'), function () {
    // Ziel neu holen: Kam bei offenem Fenster eine Änderung eines Kollegen an, zeigt das alte auf nicht mehr gespeicherte Daten
    const jetzt = plZiel(b.dataset.id, b.dataset.j); if (plGesperrt(jetzt)) return neuZeichnen();
    hakenSetzen(jetzt, rid, q, 'nm', $('#nmGrund').value.trim()); plFertig(jetzt); plNeuZeichnen();
  });
};
AKT.alleHaken = function (b) {
  const ziel = plZiel(b.dataset.id, b.dataset.j); if (plGesperrt(ziel)) return; const z = ziel.z; const pj = ziel.pjs[0]; const q = +b.dataset.q || ui.quartal[z.id] || aktQuartal();
  const an = b.dataset.v === '1'; const t = Date.now(); const gesetzt = function (r) { return !!(pj.haken[r.id] || {})[q]; };
  // 1.6.1: nur die wirklich angezeigten Zeilen (vorher blieb „nur offene“ unbeachtet und ausgeblendete Haken gingen verloren)
  const zeilen = plAngezeigt(z, pj, q, b.dataset.art || '', plPruefung(z.id)).filter(function (r) { return gesetzt(r) !== an; });
  if (!an && !zeilen.length) return toast('In den angezeigten Zeilen ist in ' + q + 'Q nichts abgehakt.', 'hinweis');
  if (!an && !confirm(mehrzahl(zeilen.length, 'Eintrag', 'Einträge') + ' (Haken und n.m.) in ' + q + 'Q entfernen?\n\nDas gilt nur für die angezeigten Zeilen. Ausgeblendete Zeilen bleiben, wie sie sind.')) return;
  zeilen.forEach(function (r) { hakenSetzen(ziel, r.id, q, an ? true : null, '', t); });
  plFertig(ziel); neuZeichnen();
};
AKT.exportPLxlsx = async function (b) { const z = plZiel(b.dataset.id, b.dataset.j).z; const d = prueflistenDaten(z, b.dataset.j); download(await MXExport.prueflisteXlsx(d.info, d.quartale, d.zeilen), prueflistenName(z, b.dataset.j) + '.xlsx'); uebExportMerken(z.kundeId, 'einzeln'); };
AKT.exportPLpdf = function (b) { const z = plZiel(b.dataset.id, b.dataset.j).z; const d = prueflistenDaten(z, b.dataset.j); download(MXExport.prueflistePdf(d.info, d.quartale, d.zeilen), prueflistenName(z, b.dataset.j) + '.pdf'); uebExportMerken(z.kundeId, 'einzeln'); };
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
    toast(r.files.length + ' Dateien gespeichert unter „' + (dir.name ? dir.name + '\\' : '') + r.files[0].pfad.slice(0, 2).join('\\') + '“.' + exportHinweis(r), 'ok'); uebExportMerken(p.kundeId, 'ordner');
  } catch (e) { if (e.name !== 'AbortError') { console.error(e); toast('Export fehlgeschlagen: ' + e.message, 'fehler'); } }
};
AKT.exportZip = async function (b) {
  const r = await pruefungDateien(finde('pruefungen', b.dataset.id)); if (!r.files.length) return toast('Keine Zentrale mit Meldern – nichts zu exportieren.', 'fehler');
  const zip = new JSZip(); r.files.forEach(function (x) { zip.file(x.pfad.concat(x.name).join('/'), x.blob); });
  download(await zip.generateAsync({ type: 'blob' }), r.basis + '.zip'); uebExportMerken(finde('pruefungen', b.dataset.id).kundeId, 'zip'); if (r.ohneMelder.length) toast(exportHinweis(r).trim());
};
AKT.exportStundenPruefung = async function (b) { const x = await stundenPruefungBlob(finde('pruefungen', b.dataset.id)); if (!x) return toast('Diese Prüfung hat noch keine Aufträge.', 'fehler'); download(x.blob, x.name); };
AKT.exportStunden = async function (b) { const a = finde('auftraege', b.dataset.id); download(await MXExport.stundenXlsx(stundenDaten([a])), dateiname('Stundenberechnung_' + (a.auftragsnummer || kundeName(a.kundeId))) + '.xlsx'); };
AKT.abschliessen = function (b) { const a = finde('auftraege', b.dataset.id); a.status = 'abgeschlossen'; touch(a); neuZeichnen(); };
AKT.auftragLoeschen = function (b) {
  const a = finde('auftraege', b.dataset.id);
  loeschDialog('Auftrag ' + (a.auftragsnummer || '(ohne Nummer)') + ' löschen?', [a.zeiten.length ? mehrzahl(a.zeiten.length, 'Zeiteintrag', 'Zeiteinträge') + ' mit ' + stdKurz(ist(a)) : 'keine erfassten Zeiten'], null, function () {
    inPapierkorb(a); speichern(); location.hash = '#/kunde/' + a.kundeId + '/pruefungen';
  });
};
AKT.maVomAuftrag = function (b) {
  const a = finde('auftraege', b.dataset.id); const n = a.zeiten.filter(function (z) { return z.mitarbeiterId === b.dataset.m; }).length;
  if (n && !confirm(maName(b.dataset.m) + ' hat ' + n + ' Tage auf diesem Auftrag. Trotzdem entfernen? Die Zeiten bleiben erhalten.')) return;
  a.mitarbeiter = a.mitarbeiter.filter(function (m) { return m !== b.dataset.m; }); touch(a); neuZeichnen();
};
AKT.maVonPruefung = function (b) { const p = finde('pruefungen', b.dataset.id); p.mitarbeiter = (p.mitarbeiter || []).filter(function (m) { return m !== b.dataset.m; }); delete p.teamVorschlag; teamGeaendert(p); neuZeichnen(); };
AKT.teamUebernehmen = function (b) { const a = finde('auftraege', b.dataset.id); const p = finde('pruefungen', a.pruefungId); (p.mitarbeiter || []).forEach(function (m) { maDazu(a, m); }); touch(a); neuZeichnen(); };
AKT.kontaktNeu = function (b) { const k = finde('kunden', b.dataset.id); k.kontakte = k.kontakte || []; k.kontakte.push({ id: uid(), name: '', funktion: '', telefon: '', email: '', dazuT: Date.now() }); touch(k); neuZeichnen(); const f = $$('[data-kontakt$=":name"]').pop(); if (f) f.focus(); };
AKT.kontaktWeg = function (b) { const k = finde('kunden', b.dataset.id); const c = k.kontakte[+b.dataset.i]; if (c && (c.name || c.telefon) && !confirm('Ansprechpartner „' + (c.name || c.telefon) + '“ entfernen?')) return; k.kontakte.splice(+b.dataset.i, 1); if (c) (k.kontakteWeg = k.kontakteWeg || {})[c.id] = Date.now(); touch(k); neuZeichnen(); };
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
  const kz = exportKuerzel(); const name = 'mxcheck-' + (istUebung() ? 'uebung-' : '') + 'export_' + zeitstempel() + (kz ? '_' + kz : '') + '.json';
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
  uebAustauschMerken(); speichern(); exportBandZeigen(); neuZeichnen();
}
AKT.dateiWechseln = async function () { try { await jetztSpeichern(); const [hd] = await window.showOpenFilePicker({ types: JSON_TYP }); if (await hd.requestPermission({ mode: 'readwrite' }) === 'granted') await dateiLaden(hd); } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'fehler'); } };
AKT.dateiSpeichernUnter = async function () { try { const hd = await window.showSaveFilePicker({ suggestedName: DATEINAME, types: JSON_TYP }); fileHandle = hd; modus = 'datei'; await kvSet(HANDLE_KEY, hd); await jetztSpeichern({ ersetzen: true }); neuZeichnen(); toast('Gespeichert als ' + hd.name, 'ok'); } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'fehler'); } };

// ---------- Papierkorb: wiederherstellen (1.4.0) ----------
// Gibt es inzwischen einen gleichnamigen Kunden bzw. eine Zentrale mit gleichem Technischen Platz, wird gefragt:
// „Zusammenführen“ (Empfehlung: Stammdaten des neuen Eintrags gewinnen, Leeres wird ergänzt, Aufträge/Prüfungen/Haken
// kommen dazu) oder „Als Kopie“ (Name mit „(wiederhergestellt)“). Wird nur ein Teil wiederhergestellt (z. B. ein Auftrag),
// kommen fehlender Kunde und fehlende Zentrale mit.
function pkZurueck(rec) { rec.geloescht = false; delete rec.geloeschtAm; delete rec.geloeschtMit; feldStempel(rec, 'geloescht'); rec.geaendert = Date.now(); }
function felderErgaenzen(ziel, quelle, felder) { felder.forEach(function (f) { if ((ziel[f] == null || ziel[f] === '') && quelle[f] != null && quelle[f] !== '') ziel[f] = quelle[f]; }); }
function kontakteErgaenzen(ziel, quelle) { (quelle.kontakte || []).forEach(function (c) { if (!(ziel.kontakte || []).some(function (x) { return normText(x.name) === normText(c.name) && normText(x.telefon) === normText(c.telefon); })) (ziel.kontakte = ziel.kontakte || []).push(Object.assign({}, c, { id: (ziel.kontakte || []).some(function (x) { return x.id === c.id; }) ? uid() : c.id, dazuT: Date.now() })); }); }
// Zeilen zweier Zentralen vereinen (andere = schon auf die ids von basis umgeschrieben): Es gilt basis. Fehlt dort Einbaudatum, Ebene
// oder Bemerkung, kommt sie von der anderen Seite; von Hand angelegte Zeilen gehen nie verloren.
function melderVereinen(basis, andere, t) {
  const rest = {}; andere.forEach(function (r) { rest[r.id] = r; });
  basis.forEach(function (r) {
    const x = rest[r.id]; if (!x) return;
    if (!r.einbau && x.einbau) ['einbauT', 'tausche'].forEach(function (f) { if (x[f]) r[f] = x[f]; });
    felderErgaenzen(r, x, ['einbau', 'ebene', 'bemerkung']); if (x.feldT) feldStempel(r, Object.keys(x.feldT), t); delete rest[r.id]; // sonst brächte ein alter Export die verworfene Angabe zurück
  });
  return basis.concat(Object.keys(rest).map(function (k) { return rest[k]; }).filter(function (r) { return r.art === 'manuell'; }));
}
function zentraleZusammen(alt, neu) {
  const t = Date.now(), st = stempelMerken(neu), um = {};
  D.auftraege.forEach(function (a) { if (a.zentraleId === alt.id) { a.zentraleId = neu.id; a.geaendert = t; } });
  if (neu.melder.length) {
    melderPaare(alt, neu).forEach(function (p) { if (p[0].id !== p[1].id) um[p[0].id] = p[1].id; });
    neu.melder = melderVereinen(neu.melder, zeilenUmschluesseln(kopie(alt.melder), um), t);
  } else if ((alt.melder || []).length) AUFBAU_FELDER.forEach(function (f) { if (alt[f] != null) neu[f] = kopie(alt[f]); });
  Object.keys(alt.pruefjahre || {}).forEach(function (j) { neu.pruefjahre[j] = pjVereinen(neu.pruefjahre[j], pjUmschluesseln(alt.pruefjahre[j], um), false, t); });
  felderErgaenzen(neu, alt, ['name', 'zentrale', 'installationsort', 'objekt', 'notiz', 'hinweise', 'loeschanlage']); listenVereinen(neu, alt, t); st(t);
  alt.zusammengefuehrtMit = neu.id; alt.geaendert = t; neu.geaendert = t;
}
function pruefungZusammen(alt, neu) {
  const st = stempelMerken(neu);
  D.auftraege.forEach(function (a) { if (a.pruefungId === alt.id) { a.pruefungId = neu.id; a.geaendert = Date.now(); } });
  planZusammen(alt, neu);
  D.anlagen.forEach(function (z) { if (messungenUmhaengen(z, function (id) { return id === alt.id ? neu.id : ''; })) z.geaendert = Date.now(); });
  neu.mitarbeiter = (neu.mitarbeiter || []).concat((alt.mitarbeiter || []).filter(function (m) { return (neu.mitarbeiter || []).indexOf(m) < 0; }));
  felderErgaenzen(neu, alt, ['beginn', 'ende', 'notiz']); st();
  alt.zusammengefuehrtMit = neu.id; alt.geaendert = Date.now(); neu.geaendert = Date.now();
}
function zentraleAlsKopie(z) { pkZurueck(z); if (z.tp) z.notiz = [z.notiz, 'TP vorher: ' + z.tp].filter(Boolean).join(' · '); z.tp = ''; z.name = (z.name || zKuerzel(z)) + ' (wiederhergestellt)'; }
function tpDoppelt(z) { return z.tp ? alle('anlagen').find(function (x) { return x.id !== z.id && tpNorm(x.tp) === tpNorm(z.tp); }) : null; }
function prDoppelt(p, kid) { return alle('pruefungen').find(function (x) { return x.id !== p.id && x.kundeId === kid && x.jahr === p.jahr && x.quartal === p.quartal && prArt(x) === prArt(p); }); }
// eine Zentrale/Prüfung in Kunde kid zurückholen; zusammen = mit vorhandenem Gleichen zusammenführen
function zentraleZurueck(z, kid, zusammen) { z.kundeId = kid; const dop = tpDoppelt(z); if (!dop) { pkZurueck(z); return z; } if (zusammen) { zentraleZusammen(z, dop); return dop; } zentraleAlsKopie(z); return z; }
function pruefungZurueck(p, kid, zusammen) { p.kundeId = kid; const dop = prDoppelt(p, kid); if (dop && zusammen) { pruefungZusammen(p, dop); return dop; } pkZurueck(p); return p; }
function wiederherstellen(k, r, zusammen) {
  if (k === 'mitarbeiter') { pkZurueck(r); return; }
  const kid = k === 'kunden' ? r.id : r.kundeId; const kunde = finde('kunden', kid);
  let ziel = kid;
  if (kunde && kunde.geloescht) {
    const dop = alle('kunden').find(function (x) { return x.id !== kunde.id && normText(x.name) === normText(kunde.name); });
    if (dop && zusammen) {
      ziel = dop.id; const st = stempelMerken(dop); felderErgaenzen(dop, kunde, ['strasse', 'plz', 'ort', 'notiz', 'hinweise']); st();
      kontakteErgaenzen(dop, kunde);
      kunde.zusammengefuehrtMit = dop.id; kunde.geaendert = Date.now(); dop.geaendert = Date.now();
    } else { pkZurueck(kunde); if (dop) kunde.name += ' (wiederhergestellt)'; }
  }
  if (k === 'kunden') { // alles, was mit dem Kunden gelöscht wurde
    const zMap = {}, pMap = {};
    mitGeloescht('anlagen', r.id).forEach(function (z) { zMap[z.id] = zentraleZurueck(z, ziel, zusammen).id; });
    mitGeloescht('pruefungen', r.id).forEach(function (p) { pMap[p.id] = pruefungZurueck(p, ziel, zusammen).id; });
    mitGeloescht('auftraege', r.id).forEach(function (a) { pkZurueck(a); a.kundeId = ziel; if (zMap[a.zentraleId]) a.zentraleId = zMap[a.zentraleId]; if (pMap[a.pruefungId]) a.pruefungId = pMap[a.pruefungId]; });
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
  if (kunde && kunde.geloescht && alle('kunden').some(function (x) { return normText(x.name) === normText(kunde.name); })) t.push('Es gibt schon wieder einen Kunden „' + kunde.name + '“.');
  const zs = k === 'kunden' ? mitGeloescht('anlagen', r.id) : k === 'anlagen' ? [r] : k === 'auftraege' && r.zentraleId ? [finde('anlagen', r.zentraleId)].filter(function (z) { return z && z.geloescht && !z.entfernt; }) : [];
  zs.forEach(function (z) { const d = tpDoppelt(z); if (d) t.push('Den Technischen Platz ' + z.tp + ' hat schon wieder eine Zentrale (' + kundeName(d.kundeId) + ', ' + zKurztitel(d) + ').'); });
  return t;
}
AKT.wiederherstellen = function (b) {
  const k = b.dataset.k, r = finde(k, b.dataset.id); if (!r || !r.geloescht) return;
  const fertig = function () { uebPapierkorbMerken(r); speichern(); neuZeichnen(); toast(pkTitel(k, r) + ' wiederhergestellt.', 'ok'); };
  if (k === 'mitarbeiter') { if (alle('mitarbeiter').some(function (m) { return normText(m.name) === normText(r.name); })) return toast('Es gibt schon einen Mitarbeiter „' + r.name + '“.', 'fehler'); wiederherstellen(k, r); return fertig(); }
  const konf = pkKonflikte(k, r);
  if (!konf.length) { wiederherstellen(k, r, true); return fertig(); }
  const onOk = function (dlg, wert) { wiederherstellen(k, r, wert === 'ok'); fertig(); };
  onOk.werte = ['kopie'];
  dialog('<h3>' + h(pkTitel(k, r)) + ' wiederherstellen</h3>' + konf.map(function (x) { return '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> ' + h(x) + '</div>'; }).join('') +
    '<p><b>Zusammenführen</b> (empfohlen): Der vorhandene Eintrag bleibt mit seinen Stammdaten, leere Felder werden ergänzt, Prüfungen, Aufträge und Haken des gelöschten kommen dazu.<br><b>Als Kopie</b>: Der gelöschte Eintrag kommt zusätzlich zurück, Name mit „(wiederhergestellt)“' + (k !== 'pruefungen' ? ', eine doppelte Zentrale ohne Technischen Platz (steht dann in der Notiz)' : '') + '.</p>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Zusammenführen</button><button class="btn" value="kopie">Als Kopie</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', onOk);
};

// ---------- Kunden zusammenführen (1.6.2) ----------
// Für doppelt angelegte Kunden. Der gewählte Kunde bleibt mit seinen Stammdaten, vom doppelten kommt alles dazu:
//   Zentralen mit gleichem Technischen Platz werden vereint, die übrigen ziehen um. Gleiche Auftragsnummer oder gleiches Kürzel
//   bei verschiedenem Technischen Platz führt nur zur Nachfrage „Ist das dieselbe Zentrale?“, nie zum automatischen Vereinen.
//   Prüfungen im selben Quartal werden eine Prüfung (das Kundenblatt kennt je Quartal eine), die übrigen ziehen um.
//   Aufträge mit gleicher Nummer, Art und Zentrale werden ein Auftrag, die übrigen ziehen mit ihren Zeiten um.
// Haben beide Seiten Verschiedenes, wird gefragt oder das Fenster nennt, was gilt. Vereinte Einträge bleiben als Verweis
// (siehe daten.js, verweiseAnwenden), damit spätere Importe alter Daten beim richtigen Kunden landen.

// gleiche Melderzeilen zweier Zentralen: gleiche ID (gleicher Report-Platz), sonst gleiche Gruppe + Meldernummer
function melderPaare(wz, zz) {
  const paare = [], frei = {}, zId = {}; zz.melder.forEach(function (r) { zId[r.id] = r; }); const belegt = {};
  const key = function (r) { return String(r.gruppe == null ? '' : r.gruppe).trim() && String(r.melder == null ? '' : r.melder).trim() ? r.gruppe + '|' + r.melder : ''; };
  const rest = wz.melder.filter(function (r) { if (!zId[r.id]) return true; paare.push([r, zId[r.id]]); belegt[r.id] = true; return false; });
  zz.melder.forEach(function (r) { const k = key(r); if (k && !belegt[r.id]) (frei[k] = frei[k] || []).push(r); });
  rest.forEach(function (r) { const l = frei[key(r)]; if (l && l.length) paare.push([r, l.shift()]); });
  return paare;
}
// Prüflisten-Einträge, die auf beiden Seiten stehen, aber verschieden sind (u = Zähler, bsp = Beispiele für das Fenster)
const KOPF_NAMEN = { jahr: 'Jahr', quartal: 'Quartal', zeitraum: 'Zeitraum', arbeitsauftrag: 'Arbeitsauftrag', geprueft: 'Geprüft durch' };
function pjUnterschiede(zpj, wpj, u, melder) {
  const wer = function (id) { const r = melder.find(function (m) { return m.id === id; }) || {}; return r.gruppe !== '' && r.gruppe != null ? 'Gr. ' + r.gruppe + (r.melder !== '' && r.melder != null ? ' / M ' + r.melder : '') : r.stgrp ? 'Stgrp ' + r.stgrp : r.relais ? 'Relais ' + r.relais : 'Zeile'; };
  const merke = function (feld, wo, a, b) { u[feld]++; if (u.bsp.length < 3) u.bsp.push([wo + ': ' + a, wo + ': ' + b]); };
  const versch = function (a, b) { return !leerWert(a) && !leerWert(b) && a !== b; };
  const je = function (a, b, f) { Object.keys(a || {}).forEach(function (k) { if ((b || {})[k] !== undefined) f(a[k], b[k], k); }); };
  je(zpj.haken, wpj.haken, function (a, b, r) { je(a, b, function (x, y, q) { if (versch(x, y)) merke('haken', wer(r) + ', Q' + q, HAKEN_TEXT(x), HAKEN_TEXT(y)); }); });
  je(zpj.nmGrund, wpj.nmGrund, function (a, b, k) { const i = k.lastIndexOf('_'); if (versch(a, b)) merke('haken', wer(k.slice(0, i)) + ', Q' + k.slice(i + 1), 'n.m. ' + a, 'n.m. ' + b); });
  je(zpj.bem, wpj.bem, function (a, b, r) { if (versch(a, b)) merke('bem', wer(r), a, b); });
  je(zpj.quartale, wpj.quartale, function (a, b, q) { je(a, b, function (x, y, f) { if (f !== 'geprueftInfo' && versch(x, y)) merke('kopf', 'Q' + q + ' ' + (KOPF_NAMEN[f] || f), x, y); }); });
}
// nur das Quartal der Prüfung (dazu die Bemerkungen) aus einem eingefrorenen Stand
function pjNurQuartal(pj, q) {
  const e = kopie(pj || {}), nur = function (o) { return o && o[q] !== undefined ? { [q]: o[q] } : {}; };
  Object.keys(e.haken || {}).forEach(function (r) { e.haken[r] = nur(e.haken[r]); }); e.quartale = nur(e.quartale);
  Object.keys(e.stempel || {}).forEach(function (k) { if (!(k.indexOf('b|') === 0 || k.indexOf('k|' + q + '|') === 0 || (k.indexOf('h|') === 0 && k.slice(k.lastIndexOf('|') + 1) === String(q)))) delete e.stempel[k]; });
  return e;
}
function textZusammen(a, b, trenner) { a = String(a || '').trim(); b = String(b || '').trim(); return !b || normText(a).indexOf(normText(b)) >= 0 ? a : !a ? b : a + trenner + b; }

// Zentralen ohne Partner mit gleichem Technischen Platz: Paare, die dieselbe Zentrale sein könnten. Zuerst zählt die gleiche
// Auftragsnummer, dann das Kürzel. Antwort: 'ziel' / 'weg' = dieselbe, dieser Technische Platz ist richtig; 'nein' = zwei verschiedene.
// Bei „nein“ kommt das nächste mögliche Paar dran. Rückgabe: [{ k, weg, ziel, grund, antwort }], jede Zentrale höchstens in einem „Ja“
function zentralenNachfragen(wl, zl, wahl) {
  const nummern = function (z) { const o = {}; alle('auftraege').forEach(function (a) { const n = normText(a.auftragsnummer); if (n && a.zentraleId === z.id) o[n] = a.auftragsnummer; }); return o; };
  const zn = zl.map(nummern), paare = [];
  wl.forEach(function (w) {
    const wn = nummern(w);
    zl.forEach(function (z, i) {
      const nr = Object.keys(wn).filter(function (n) { return zn[i][n]; }).map(function (n) { return wn[n]; }), kz = normText(zKuerzel(w)) === normText(zKuerzel(z)); if (!nr.length && !kz) return;
      paare.push({ k: 'gleich:' + w.id + ':' + z.id, weg: w, ziel: z, rang: nr.length * 2 + (kz ? 1 : 0), grund: [nr.length ? (nr.length === 1 ? 'gleiche Auftragsnummer ' : 'gleiche Auftragsnummern ') + nr.join(', ') : '', kz ? 'gleiches Kürzel ' + zKuerzel(z) : ''].filter(Boolean).join(', ') });
    });
  });
  const belegt = {}, frei = function (p) { return !belegt[p.weg.id] && !belegt[p.ziel.id]; };
  paare.sort(function (a, b) { return b.rang - a.rang; });
  return paare.filter(function (p) { if (!frei(p)) return false; p.antwort = wahl[p.k] || ''; if (p.antwort !== 'nein') belegt[p.weg.id] = belegt[p.ziel.id] = true; return true; });
}

// Derselbe Mitarbeiter am selben Tag auf beiden Seiten mit überschneidenden Zeiten in verschiedenen Aufträgen, je Mitarbeiter und Tag
// eine Frage. Was sich schon innerhalb eines Kunden überschnitten hat, bleibt unberührt, auch wenn ein Eintrag dabei durch den desselben
// Auftrags ersetzt wird. gilt(z) = Zeiteintrag zählt mit
function zeitenUeberschneidungen(weg, ziel, gilt, ersetzt) {
  const kreuzt = function (x, y) { return !!(x && y && minutenDoppelt(x, y)); };
  const liste = function (kid) { const l = []; vonKunde('auftraege', kid).forEach(function (a) { a.zeiten.forEach(function (z) { if (z.von && z.bis && gilt(z)) l.push({ a: a, z: z }); }); }); return l; };
  const tage = {}, zl = liste(ziel.id);
  liste(weg.id).forEach(function (w) { zl.forEach(function (x) {
    if (w.z.mitarbeiterId !== x.z.mitarbeiterId || w.z.datum !== x.z.datum) return; if (!kreuzt(w.z, x.z) || kreuzt(ersetzt[w.z.id], x.z) || kreuzt(ersetzt[x.z.id], w.z)) return;
    const k = 'ueber:' + w.z.mitarbeiterId + ':' + w.z.datum, u = tage[k] = tage[k] || { k: k, ma: w.z.mitarbeiterId, datum: w.z.datum, ziel: [], weg: [] };
    if (u.weg.indexOf(w) < 0) u.weg.push(w); if (u.ziel.indexOf(x) < 0) u.ziel.push(x);
  }); });
  return Object.keys(tage).map(function (k) { return tage[k]; }).sort(function (a, b) { return a.datum.localeCompare(b.datum) || maName(a.ma).localeCompare(maName(b.ma), 'de'); });
}

// Was passiert beim Zusammenführen? Grundlage für das Fenster und die Ausführung. wahl = bisherige Antworten
function kundenPlan(weg, ziel, wahl) {
  wahl = wahl || {}; const plan = { zentralen: [], pruefungen: [], auftraege: [] }; const zMap = {}, pMap = {};
  const partner = function (liste, passt) { const i = liste.findIndex(passt); return i < 0 ? null : liste.splice(i, 1)[0]; }; // jedes Ziel nur einmal
  const zl = zentralenVon(ziel.id), pl = vonKunde('pruefungen', ziel.id), al = vonKunde('auftraege', ziel.id);
  zentralenVon(weg.id).forEach(function (w) { plan.zentralen.push({ weg: w, ziel: tpNorm(w.tp) ? partner(zl, function (x) { return tpNorm(x.tp) === tpNorm(w.tp); }) : null }); });
  plan.gleich = zentralenNachfragen(plan.zentralen.filter(function (e) { return !e.ziel; }).map(function (e) { return e.weg; }), zl, wahl);
  plan.gleich.forEach(function (p) { if (p.antwort !== 'ziel' && p.antwort !== 'weg') return; const e = plan.zentralen.find(function (x) { return x.weg === p.weg; }); e.ziel = p.ziel; e.bestaetigt = true; e.tp = p[p.antwort].tp; });
  plan.zentralen.forEach(function (e) {
    const w = e.weg, z = e.ziel; if (!z) return;
    zMap[w.id] = z.id; e.paare = melderPaare(w, z);
    const anders = function (p) { return ['gruppe', 'melder', 'typ', 'ort', 'modul', 'loop', 'adresse'].some(function (f) { return normText(p[0][f] == null ? '' : p[0][f]) !== normText(p[1][f] == null ? '' : p[1][f]); }); };
    // Zeilen nur auf einer Seite, dazu wie viele davon Haken haben (die fallen mit der Zeile aus der Prüfliste, wenn der andere Aufbau gilt)
    const mitHaken = function (x, i) { const da = {}; e.paare.forEach(function (p) { da[p[i].id] = true; }); return x.melder.filter(function (r) { return !da[r.id] && r.art !== 'manuell' && Object.keys(x.pruefjahre || {}).some(function (j) { const hk = (x.pruefjahre[j].haken || {})[r.id] || {}; return Object.keys(hk).some(function (q) { return hk[q]; }); }); }).length; };
    e.hakenWeg = mitHaken(w, 0); e.hakenZiel = mitHaken(z, 1);
    e.nurWeg = w.melder.length - e.paare.length; e.nurZiel = z.melder.length - e.paare.length; e.anders = e.paare.filter(anders).length;
    e.frageAufbau = !!(w.melder.length && z.melder.length && (e.nurWeg || e.nurZiel || e.anders));
    const um = {}; e.paare.forEach(function (p) { if (p[0].id !== p[1].id) um[p[0].id] = p[1].id; });
    e.unterschiede = { haken: 0, bem: 0, kopf: 0, bsp: [] };
    Object.keys(w.pruefjahre || {}).forEach(function (j) { if (!z.pruefjahre[j]) return; pjUnterschiede(z.pruefjahre[j], pjUmschluesseln(w.pruefjahre[j], um), e.unterschiede, z.melder); });
    e.frageListe = !!(e.unterschiede.haken || e.unterschiede.bem || e.unterschiede.kopf);
  });
  vonKunde('pruefungen', weg.id).sort(neuestePruefungZuerst).forEach(function (w) {
    const gleich = function (x) { return prNr(x) === prNr(w); };
    const z = partner(pl, function (x) { return gleich(x) && prArt(x) === prArt(w); }) || partner(pl, gleich);
    plan.pruefungen.push({ weg: w, ziel: z, frageArt: !!z && prArt(z) !== prArt(w), wiederOffen: !!z && eingefroren(z) !== eingefroren(w) }); if (z) pMap[w.id] = z.id;
  });
  vonKunde('auftraege', weg.id).forEach(function (w) {
    const nr = normText(w.auftragsnummer), passt = function (a, b, map) { return !a || !b || (map[a] || a) === b; };
    const z = nr ? partner(al, function (x) { return normText(x.auftragsnummer) === nr && x.art === w.art && passt(w.zentraleId, x.zentraleId, zMap) && passt(w.pruefungId, x.pruefungId, pMap); }) : null;
    const e = { weg: w, ziel: z, doppelt: [], konflikte: [] }; plan.auftraege.push(e); if (!z) return;
    w.zeiten.forEach(function (zw) {
      const zz = z.zeiten.find(function (x) { return x.mitarbeiterId === zw.mitarbeiterId && x.datum === zw.datum; }); if (!zz) return;
      const gl = (zz.von || '') === (zw.von || '') && (zz.bis || '') === (zw.bis || '') && (+zz.pauseMin || 0) === (+zw.pauseMin || 0) && (+zz.std || 0) === (+zw.std || 0);
      (gl ? e.doppelt : e.konflikte).push({ weg: zw, ziel: zz });
    });
  });
  // Welche Zeiteinträge fallen nach den bisherigen Antworten weg? (gleiche zählen einmal, bei offener Frage zählt vorerst der bleibende)
  const raus = {}, strittig = {}, ersetzt = {}; // ersetzt: gültiger Eintrag → der andere desselben Tages und Auftrags
  plan.auftraege.forEach(function (e) {
    e.doppelt.forEach(function (k) { raus[k.weg.id] = true; ersetzt[k.ziel.id] = k.weg; });
    e.konflikte.forEach(function (k) { const w = wahl['zeit:' + k.weg.id]; if (!w) strittig[k.ziel.id] = strittig[k.weg.id] = true; const g = w === 'weg' ? k.weg : k.ziel, v = w === 'weg' ? k.ziel : k.weg; raus[v.id] = true; ersetzt[g.id] = v; });
  });
  plan.ueberschneidungen = zeitenUeberschneidungen(weg, ziel, function (z) { return !raus[z.id] && !strittig[z.id]; }, ersetzt);
  plan.ueberschneidungen.forEach(function (u) { const w = wahl[u.k]; if (w === 'ziel' || w === 'weg') u[w === 'ziel' ? 'weg' : 'ziel'].forEach(function (x) { raus[x.z.id] = true; }); });
  const bleibt = function (z) { return !raus[z.id]; }, neu = function (l) { return l.filter(function (e) { return !e.ziel; }).length; }, auZiel = vonKunde('auftraege', ziel.id);
  plan.danach = { zentralen: zentralenVon(ziel.id).length + neu(plan.zentralen), pruefungen: vonKunde('pruefungen', ziel.id).length + neu(plan.pruefungen), auftraege: auZiel.length + neu(plan.auftraege), std: auZiel.concat(vonKunde('auftraege', weg.id)).reduce(function (s, a) { return s + stdSumme(a.zeiten.filter(bleibt)); }, 0) };
  // Fragen in fester Reihenfolge: { k: Schlüssel, titel, klein, ziel, weg, beide } – Antwort 'ziel' oder 'weg', mit beide auch 'beide'
  plan.fragen = [];
  const aufbauText = function (z) { return mehrzahl(z.melder.length, 'Zeile', 'Zeilen') + (z.reportName ? ', Report ' + z.reportName + (z.reportDatum ? ' (' + de(z.reportDatum) + ')' : '') : ', ohne Report'); };
  plan.zentralen.forEach(function (e) {
    if (e.frageAufbau) plan.fragen.push({ k: 'aufbau:' + e.weg.id, titel: 'Aufbau ' + zKuerzel(e.ziel), klein: (e.tp || e.ziel.tp) + ' · ' + [e.nurZiel ? mehrzahl(e.nurZiel, 'Zeile', 'Zeilen') + ' nur beim bleibenden Kunden' + (e.hakenZiel ? ' (' + e.hakenZiel + ' mit Haken)' : '') : '', e.nurWeg ? mehrzahl(e.nurWeg, 'Zeile', 'Zeilen') + ' nur beim doppelten' + (e.hakenWeg ? ' (' + e.hakenWeg + ' mit Haken)' : '') : '', e.anders ? e.anders + ' mit anderen Angaben' : ''].filter(Boolean).join(', '), ziel: aufbauText(e.ziel), weg: aufbauText(e.weg) });
    const u = e.unterschiede;
    const bsp = function (i) { return u.bsp.map(function (x) { return x[i]; }).join('; ') + (u.haken + u.bem + u.kopf > u.bsp.length ? ' …' : ''); };
    if (e.frageListe) plan.fragen.push({ k: 'liste:' + e.weg.id, titel: 'Prüfliste ' + zKuerzel(e.ziel), klein: 'verschieden: ' + [u.haken ? mehrzahl(u.haken, 'Haken', 'Haken') : '', u.bem ? mehrzahl(u.bem, 'Bemerkung', 'Bemerkungen') : '', u.kopf ? mehrzahl(u.kopf, 'Kopffeld', 'Kopffelder') : ''].filter(Boolean).join(', '), ziel: bsp(0), weg: bsp(1) });
  });
  plan.pruefungen.forEach(function (e) { if (e.frageArt) plan.fragen.push({ k: 'art:' + e.weg.id, titel: 'Prüfung Q' + e.ziel.quartal + '/' + e.ziel.jahr, klein: 'je Quartal gibt es eine Prüfung', ziel: prArt(e.ziel), weg: prArt(e.weg) }); });
  plan.auftraege.forEach(function (e) { e.konflikte.forEach(function (k) { plan.fragen.push({ k: 'zeit:' + k.weg.id, titel: de(k.weg.datum) + ' · ' + maName(k.weg.mitarbeiterId), klein: 'Zeiten im Auftrag ' + auftragNr(e.ziel), ziel: zeitKurz(k.ziel), weg: zeitKurz(k.weg) }); }); });
  plan.ueberschneidungen.forEach(function (u) {
    const text = function (l) { return l.map(function (x) { const z = x.a.zentraleId && finde('anlagen', x.a.zentraleId); return (z ? zKuerzel(z) + ' ' : '') + auftragNr(x.a) + ': ' + zeitKurz(x.z); }).join('; '); };
    plan.fragen.push({ k: u.k, titel: de(u.datum) + ' · ' + maName(u.ma), klein: 'Zeiten überschneiden sich', ziel: text(u.ziel), weg: text(u.weg), beide: 'Beide behalten, zusammen ' + stdKurz(stdSumme(u.ziel.concat(u.weg).map(function (x) { return x.z; }))) });
  });
  plan.auftraege.forEach(function (e) {
    const a = e.ziel && Number(e.ziel.richtzeit) || 0, b = Number(e.weg.richtzeit) || 0; if (!a || !b || a === b) return;
    const i = stdSumme(e.ziel.zeiten.concat(e.weg.zeiten).filter(bleibt)), text = function (r) { return stdKurz(r) + ' (Belastung ' + Math.round(i / r * 100) + ' %)'; };
    plan.fragen.push({ k: 'richtzeit:' + e.weg.id, titel: 'Richtzeit ' + auftragNr(e.ziel), klein: 'verbraucht zusammen ' + stdKurz(i), ziel: text(a), weg: text(b) });
  });
  plan.offen = function (w) { return plan.gleich.concat(plan.fragen).filter(function (f) { return !w[f.k]; }).length; }; // so viele Antworten fehlen noch
  return plan;
}
// Status des gemeinsamen Auftrags: abgeschlossen nur, wenn beide es sind
function statusZusammen(z, w) { return z.status === 'abgeschlossen' && w.status !== 'abgeschlossen' ? w.status : z.status; }
// alt geht in neu auf und bleibt als Verweis stehen (siehe daten.js, verweiseAnwenden)
function verweisSetzen(alt, neu, t) { alt.geloescht = true; delete alt.geloeschtAm; delete alt.geloeschtMit; alt.zusammengefuehrtMit = neu.id; alt.zusammenVonHand = true; alt.zusammenAm = new Date(t).toISOString(); alt.geaendert = t; neu.geaendert = t; }
// Zwei Prüfungen desselben Quartals werden eine (Kunden zusammenführen; seit 1.9.1 auch vom Kundenblatt aus). wegGilt: { art, aufbau(zid),
// liste(zid) } = wo Verschiedenes steht, gilt die Angabe von w. Den Verweis setzt der Aufrufer.
function pruefungenVereinen(w, z, wegGilt, t) {
  const st = stempelMerken(z); if (wegGilt.art) pruefungArtVon(z, w);
  if (eingefroren(z) && eingefroren(w)) w.stand.zentralen.forEach(function (x) { // beide abgeschlossen: ein gemeinsamer eingefrorener Stand
    const s = standEintrag(z, x.id); if (!s) { z.stand.zentralen.push(x); return; }
    if (!s.melder.length || wegGilt.aufbau(x.id)) s.melder = x.melder;
    s.pj = pjVereinen(s.pj, x.pj, wegGilt.liste(x.id), t);
  }); else { // sonst ist die gemeinsame Prüfung offen und nutzt den heutigen Aufbau; Haken der eingefrorenen Stände gehen mit
    [z, w].forEach(function (p) { ((p.stand || {}).zentralen || []).forEach(function (x) { const a = finde('anlagen', x.id); if (a && !a.geloescht) { a.pruefjahre[p.jahr] = pjVereinen(a.pruefjahre[p.jahr], pjNurQuartal(x.pj, p.quartal), false, t); a.geaendert = t; } }); });
    delete z.stand; z.status = 'offen';
  }
  (w.mitarbeiter || []).forEach(function (m) { maDazu(z, m); }); delete z.teamVorschlag;
  if (w.beginn && (!z.beginn || w.beginn < z.beginn)) z.beginn = w.beginn; if (w.ende && (!z.ende || w.ende > z.ende)) z.ende = w.ende;
  planZusammen(w, z); z.notiz = textZusammen(z.notiz, w.notiz, ' · '); delete w.stand; st(t); feldStempel(z, 'status', t);
}
// wahl: { Frage-Schlüssel: 'ziel' | 'weg' }, bei „dieselbe Zentrale?“ auch 'nein', bei Überschneidungen auch 'beide'
function kundenZusammenAusfuehren(weg, ziel, wahl) {
  const plan = kundenPlan(weg, ziel, wahl), t = Date.now();
  const verweis = function (alt, neu) { verweisSetzen(alt, neu, t); };
  // 1. Zentralen
  plan.zentralen.forEach(function (e) {
    const w = e.weg, z = e.ziel;
    if (normText(w.objekt) === normText(weg.name)) w.objekt = ziel.name; // steht als Objekt im Export
    if (!z) return; const st = stempelMerken(z); if (e.tp) z.tp = e.tp;
    const wegAufbau = w.melder.length > 0 && (!z.melder.length || (e.frageAufbau && wahl['aufbau:' + w.id] === 'weg'));
    // Zeilen-IDs: gültig sind die des gewählten Aufbaus, die Einträge der anderen Seite werden umgeschrieben
    const umW = {}, umZ = {}; e.paare.forEach(function (p) { if (p[0].id === p[1].id) return; if (wegAufbau) umZ[p[1].id] = p[0].id; else umW[p[0].id] = p[1].id; });
    const wm = zeilenUmschluesseln(w.melder, umW), zm = zeilenUmschluesseln(z.melder, umZ); const basis = wegAufbau ? wm : zm;
    z.melder = melderVereinen(basis, wegAufbau ? zm : wm, t);
    if (wegAufbau) ['report', 'gwAnzahl', 'gwListe', 'reportName', 'reportDatum'].forEach(function (f) { if (w[f] !== undefined) z[f] = w[f]; else if (f === 'gwAnzahl') z[f] = {}; else delete z[f]; });
    Object.keys(z.pruefjahre).forEach(function (j) { z.pruefjahre[j] = pjUmschluesseln(z.pruefjahre[j], umZ); });
    Object.keys(w.pruefjahre || {}).forEach(function (j) { z.pruefjahre[j] = pjVereinen(z.pruefjahre[j], pjUmschluesseln(w.pruefjahre[j], umW), wahl['liste:' + w.id] === 'weg', t); });
    felderErgaenzen(z, w, ['name', 'zentrale', 'installationsort', 'objekt', 'loeschanlage']); z.notiz = textZusammen(z.notiz, w.notiz, ' · '); z.hinweise = textZusammen(z.hinweise, w.hinweise, '\n');
    listenVereinen(z, w, t); st(t);
    verweis(w, z); if (Object.keys(umW).length) w.melderZuordnung = umW; if (Object.keys(umZ).length) w.melderZuordnungZiel = umZ;
    w.melder = []; w.pruefjahre = {}; w.gwAnzahl = {}; ZENTRALE_LISTEN.forEach(function (l) { delete w[l.feld]; }); delete w.report; delete w.gwListe; // Inhalt steht jetzt in der anderen Zentrale
  });
  // 2. Überschneidende Zeiten: die nicht gewählte Seite entfällt (mit Vermerk, damit ein Import sie nicht zurückbringt)
  plan.ueberschneidungen.forEach(function (u) { const w = wahl[u.k]; if (w !== 'ziel' && w !== 'weg') return; u[w === 'ziel' ? 'weg' : 'ziel'].forEach(function (x) { const i = x.a.zeiten.indexOf(x.z); if (i >= 0) { zeitEntfernen(x.a, i); x.a.geaendert = t; } }); });
  // 3. Aufträge mit gleicher Nummer
  plan.auftraege.forEach(function (e) {
    const w = e.weg, z = e.ziel; if (!z) return; const raus = {};
    // Der gültige Eintrag bekommt den neuen Zeitstempel: sonst könnte ein Import alter Daten beide Einträge des Tages als ersetzt ansehen
    e.doppelt.forEach(function (k) { raus[k.weg.id] = true; k.ziel.geaendert = t; });
    e.konflikte.forEach(function (k) { if (wahl['zeit:' + k.weg.id] === 'weg') zeitEntfernen(z, z.zeiten.indexOf(k.ziel)); else { raus[k.weg.id] = true; k.ziel.geaendert = t; } });
    z.zeitenGeloescht = Object.assign({}, w.zeitenGeloescht, z.zeitenGeloescht);
    w.zeiten.forEach(function (x) { if (raus[x.id]) z.zeitenGeloescht[x.id] = t; else zeitSetzen(z, -1, x); }); if (!Object.keys(z.zeitenGeloescht).length) delete z.zeitenGeloescht;
    (w.mitarbeiter || []).forEach(function (m) { maDazu(z, m); });
    if (wahl['richtzeit:' + w.id] === 'weg') z.richtzeit = w.richtzeit;
    felderErgaenzen(z, w, ['beschreibung', 'richtzeit', 'beginn', 'ende', 'zentraleId', 'pruefungId']); z.notiz = textZusammen(z.notiz, w.notiz, ' · ');
    z.status = statusZusammen(z, w);
    verweis(w, z); w.zeiten = []; w.mitarbeiter = [];
  });
  // 4. Kunde, dann alle Bezüge umhängen (auch im Papierkorb und in eingefrorenen Ständen)
  const st = stempelMerken(ziel); felderErgaenzen(ziel, weg, ['strasse', 'plz', 'ort']); ziel.notiz = textZusammen(ziel.notiz, weg.notiz, ' · '); ziel.hinweise = textZusammen(ziel.hinweise, weg.hinweise, '\n'); kontakteErgaenzen(ziel, weg); st(t);
  if (ziel.nichtGleich) { ziel.nichtGleich = ziel.nichtGleich.filter(function (x) { return x !== weg.id; }); if (!ziel.nichtGleich.length) delete ziel.nichtGleich; }
  verweis(weg, ziel); verweiseAnwenden(D, verweiseSammeln(D), null, t);
  // 5. Prüfungen im selben Quartal
  plan.pruefungen.forEach(function (e) {
    const w = e.weg, z = e.ziel; if (!z) return;
    const zp = function (zid) { return (plan.zentralen.find(function (y) { return y.ziel && y.ziel.id === zid; }) || { weg: {} }).weg.id; };
    pruefungenVereinen(w, z, { art: e.frageArt && wahl['art:' + w.id] === 'weg', aufbau: function (zid) { return wahl['aufbau:' + zp(zid)] === 'weg'; }, liste: function (zid) { return wahl['liste:' + zp(zid)] === 'weg'; } }, t); verweis(w, z);
  });
  verweiseAnwenden(D, verweiseSammeln(D), null, t);
}

AKT.wiederDaOk = function (b) { const k = finde('kunden', b.dataset.id); if (!k) return; delete k.wiederDa; feldStempel(k, 'wiederDa'); touch(k); neuZeichnen(); };
// ---------- Doppelte Prüfung zusammenführen (1.9.1) ----------
AKT.pruefungNichtGleich = function (b) {
  const p = finde('pruefungen', b.dataset.id); if (!p) return;
  p.nichtGleich = ohneDoppelte((p.nichtGleich || []).concat([b.dataset.ziel])); touch(p); neuZeichnen(); toast('Gemerkt: Das sind zwei verschiedene Prüfungen.', 'ok');
};
AKT.pruefungZusammen = function (b) {
  const l = [finde('pruefungen', b.dataset.id), finde('pruefungen', b.dataset.ziel)].sort(function (x, y) { return x && y && x.id < y.id ? -1 : 1; }); if (l.some(function (p) { return !p || p.geloescht; })) return neuZeichnen();
  // Es bleibt die mit mehr Aufträgen (bei gleich vielen auf jedem PC dieselbe); Zeitraum, Team, Notiz und Planung kommen von beiden
  const gew = l.map(function (p) { return auftraegeDerPruefung(p).alle.length; }), z = gew[1] > gew[0] ? l[1] : l[0], w = z === l[0] ? l[1] : l[0], zu = [z, w].filter(eingefroren), arten = prArt(z) !== prArt(w), wo = 'Q' + z.quartal + '/' + z.jahr;
  const punkte = ['Alle Aufträge mit ihren Zeiten gehören danach zu dieser einen Prüfung (' + mehrzahl(gew[0] + gew[1], 'Auftrag', 'Aufträge') + ').', 'Team, Planung und Notizen kommen von beiden, der Zeitraum reicht vom frühesten Beginn bis zum spätesten Ende.', 'Haken und Bemerkungen in den Prüflisten bleiben erhalten.'];
  dialog('<h3>Prüfungen zusammenführen?</h3><p class="hinweis">' + h(kundeName(z.kundeId)) + '</p><ul class="umfang">' + [z, w].map(function (p) { return '<li><b>' + h(pruefungKurz(p)) + '</b>: ' + h(pruefungUmfang(p)) + '</li>'; }).join('') + '</ul><p>Aus den beiden wird eine:</p><ul class="umfang">' + punkte.map(function (x) { return '<li>' + h(x) + '</li>'; }).join('') + '</ul>' +
    (arten ? feld('Welche Art gilt?', sel('', prArt(z), [prArt(z), prArt(w)], null, 'id="pzArt"')) : '') +
    (zu.length === 1 ? '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Nur eine der beiden ist abgeschlossen. Die gemeinsame Prüfung ist danach wieder offen und nutzt den heutigen Aufbau der Zentralen.</div>' : '') +
    '<p class="hinweis">Vorher wird eine Sicherung angelegt (Art „Vor Zusammenführen“).</p>' + dlgLeiste('Zusammenführen'), async function () {
    const art = arten ? $('#pzArt').value : prArt(z), stand = zu.length, gesichert = await standSichern('vor-zusammenfuehren'); if (!gesichert) return;
    if (z.geloescht || w.geloescht || [z, w].filter(eingefroren).length !== stand) { toast('Die Prüfungen haben sich inzwischen geändert. Bitte noch einmal prüfen.', 'fehler'); return neuZeichnen(); }
    const t = Date.now(); pruefungenVereinen(w, z, { art: art !== prArt(z), aufbau: function () { return false; }, liste: function () { return false; } }, t);
    verweisSetzen(w, z, t); verweiseAnwenden(D, verweiseSammeln(D), null, t); await jetztSpeichern(); neuZeichnen();
    toast('Prüfungen ' + wo + ' zusammengeführt. Sicherung: ' + (ordnerHandle ? 'daten/sicherungen/' + gesichert : 'Downloads (' + gesichert + ')') + '.', 'ok');
  });
};

// ---------- Hinweis „vielleicht derselbe Kunde“ auf der Startseite ----------
// Gleicher Technischer Platz oder Name und Ort fast gleich. Rechtsformen zählen beim Namen nicht mit; „Werk 1“ und „Werk 2“
// (andere Zahl oder anderer Einzelbuchstabe) gelten nie als ähnlich. „Sind verschiedene Kunden“ merkt sich das Paar (nichtGleich).
function kundeNameKern(n) {
  const w = normText(n).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' '), k = w.filter(function (x) { return ['gmbh', 'mbh', 'co', 'kg', 'kgaa', 'ag', 'se', 'ohg', 'gbr', 'ug', 'ev', 'und'].indexOf(x) < 0; });
  return k.length ? k : w;
}
function fastGleich(a, b) { // höchstens 1–2 Buchstaben anders oder zwei benachbarte vertauscht
  if (a === b) return true; const kurz = Math.min(a.length, b.length); if (kurz < 4 || Math.abs(a.length - b.length) > 2) return false;
  let i = 0; while (a[i] === b[i]) i++; if (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)) return true;
  return levenshtein(a, b) <= (kurz < 7 ? 1 : 2);
}
function kundeAehnlich(a, b) { // a, b: { k: Kunde, w: Namenswörter, tps: [] } → Grund als Text oder ''
  if ((a.k.nichtGleich || []).indexOf(b.k.id) >= 0 || (b.k.nichtGleich || []).indexOf(a.k.id) >= 0) return '';
  const tp = a.tps.filter(function (x) { return b.tps.indexOf(x) >= 0; }); if (tp.length) return 'gleicher Technischer Platz ' + tp[0] + (tp.length > 1 ? ' und ' + (tp.length - 1) + ' weitere' : '');
  const na = a.w.join(''), nb = b.w.join(''); if (!na || !nb) return '';
  const zeichen = function (w) { return w.filter(function (x) { return /\d/.test(x) || x.length === 1; }).join('|'); };
  if (na !== nb && (zeichen(a.w) !== zeichen(b.w) || !fastGleich(na, nb))) return '';
  const oa = normText(a.k.ort), ob = normText(b.k.ort);
  if (!oa || !ob) return na === nb ? 'gleicher Name' : '';
  return fastGleich(oa, ob) ? 'Name und Ort (fast) gleich' : '';
}
function kundenAehnlichePaare() {
  const tps = {}; alle('anlagen').forEach(function (z) { const t = tpNorm(z.tp); if (t) (tps[z.kundeId] = tps[z.kundeId] || []).push(t); });
  const l = alle('kunden').map(function (k) { return { k: k, w: kundeNameKern(k.name), tps: tps[k.id] || [] }; }).sort(function (a, b) { return String(a.k.name).localeCompare(String(b.k.name), 'de'); }); const p = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const g = kundeAehnlich(l[i], l[j]); if (g) p.push({ a: l[i].k, b: l[j].k, grund: g }); }
  return p;
}
function kundeUmfang(id) { const au = vonKunde('auftraege', id); return { zentralen: zentralenVon(id).length, melder: zentralenVon(id).reduce(function (s, z) { return s + z.melder.length; }, 0), pruefungen: vonKunde('pruefungen', id).length, auftraege: au.length, zeiten: au.reduce(function (s, a) { return s + a.zeiten.length; }, 0), std: summen(au).ist }; }
// genau = auch die letzte Änderung nennen, damit sich gleichnamige Kunden unterscheiden lassen
function kundeKurz(k, genau) {
  const u = kundeUmfang(k.id), t = genau ? Math.max.apply(null, [k].concat(zentralenVon(k.id), vonKunde('pruefungen', k.id), vonKunde('auftraege', k.id)).map(function (x) { return x.geaendert || 0; })) : 0;
  return [String(k.ort || '').trim() || 'Ort fehlt', mehrzahl(u.zentralen, 'Zentrale', 'Zentralen'), mehrzahl(u.pruefungen, 'Prüfung', 'Prüfungen'), mehrzahl(u.auftraege, 'Auftrag', 'Aufträge')].concat(t ? ['zuletzt geändert ' + new Date(t).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })] : []).join(', ');
}
function gleicherName(a, b) { return normText(a.name) === normText(b.name); }
// Name, bei Namensgleichheit mit dem Umfang dahinter
function kundeUnterscheiden(k, anderer) { if (!anderer || !gleicherName(k, anderer)) return k.name; const u = kundeUmfang(k.id); return k.name + ' (' + mehrzahl(u.zentralen, 'Zentrale', 'Zentralen') + ', ' + mehrzahl(u.auftraege, 'Auftrag', 'Aufträge') + ')'; }
function kundenAehnlichHtml() {
  const paare = kundenAehnlichePaare(); if (!paare.length) return '';
  const zeile = function (p) {
    // vorgeschlagen bleibt der Kunde mit mehr Prüfungen, Aufträgen und Meldern (im Fenster änderbar)
    const gew = function (k) { const u = kundeUmfang(k.id); return (u.pruefungen + u.auftraege) * 1000 + u.melder + u.zentralen; }; const ziel = gew(p.a) >= gew(p.b) ? p.a : p.b, weg = ziel === p.a ? p.b : p.a;
    const name = function (k) { return '<a href="#/kunde/' + k.id + '"><b>' + h(k.name) + '</b></a> <small class="hinweis">(' + h(kundeKurz(k, gleicherName(p.a, p.b))) + ')</small>'; };
    return '<div class="mapaar"><span>' + name(weg) + ' und ' + name(ziel) + '<br><small class="hinweis">Grund: ' + h(p.grund) + '</small></span> <button class="btn klein" data-a="kundeZusammen" data-id="' + weg.id + '" data-ziel="' + ziel.id + '">Zusammenführen …</button> <button class="btn klein dezent" data-a="kundeNichtGleich" data-a1="' + p.a.id + '" data-a2="' + p.b.id + '">Sind verschiedene Kunden</button></div>';
  };
  return '<div class="hinweisbox pruefen maaehnlich kdaehnlich"><b>Bitte prüfen: Vielleicht derselbe Kunde, doppelt angelegt?</b>' + paare.slice(0, 3).map(zeile).join('') +
    (paare.length > 3 ? '<details><summary>' + mehrzahl(paare.length - 3, 'weiteres Paar', 'weitere Paare') + '</summary>' + paare.slice(3).map(zeile).join('') + '</details>' : '') + '</div>';
}
AKT.kundeNichtGleich = function (b) {
  const a = finde('kunden', b.dataset.a1), c = finde('kunden', b.dataset.a2); if (!a || !c) return;
  a.nichtGleich = ohneDoppelte((a.nichtGleich || []).concat([c.id])); touch(a); neuZeichnen(); toast('Gemerkt: „' + a.name + '“ und „' + c.name + '“ sind verschiedene Kunden.', 'ok');
};
AKT.kundeZusammen = function (b) { kundeZusammenDialog(b.dataset.id, b.dataset.ziel || ''); };
function kundeZusammenDialog(wegId, zielId, wahl) {
  const weg = finde('kunden', wegId); if (!weg || weg.geloescht) return;
  const andere = alle('kunden').filter(function (k) { return k.id !== weg.id; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'de'); });
  const vorschlag = kundenAehnlichePaare().filter(function (p) { return p.a.id === weg.id || p.b.id === weg.id; }).map(function (p) { return p.a.id === weg.id ? p.b : p.a; });
  const ziel = zielId ? finde('kunden', zielId) : null, u = kundeUmfang(weg.id), plan = ziel ? kundenPlan(weg, ziel, wahl) : null; wahl = wahl || {};
  const mehrfach = function (k) { return gleicherName(k, weg) || andere.some(function (x) { return x !== k && gleicherName(x, k); }); }, wName = kundeUnterscheiden(weg, ziel), zNam = ziel ? kundeUnterscheiden(ziel, weg) : '';
  const opt = function (k) { return '<option value="' + k.id + '"' + (ziel && ziel.id === k.id ? ' selected' : '') + '>' + h(k.name + ' (' + kundeKurz(k, mehrfach(k)) + ')') + '</option>'; };
  let inhalt = '';
  if (plan) {
    const vereint = function (l) { return l.filter(function (e) { return e.ziel; }); };
    const zv = vereint(plan.zentralen), zg = zv.filter(function (e) { return !e.bestaetigt; }), zb = zv.filter(function (e) { return e.bestaetigt; }), pv = vereint(plan.pruefungen), av = vereint(plan.auftraege), doppelt = plan.auftraege.reduce(function (s, e) { return s + e.doppelt.length; }, 0);
    const punkte = [
      mehrzahl(u.zentralen, 'Zentrale', 'Zentralen') + (zg.length ? ', davon mit gleichem Technischen Platz vereint: ' + zg.map(function (e) { return zKuerzel(e.ziel) + ' (' + e.ziel.tp + ')'; }).join(', ') : '') + (zb.length ? ', davon nach deiner Antwort vereint: ' + zb.map(function (e) { return zKuerzel(e.ziel) + (e.tp ? ' (' + e.tp + ')' : ''); }).join(', ') : ''),
      mehrzahl(u.pruefungen, 'Prüfung', 'Prüfungen') + (pv.length ? ', davon im selben Quartal zu einer vereint: ' + pv.map(function (e) { return 'Q' + e.ziel.quartal + '/' + e.ziel.jahr; }).join(', ') : ''),
      mehrzahl(u.auftraege, 'Auftrag', 'Aufträge') + ' mit ' + mehrzahl(u.zeiten, 'Zeiteintrag', 'Zeiteinträgen') + ' (' + stdKurz(u.std) + ')' + (av.length ? ', davon mit gleicher Auftragsnummer vereint: ' + av.map(function (e) { return auftragNr(e.ziel); }).join(', ') : '') + (doppelt ? '. ' + mehrzahl(doppelt, 'Zeiteintrag ist', 'Zeiteinträge sind') + ' auf beiden Seiten gleich und ' + (doppelt === 1 ? 'zählt' : 'zählen') + ' nur einmal' : '')];
    const achtung = pv.filter(function (e) { return e.wiederOffen; }).map(function (e) { return 'Q' + e.ziel.quartal + '/' + e.ziel.jahr + ' ist nur bei einem der beiden abgeschlossen. Die gemeinsame Prüfung ist danach wieder offen und nutzt den heutigen Aufbau der Zentralen.'; });
    const klein = []; // Angaben, bei denen einfach die des bleibenden Kunden gelten
    zv.forEach(function (e) { ['name', 'zentrale', 'installationsort'].forEach(function (f) { const a = normText(e.ziel[f]), b = normText(e.weg[f]); if (a && b && a !== b) klein.push('Zentrale ' + zKuerzel(e.ziel) + ': Es bleibt ' + { name: 'die Bezeichnung', zentrale: 'der Typ', installationsort: 'der Installationsort' }[f] + ' „' + e.ziel[f] + '“ (beim doppelten „' + e.weg[f] + '“).'); }); });
    // abgeschlossene Aufträge, die durch das Vereinen wieder offen sind
    const auf = {}; av.forEach(function (e) { const st = statusZusammen(e.ziel, e.weg); if (st !== 'abgeschlossen' && (e.ziel.status === 'abgeschlossen' || e.weg.status === 'abgeschlossen')) (auf[st] = auf[st] || []).push(auftragNr(e.ziel)); });
    Object.keys(auf).forEach(function (st) { achtung.push((auf[st].length === 1 ? 'Auftrag ' : 'Aufträge ') + auf[st].join(', ') + (auf[st].length === 1 ? ' ist' : ' sind') + ' nur bei einem der beiden abgeschlossen und danach wieder „' + st + '“.'); });
    const beantwortet = plan.gleich.every(function (p) { return p.antwort; }); // vorher steht noch nicht fest, was doppelt bleibt
    const nz = {}, nrn = function (l) { l.forEach(function (a) { const n = normText(a.auftragsnummer); if (n) (nz[n] = nz[n] || []).push(a.auftragsnummer); }); }; nrn(vonKunde('auftraege', ziel.id)); nrn(plan.auftraege.filter(function (e) { return !e.ziel; }).map(function (e) { return e.weg; }));
    const nd = Object.keys(nz).filter(function (n) { return nz[n].length > 1; }); if (beantwortet && nd.length) achtung.push('Danach mehrfach vorhanden: ' + (nd.length === 1 ? 'Auftragsnummer ' : 'Auftragsnummern ') + nd.map(function (n) { return nz[n][0]; }).join(', ') + ' (andere Zentrale, Art oder Prüfung).');
    const fest = zb.filter(function (e) { return alle('pruefungen').some(function (p) { return eingefroren(p) && ((p.stand || {}).zentralen || []).some(function (x) { return (x.id === e.ziel.id || x.id === e.weg.id) && tpNorm((x.kopf || {}).tp) !== tpNorm(e.tp); }); }); });
    if (fest.length) achtung.push('Abgeschlossene Prüfungen bleiben eingefroren und behalten im Export den bisherigen Technischen Platz: ' + fest.map(function (e) { return zKuerzel(e.ziel); }).join(', ') + '.');
    const kz = {}; zentralenVon(ziel.id).concat(plan.zentralen.filter(function (e) { return !e.ziel; }).map(function (e) { return e.weg; })).forEach(function (z) { const k = zKuerzel(z); kz[k] = (kz[k] || 0) + 1; });
    const kd = Object.keys(kz).filter(function (k) { return kz[k] > 1; }); if (beantwortet && kd.length) achtung.push('Danach mehrfach vorhanden: ' + kd.join(', ') + '. Bitte Rolle oder Nummer in der Zentrale anpassen.');
    const listeHtml = function (l) { return l.length ? '<ul class="umfang">' + l.map(function (x) { return '<li>' + h(x) + '</li>'; }).join('') + '</ul>' : ''; };
    inhalt = '<p>Vom doppelten Kunden gehen über:</p>' + listeHtml(punkte) +
      '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Es bleibt <b>' + h(zNam) + '</b> mit Name und Adresse' + (kundeOrt(ziel) ? ' (' + h([ziel.strasse, kundeOrt(ziel)].filter(Boolean).join(', ')) + ')' : '') + '. „' + h(wName) + '“ verschwindet aus dem Hauptmenü. Vorher wird eine Sicherung angelegt (Art „Vor Zusammenführen“). Bringt ein Import später noch alte Daten des doppelten Kunden, landen sie automatisch hier.' +
      listeHtml(klein.length > 3 ? achtung : achtung.concat(klein)) + (klein.length > 3 ? '<details><summary>' + klein.length + ' weitere Unterschiede, es gilt jeweils die Angabe des bleibenden Kunden</summary>' + listeHtml(klein) + '</details>' : '') + '</div>' +
      (plan.gleich.length ? '<h4>Ist das dieselbe Zentrale?</h4><p class="hinweis">Der Technische Platz ist verschieden, anderes ist gleich. Vielleicht ist er bei einem der beiden vertippt. Bei „Ja“ werden Zentrale, Aufträge, Zeiten und Haken vereint, bei „Nein“ bleibt beides getrennt.</p>' + plan.gleich.map(function (p, i) {
        const r = function (v, t, klein) { return '<label class="chk"><input type="radio" name="kzG' + i + '" value="' + v + '" data-frage="' + h(p.k) + '" required' + (p.antwort === v ? ' checked' : '') + '><span>' + t + (klein ? '<br><small class="hinweis">' + h(klein) + '</small>' : '') + '</span></label>'; };
        const wer = function (z) { return zKurztitel(z) + ', ' + mehrzahl(z.melder.length, 'Zeile', 'Zeilen') + ', ' + mehrzahl(alle('auftraege').filter(function (a) { return a.zentraleId === z.id; }).length, 'Auftrag', 'Aufträge'); };
        const ja = function (v, seite) { const z = p[v]; return z.tp || (!p.ziel.tp && !p.weg.tp && v === 'ziel') ? r(v, z.tp ? 'Ja, richtig ist <b>' + h(z.tp) + '</b>' : 'Ja, dieselbe', seite + ': ' + wer(z)) : ''; };
        return '<fieldset class="kzgleich"><legend>' + h(zKurztitel(p.ziel)) + '</legend><small class="hinweis">Grund: ' + h(p.grund) + '</small>' + ja('ziel', 'Bleibt') + ja('weg', 'Doppelt') + r('nein', 'Nein, zwei verschiedene Zentralen', p.ziel.tp && p.weg.tp ? '' : 'Bleibt: ' + wer(p.ziel) + ' / Doppelt: ' + wer(p.weg)) + '</fieldset>';
      }).join('') : '') +
      (plan.fragen.length ? '<h4>Beide haben Verschiedenes – was gilt?</h4><p class="hinweis">Haken, Bemerkungen und Zeiten, die nur einer der beiden hat, bleiben erhalten.' + (plan.zentralen.some(function (e) { return e.frageAufbau; }) ? ' Beim Aufbau gilt die gewählte Melderliste: Zeilen, die nur auf der anderen Seite stehen, fallen samt Haken aus der Prüfliste. Von Hand angelegte Zeilen bleiben.' : '') + '</p><div class="tabwrap"><table class="liste mzkonf kzkonf"><thead><tr><th></th><th>Bleibt: ' + h(zNam) + '</th><th>Doppelt: ' + h(wName) + '</th></tr></thead><tbody>' + plan.fragen.map(function (f, i) {
        const r = function (v) { return '<td' + (v === 'beide' ? ' colspan="2"' : '') + '><label class="chk"><input type="radio" name="kzF' + i + '" value="' + v + '" data-frage="' + h(f.k) + '" required' + (wahl[f.k] === v ? ' checked' : '') + '> ' + h(f[v]) + '</label></td>'; };
        return '<tr><td>' + h(f.titel) + '<br><small>' + h(f.klein) + '</small></td>' + r('ziel') + r('weg') + '</tr>' + (f.beide ? '<tr class="kzbeide"><td></td>' + r('beide') + '</tr>' : '');
      }).join('') + '</tbody></table></div>' : '');
  } else inhalt = '<p class="hinweis">Übernommen werden: ' + h(mehrzahl(u.zentralen, 'Zentrale', 'Zentralen') + ', ' + mehrzahl(u.pruefungen, 'Prüfung', 'Prüfungen') + ', ' + mehrzahl(u.auftraege, 'Auftrag', 'Aufträge') + ' mit ' + stdKurz(u.std)) + '.</p>';
  const offen = plan ? plan.offen(wahl) : 0, dn = plan && plan.danach;
  const danach = plan ? '<p class="kzdanach" aria-live="polite"><b>Danach:</b> ' + h([mehrzahl(dn.zentralen, 'Zentrale', 'Zentralen'), mehrzahl(dn.pruefungen, 'Prüfung', 'Prüfungen'), mehrzahl(dn.auftraege, 'Auftrag', 'Aufträge'), stdKurz(dn.std)].join(', ')) + (offen ? ' <span class="hinweis">(vorläufig, ' + mehrzahl(offen, 'Frage', 'Fragen') + ' offen)</span>' : '') + '</p>' : '';
  const antworten = function (dlg) { const w = {}; [['kzG', plan.gleich], ['kzF', plan.fragen]].forEach(function (x) { x[1].forEach(function (f, i) { const r = dlg.querySelector('input[name="' + x[0] + i + '"]:checked'); w[f.k] = r ? r.value : ''; }); }); return w; };
  dialog('<h3>Kunden zusammenführen</h3><p>Doppelter Kunde: <b>' + h(weg.name) + '</b> <small class="hinweis">(' + h(kundeKurz(weg, mehrfach(weg))) + ')</small></p>' +
    feld('Zusammenführen mit (dieser Kunde bleibt)', '<select id="kzZiel"><option value="">– bitte wählen –</option>' + (vorschlag.length ? '<optgroup label="Vielleicht derselbe">' + vorschlag.map(opt).join('') + '</optgroup>' : '') +
      '<optgroup label="Alle Kunden">' + andere.filter(function (k) { return vorschlag.indexOf(k) < 0; }).map(opt).join('') + '</optgroup></select>') +
    (ziel ? '<div class="leiste"><button type="button" class="btn klein" id="kzTausch">⇄ Andersherum (den doppelten behalten)</button></div>' : '') + inhalt +
    '<div class="kzfuss">' + danach + '<div class="leiste"><button class="btn primaer" value="ok"' + (ziel ? '' : ' disabled') + '>Zusammenführen</button><button class="btn dezent" value="abbr" formnovalidate>Abbrechen</button></div></div>', async function (dlg) {
    if (!ziel) return;
    const w = antworten(dlg);
    const gesichert = await standSichern('vor-zusammenfuehren'); if (!gesichert) return;
    // Hat ein anderer Tab in der Zwischenzeit etwas geändert, stimmen die Antworten vielleicht nicht mehr → neu fragen
    if (weg !== finde('kunden', weg.id) || ziel !== finde('kunden', ziel.id) || weg.geloescht || ziel.geloescht || kundenPlan(weg, ziel, w).offen(w)) { toast('Die Daten haben sich inzwischen geändert oder eine Antwort fehlt. Bitte noch einmal prüfen.', 'fehler'); return kundeZusammenDialog(weg.id, ziel.id, w); }
    kundenZusammenAusfuehren(weg, ziel, w); await jetztSpeichern();
    if (location.hash.split('/')[2] === weg.id) location.hash = '#/kunde/' + ziel.id; else neuZeichnen();
    toast('„' + wName + '“ mit „' + zNam + '“ zusammengeführt. Sicherung: ' + (ordnerHandle ? 'daten/sicherungen/' + gesichert : 'Downloads (' + gesichert + ')') + '.', 'ok');
  });
  const neu = function (a, b, w) { const d = $('#dialog'); d.onclose = null; d.close(); kundeZusammenDialog(a, b, w); };
  // Jede Antwort kann Umfang, Summen und weitere Fragen ändern: Fenster neu aufbauen, übrige Antworten, Stelle und Fokus bleiben
  if (plan) $$('#dialog input[data-frage]').forEach(function (r) { r.addEventListener('change', function () {
    const d = $('#dialog'), y = r.getBoundingClientRect().top, auf = !!d.querySelector('details[open]'); neu(weg.id, ziel.id, Object.assign({}, wahl, antworten(d)));
    if (auf && d.querySelector('details')) d.querySelector('details').open = true;
    const n = $$('#dialog input[data-frage]').find(function (x) { return x.dataset.frage === r.dataset.frage && x.value === r.value; }); if (n) { n.focus({ preventScroll: true }); d.scrollTop += n.getBoundingClientRect().top - y; }
  }); });
  $('#kzZiel').addEventListener('change', function () { neu(weg.id, this.value); });
  const tausch = $('#kzTausch'); if (tausch) tausch.addEventListener('click', function () { neu(ziel.id, weg.id); });
}

// ---------- Ereignisse ----------
const OHNE_DATEN = ['frage', 'hilfe', 'hilfeThema', 'hilfeStart', 'hilfeGruppe', 'hilfeZu']; // geht schon im Startfenster, bevor Daten geladen sind
document.addEventListener('click', function (e) {
  const go = e.target.closest('[data-go]'); if (go && !e.target.closest('input,button,select,a')) { location.hash = go.dataset.go; return; }
  const b = e.target.closest('[data-a]'); if (!b || (!D && OHNE_DATEN.indexOf(b.dataset.a) < 0)) return;
  const f = AKT[b.dataset.a]; if (f) { e.preventDefault(); Promise.resolve(f(b, e)).catch(function (err) { console.error(err); toast('Fehler: ' + err.message, 'fehler'); }); }
});
document.addEventListener('toggle', function (e) { if (!e.target.matches) return; if (e.target.matches('details[data-gw]')) ui.gwOffen = e.target.open; if (e.target.matches('details[data-klappe]')) { const k = e.target.dataset.klappe; if (e.target.open !== berOffen(k, e.target.dataset.std === '1')) berOffenSetzen(k, e.target.open); plMessen(); } if (e.target.matches('details[data-augrp]')) { const t = e.target; if (t.open === (t.dataset.std === '1')) delete ui.auOffen[t.dataset.augrp]; else ui.auOffen[t.dataset.augrp] = t.open; if (t.matches('.hwkurz')) hinweisMessen(); } }, true);
let filterTimer = null;
document.addEventListener('input', function (e) {
  const el = e.target;
  if (el.id === 'dANr') $('#dANrHinweis').innerHTML = auftragDoppeltHtml(el.value);
  if (el.dataset.filter != null) { ui.filter[el.dataset.filter] = el.value; clearTimeout(filterTimer); filterTimer = setTimeout(function () { neuZeichnen(); const n = $('[data-filter="' + el.dataset.filter + '"]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); }
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && e.target.matches && e.target.matches('.suche[data-filter="kunden"]')) { const k = $('.kundenkarte'); if (k) location.hash = k.getAttribute('href'); }
  // Prüfliste (1.6.0): Pfeil hoch/runter springt zum Kästchen derselben Spalte in der Zeile darüber/darunter
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && e.target.matches && e.target.matches('table.pruef button.haken')) {
    e.preventDefault(); const tr = e.target.closest('tr'), n = e.key === 'ArrowUp' ? tr.previousElementSibling : tr.nextElementSibling;
    const k = n && n.querySelector('button.haken[data-q="' + e.target.dataset.q + '"]'); if (k) { k.focus({ preventScroll: true }); k.scrollIntoView({ block: 'nearest' }); }
  }
  // Bemerkung in der Prüfliste: Enter schließt das aufgeklappte Feld (und speichert), eine Bemerkung hat keine Absätze
  if (e.key === 'Enter' && !e.isComposing && e.target.dataset && e.target.dataset.bem) { e.preventDefault(); e.target.blur(); }
  if (e.key === 'Enter' && e.target.matches && e.target.matches('.maneu input') && D) { e.preventDefault(); AKT.maAnlegen(); }
});
// Mitarbeiter in Team bzw. Auftrag aufnehmen; true = war noch nicht dabei
function maDazu(rec, id) { rec.mitarbeiter = rec.mitarbeiter || []; if (rec.mitarbeiter.indexOf(id) >= 0) return false; rec.mitarbeiter.push(id); return true; }
// Gewählten Mitarbeiter eintragen. wo = data-Angaben der Auswahl: prma = Team der Prüfung, mazu = Auftrag, stdma = Stundenblatt (Prüfung oder Auftrag).
// Alles neu holen: Beim Anlegen stand ein Fenster offen, in der Zeit kann eine Änderung eines Kollegen angekommen sein
function maEintragen(wo, id) {
  const p = finde('pruefungen', wo.prma || wo.stdma), a = finde('auftraege', wo.mazu || wo.stdma), weg = function (x) { return !x || x.geloescht; };
  if (weg(p) && weg(a)) return neuZeichnen();
  if (id && wo.prma && eingefroren(p)) { neuZeichnen(); return toast('Nicht eingetragen: Die Prüfung ist inzwischen abgeschlossen.', 'hinweis'); }
  if (wo.stdma) { if (id) { if (!weg(p)) { if (maDazu(p, id)) teamGeaendert(p); } else if (maDazu(a, id)) touch(a); } location.hash = '#/stunden/' + wo.stdma + '/' + id; return; }
  if (wo.mazu) { if (id && maDazu(a, id)) { touch(a); const pp = a.pruefungId && finde('pruefungen', a.pruefungId); if (pp && maDazu(pp, id)) teamGeaendert(pp); } }
  else if (id && maDazu(p, id)) { delete p.teamVorschlag; teamGeaendert(p); }
  neuZeichnen();
}
function setzePfad(obj, pfad, wert) { const p = pfad.split('.'); let o = obj; for (let i = 0; i < p.length - 1; i++) o = o[p[i]] = o[p[i]] || {}; o[p[p.length - 1]] = wert; }
document.addEventListener('change', async function (e) {
  const el = e.target; if (!D) return;
  if (el.closest('dialog')) return;
  const val = el.type === 'checkbox' ? el.checked : el.value;
  try {
    if (el.dataset.kontakt) { const t = el.dataset.kontakt.split(':'); const k = finde('kunden', t[0]); const c = k.kontakte[+t[1]]; if (c) { c[t[2]] = val; feldStempel(c, t[2]); touch(k); } return; }
    if (el.dataset.stdma || el.dataset.mazu || el.dataset.prma) { const wo = Object.assign({}, el.dataset); if (val !== MA_NEU) return maEintragen(wo, val); el.value = ''; return maNeuDialog(function (id) { maEintragen(wo, id); }); }
    if (el.classList.contains('sv')) { const tr = el.closest('tr[data-auf]'); return stdZelleSpeichern(tr, el.dataset.d, el.closest('table').dataset.ma); }
    if (el.dataset.filterchk === 'stdWE') { ui.stdWE = el.checked; return neuZeichnen(); }
    if (el.dataset.filterchk === 'planWE') { ui.planWE = el.checked; return neuZeichnen(); }
    if (el.dataset.plan) return planZeitraumSetzen(el);
    if (el.dataset.fbstand) { const f = finde('feedback', el.dataset.fbstand); if (f) { fbStandSetzen(f, val); touch(f); } return neuZeichnen(); }
    if (el.dataset.filterchk) { ui.filter[el.dataset.filterchk] = el.checked; return neuZeichnen(); }
    if (el.dataset.tp) {
      const z = finde('anlagen', el.dataset.tp); const tp = tpNorm(val);
      const dop = tpVergeben(tp, z.id); if (dop) { toast('Technischer Platz ' + tp + ' gibt es schon (' + kundeName(dop.kundeId) + ').', 'fehler'); el.value = z.tp; return; }
      if (tp && !TP_RE.test(tp)) toast('Hinweis: Format sollte 6-012345-678-90 oder 6-012345-678-90-001 sein.');
      z.tp = tp; feldStempel(z, 'tp'); touch(z); return neuZeichnen();
    }
    if (el.dataset.b) {
      const p = el.dataset.b.split(':'); const typ = p[0];
      const coll = { kunde: 'kunden', anlage: 'anlagen', auftrag: 'auftraege', pruefung: 'pruefungen', ma: 'mitarbeiter', feedback: 'feedback' }[typ];
      const rec = coll && finde(coll, p[1]); if (!rec) return;
      if (typ === 'pruefung' && p[2] === 'art') { pruefungArtSetzen(rec, val, val === QUARTALSWARTUNG); feldStempel(rec, PRUEF_REGELN); touch(rec); return neuZeichnen(); }
      setzePfad(rec, p[2], val); if (/^(kunde|anlage|pruefung)$/.test(typ)) feldStempel(rec, p[2].split('.')[0]);
      if (typ === 'anlage' && /^(rolleArt|rolleNr|kuerzel)$/.test(p[2])) { rolleSetzen(rec, rec.rolleArt, rec.rolleNr, rec.kuerzel); feldStempel(rec, ['rolle', 'rolleArt', 'rolleNr', 'kuerzel']); touch(rec); return neuZeichnen(); }
      if (typ === 'ma') { if (/^(vorname|nachname|kuerzel)$/.test(p[2])) { rec[p[2]] = String(val).trim(); el.value = rec[p[2]]; rec.name = maNameAus(rec); } touch(rec); kopfBenutzer(); maKzMarkieren();
        if (p[2] === 'aktiv') { neuZeichnen(); toast(rec.name + (val ? ' ist wieder aktiv.' : ' ist jetzt inaktiv und steht unten unter „Inaktive“.')); } return; }
      touch(rec);
      if (typ === 'kunde' && p[2] === 'name') $$('#main .kname').forEach(function (e) { e.textContent = rec.name; });
      if (typ === 'auftrag' || typ === 'pruefung' || p[2] === 'turnus') return neuZeichnen();
      return;
    }
    if (el.dataset.m) { const p = el.dataset.m.split(':'); const z = finde('anlagen', p[0]); const r = z.melder.find(function (x) { return x.id === p[1]; }); if (r) { r[p[2]] = val; if (p[2] === 'einbau') r.einbauT = Date.now(); else feldStempel(r, p[2]); touch(z); if (/^(einbau|typ|gruppe)$/.test(p[2])) { const td = $('td.tausch', el.closest('tr')); if (td) td.outerHTML = tauschZelle(r); const ti = $('.tauschinfo'); if (ti) ti.outerHTML = tauschHinweis(z.melder); } } return; }
    if (el.dataset.mess) return messwertSetzen(el);
    if (el.dataset.gw) { const p = el.dataset.gw.split(':'); const z = finde('anlagen', p[0]); z.gwAnzahl[p[1]] = Math.max(0, Math.min(99, parseInt(val, 10) || 0)); if (z.report) melderNeuAufbauen(z); feldStempel(z, 'aufbau'); touch(z); return neuZeichnen(); }
    if (el.dataset.q) { const p = el.dataset.q.split(':'); const ziel = plZiel(p[0], p[1]); if (plGesperrt(ziel)) return neuZeichnen(); const t = Date.now(); ziel.pjs.forEach(function (pj) { pj.quartale[p[2]] = pj.quartale[p[2]] || {}; pj.quartale[p[2]][p[3]] = val; stempeln(pj, 'k|' + p[2] + '|' + p[3], t);
      if (p[3] === 'geprueft') { if (!val.trim()) pj.quartale[p[2]].geprueft = ''; delete pj.quartale[p[2]].geprueftInfo; stempeln(pj, 'k|' + p[2] + '|geprueftInfo', t); } });
      if (p[3] === 'geprueft') { const g = geprueftFuer(D, ziel.z, ziel.pjs[0], p[1], p[2]); el.value = g.text; el.title = geprueftTitel(g); const s = $('.qdruck', el.parentNode); if (s) s.textContent = geprueftDruck(g); }
      plFertig(ziel); return; }
    if (el.dataset.bem) { const p = el.dataset.bem.split(':'); const ziel = plZiel(p[0], p[1]); if (plGesperrt(ziel)) return neuZeichnen(); const t = Date.now(), text = val.replace(/\s*\n\s*/g, ' ').trim();
      el.value = text; el.title = text || el.placeholder; el.parentNode.querySelector('.bemt').innerHTML = bemText(text, el.placeholder);
      ziel.pjs.forEach(function (pj) { if (text) pj.bem[p[2]] = text; else delete pj.bem[p[2]]; stempeln(pj, 'b|' + p[2], t); }); plFertig(ziel); return; }
    if (el.dataset.import != null) {
      const file = el.files[0]; el.value = ''; if (!file) return; const z = finde('anlagen', el.dataset.import);
      let res; try { res = await reportLesen(file); } catch (err) {
        console.error(err); return toast(err.message, 'fehler', { aktionen: err.hilfe ? [{ t: 'Anleitung öffnen', f: function () { hilfeOeffnen(err.hilfe); } }] : [] });
      }
      if (z.melder.length && !confirm('Die Zentrale hat bereits ' + z.melder.length + ' Zeilen. Mit dem neuen Report abgleichen?\n\nEinbau, Ebene und Bemerkungen bleiben für gleiche Melder erhalten.')) return;
      reportAnwenden(z, res, file); return neuZeichnen();
    }
    if (el.dataset.updatezip != null) { const file = el.files[0]; el.value = ''; if (file) await updateEinspielen(file); return; }
    if (el.dataset.datenimport != null) {
      const file = el.files[0]; el.value = ''; if (!file) return;
      const fremd = JSON.parse(await file.text()); if (uebungMischt(fremd)) return;
      // 1.3.2: vor dem Zusammenführen den bisherigen Stand sichern (daten/sicherungen, …_vor-import_…)
      const sich = await sicherungAnlegen(JSON.stringify(D), 'vor-import');
      const st = zusammenfuehren(fremd); speichern(); neuZeichnen(); toast('Import: ' + st.neu + ' neu, ' + st.aktualisiert + ' aktualisiert' + (st.maZusammen ? ', ' + st.maZusammen + ' doppelte Mitarbeiter zusammengeführt' : '') + (st.abweichungen.length ? ', ' + mehrzahl(st.abweichungen.length, 'abweichender Haken', 'abweichende Haken') + ' abgeglichen (der neuere gilt)' : '') + (st.wiederDa ? ', ' + mehrzahl(st.wiederDa, 'gelöschter Kunde ist', 'gelöschte Kunden sind') + ' wieder da' : '') + (sich ? '. Stand vorher gesichert: daten/sicherungen/' + sich : ''), 'ok');
      if (st.abweichungen.length && einst('importAbweichungen') !== false) abweichungenDialog(st.abweichungen);
    }
  } catch (err) { console.error(err); toast('Fehler: ' + err.message, 'fehler'); }
});

window.MXApp = { get daten() { return D; }, zusammenfuehren: zusammenfuehren, normalisieren: normalisieren, _test: { updateEinspielen: updateEinspielen, programmSicherungVorab: programmSicherungVorab, ordnerSetzen: function (hd) { ordnerHandle = hd; }, sicherungAnlegen: sicherungAnlegen, sichStoerung: function (x) { SICH_TEST.stoerung = x; }, sich2Setzen: function (hd) { sich2Handle = hd; sich2Geladen = true; }, sich2Nachziehen: sich2Nachziehen, dateiStoerung: function (x) { SICH_TEST.dateiStoerung = x; }, idbStoerung: function (x) { SICH_TEST.idbStoerung = x; }, kvGet: kvGet, dateiLaden: dateiLaden, offenZeit: OFFEN_ZEIT, offenBlick: offenBlick } };
document.addEventListener('DOMContentLoaded', startDialog);
