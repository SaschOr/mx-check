/* MX Check – Löschanlagen (1.10.0): Hinweis in Prüfung und Prüfliste, Löschbereiche aus den Meldertexten vorschlagen */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// zentrale.loeschanlage = { art, hinweis, bereiche: [{ nr, text, gruppen: '302, 303', her: 'text' | '' }], gesehen: [Nummern], keine }
//   gesehen = Nummern, die beim letzten Speichern in den Meldertexten standen: So fragt MX Check nur nach neuen
//   keine   = von Hand bestätigt, dass es keine Löschanlage gibt
// Ohne das Feld gilt der Vorschlag aus den Meldertexten, mit dem Zusatz „noch nicht geprüft“. Beim Abgleich zählt das Feld als Ganzes (feldT).
const LB_ARTEN = { Gas: 'Gaslöschanlage', Sprinkler: 'Sprinkleranlage', Schaum: 'Schaumlöschanlage', Wasser: 'Wasserlöschanlage' };
const LB_RE = /(?:\bLB|Löschbereich)[\s.:_-]*0*(\d{1,3})(?!\d)/gi;
function lbSortieren(l) { return l.sort(function (a, b) { return (+a.nr || 0) - (+b.nr || 0) || String(a.nr).localeCompare(String(b.nr)); }); }
// „LB 4 Kabelkanal Nord 1“, „LB 4 Kabelkanal Nord 2“ → LB 4, „Kabelkanal Nord“, mit allen Meldegruppen, in deren Texten er steht
function lbVorschlag(z) {
  const m = {};
  (z.melder || []).forEach(function (r) {
    const t = String(r.ort || ''), nrn = ohneDoppelte(Array.from(t.matchAll(LB_RE)).map(function (x) { return x[1]; })); if (!nrn.length) return;
    const rest = t.replace(LB_RE, ' ').replace(/\s+/g, ' ').replace(/^[\s,;:.\/+&-]+|[\s,;:.\/+&-]+$/g, '');
    nrn.forEach(function (n) { const x = m[n] = m[n] || { nr: n, texte: [], gruppen: [] }; if (rest) x.texte.push(rest); const g = String(r.gruppe == null ? '' : r.gruppe).trim(); if (g && x.gruppen.indexOf(g) < 0) x.gruppen.push(g); });
  });
  return lbSortieren(Object.keys(m).map(function (n) {
    const x = m[n]; let w = (x.texte[0] || '').split(' '); x.texte.forEach(function (t) { const y = t.split(' '); let i = 0; while (i < w.length && w[i] === y[i]) i++; w = w.slice(0, i); });
    let text = w.join(' ') || x.texte[0] || ''; if (x.texte.length > 1 || /\s\d+$/.test(text)) text = text.replace(/\s+\d+$/, '');
    return { nr: n, text: text.replace(/[\s,;:-]+$/, ''), gruppen: x.gruppen.sort(function (a, b) { return a - b; }).join(', '), her: 'text' };
  }));
}
function lbArtVorschlag(z) { const t = [z.name].concat((z.melder || []).map(function (r) { return r.ort; })).join(' '); return /gaslösch|löschgas|\bCO2\b|\bargon\b|\binergen\b/i.test(t) ? 'Gas' : /sprinkler/i.test(t) ? 'Sprinkler' : ''; }
// Was gilt: { da, geprueft, art, hinweis, bereiche, neu (Vorschläge, die noch niemand gesehen hat) }
function loeschStand(z) {
  const live = z && z.standVon && finde('anlagen', z.id); if (live && !live.geloescht) z = live; // ein Hinweis zur Sicherheit zeigt immer den heutigen Stand, auch in alten Prüfungen
  const x = z && z.loeschanlage, v = lbVorschlag(z || {}); if (!x) return { da: v.length > 0, geprueft: false, art: '', hinweis: '', bereiche: v, neu: v };
  const da = (x.gesehen || []).concat((x.bereiche || []).map(function (b) { return b.nr; }));
  return { da: !x.keine, geprueft: true, keine: !!x.keine, art: x.art || '', hinweis: x.hinweis || '', bereiche: x.keine ? [] : x.bereiche || [], neu: v.filter(function (b) { return da.indexOf(b.nr) < 0; }) };
}
function loeschArt(s) { return LB_ARTEN[s.art] || s.art || 'Löschanlage'; }
function lbZahl(s) { return s.bereiche.length ? mehrzahl(s.bereiche.length, 'Löschbereich', 'Löschbereiche') : ''; }
function loeschText(s) { return [loeschArt(s), lbZahl(s)].filter(Boolean).join(', '); }
function lbListe(s) { return s.bereiche.length ? '<ul class="lbs">' + s.bereiche.map(function (b) { return '<li><b>LB ' + h(b.nr) + '</b><span>' + h(b.text) + '</span>' + (b.gruppen ? '<small>Gruppe ' + h(b.gruppen) + '</small>' : '') + '</li>'; }).join('') + '</ul>' : ''; }
// Meldegruppe → Nummern der Löschbereiche. In den Gruppen gehen auch Bereiche wie „301-305“
function lbGruppen(z) {
  const m = {}, s = loeschStand(z); if (!s.da) return m;
  s.bereiche.forEach(function (b) { String(b.gruppen || '').split(/[,;\s]+/).filter(Boolean).forEach(function (t) {
    const r = t.match(/^(\d+)[-–](\d+)$/), l = r && +r[2] >= +r[1] && r[2] - r[1] < 500 ? Array.from({ length: r[2] - r[1] + 1 }, function (x, i) { return String(+r[1] + i); }) : [t];
    l.forEach(function (g) { const k = 'G' + g; m[k] = m[k] || []; if (m[k].indexOf(b.nr) < 0) m[k].push(b.nr); });
  }); });
  return m;
}
// Am ersten Melder der Gruppe kräftig, an den übrigen blass
function lbMarke(nrn, blass) { return (nrn || []).map(function (n) { return '<span class="lbm' + (blass ? ' blass' : '') + '" title="Diese Meldegruppe gehört zu Löschbereich ' + h(n) + '">LB ' + h(n) + '</span>'; }).join(''); }

// ---------- Hinweis: eine kräftig gelbe Zeile, die Bereiche klappen auf ----------
function loeschZeile(schluessel, titel, text, inhalt, knopf) {
  const s = 'lb:' + schluessel, auf = !!ui.auOffen[s];
  return '<div class="hinweisbox pruefen einzeilig labox"><details data-augrp="' + s + '" data-std="0"' + (auf ? ' open' : '') + '><summary><b>' + ICONS.warnung + h(titel) + '</b><span class="hwt">' + h(text) + '</span><span class="lamehr"><span>Bereiche zeigen</span><span>weniger</span></span></summary>' + inhalt + '</details>' + (knopf || '') + '</div>';
}
function lbPruefenKnopf(z) { return '<button class="btn klein" data-a="lbDialog" data-id="' + z.id + '">Löschbereiche prüfen …</button>'; }
function loeschHinweisListe(z) {
  const s = loeschStand(z); if (!s.da) return '';
  return loeschZeile('z:' + z.id, loeschText(s), s.geprueft ? s.hinweis : 'aus den Meldertexten, noch nicht geprüft', lbListe(s) || '<p>Keine Löschbereiche eingetragen.</p>', s.geprueft ? '' : lbPruefenKnopf(z));
}
function loeschHinweisPruefung(p) {
  const l = pruefungZentralen(p).map(function (z) { return { z: z, s: loeschStand(z) }; }).filter(function (x) { return x.s.da; }); if (!l.length) return '';
  const kurz = function (x) { return zKurztitel(x.z) + ' (' + loeschText(x.s) + (x.s.geprueft ? '' : ', noch nicht geprüft') + ')'; };
  return loeschZeile('p:' + p.id, 'Löschanlage', l.map(kurz).join(' · '), l.map(function (x) { return '<div class="lbz"><b>' + h(kurz(x)) + '</b>' + (x.s.hinweis ? '<p>' + h(x.s.hinweis) + '</p>' : '') + lbListe(x.s) + (x.s.geprueft ? '' : lbPruefenKnopf(x.z)) + '</div>'; }).join(''));
}

// ---------- Zentrale: ganz oben in der Übersicht, ohne Löschanlage nur ein Bereich mit Knopf weiter unten ----------
function loeschOben(z) {
  const s = loeschStand(z), nrn = function (l) { return l.slice(0, 4).map(function (b) { return 'LB ' + b.nr + (b.text ? ' ' + b.text : ''); }).join(', ') + (l.length > 4 ? ' und ' + mehrzahl(l.length - 4, 'weiterer', 'weitere') : ''); };
  const kasten = !s.geprueft && s.da ? '<b>Löschbereiche noch nicht geprüft</b><p>MX Check hat sie aus den Meldertexten vorgeschlagen: ' + h(nrn(s.bereiche)) + '.</p>' : s.geprueft && s.neu.length ? '<b>Neu in den Meldertexten: ' + mehrzahl(s.neu.length, 'Löschbereich', 'Löschbereiche') + '</b><p>' + h(nrn(s.neu)) + '</p>' : '';
  return (s.geprueft && s.da ? loeschZeile('z:' + z.id, loeschText(s), s.hinweis, lbListe(s) || '<p>Keine Löschbereiche eingetragen.</p>', '<button class="btn klein" data-a="lbDialog" data-id="' + z.id + '">Löschanlage bearbeiten …</button>' + frage('loeschanlage')) : '') +
    (kasten ? '<div class="hinweisbox pruefen">' + kasten + '<div class="wahlgr">' + lbPruefenKnopf(z) + '<button class="btn klein dezent" data-a="loeschKeine" data-id="' + z.id + '">' + (s.geprueft ? 'So lassen' : 'Keine Löschanlage') + '</button>' + frage('loeschanlage') + '</div></div>' : '');
}
function loeschBereich(z) {
  const s = loeschStand(z); if (s.da) return '';
  return '<h3>Löschanlage ' + frage('loeschanlage') + '</h3><div class="leiste"><button class="btn anlegen" data-a="lbDialog" data-id="' + z.id + '">+ Löschanlage eintragen</button>' + (s.keine ? '<span class="hinweis">Als „keine Löschanlage“ bestätigt.</span>' : '') + '</div>';
}
function loeschSetzen(zid, x) { const z = finde('anlagen', zid); if (!z) return null; x.gesehen = lbVorschlag(z).map(function (b) { return b.nr; }); z.loeschanlage = x; feldStempel(z, 'loeschanlage'); touch(z); neuZeichnen(); return z; }
// „Keine Löschanlage“ oder, wenn schon eine eingetragen ist, „So lassen“: die neuen Nummern nur als gesehen merken
AKT.loeschKeine = function (b) { const z = finde('anlagen', b.dataset.id), s = loeschStand(z), vorher = kopie(z.loeschanlage); loeschSetzen(z.id, s.geprueft ? kopie(z.loeschanlage) : { keine: true }); if (!s.geprueft) toast(zKurztitel(z) + ': keine Löschanlage.', 'ok', { aktionen: [{ t: 'Rückgängig', f: function () { const y = finde('anlagen', z.id); if (vorher) y.loeschanlage = vorher; else delete y.loeschanlage; feldStempel(y, 'loeschanlage'); touch(y); neuZeichnen(); } }] }); };
AKT.lbDialog = function (b) { lbDialog(b.dataset.id); };
function lbDialog(zid) {
  const z = finde('anlagen', zid); if (!z) return; const s = loeschStand(z), art = s.art || (s.geprueft ? '' : lbArtVorschlag(z)), andere = !!art && !LB_ARTEN[art], l = kopie(s.bereiche.concat(s.geprueft ? s.neu : [])), gefunden = s.geprueft ? s.neu.length : l.length;
  const zeile = function (x) { return '<tr><td><input data-l="nr" value="' + h(x.nr) + '" inputmode="numeric" aria-label="Nummer"></td><td><input data-l="text" value="' + h(x.text) + '" aria-label="Bezeichnung"></td><td><input data-l="gruppen" value="' + h(x.gruppen) + '" placeholder="z. B. 302, 303" aria-label="Meldegruppen"></td><td class="hinweis" data-her="' + (x.her || '') + '">' + (x.her === 'text' ? 'Meldertext' : 'eingetippt') + '</td><td><button type="button" class="x" title="entfernen" aria-label="Löschbereich entfernen">×</button></td></tr>'; };
  dialog('<div class="dlgmittel"></div><h3>Löschanlage <small class="hinweis">' + h(zKurztitel(z)) + '</small></h3><div class="raster3">' +
    feld('Art', '<select id="laArt"><option value="">– wählen –</option>' + Object.keys(LB_ARTEN).map(function (a) { return '<option' + (a === art ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '<option value="x"' + (andere ? ' selected' : '') + '>Andere …</option></select>') + feld('Eigener Hinweis (optional)', '<textarea id="laHinweis" rows="2" placeholder="z. B. Schlüssel liegt an der Pforte">' + h(s.hinweis) + '</textarea>', 'breit') +
    '<label class="feld breit3" id="laAndereFeld"' + (andere ? '' : ' hidden') + '><span>Andere Art</span><input id="laAndere" value="' + (andere ? h(art) : '') + '" placeholder="z. B. Pulverlöschanlage"></label></div>' +
    (gefunden ? '<div class="hinweisbox"><b>' + mehrzahl(gefunden, s.geprueft ? 'neuer Löschbereich' : 'Löschbereich', s.geprueft ? 'neue Löschbereiche' : 'Löschbereiche') + ' in den Meldertexten gefunden</b><p>MX Check hat nach „LB“ mit Nummer gesucht. Bitte vergleichen und ergänzen.</p></div>' : '') +
    '<div class="leiste"><button type="button" class="btn anlegen" id="laNeu">+ Löschbereich</button><button type="button" class="btn" id="laSuchen">Meldertexte neu durchsuchen</button><span class="hinweis" id="laInfo" aria-live="polite"></span></div>' +
    '<div class="tabwrap latab"><table class="liste kompakt"><thead><tr><th>LB</th><th>Bezeichnung</th><th>Meldegruppen</th><th>Herkunft</th><th></th></tr></thead><tbody>' + l.map(zeile).join('') + '</tbody></table></div><p class="hinweis lahilfe">Mehrere Gruppen mit Komma, z. B. 105, 107 oder 105-108</p>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Speichern</button><button class="btn dezent" value="abbr">Abbrechen</button></div>' + (s.da ? '<div class="gefahr"><button class="btn loeschen" value="keine">Keine Löschanlage</button></div>' : ''),
  Object.assign(function (dlg, w, e) {
    const y = loeschSetzen(zid, w === 'keine' ? { keine: true } : e); if (y) toast(zKurztitel(y) + (w === 'keine' ? ': keine Löschanlage.' : ': Löschanlage gespeichert.'), 'ok');
  }, { werte: ['keine'], fehlertitel: 'Bitte prüfen', pruefen: function () {
    const a = $('#laArt').value, da = {}, e = { art: a === 'x' ? $('#laAndere').value.trim() : a, hinweis: $('#laHinweis').value.replace(/\s+/g, ' ').trim(), bereiche: [] };
    if (a === 'x' && !e.art) throw new Error('Bitte die Art eintippen oder eine aus der Liste wählen.');
    $$('#dialog .latab tbody tr').forEach(function (r) {
      const x = {}; $$('[data-l]', r).forEach(function (i) { x[i.dataset.l] = i.value.trim(); }); x.nr = x.nr.replace(/^LB\s*/i, '').replace(/^0+(?=\d)/, ''); x.her = $('[data-her]', r).dataset.her; if (!x.nr && !x.text && !x.gruppen) return;
      if (!x.nr) throw new Error('Bei „' + (x.text || x.gruppen) + '“ fehlt die Nummer des Löschbereichs.'); if (da[x.nr]) throw new Error('LB ' + x.nr + ' steht doppelt in der Liste.'); da[x.nr] = true; e.bereiche.push(x);
    });
    if (!e.art && !e.bereiche.length) throw new Error('Bitte eine Art wählen oder einen Löschbereich eintragen.' + (s.da ? ' Gibt es keine Löschanlage, nimm unten „Keine Löschanlage“.' : '')); lbSortieren(e.bereiche); return e;
  } }));
  const tb = $('#dialog .latab tbody'), dazu = function (x) { tb.insertAdjacentHTML('beforeend', zeile(x)); return tb.lastElementChild; };
  tb.addEventListener('click', function (e) { const x = e.target.closest('.x'); if (x) x.closest('tr').remove(); });
  $('#laArt').addEventListener('change', function () { $('#laAndereFeld').hidden = this.value !== 'x'; });
  $('#laNeu').onclick = function () { const r = dazu({ nr: '', text: '', gruppen: '' }); r.scrollIntoView({ block: 'nearest' }); $('input', r).focus(); };
  $('#laSuchen').onclick = function () {
    const da = $$('[data-l="nr"]', tb).map(function (i) { return i.value.trim(); }), v = lbVorschlag(finde('anlagen', zid) || z).filter(function (x) { return da.indexOf(x.nr) < 0; }); v.forEach(dazu);
    $('#laInfo').textContent = v.length ? mehrzahl(v.length, 'Löschbereich', 'Löschbereiche') + ' dazugekommen.' : 'Nichts Neues gefunden.';
  };
}
// Nach dem Einlesen eines Reports. „Später“: An der Zentrale bleibt „noch nicht geprüft“ stehen
async function loeschFrage(zid) {
  const z = finde('anlagen', zid), s = z && loeschStand(z); if (!s || !s.neu.length || s.keine) return; const x = s.neu.find(function (b) { return b.text; }) || s.neu[0];
  const w = await nachfragen('<h3>Löschbereiche gefunden <small class="hinweis">' + h(zKurztitel(z)) + '</small></h3><p>In den Meldertexten des Reports ' + (s.neu.length === 1 ? 'steht' : 'stehen') + ' <b>' + mehrzahl(s.neu.length, s.geprueft ? 'neuer Löschbereich' : 'Löschbereich', s.geprueft ? 'neue Löschbereiche' : 'Löschbereiche') + '</b>, zum Beispiel „LB ' + h(x.nr + (x.text ? ' ' + x.text : '')) + '“. Möchtest du ' + (s.neu.length === 1 ? 'ihn' : 'sie') + ' jetzt prüfen und ergänzen?</p>' +
    '<p class="hinweis">Das geht auch später jederzeit: an der Zentrale, ganz oben in der „Übersicht“. Bis dahin steht dort ' + (s.geprueft ? '„Neu in den Meldertexten“' : '„noch nicht geprüft“') + '.</p><div class="leiste"><button class="btn primaer" value="ok">Jetzt prüfen</button><button class="btn" value="abbr">Später</button>' + (s.geprueft ? '' : '<button class="btn dezent" value="keine">Keine Löschanlage</button>') + '</div>');
  if (w === 'ok') lbDialog(zid); else if (w === 'keine') loeschSetzen(zid, { keine: true });
}
