/* MX Check – AMX (1.10.0): Rauchansaugsysteme je Zentrale, Werte in der Prüfung, Betriebsbuch, Tausch der Sensoren */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Daten ----------
// zentrale.amx = [{ id, nr, ort, typ ('5001' … oder eigener Text), version, konfig, luefter, verzug,
//   stoergruppe, stoergruppe2: Meldegruppe Störung für Rohr I und II. Bis 1.10.0-vorab.2 gab es nur eine, sie steht darum bei Rohr I.
//              Ist die zweite leer, gilt die erste für das ganze Gerät
//   r1, r2:    { ssd ('5005' …), empf (%/m), einbau (MM/JJJJ), einbauT, gruppe (Feuer) }   Rohr I und II, jedes mit eigenem Sensor
//   messungen: [{ id: 'p-<Prüfung>', pruefungId, datum, art, maId, name (Kürzel), volt, temp, la1, la2, le1, le2, v1, v2 (Luftstrom Anfang/Ende,
//              Verschmutzung in %), alarm1, alarm2, stoer1, stoer2, filter1, filter2, uhr, reset (true/false), bem, nm, grund, geaendert, weg }]
//              nm = nicht möglich; weg = Eintrag gelöscht (bleibt stehen, sonst brächte ein alter Export ihn zurück)
//   tausche:   [{ id, datum, rohre, alt, neu, geaendert }],   angelegt, geaendert, geloescht }]
// Der Abgleich steht unten (amxZusammen) und hängt in daten.js an ZENTRALE_LISTEN. Wie das Betriebsbuch aussieht, weiß nur exporte.js.
const AMX_TYPEN = ['5001', '5002', '5101', '5102'], AMX_SSD = ['5005', '5010', '5020'], ROHR = ['I', 'II'];
const AMX_ZAHLEN = ['volt', 'temp', 'la1', 'la2', 'le1', 'le2', 'v1', 'v2'], AMX_HAKEN = ['alarm1', 'alarm2', 'stoer1', 'stoer2', 'filter1', 'filter2', 'uhr', 'reset'];
function amxRohrNeu() { return { ssd: '', empf: '', einbau: '', einbauT: 0, gruppe: '' }; }
function amxNeu(id, nr) { return { id: id, nr: nr, ort: '', typ: '', version: '', konfig: 'X01', luefter: '', stoergruppe: '', stoergruppe2: '', verzug: '', r1: amxRohrNeu(), r2: amxRohrNeu(), messungen: [], tausche: [], angelegt: 0, geaendert: 0 }; }
function amxListe(z) { const v = new Intl.Collator('de', { numeric: true }); return ((z && z.amx) || []).filter(function (a) { return !a.geloescht; }).sort(function (a, b) { return v.compare(a.nr, b.nr) || (a.id < b.id ? -1 : 1); }); }
function amxHolen(zid, id) { const z = finde('anlagen', zid); return (z && (z.amx || []).find(function (a) { return a.id === id && !a.geloescht; })) || null; }
function amxNaechsteNr(z) { const da = vonKunde('anlagen', z.kundeId).reduce(function (l, x) { return l.concat(amxListe(x).map(function (a) { return +a.nr || 0; })); }, []); return String(Math.max.apply(null, [0].concat(da)) + 1); }
function amxName(a) { return 'AMX ' + a.nr; }
function amxTitel(z, a) { return zKurztitel(z) + ', ' + amxName(a); }
function amxTyp(t) { return !t ? '' : /^amx/i.test(t) ? t : 'AMX ' + t; }
// 5001 und 5101 haben nur ein Rohr
function amxRohre(a) { return (a.typ === '5001' || a.typ === '5101' ? [a.r1] : [a.r1, a.r2]).map(function (r) { return r || amxRohrNeu(); }); }
// „114“ oder je Rohr „114 / 115“, so auch im Betriebsbuch
function amxStoerung(a) { return a.stoergruppe2 && amxRohre(a).length > 1 ? (a.stoergruppe || '–') + ' / ' + a.stoergruppe2 : a.stoergruppe || ''; }
function amxFrist(r) { return fristInfo(r.einbau, MELDER_JAHRE * 12); }
function amxKopf(a) { return '<b>' + h(amxName(a)) + '</b>' + (a.ort ? '<small>' + h(a.ort) + '</small>' : ''); }

// ---------- Abgleich ----------
// Zwei Stände derselben Zentrale: Es gelten die zuletzt geänderten Angaben, das Einbaudatum je Rohr nach seinem eigenen Zeitstempel,
// Einträge und Tausche einzeln über ihre id
function amxZusammen(a, b) {
  const m = {}; (a || []).forEach(function (x) { m[x.id] = x; });
  (b || []).forEach(function (y) {
    const x = m[y.id]; if (!x) { m[y.id] = y; return; } const e = Object.assign({}, juenger(x, y, 'geaendert'));
    ['r1', 'r2'].forEach(function (r) { const j = juenger(x[r] || {}, y[r] || {}, 'einbauT'); e[r] = Object.assign({}, e[r], { einbau: j.einbau || '', einbauT: j.einbauT || 0 }); });
    e.messungen = eintraegeZusammen(x.messungen, y.messungen); e.tausche = eintraegeZusammen(x.tausche, y.tausche); m[y.id] = e;
  });
  return Object.keys(m).map(function (k) { return m[k]; }).sort(function (x, y) { return (x.angelegt || 0) - (y.angelegt || 0) || (x.id < y.id ? -1 : 1); });
}
// Zwei Zentralen werden eine: AMX mit gleicher Nummer gehören zusammen, Leeres wird ergänzt
function amxVereinen(ziel, weg, t) {
  (weg.amx || []).forEach(function (a) {
    if (a.geloescht) return; const l = ziel.amx = ziel.amx || [], x = l.find(function (y) { return !y.geloescht && (y.id === a.id || normText(y.nr) === normText(a.nr)); });
    if (!x) { const alt = l.findIndex(function (y) { return y.id === a.id; }), c = Object.assign(kopie(a), { geaendert: t }); if (alt >= 0) l[alt] = c; else l.push(c); return; }
    if (!x.stoergruppe && !x.stoergruppe2) { x.stoergruppe = a.stoergruppe || ''; x.stoergruppe2 = a.stoergruppe2 || ''; } // nur als Paar, sonst mischen sich zwei Geräte
    felderErgaenzen(x, a, ['ort', 'typ', 'version', 'konfig', 'luefter', 'verzug']);
    ['r1', 'r2'].forEach(function (r) { x[r] = x[r] || amxRohrNeu(); if (!x[r].einbau && a[r] && a[r].einbau) { x[r].einbau = a[r].einbau; x[r].einbauT = t; } felderErgaenzen(x[r], a[r] || {}, ['ssd', 'empf', 'gruppe']); });
    x.messungen = eintraegeZusammen(a.messungen, x.messungen); x.tausche = eintraegeZusammen(a.tausche, x.tausche); x.geaendert = t;
    if (x.id !== a.id) l.push({ id: a.id, nr: a.nr, geloescht: true, geaendert: t }); // sonst brächte ein alter Export die AMX doppelt zurück
  });
}

// ---------- Einträge ----------
function amxEintrag(a, pid) { return (a.messungen || []).find(function (m) { return m.pruefungId === pid && !m.weg; }) || null; }
function amxEintraege(a) { return (a.messungen || []).filter(function (m) { return !m.weg; }); }
// letzter Eintrag, bei dem passt(m) stimmt; ohne = der gerade offene
function amxLetzter(a, passt, ohne) { let e = null; amxEintraege(a).forEach(function (m) { if (m !== ohne && (!ohne || !ohne.datum || m.datum <= ohne.datum) && passt(m) && (!e || m.datum >= e.datum)) e = m; }); return e; }
function amxZuletzt(a, ohne) { return amxLetzter(a, function (m) { return !m.nm; }, ohne); }
function amxZahl(v) { return v === '' || v == null ? '' : String(v).replace('.', ','); }
function amxLesen(t) { t = String(t || '').trim().replace(/\s*(v|°\s*c|%|%\/m)$/i, ''); return !t ? '' : /^-?\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : null; }
function amxGetauscht(a, m) { return amxRohre(a).map(function (r, i) { return m && m['filter' + (i + 1)] ? ROHR[i] : ''; }).filter(Boolean); }
// So steht es im Betriebsbuch: getauschte Filter und der Grund kommen von selbst dazu
function amxBemerkung(a, m) { const f = amxGetauscht(a, m); return [m.nm ? 'Nicht geprüft' + (m.grund ? ': ' + m.grund : '') : '', !m.nm && f.length ? 'Filter ' + (amxRohre(a).length > 1 ? f.join(' + ') + ' ' : '') + 'getauscht' : '', m.bem].filter(Boolean).join(', '); }
function amxArt(m) { const p = finde('pruefungen', m.pruefungId); return (p && prArt(p)) || m.art || ''; }
function amxPaar(a, m, feld, einheit) { const l = amxRohre(a).map(function (r, i) { return m && !m.nm ? amxZahl(m[feld + (i + 1)]) || '–' : '–'; }); return l.every(function (x) { return x === '–'; }) ? '–' : l.join(' / ') + ' ' + einheit; }

// ---------- Betriebsbuch ----------
function amxBuchDaten(z, a) {
  const w = function (m, f) { return amxRohre(a).map(function (r, i) { return m[f + (i + 1)]; }); };
  return { kunde: (finde('kunden', z.kundeId) || {}).name || '', kuerzel: zKuerzel(z), zentrale: zKurztitel(z), ort: a.ort, nr: a.nr, typ: a.typ, version: a.version, konfig: a.konfig, luefter: a.luefter, stoerung: amxStoerung(a), verzug: a.verzug, rohr: amxRohre(a),
    zeilen: amxEintraege(a).sort(function (x, y) { return x.datum.localeCompare(y.datum) || (x.id < y.id ? -1 : 1); }).map(function (m) {
      return { datum: m.datum, volt: m.volt, temp: m.temp, anfang: w(m, 'la'), ende: w(m, 'le'), schmutz: w(m, 'v'), reset: m.reset, uhr: m.uhr, alarm: w(m, 'alarm'), stoerung: w(m, 'stoer'), art: { Wartung: 'Wartung', Quartalswartung: 'Quartal' }[amxArt(m)] || (amxArt(m) ? 'Inspekt.' : ''), bem: amxBemerkung(a, m), name: m.name || '' };
    }) };
}
// je AMX eine Datei; gleiche Nummern (nach dem Zusammenführen) bekommen einen Zusatz
async function amxDateien(z) {
  const da = {}, l = [];
  for (const a of amxListe(z)) { const n = ordnerName('Betriebsbuch_AMX_' + a.nr, 'Betriebsbuch_AMX'); da[n] = (da[n] || 0) + 1; l.push({ name: n + (da[n] > 1 ? '_' + da[n] : '') + '.xlsx', blob: await MXExport.amxBuchXlsx(amxBuchDaten(z, a)) }); }
  return l;
}
AKT.amxBuch = function (b) {
  const z = finde('anlagen', b.dataset.id), a = amxHolen(b.dataset.id, b.dataset.amx); if (!a) return neuZeichnen(); const d = amxBuchDaten(z, a), zelle = function (t, cls) { return '<td' + (cls ? ' class="' + cls + '"' : '') + '>' + (h(t) || '–') + '</td>'; }, paar = function (l) { return l.map(amxZahl).some(Boolean) ? l.map(function (x) { return amxZahl(x) || '–'; }).join(' / ') : ''; };
  const t = (a.tausche || []).slice().sort(function (x, y) { return y.datum.localeCompare(x.datum); });
  dialog('<div class="dlgbreit"></div><h3>Betriebsbuch ' + h(amxName(a)) + ' <small class="hinweis">' + h([a.ort, zKurztitel(z)].filter(Boolean).join(' · ')) + '</small></h3>' +
    (d.zeilen.length ? '<div class="breitwrap"><table class="liste avz"><thead><tr><th>Datum</th><th>Art</th><th class="r">Volt</th><th class="r">°C</th><th>Luftstrom Anfang</th><th>Luftstrom Ende</th><th>Verschmutzung</th><th>Bemerkung</th><th>Name</th></tr></thead><tbody>' + d.zeilen.slice().reverse().map(function (x) {
      return '<tr>' + zelle(de(x.datum), 'nowrap') + zelle(x.art) + zelle(amxZahl(x.volt), 'r') + zelle(amxZahl(x.temp), 'r') + zelle(paar(x.anfang)) + zelle(paar(x.ende)) + zelle(paar(x.schmutz)) + zelle([x.bem, x.reset ? 'UR-Reset' : ''].filter(Boolean).join(', ')) + zelle(x.name) + '</tr>';
    }).join('') + '</tbody></table></div>' : '<p class="leer">Noch keine Einträge. Sie kommen aus der Prüfung, Tab „AMX“.</p>') +
    (t.length ? '<h4>Sensoren getauscht</h4><ul class="verl">' + t.map(function (x) { return '<li><span>' + de(x.datum) + '</span><span>Rohr ' + h(x.rohre) + (x.alt ? ' (vorher Einbau ' + h(x.alt) + ')' : '') + '</span></li>'; }).join('') + '</ul>' : '') +
    '<p class="hinweis">Beim Export der Prüflisten kommt das Betriebsbuch von selbst mit.</p><div class="leiste"><button type="button" class="btn primaer" id="abExcel">Als Excel speichern</button><button class="btn dezent" value="abbr">Schließen</button></div>', null);
  $('#abExcel').onclick = async function () {
    try { const n = ordnerName(zKuerzel(z) + '_Betriebsbuch_AMX_' + a.nr, 'Betriebsbuch') + '.xlsx'; download(await MXExport.amxBuchXlsx(d), n); toast('Betriebsbuch gespeichert: ' + n, 'ok'); } catch (e) { console.error(e); toast('Fehler: ' + e.message, 'fehler'); }
  };
};

// ---------- Zentrale: Rauchansaugsysteme ----------
function amxBereich(z) {
  const l = amxListe(z), zeilen = function (a, f) { const t = amxRohre(a).map(f); return ohneDoppelte(t).length === 1 ? t[0] || '–' : t.map(function (x, i) { return ROHR[i] + ' ' + (x || '–'); }).join('<br>'); };
  return '<h3>Rauchansaugsysteme (AMX) <small>' + (l.length ? mehrzahl(l.length, 'Gerät', 'Geräte') : '') + '</small> ' + frage('amx') + '</h3><div class="leiste"><button class="btn anlegen" data-a="amxNeu" data-id="' + z.id + '">+ AMX hinzufügen</button></div>' +
    (l.length ? '<div class="breitwrap"><table class="liste avz"><thead><tr><th>AMX</th><th>Typ</th><th>Meldegruppen</th><th>Sensor</th><th>Tausch bis</th><th>Filter getauscht</th><th>Zuletzt geprüft</th><th></th></tr></thead><tbody>' + l.map(function (a) {
      const feuer = amxRohre(a).map(function (r) { return r.gruppe || '–'; }).join(' / '), st = amxStoerung(a), gr = [/[^–\/ ]/.test(feuer) ? 'Feuer ' + h(feuer) : '', st ? 'Störung ' + h(st) : ''].filter(Boolean).join('<br>'), m = amxZuletzt(a), f = amxLetzter(a, function (x) { return amxGetauscht(a, x).length; }), zu = 'data-id="' + z.id + '" data-amx="' + a.id + '"';
      return '<tr><td>' + amxKopf(a) + '</td><td class="nowrap">' + (h(amxTyp(a.typ)) || '–') + '</td><td class="nowrap">' + (gr || '–') + '</td><td class="nowrap">' + zeilen(a, function (r) { return h(r.einbau); }) + '</td><td class="nowrap">' + zeilen(a, function (r) { return fristMarke(amxFrist(r)); }) + '</td><td>' + (f ? de(f.datum) : '–') + '</td><td>' + (m ? de(m.datum) + (m.name ? '<small>' + h(m.name) + '</small>' : '') : '–') + '</td>' +
        '<td class="r"><span class="wahlgr"><button class="btn klein" data-a="amxBearbeiten" ' + zu + '>Bearbeiten</button><button class="btn klein" data-a="amxBuch" ' + zu + '>Betriebsbuch</button></span></td></tr>';
    }).join('') + '</tbody></table></div>' : '');
}
function amxDialog(z, a, neu) {
  const opt = function (l, w, leer) { return '<option value="">' + leer + '</option>' + l.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === w ? ' selected' : '') + '>' + o[1] + '</option>'; }).join(''); }, anderer = !!a.typ && AMX_TYPEN.indexOf(a.typ) < 0, bis = function (t) { const f = fristInfo(t, MELDER_JAHRE * 12); return f ? 'Tausch bis ' + f.text : ''; };
  const jeRohr = function (t, f) { return '<tr><td>' + t + '</td>' + ['r1', 'r2'].map(function (r, i) { return '<td class="rohr' + (i + 1) + '">' + f(a[r] || amxRohrNeu(), i + 1, t + ', Rohr ' + ROHR[i]) + '</td>'; }).join('') + '</tr>'; };
  dialog('<div class="dlgmittel"></div><h3>' + (neu ? 'AMX hinzufügen' : h(amxName(a))) + ' <small class="hinweis">' + h(zKurztitel(z)) + '</small></h3><div class="raster3">' +
    feld('System-Nr.', '<span class="suf">AMX <input id="axNr" value="' + h(a.nr) + '"></span>') + feld('Ort', '<input id="axOrt" value="' + h(a.ort) + '" placeholder="z. B. Hochregal Gasse 1">') + feld('AMX-Typ', '<select id="axTyp">' + opt(AMX_TYPEN.map(function (t) { return [t, 'AMX ' + t]; }).concat([['x', 'Anderer …']]), anderer ? 'x' : a.typ, '– wählen –') + '</select>') +
    '<label class="feld breit3" id="axAndererFeld"' + (anderer ? '' : ' hidden') + '><span>Anderer Typ</span><input id="axAnderer" value="' + (anderer ? h(a.typ) : '') + '" placeholder="z. B. 5004C"></label>' +
    feld('Geräteversion', '<input id="axVersion" value="' + h(a.version) + '" placeholder="z. B. 21.05.01">') + feld('Konfiguration', '<input id="axKonfig" value="' + h(a.konfig) + '" placeholder="z. B. X01">') + feld('Lüfterstufe', '<input id="axLuefter" value="' + h(a.luefter) + '" placeholder="z. B. III">') + '</div>' +
    '<table class="rohr"><thead><tr><th></th><th class="rohr1">Rohr I</th><th class="rohr2">Rohr II</th></tr></thead><tbody>' +
    jeRohr('SSD-Typ', function (r, n, t) { return '<select id="axSsd' + n + '" aria-label="' + t + '">' + opt(AMX_SSD.map(function (s) { return [s, 'SSD ' + s]; }), r.ssd, '– wählen –') + '</select>'; }) +
    jeRohr('Empfindlichkeit', function (r, n, t) { return '<input id="axEmpf' + n + '" inputmode="decimal" value="' + amxZahl(r.empf) + '" aria-label="' + t + '"> %/m'; }) +
    jeRohr('Sensor eingebaut (MM/JJJJ)', function (r, n, t) { return '<input id="axEinbau' + n + '" value="' + h(r.einbau) + '" placeholder="MM/JJJJ" aria-label="' + t + '"><span class="alt" id="axBis' + n + '">' + bis(r.einbau) + '</span>'; }) +
    jeRohr('Meldegruppe Feuer', function (r, n, t) { return '<input id="axGruppe' + n + '" value="' + h(r.gruppe) + '" aria-label="' + t + '">'; }) +
    jeRohr('Meldegruppe Störung', function (r, n, t) { return '<input id="axStoer' + n + '" value="' + h((n === 1 ? a.stoergruppe : a.stoergruppe2) || '') + '"' + (n === 2 ? ' placeholder="wie Rohr I"' : '') + ' aria-label="' + t + '">'; }) + '</tbody></table>' +
    '<div class="raster3">' + feld('Störungsverzögerung', '<input id="axVerzug" value="' + h(a.verzug) + '" placeholder="z. B. 300 s">') + '</div>' +
    '<p class="hinweis" id="axEinRohr">AMX 5001 und 5101 haben nur ein Rohr.</p>' + dlgLeiste(neu ? 'Anlegen' : 'Speichern') + (neu ? '' : '<div class="gefahr"><button type="button" class="btn loeschen" data-a="amxLoeschen" data-id="' + z.id + '" data-amx="' + a.id + '">AMX löschen</button></div>'),
  Object.assign(function (dlg, w, e) {
    const t = Date.now(), zz = finde('anlagen', z.id) || z; let x;
    if (neu) { x = a; x.angelegt = t; (zz.amx = zz.amx || []).push(x); } else { x = amxHolen(zz.id, a.id); if (!x) { neuZeichnen(); return toast('Diese AMX wurde inzwischen gelöscht.', 'hinweis'); } }
    ['r1', 'r2'].forEach(function (r) { const alt = x[r] || amxRohrNeu(); x[r] = Object.assign({}, alt, e[r], { einbauT: e[r].einbau !== alt.einbau ? t : alt.einbauT || 0 }); delete e[r]; });
    Object.assign(x, e, { geaendert: t }); touch(zz); neuZeichnen(); toast(amxTitel(zz, x) + (neu ? ' angelegt.' : ' gespeichert.'), 'ok');
  }, { fehlertitel: 'Bitte prüfen', pruefen: function () {
    const w = function (id) { return $('#' + id).value.trim(); }, nr = w('axNr').replace(/^AMX\s*/i, ''), typ = w('axTyp') === 'x' ? w('axAnderer') : w('axTyp');
    if (!nr) throw new Error('Bitte die System-Nr. eintragen, z. B. 1.');
    if (amxListe(finde('anlagen', z.id)).some(function (x) { return x.id !== a.id && normText(x.nr) === normText(nr); })) throw new Error('AMX ' + nr + ' gibt es in dieser Zentrale schon.');
    if (w('axTyp') === 'x' && !typ) throw new Error('Bitte den Typ eintippen, z. B. 5004C.');
    const e = { nr: nr, ort: w('axOrt'), typ: typ, version: w('axVersion'), konfig: w('axKonfig'), luefter: w('axLuefter'), stoergruppe: w('axStoer1'), stoergruppe2: w('axStoer2'), verzug: w('axVerzug') }, ein = amxRohre({ typ: typ }).length === 1;
    if (ein || e.stoergruppe2 === e.stoergruppe) e.stoergruppe2 = '';
    [1, 2].forEach(function (n) {
      if (n === 2 && ein) { e.r2 = { ssd: '', empf: '', einbau: '', gruppe: '' }; return; } const d = einbauDatum(w('axEinbau' + n)), empf = amxLesen(w('axEmpf' + n));
      if (w('axEinbau' + n) && !d) throw new Error('Das Einbaudatum bei Rohr ' + ROHR[n - 1] + ' bitte als MM/JJJJ eintragen, z. B. 09/2025.'); if (empf === null) throw new Error('Die Empfindlichkeit bei Rohr ' + ROHR[n - 1] + ' bitte als Zahl eintragen, z. B. 0,5.');
      e['r' + n] = { ssd: w('axSsd' + n), empf: empf, einbau: d ? einbauText(d) : '', gruppe: w('axGruppe' + n) };
    });
    return e;
  } }));
  const zeigen = function () { const t = $('#axTyp').value, ein = amxRohre({ typ: t }).length === 1; $('#axAndererFeld').hidden = t !== 'x'; $('#axEinRohr').hidden = !ein; $$('#dialog .rohr2').forEach(function (c) { c.hidden = ein; }); };
  $('#axTyp').addEventListener('change', function () { zeigen(); if (this.value === 'x') $('#axAnderer').focus(); }); zeigen();
  [1, 2].forEach(function (n) { $('#axEinbau' + n).addEventListener('input', function () { $('#axBis' + n).textContent = bis(this.value); }); });
}
AKT.amxNeu = function (b) { const z = finde('anlagen', b.dataset.id); amxDialog(z, amxNeu(uid(), amxNaechsteNr(z)), true); };
AKT.amxBearbeiten = function (b) { const a = amxHolen(b.dataset.id, b.dataset.amx); if (a) amxDialog(finde('anlagen', b.dataset.id), a); };
AKT.amxLoeschen = async function (b) {
  const z = finde('anlagen', b.dataset.id), a = amxHolen(b.dataset.id, b.dataset.amx); await dlgZu(); if (!a) return; const n = amxEintraege(a).length;
  const w = await nachfragen('<h3>' + h(amxName(a)) + ' löschen?</h3><p>' + h(amxTitel(z, a)) + (a.ort ? ' (' + h(a.ort) + ')' : '') + '</p><p class="hinweis">Damit ' + (n ? 'ist auch das Betriebsbuch mit ' + mehrzahl(n, 'Eintrag', 'Einträgen') + ' weg' : 'sind auch die eingetragenen Daten weg') + '. Abgeschlossene Prüfungen behalten ihren Stand.</p><div class="leiste"><button class="btn loeschen" value="ok">AMX löschen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>');
  if (w !== 'ok') return; const x = amxHolen(z.id, a.id); if (!x) return neuZeichnen(); x.geloescht = true; x.geaendert = Date.now(); touch(finde('anlagen', z.id)); neuZeichnen(); toast(amxTitel(z, x) + ' gelöscht.');
};

// ---------- Sensor getauscht ----------
AKT.amxTausch = function (b) {
  const z = finde('anlagen', b.dataset.id), a = amxHolen(b.dataset.id, b.dataset.amx); if (!a) return neuZeichnen(); const l = amxRohre(a), bis = function (d) { const x = d && fristInfo(einbauAus(d), MELDER_JAHRE * 12); return x ? x.text : ''; };
  dialog('<div class="dlgmittel"></div><h3>Sensor getauscht</h3><p><b>' + h(amxTitel(z, a)) + '</b> <span class="hinweis">' + h(a.ort) + '</span></p><div class="raster3">' + feld('Getauscht am', '<input type="date" id="asAm" value="' + heute() + '" max="' + heute() + '">') + feld('Tausch bis (neu)', '<input id="asBis" value="' + bis(heute()) + '" disabled>') + '</div>' +
    l.map(function (r, i) { const f = amxFrist(r); return '<label class="wahlz"><input type="checkbox" id="as' + i + '"' + (l.length === 1 || (f && f.status) ? ' checked' : '') + '> Rohr ' + ROHR[i] + ' <span class="hinweis">' + h([r.ssd ? 'SSD ' + r.ssd : '', r.einbau ? 'Einbau ' + r.einbau : 'ohne Einbaudatum'].filter(Boolean).join(', ')) + '</span> ' + (f && f.status ? '<span class="tausch ' + f.status + '">' + fristSymbol(f) + 'Tausch bis ' + f.text + '</span>' : '') + '</label>'; }).join('') +
    '<p class="hinweis">Das alte Einbaudatum steht danach im Betriebsbuch dieser AMX.</p>' + dlgLeiste('Tausch eintragen'),
  Object.assign(function (dlg, w, e) {
    const x = amxHolen(z.id, a.id), t = Date.now(); if (!x) return neuZeichnen(); const neu = einbauAus(e.am), alt = ohneDoppelte(e.rohre.map(function (i) { return x['r' + (i + 1)].einbau; }).filter(Boolean)).join(', ');
    e.rohre.forEach(function (i) { Object.assign(x['r' + (i + 1)], { einbau: neu, einbauT: t }); }); (x.tausche = x.tausche || []).push({ id: uid(), datum: e.am, rohre: e.rohre.map(function (i) { return ROHR[i]; }).join(' + '), alt: alt, neu: neu, geaendert: t });
    x.geaendert = t; touch(finde('anlagen', z.id)); neuZeichnen(); toast('Sensortausch eingetragen: ' + amxTitel(z, x), 'ok');
  }, { fehlertitel: 'Bitte prüfen', pruefen: function () { const am = tauschDatum('asAm'), rohre = l.map(function (r, i) { return i; }).filter(function (i) { return $('#as' + i).checked; }); if (!rohre.length) throw new Error('Bitte mindestens ein Rohr ankreuzen.'); return { am: am, rohre: rohre }; } }));
  $('#asAm').addEventListener('input', function () { $('#asBis').value = bis(this.value); });
};

// ---------- Prüfung: Tab „AMX“ ----------
// Welche Zentralen gelten, ist wie bei den Akkus: abgeschlossen = eingefrorener Stand
function amxAlle(p) { return akkuZentralen(p).reduce(function (l, z) { return l.concat(amxListe(z).map(function (a) { return { z: z, a: a, m: amxEintrag(a, p.id) }; })); }, []); }
function amxStand(p) { const l = amxAlle(p), fertig = l.filter(function (x) { return x.m; }); return { n: l.length, fertig: fertig.length, nm: fertig.filter(function (x) { return x.m.nm; }).length, offen: l.filter(function (x) { return !x.m; }) }; }
function amxStandText(p) { const s = amxStand(p), gut = s.fertig - s.nm; return gut + ' von ' + s.n + ' geprüft' + (s.nm ? ', ' + s.nm + ' nicht möglich' : ''); }
function amxPruefBereich(p) {
  const zu = eingefroren(p), l = amxAlle(p), nur = !zu && ui.filter['ax' + p.id], sicht = l.filter(function (x) { return !nur || !x.m; }); let vorher = '';
  return (zu ? '' : '<div class="leiste"><label class="chk"><input type="checkbox" data-filterchk="ax' + p.id + '"' + (nur ? ' checked' : '') + '> nur offene</label></div>') +
    (sicht.length ? '<div class="breitwrap"><table class="liste avz"><thead><tr><th>AMX</th><th>Stand</th><th>Luftstrom Anfang</th><th>Luftstrom Ende</th><th>Verschmutzung</th><th>Filter</th><th></th></tr></thead><tbody>' + sicht.map(function (x) {
      const m = x.m, a = x.a, kopf = vorher === x.z.id ? '' : '<tr class="zkopf"><td colspan="7"><a href="#/zentrale/' + x.z.id + '">' + h(zKurztitel(x.z)) + '</a></td></tr>', f = amxGetauscht(a, m), n = amxRohre(a).length, alt = amxZuletzt(a, m); vorher = x.z.id;
      const wer = m ? [de(m.datum), m.name].filter(Boolean).join(', ') : '';
      return kopf + '<tr><td>' + amxKopf(a) + '</td><td>' + (!m ? '<span class="wmarke offen">offen</span>' + (alt ? '<small>zuletzt ' + de(alt.datum) + '</small>' : '') : m.nm ? '<span class="wmarke offen">nicht möglich</span><small>' + h([m.grund, wer].filter(Boolean).join(', ')) + '</small>' : '<span class="wmarke gut">' + ICONS.haken + 'geprüft</span><small>' + h(wer) + '</small>') + '</td>' +
        '<td class="nowrap">' + amxPaar(a, m, 'la', '%') + '</td><td class="nowrap">' + amxPaar(a, m, 'le', '%') + '</td><td class="nowrap">' + amxPaar(a, m, 'v', '%') + '</td>' +
        '<td>' + (f.length ? '<span class="wmarke gut">' + ICONS.haken + (f.length < n ? 'Rohr ' + f[0] + ' ' : '') + 'getauscht</span>' : '') + (jahrPflicht(p) && !(m && m.nm) && f.length < n && amxFilterOffen(a, p.jahr) ? '<span class="wmarke gelb">' + ICONS.uhr + 'Tausch offen</span>' : f.length ? '' : '–') + '</td>' +
        '<td class="r">' + (zu ? '' : '<button class="btn klein' + (m ? '' : ' anlegen') + '" data-a="amxEintragen" data-p="' + p.id + '" data-id="' + x.z.id + '" data-amx="' + a.id + '">' + (m ? 'Ändern …' : 'Eintragen …') + '</button>') + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="hinweis">' + ICONS.haken + ' Alle AMX sind eingetragen.</p>') +
    '<p class="hinweis">Rohr I und II stehen mit Schrägstrich nebeneinander.' + (zu ? '' : ' Jede eingetragene AMX bekommt eine Zeile in ihrem Betriebsbuch, offene nicht.') + '</p>';
}
// Wer geprüft hat: Vorschlag ist der letzte in dieser Prüfung gewählte, sonst der Benutzer an diesem PC.
// Zur Auswahl stehen zuerst nur die Zugeteilten der Prüfung, „Andere …“ holt die übrigen dazu (amxPrueferAn)
function amxPruefer(p, m, alle) {
  let id = (m && m.maId) || (ui.amxVon && ui.amxVon.p === p.id && ui.amxVon.ma) || (benutzerMa(benutzer()) || {}).id || ''; const x = id && finde('mitarbeiter', id); if (x && x.zusammengefuehrtMit) id = x.zusammengefuehrtMit;
  const team = (p.mitarbeiter || []).map(function (t) { const y = finde('mitarbeiter', t); return (y && y.zusammengefuehrtMit) || t; }), l = aktiveMA(), da = function (y) { return team.indexOf(y.id) >= 0; }, opt = function (y) { return '<option value="' + y.id + '"' + (y.id === id ? ' selected' : '') + '>' + h(y.name) + '</option>'; };
  const ein = finde('mitarbeiter', id), oben = l.filter(da), rest = l.filter(function (y) { return !da(y); }), kurz = oben.length && !alle, vorn = ein && !oben.some(function (y) { return y.id === id; }) && (kurz || !rest.some(function (y) { return y.id === id; })) ? opt(ein) : '';
  return '<select id="aeVon"><option value="">– wählen –</option>' + vorn + oben.map(opt).join('') + (!kurz ? rest.map(opt).join('') : rest.some(function (y) { return y.id !== id; }) ? '<option value="andere">Andere …</option>' : '') + MA_NEU_OPT + '</select>';
}
function amxPrueferAn(p, m) {
  const s = $('#aeVon'); let vorher = s.value;
  s.addEventListener('change', function () {
    if (s.value === MA_NEU) {
      s.value = vorher; return maNeuDialog(function (id) { if (!Array.from(s.options).some(function (o) { return o.value === id; })) s.add(new Option(maName(id), id), 1); s.value = vorher = id; s.focus(); });
    }
    if (s.value !== 'andere') { vorher = s.value; return; }
    s.innerHTML = amxPruefer(p, m, true).replace(/^<select[^>]*>|<\/select>$/g, ''); s.value = vorher; s.focus(); try { s.showPicker(); } catch (e) { /* dann klappt man die Liste selbst auf */ }
  });
}
AKT.amxEintragen = function (b) { amxEintragDialog(b.dataset.p, b.dataset.id, b.dataset.amx); };
function amxEintragDialog(pid, zid, aid) {
  const p = finde('pruefungen', pid), z = finde('anlagen', zid), a = amxHolen(zid, aid); if (!p || !a || eingefroren(p)) return neuZeichnen();
  const m = amxEintrag(a, pid), o = m && !m.nm ? m : { datum: (m && m.datum) || messDatum(p) }, rohre = amxRohre(a), letzte = amxZuletzt(a, m || o), weitere = amxStand(p).offen.filter(function (x) { return x.a.id !== aid; });
  const alt = function (f) { const x = amxLetzter(a, function (y) { return !y.nm && y[f] !== '' && y[f] != null && y[f] !== false; }, m || o); return x ? '<span class="alt">zuletzt ' + (typeof x[f] === 'number' ? amxZahl(x[f]) : de(x.datum)) + '</span>' : ''; };
  const zahlen = function (t, f) { return '<tr><td>' + t + '</td>' + rohre.map(function (r, i) { const k = f + (i + 1); return '<td><input id="ae_' + k + '" inputmode="decimal" autocomplete="off" value="' + amxZahl(o[k]) + '" aria-label="' + t + ', Rohr ' + ROHR[i] + '"> %' + alt(k) + '</td>'; }).join('') + '</tr>'; };
  const haken = function (t, f, mitAlt) { return '<tr><td>' + t + '</td>' + rohre.map(function (r, i) { const k = f + (i + 1); return '<td><input type="checkbox" id="ae_' + k + '"' + (o[k] ? ' checked' : '') + ' aria-label="' + t + ', Rohr ' + ROHR[i] + '">' + (mitAlt ? alt(k) : '') + '</td>'; }).join('') + '</tr>'; };
  dialog('<div class="dlgmittel"></div><h3>' + h(amxName(a)) + ' prüfen <small class="hinweis">' + h([a.ort, amxTyp(a.typ), zKurztitel(z)].filter(Boolean).join(' · ')) + '</small></h3><p class="hinweis">' + h(pruefungTitel(p)) + '. ' + (letzte ? 'Zuletzt geprüft am ' + de(letzte.datum) + (letzte.name ? ' (' + h(letzte.name) + ')' : '') + '.' : 'Noch keine früheren Werte.') + (m && m.nm ? ' Bisher steht hier: nicht möglich' + (m.grund ? ', ' + h(m.grund) : '') + '.' : '') + '</p>' +
    '<div class="raster4">' + feld('Datum', '<input type="date" id="aeAm" value="' + o.datum + '" max="' + heute() + '">') + feld('Geprüft von', amxPruefer(p, m)) + feld('Betriebsspannung ' + alt('volt'), '<span class="suf"><input id="ae_volt" inputmode="decimal" autocomplete="off" value="' + amxZahl(o.volt) + '"> V</span>') + feld('Temperatur ' + alt('temp'), '<span class="suf"><input id="ae_temp" inputmode="decimal" autocomplete="off" value="' + amxZahl(o.temp) + '"> °C</span>') + '</div>' +
    '<table class="rohr"><thead><tr><th></th>' + rohre.map(function (r, i) { return '<th>Rohr ' + ROHR[i] + '</th>'; }).join('') + '</tr></thead><tbody>' + zahlen('Luftstrom am Anfang', 'la') + zahlen('Verschmutzung', 'v') + haken('Alarmtest', 'alarm') + haken('Störungstest', 'stoer') + haken('Filter getauscht', 'filter', true) +
    // Der Luftstrom am Ende wird nach dem UR-Reset abgelesen, darum steht er zuletzt
    '<tr><td><label for="ae_reset">UR-Reset</label></td><td colspan="' + rohre.length + '"><input type="checkbox" id="ae_reset"' + (o.reset ? ' checked' : '') + '><span class="alt">' + (rohre.length > 1 ? 'ganzes Gerät, ' : '') + 'nur nach kompletter Reinigung</span></td></tr>' + zahlen('Luftstrom am Ende', 'le') + '</tbody></table>' +
    '<label class="wahlz"><input type="checkbox" id="ae_uhr"' + (o.uhr ? ' checked' : '') + '> Uhrzeit synchronisiert</label>' +
    feld('Bemerkung', '<input id="aeBem" value="' + h(o.bem || '') + '" placeholder="z. B. Luftstromsensor gereinigt">') + '<p class="hinweis">Getauschte Filter stehen im Betriebsbuch von selbst unter „Bemerkungen“.</p>' +
    '<div class="leiste haftet"><button class="btn primaer" value="ok">Speichern</button>' + (weitere.length ? '<button class="btn" value="naechste">Speichern und nächste AMX</button>' : '') + '<button class="btn" value="nm">Nicht möglich …</button><button class="btn dezent" value="abbr">Abbrechen</button></div>' + (m ? '<div class="gefahr"><button class="btn loeschen" value="weg">Eintrag löschen</button></div>' : ''),
  Object.assign(function (dlg, w, e) {
    if (w === 'nm') return amxNmDialog(pid, zid, aid);
    if (w === 'weg') { if (amxSetzen(pid, zid, aid, { weg: true })) toast('Eintrag gelöscht: ' + amxTitel(z, a) + '.'); return; }
    ui.amxVon = { p: pid, ma: e.maId }; if (!amxSetzen(pid, zid, aid, e)) return; toast(amxTitel(z, a) + ' eingetragen.', 'ok');
    if (w === 'naechste') amxNaechste(pid, aid);
  }, { werte: ['naechste', 'nm', 'weg'], geprueft: ['naechste'], fehlertitel: 'Bitte prüfen', pruefen: function () {
    const e = { datum: datumPruefen($('#aeAm').value, 'Bitte das Datum eintragen.', 'Das Datum liegt in der Zukunft.'), maId: $('#aeVon').value, bem: $('#aeBem').value.trim() }; let etwas = !!e.bem;
    AMX_ZAHLEN.forEach(function (f) { const i = $('#ae_' + f), v = i ? amxLesen(i.value) : ''; if (v === null || v > 999 || v < (f === 'temp' ? -60 : 0)) { i.focus(); throw new Error('Bitte nur Zahlen eintragen, z. B. 104 oder 25,3. „' + i.value.trim() + '“ passt nicht.'); } e[f] = v; if (v !== '') etwas = true; });
    AMX_HAKEN.forEach(function (f) { const i = $('#ae_' + f); e[f] = !!(i && i.checked); if (e[f]) etwas = true; });
    if (!etwas) throw new Error('Es ist noch nichts eingetragen. Konnte die AMX nicht geprüft werden, nimm „Nicht möglich …“.'); return e;
  } }));
  amxPrueferAn(p, m);
}
function amxNmDialog(pid, zid, aid) {
  const p = finde('pruefungen', pid), z = finde('anlagen', zid), a = amxHolen(zid, aid); if (!p || !a || eingefroren(p)) return neuZeichnen(); const m = amxEintrag(a, pid);
  dialog('<h3>Prüfen nicht möglich</h3><p class="hinweis">' + h(amxTitel(z, a)) + (a.ort ? ' · ' + h(a.ort) : '') + '</p>' + feld('Begründung (optional)', '<input id="nmGrund" value="' + h((m && m.grund) || '') + '" placeholder="z. B. zugestellt">') +
    '<div class="leiste besschnell" role="group" aria-label="Schnellauswahl">' + ['zugestellt', 'nicht zugänglich', 'Raum verschlossen', 'außer Betrieb', 'auf Betreiberwunsch nicht möglich'].map(function (v) { return '<button type="button" class="btn klein" data-grund>' + v + '</button>'; }).join('') + '</div>' +
    feld('Geprüft von', amxPruefer(p, m)) + (m && !m.nm ? '<p class="hinweis">Die schon eingetragenen Werte dieser AMX fallen dabei weg.</p>' : '') + dlgLeiste('Als „nicht möglich“ eintragen'), function () {
    const e = { nm: true, grund: $('#nmGrund').value.trim(), maId: $('#aeVon').value, datum: messDatum(p) }; ui.amxVon = { p: pid, ma: e.maId }; if (amxSetzen(pid, zid, aid, e)) toast(amxTitel(z, a) + ': nicht möglich.', 'ok');
  });
  amxPrueferAn(p, m); $$('#dialog [data-grund]').forEach(function (b) { b.onclick = function () { $('#nmGrund').value = b.textContent; }; });
}
// Eintrag schreiben. Alles neu holen: Bei offenem Fenster kann eine Änderung eines Kollegen angekommen sein
function amxSetzen(pid, zid, aid, e) {
  const p = finde('pruefungen', pid), a = amxHolen(zid, aid), id = 'p-' + pid; if (!p || !a || eingefroren(p)) { neuZeichnen(); toast('Nicht gespeichert: Die ' + (a ? 'Prüfung ist inzwischen abgeschlossen.' : 'AMX wurde inzwischen gelöscht.'), 'hinweis'); return false; }
  const l = a.messungen = a.messungen || [], i = l.findIndex(function (m) { return m.id === id; }), ma = e.maId && finde('mitarbeiter', e.maId), t = Date.now(), alt = i >= 0 ? l[i] : {};
  const n = Object.assign({ id: id, pruefungId: pid, datum: alt.datum || messDatum(p), art: prArt(p) }, e, { name: ma ? maKuerzel(ma) : '', geaendert: Math.max(t, (alt.geaendert || 0) + 1) });
  if (i >= 0) l[i] = n; else l.push(n); touch(finde('anlagen', zid)); neuZeichnen(); return true;
}
function amxNaechste(pid, aid) { const l = amxAlle(finde('pruefungen', pid)), i = l.findIndex(function (x) { return x.a.id === aid; }), n = l.slice(i + 1).concat(l.slice(0, i)).find(function (x) { return !x.m; }); if (n) amxEintragDialog(pid, n.z.id, n.a.id); }
