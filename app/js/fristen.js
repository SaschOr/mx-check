/* MX Check – Fristen (1.9.0): Meldertypen, Fälligkeiten (Melder, Akkus, AMX), Meldertausch, Bestellliste, Infocenter */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Meldertypen ----------
// Ob ein Typ nach 10 Jahren getauscht wird, gilt für alle Kunden und steht in der Datendatei:
//   D.meta.meldertypen = { Typ klein geschrieben: { name, tausch: true | false, t: Zeitstempel } }
//   D.meta.artikel     = { 'nr|<Nummer im Report>' | 'typ|<Typ>' | 'akku|<Ah>': { nr, t } }   von Hand eingetragene Artikelnummern
// Ohne Eintrag: automatische Melder ja, Handmelder nein. Beides gleicht metaZusammen (daten.js) je Eintrag ab, der neuere gilt.
const MELDER_JAHRE = 10;
// Handmelder heißen im Report „MCP …“ oder „DKM …“, bei der FMZ 6000 oft nur nach dem Typ (DMX…, HME …)
function istHandmelder(t) { return /\b(MCP|DKM)\b|(^|\s)(DMX|HME\b)|handmelder|druckknopf/i.test(t || ''); }
function melderArt(t) {
  t = String(t || ''); if (istHandmelder(t)) return 'Handmelder';
  return /multisensor|(^|\s)OWMX/i.test(t) ? 'Mehrfachsensormelder' : /smoke|rauchmelder|(^|\s)(OMX|IMX)/i.test(t) ? 'Rauchmelder' : /\bheat\b|wärmemelder|(^|\s)WMX/i.test(t) ? 'Wärmemelder' : /\bflame\b|flammenmelder|(^|\s)FMX/i.test(t) ? 'Flammenmelder' : '';
}
// „Optical Smoke Detector TMX100“ → „TMX100“, eigene Beschriftung in Anführungszeichen weg
function artikelName(t) { return String(t || '').replace(/""/g, '"').replace(/^"(.*)"$/, '$1').replace(/"[^"]*"/g, '').replace(/\s+/g, ' ').trim().replace(/^(?:Multisensor|Optical Smoke|Ionisation Smoke|Heat|Flame) Detector\s+(?=[A-Z0-9]{2})/, ''); }
// Was die eingelesenen Reports über Typen und Artikel sagen. Am Zeilenende rutscht im Report manchmal der Kundenname in die Bezeichnung
// („Heat Detector Papierwerk …“): Bei gleicher Artikelnummer gilt darum die kürzeste Bezeichnung, mit der die andere beginnt.
let typSpeicher = null;
function typenVergessen() { typSpeicher = null; }
function typRegister() {
  if (typSpeicher) return typSpeicher;
  const reg = { kanon: {}, name: {}, teil: {}, hand: {}, nr: {}, info: {} }, jeNr = {};
  alle('anlagen').forEach(function (z) { ((z.report || {}).loopMelder || []).forEach(function (m) { const nr = m.artikel || '-', x = jeNr[nr] = jeNr[nr] || {}; x[m.typ] = x[m.typ] || {}; x[m.typ][m.teilnehmer || m.typ] = 1; }); });
  const kuerzeste = function (l, t) { const k = normText(t); return l.reduce(function (b, x) { const y = normText(x); return (y === k || k.indexOf(y + ' ') === 0) && y.length < normText(b).length ? x : b; }, t); };
  Object.keys(jeNr).forEach(function (nr) {
    const typen = Object.keys(jeNr[nr]).filter(Boolean), teile = [];
    typen.forEach(function (t) {
      const k = normText(t), z = nr === '-' ? t : kuerzeste(typen, t), kz = normText(z);
      if (!reg.kanon[k] || kz.length < reg.kanon[k].length) reg.kanon[k] = kz; reg.name[kz] = reg.name[kz] || z;
      Object.keys(jeNr[nr][t]).forEach(function (x) { teile.push(x); reg.teil[kz] = reg.teil[kz] || x; if (istHandmelder(x)) reg.hand[kz] = true; });
    });
    if (nr !== '-') { const kurz = teile.map(artikelName).filter(Boolean).sort(function (a, b) { return a.length - b.length || a.localeCompare(b); })[0]; reg.nr[nr] = { name: kurz || '', art: melderArt(teile[0]) }; }
  });
  return (typSpeicher = reg);
}
function typInfo(typ) {
  const reg = typRegister(), k0 = normText(typ); if (reg.info[k0]) return reg.info[k0];
  const k = reg.kanon[k0] || k0, hand = !!(reg.hand[k] || reg.hand[k0] || istHandmelder(typ)), alleE = D.meta.meldertypen || {}, e = alleE[k] || alleE[k0];
  return (reg.info[k0] = { key: k, name: reg.name[k] || String(typ || '').trim() || 'Grenzwertmelder', hand: hand, art: melderArt(reg.teil[k] || typ), tausch: e ? !!e.tausch : !hand });
}
// Steuergruppen, Aktoren und Relais sind keine Melder. Bei Grenzwertlinien ist oft gar kein Melder angeschlossen: Sie zählen nur mit Einbaudatum
function istMelder(r) { return r.art === 'loop' || r.art === 'grenzwert' || (r.art === 'manuell' && String(r.gruppe == null ? '' : r.gruppe).trim() !== ''); }
function wirdGetauscht(r) { return istMelder(r) && typInfo(r.typ).tausch; }
function melderFrist(r) { const f = fristInfo(r.einbau, MELDER_JAHRE * 12); return f && wirdGetauscht(r) ? f : null; }
function ohneEinbauDatum(r) { return r.art !== 'grenzwert' && !einbauDatum(r.einbau) && wirdGetauscht(r); }
function melderOhneDatum(kid) { return zentralenVon(kid).reduce(function (s, z) { return s + z.melder.filter(ohneEinbauDatum).length; }, 0); }
function ohneDatumHinweis(n) { return '<p class="hinweis">' + mehrzahl(n, 'Melder hat', 'Melder haben') + ' kein Einbaudatum und ' + (n === 1 ? 'fehlt' : 'fehlen') + ' hier deshalb. <a href="#/einstellungen/meldertypen">Typen ansehen</a></p>'; }

function meldertypenSeite() {
  const t = {}, f = ui.filter.typen || '', nur = ui.typWahl || 'alle';
  alle('anlagen').forEach(function (z) { z.melder.forEach(function (r) {
    if (!istMelder(r) || (r.art === 'grenzwert' && !einbauDatum(r.einbau) && !String(r.typ || '').trim())) return;
    const i = typInfo(r.typ), x = t[i.key] = t[i.key] || { i: i, n: 0, ohne: 0, k: {} }; x.n++; x.k[z.kundeId] = 1; if (r.art !== 'grenzwert' && !einbauDatum(r.einbau)) x.ohne++;
  }); });
  const alleT = Object.keys(t).map(function (k) { return t[k]; }).sort(function (a, b) { return a.i.name.localeCompare(b.i.name, 'de', { numeric: true }); });
  const l = alleT.filter(function (x) { return filterPasst([x.i.name, x.i.art], f) && (nur === 'alle' || (nur === 'ohne' ? x.ohne && x.i.tausch : !x.i.tausch)); });
  const umschalter = function (x) { return [[true, 'Tausch nach 10 Jahren'], [false, 'kein Tausch']].map(function (o) { const an = x.i.tausch === o[0]; return '<button class="btn klein' + (an ? ' aktivbtn' : '') + '" data-a="typTausch" data-k="' + h(x.i.key) + '" data-v="' + (o[0] ? 'ja' : 'nein') + '" aria-pressed="' + an + '">' + o[1] + '</button>'; }).join(''); };
  return '<div class="karte"><h3>Welche Typen werden getauscht?</h3><p>Gilt für alle Kunden und Zentralen, auch für neu eingelesene Reports. Automatische Melder stehen zuerst auf „Tausch nach 10 Jahren“, Handmelder auf „kein Tausch“.</p><p class="hinweis">„Kein Tausch“ passt auch für Module, die nur ein Signal in den Loop einspielen. Diese Typen fehlen in Fälligkeiten und Bestellliste, in der Prüfliste werden sie weiter abgehakt.</p>' +
    (alleT.length ? '<div class="leiste"><input class="suche" placeholder="Typ suchen …" aria-label="Typ suchen" data-filter="typen" value="' + h(f) + '">' + wahlKnoepfe('typWahl', nur, [['alle', 'Alle'], ['ohne', 'Ohne Einbaudatum'], ['kein', 'Kein Tausch']]) + '</div>' +
      (l.length ? '<div class="breitwrap"><table class="liste avz"><thead><tr><th>Typ</th><th class="r">Anzahl</th><th class="r">Kunden</th><th class="r">ohne Einbaudatum</th><th class="typtausch">Tausch</th></tr></thead><tbody>' + l.map(function (x) {
        return '<tr><td><b>' + h(x.i.name) + '</b>' + (x.i.art ? ' <span class="hinweis">' + x.i.art + '</span>' : '') + '</td><td class="r">' + x.n + '</td><td class="r">' + Object.keys(x.k).length + '</td><td class="r">' + (x.ohne || '–') + '</td><td class="typtausch"><span class="wahlgr">' + umschalter(x) + '</span></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="leer">Keinen passenden Typ gefunden.</p>') : '<p class="leer">Noch keine Melder da. Die Typen erscheinen hier, sobald bei einer Zentrale ein Projektreport eingelesen ist.</p>') + '</div>';
}
// Umschalter mit mehreren Knöpfen; Auswahl nur für dieses Fenster (ui)
function wahlKnoepfe(feld, akt, l) { return '<span class="wahlgr">' + l.map(function (x) { return '<button type="button" class="btn klein' + (x[0] === akt ? ' aktivbtn' : '') + '" data-a="uiWahl" data-feld="' + feld + '" data-v="' + x[0] + '" aria-pressed="' + (x[0] === akt) + '">' + x[1] + '</button>'; }).join('') + '</span>'; }
AKT.uiWahl = function (b) { ui[b.dataset.feld] = b.dataset.v; neuZeichnen(); };
AKT.typTausch = function (b) {
  const k = b.dataset.k, i = typInfo(k), M = D.meta.meldertypen = D.meta.meldertypen || {}, ja = b.dataset.v === 'ja'; if (i.tausch === ja) return;
  M[k] = { name: i.name, tausch: ja, t: Date.now() }; speichern(); neuZeichnen();
};

// ---------- Artikelnummern ----------
// Nur aus dem Report oder von Hand. Eine eingetippte Nummer gilt für denselben Artikel bei allen Kunden.
function akkuArtikel(ah) { return { key: 'akku|' + (Number(ah) || ''), nr: '' }; }
function artikelNr(a) { const e = (D.meta.artikel || {})[a.key]; return e && e.nr ? e.nr : a.nr; }
function artikelNrSetzen(a, text) { text = String(text || '').trim(); if (text === artikelNr(a)) return false; const M = D.meta.artikel = D.meta.artikel || {}; M[a.key] = { nr: text === a.nr ? '' : text, t: Date.now() }; speichern(); return true; }
const reportZeilen = new WeakMap(); // Report → { Zeilen-ID: Eintrag im Report }
function reportZeile(z, r) {
  const l = (z.report || {}).loopMelder; if (!l || r.art !== 'loop') return null;
  let m = reportZeilen.get(l); if (!m) { m = {}; l.forEach(function (x) { m['L-' + x.modul + '-' + x.loop + '-' + x.adresse] = x; }); reportZeilen.set(l, m); }
  const e = m[r.id]; return e && normText(e.typ) === normText(r.typ) ? e : null; // Typ von Hand geändert: dann passt auch die Artikelnummer nicht mehr
}
function melderArtikel(z, r) {
  const e = reportZeile(z, r), nr = e && e.artikel, x = nr && typRegister().nr[nr], i = typInfo(r.typ);
  return nr ? { key: 'nr|' + nr, nr: nr, name: (x && x.name) || i.name, art: (x && x.art) || i.art } : { key: 'typ|' + i.key, nr: '', name: i.name, art: i.art };
}

// ---------- Fälligkeiten ----------
// Je Zentrale zusammengefasst nach Typ und Stand (überfällig / in 12 Monaten); jede Versorgung zählt mit zwei Akkus
function fristenVon(kid) {
  const o = [];
  zentralenVon(kid).forEach(function (z) {
    const g = {};
    z.melder.forEach(function (r) {
      const f = r.einbau ? melderFrist(r) : null; if (!f || !f.status) return; const i = typInfo(r.typ), k = i.key + '|' + f.status;
      const x = g[k] = g[k] || { art: 'melder', z: z, typ: i.key, was: i.name, s: f.status, n: 0, fs: [], melder: [], von: f.n, bis: f.n }; x.n++; x.fs.push(f.n); x.melder.push(r); x.von = Math.min(x.von, f.n); x.bis = Math.max(x.bis, f.n);
    });
    Object.keys(g).forEach(function (k) { o.push(g[k]); });
    amxListe(z).forEach(function (a) { amxRohre(a).forEach(function (r, i) {
      const f = amxFrist(r); if (!f || !f.status) return; const x = o.find(function (y) { return y.amx === a && y.s === f.status && y.ssd === r.ssd; });
      if (x) { x.n++; x.fs.push(f.n); x.rohre.push(ROHR[i]); x.von = Math.min(x.von, f.n); x.bis = Math.max(x.bis, f.n); return; }
      o.push({ art: 'amx', z: z, amx: a, ssd: r.ssd, rohre: [ROHR[i]], was: 'Sensor' + (r.ssd ? ' SSD ' + r.ssd : '') + ' (AMX)', wo: amxName(a) + (a.ort ? ', ' + a.ort : ''), s: f.status, n: 1, fs: [f.n], von: f.n, bis: f.n });
    }); });
    versorgungen(z).forEach(function (v) { const f = akkuFrist(v); if (f && f.status) o.push({ art: 'akku', z: z, v: v, was: 'Akku 12 V' + (v.ah ? ' ' + zahlKurz(v.ah) + ' Ah' : ''), wo: v.name + (v.bestimmung ? ', ' + v.bestimmung : ''), s: f.status, n: 2, fs: [f.n, f.n], von: f.n, bis: f.n }); });
  });
  return o.sort(function (a, b) { return a.von - b.von; });
}
function fristenZahl(l) { const e = { ueber: 0, bald: 0 }; l.forEach(function (x) { e[x.s] += x.n; }); return e; }
VIEWS.faelligkeiten = function () {
  const f = (ui.filter.fristen || '').trim(), art = ui.fristArt || 'alles', nur = kundenWahl() === 'meine', meine = nur && meineKunden(); let weg = 0;
  const ks = alle('kunden').map(function (k) {
    let l = fristenVon(k.id).filter(function (x) { return art === 'alles' || x.art === art; }), ohne = art === 'akku' || art === 'amx' ? 0 : melderOhneDatum(k.id);
    if (f && !filterPasst([k.name, k.plz, k.ort], f)) { l = l.filter(function (x) { return filterPasst([k.name, k.ort, x.z.tp, x.z.name, zKuerzel(x.z), x.was, x.wo], f); }); ohne = 0; }
    return { k: k, l: l, ohne: ohne };
  }).filter(function (x) { if (!x.l.length && !x.ohne) return false; if (!f && meine && !meine[x.k.id]) { weg++; return false; } return true; })
    .sort(function (a, b) { return (a.l.length ? a.l[0].von : 1e9) - (b.l.length ? b.l[0].von : 1e9) || a.k.name.localeCompare(b.k.name, 'de'); });
  // Kunden, bei denen nichts fällig ist und nur Einbaudaten fehlen, stehen unten zusammen in einer Zeile
  const faellig = ks.filter(function (x) { return x.l.length; }), ohneDatum = ks.filter(function (x) { return !x.l.length; }).sort(function (a, b) { return a.k.name.localeCompare(b.k.name, 'de'); });
  const ges = { ueber: 0, bald: 0 }; faellig.forEach(function (x) { x.z = fristenZahl(x.l); ges.ueber += x.z.ueber; ges.bald += x.z.bald; });
  const kopf = function (t, z, link, knopf) {
    return '<span class="fkopf"><b>' + h(t) + '</b><span>' + link + '</span><span>' + (z.ueber ? '<span class="tausch ueber">' + ICONS.warnung + z.ueber + ' überfällig</span>' : '') + '</span><span>' + (z.bald ? '<span class="tausch bald">' + ICONS.uhr + z.bald + ' in 12 Monaten fällig</span>' : '') + '</span>' + knopf + '</span>';
  };
  // Am Anfang ist alles zugeklappt, nur bei einer Suche stehen die Treffer offen da
  const klappe = function (s, titel, inhalt) { const offen = ui.auOffen[s] !== undefined ? ui.auOffen[s] : !!f; return '<details class="karte augruppe"' + (offen ? ' open' : '') + ' data-augrp="' + s + '" data-std="' + (f ? 1 : 0) + '"><summary>' + titel + '</summary>' + inhalt + '</details>'; };
  const mk = function (v, t) { const an = (v === 'meine') === nur; return '<button class="btn klein' + (an ? ' aktivbtn' : '') + '" data-a="kundenWahl" data-v="' + v + '" aria-pressed="' + an + '">' + t + '</button>'; };
  const info = f ? 'Die Suche findet immer alle Kunden.' : nur && !meine ? benutzerName(benutzer()) + ' steht nicht in der Mitarbeiterliste, darum werden alle Kunden gezeigt.' : weg ? mehrzahl(weg, 'anderer Kunde', 'andere Kunden') + ' ausgeblendet.' : '';
  return '<h2>Fälligkeiten <small>Automatische Melder und AMX-Sensoren nach 10 Jahren, Akkus nach 4 Jahren · überfällig oder in den nächsten 12 Monaten</small> ' + frage('fristen') + '</h2>' +
    '<div class="leiste"><input class="suche" placeholder="Kunde, Ort, TP, Typ …" aria-label="Fälligkeiten durchsuchen" data-filter="fristen" value="' + h(ui.filter.fristen || '') + '"><span class="wahlgr">' + mk('alle', 'Alle Kunden') + mk('meine', 'Nur meine Kunden') + '</span>' + wahlKnoepfe('fristArt', art, [['alles', 'Alles'], ['melder', 'Nur Melder'], ['akku', 'Nur Akkus'], ['amx', 'Nur AMX']]) + (info ? '<span class="hinweis">' + h(info) + '</span>' : '') + '</div>' +
    faellig.map(function (x) {
      return klappe('frist:' + x.k.id, kopf(x.k.name, x.z, '<a class="klein" href="#/kunde/' + x.k.id + '/fristen">zum Kunden</a>', '<button class="btn klein" data-a="bestellliste" data-id="' + x.k.id + '">Bestellliste</button>'), fristenTabelle(x.l) + (x.ohne ? ohneDatumHinweis(x.ohne) : ''));
    }).join('') +
    (faellig.length ? '<div class="karte augruppe augesamt">' + kopf(weg || f ? 'Gesamt der gezeigten' : 'Gesamt', ges, '', '<span></span>') + '</div>' : '<p class="leer">' + (f ? 'Nichts Fälliges gefunden.' : weg ? 'Bei deinen Kunden ist gerade nichts fällig.' : 'Nichts überfällig oder in den nächsten 12 Monaten fällig.') + '</p>') +
    (ohneDatum.length ? klappe('frist:ohne', '<b>' + mehrzahl(ohneDatum.length, 'Kunde', 'Kunden') + ' ohne Einbaudaten</b>', '<p class="hinweis">Hier ist nichts fällig, aber bei diesen Meldern fehlt das Einbaudatum. MX Check kann sie deshalb nicht mitzählen. <a href="#/einstellungen/meldertypen">Typen ansehen</a></p><table class="liste avz ohnetab"><thead><tr><th>Kunde</th><th class="r">Melder ohne Einbaudatum</th></tr></thead><tbody>' + ohneDatum.map(function (x) {
      return '<tr><td><a href="#/kunde/' + x.k.id + '/zentralen">' + h(x.k.name) + '</a></td><td class="r">' + x.ohne + '</td></tr>';
    }).join('') + '</tbody></table>') : '');
};
function fristenTabelle(l) {
  return '<div class="breitwrap"><table class="liste avz fristtab"><thead><tr><th class="r">Anzahl</th><th>Was</th><th>Wo</th><th>Tausch bis</th><th></th></tr></thead><tbody>' + l.map(function (x) {
    const knopf = x.art === 'akku' ? 'data-a="akkuTausch" data-id="' + x.z.id + '" data-vers="' + x.v.id + '"' : x.art === 'amx' ? 'data-a="amxTausch" data-id="' + x.z.id + '" data-amx="' + x.amx.id + '"' : 'data-a="melderTausch" data-id="' + x.z.id + '" data-typ="' + h(x.typ) + '" data-s="' + x.s + '"';
    return '<tr><td class="r nowrap">' + x.n + ' ×</td><td>' + h(x.was) + '</td><td><a href="#/zentrale/' + x.z.id + '">' + h(zKurztitel(x.z)) + '</a>' + (x.wo ? ' · ' + h(x.wo) : '') + '</td><td>' + fristMarke({ n: x.von, text: monatText(x.von), status: x.s }, x.bis) + '</td><td class="r"><button class="btn klein' + (x.s === 'ueber' ? ' anlegen' : '') + '" ' + knopf + '>Getauscht …</button></td></tr>';
  }).join('') + '</tbody></table></div>';
}
AKT.fristenZeigen = function (b) { ui.filter.fristen = b.dataset.id ? kundeName(b.dataset.id) : ''; ui.fristArt = 'alles'; if (location.hash === '#/faelligkeiten') neuZeichnen(); else location.hash = '#/faelligkeiten'; };

// ---------- Melder getauscht ----------
// Am Melder steht danach r.tausche = [{ id (gleich für alle zusammen eingetragenen), datum, alt, neu, geaendert, weg }]; r.einbauT = wann das
// Einbaudatum zuletzt gesetzt wurde (für den Abgleich zweier PCs)
AKT.melderTausch = function (b) {
  const z = finde('anlagen', b.dataset.id), e = z && fristenVon(z.kundeId).find(function (x) { return x.art === 'melder' && x.z === z && x.typ === b.dataset.typ && x.s === b.dataset.s; }); if (!e) return neuZeichnen();
  const bis = function (d) { const x = d && fristInfo(einbauAus(d), MELDER_JAHRE * 12); return x ? x.text : ''; }, art = typInfo(e.typ).art, l = e.melder.slice().sort(function (a, c) { return melderFrist(a).n - melderFrist(c).n; });
  dialog('<div class="dlgmittel"></div><h3>Melder getauscht <small class="hinweis">' + h(zKurztitel(z)) + '</small></h3><p><b>' + e.n + ' × ' + h(e.was) + '</b>' + (art ? ' <span class="hinweis">(' + art + ')</span>' : '') + '</p><div class="raster3">' + feld('Getauscht am', '<input type="date" id="mtAm" value="' + heute() + '" max="' + heute() + '">') + feld('Tausch bis (neu)', '<input id="mtBis" value="' + bis(heute()) + '" disabled>') + '</div>' +
    '<div class="leiste"><span class="hinweis" aria-live="polite"><b id="mtZahl"></b> ausgewählt</span><button type="button" class="btn klein" id="mtAlle">Alle</button><button type="button" class="btn klein" id="mtKeine">Keine</button></div>' +
    '<div class="tabwrap mtliste"><table class="liste kompakt"><thead><tr><th></th><th>Gruppe / Melder</th><th>Ort</th><th>Einbau</th><th>Tausch bis</th></tr></thead><tbody>' + l.map(function (r, i) {
      return '<tr><td><input type="checkbox" id="mt' + i + '" value="' + h(r.id) + '" checked></td><td><label for="mt' + i + '">' + h(r.gruppe) + ' / ' + h(r.melder) + '</label></td><td>' + h(r.ort) + '</td><td>' + h(r.einbau) + '</td><td>' + melderFrist(r).text + '</td></tr>';
    }).join('') + '</tbody></table></div><p class="hinweis">Setzt das Einbaudatum der ausgewählten Melder neu. Die übrigen bleiben in den Fälligkeiten stehen.</p>' + dlgLeiste('Tausch eintragen'),
  Object.assign(function (dlg, w, x) {
    const id = uid(), t = Date.now(), neu = einbauAus(x.am); let n = 0;
    z.melder.forEach(function (r) { if (x.ids.indexOf(r.id) < 0) return; r.tausche = (r.tausche || []).concat({ id: id, datum: x.am, alt: r.einbau || '', neu: neu, geaendert: t }); r.einbau = neu; r.einbauT = t; n++; });
    touch(z); neuZeichnen(); toast('Meldertausch eingetragen: ' + n + ' × ' + e.was + ', ' + zKurztitel(z), 'ok');
  }, { fehlertitel: 'Bitte prüfen', pruefen: function () { const ids = $$('#dialog .mtliste input:checked').map(function (i) { return i.value; }), am = tauschDatum('mtAm'); if (!ids.length) throw new Error('Es ist kein Melder ausgewählt.'); return { am: am, ids: ids }; } }));
  const boxen = $$('#dialog .mtliste input'), zaehlen = function () { $('#mtZahl').textContent = boxen.filter(function (i) { return i.checked; }).length + ' von ' + boxen.length; }, setzen = function (an) { return function () { boxen.forEach(function (i) { i.checked = an; }); zaehlen(); }; };
  boxen.forEach(function (i) { i.addEventListener('change', zaehlen); }); $('#mtAlle').onclick = setzen(true); $('#mtKeine').onclick = setzen(false); zaehlen();
  $('#mtAm').addEventListener('input', function () { $('#mtBis').value = bis(this.value); });
};
function letzterMelderTausch(z) {
  let x = null; z.melder.forEach(function (r) { (r.tausche || []).forEach(function (t) { if (!t.weg && (!x || t.geaendert > x.geaendert)) x = t; }); }); if (!x) return null;
  const e = { id: x.id, datum: x.datum, melder: [] }; z.melder.forEach(function (r) { const t = (r.tausche || []).find(function (y) { return y.id === x.id && !y.weg; }); if (t) e.melder.push({ r: r, t: t }); });
  e.text = e.melder.length + ' × ' + ohneDoppelte(e.melder.map(function (y) { return typInfo(y.r.typ).name; })).join(', '); return e;
}
function melderTauschHinweis(z) {
  const x = letzterMelderTausch(z); return x ? '<div class="leiste"><span>Letzter Tausch am ' + de(x.datum) + ': ' + h(x.text) + '</span><button class="btn klein" data-a="melderTauschZurueck" data-id="' + z.id + '">Letzten Tausch rückgängig …</button></div>' : '';
}
AKT.melderTauschZurueck = async function (b) {
  const z = finde('anlagen', b.dataset.id), x = z && letzterMelderTausch(z); if (!x) return neuZeichnen(); const anders = x.melder.filter(function (y) { return y.r.einbau !== y.t.neu; }).length;
  const w = await nachfragen('<h3>Letzten Tausch rückgängig machen?</h3><p><b>' + h(zKurztitel(z)) + '</b>: ' + h(x.text) + ', eingetragen für ' + de(x.datum) + '</p><p>Danach gilt wieder das alte Einbaudatum.' + (anders ? ' Bei ' + mehrzahl(anders, 'Melder', 'Meldern') + ' wurde es inzwischen von Hand geändert, dort bleibt es stehen.' : '') + '</p>' + dlgLeiste('Rückgängig machen'));
  if (w !== 'ok') return; const t = Date.now(), y = letzterMelderTausch(z); if (!y || y.id !== x.id) return neuZeichnen();
  y.melder.forEach(function (m) { m.t.weg = true; m.t.geaendert = t; if (m.r.einbau === m.t.neu) { m.r.einbau = m.t.alt; m.r.einbauT = t; } }); touch(z); neuZeichnen(); toast('Meldertausch rückgängig gemacht: ' + x.text + ', ' + zKurztitel(z), 'ok');
};

// ---------- Bestellliste ----------
// Prüfung, bis zu der bestellt wird: die laufende, sonst die nächste angelegte
function naechstePruefung(kid) { return laufendePruefung(kid) || pruefungenVon(kid).filter(function (p) { return p.status !== 'abgeschlossen' && prNr(p) > quartalNr(heute()); }).pop() || null; }
function bestellDaten(kid, wahl) {
  const p = naechstePruefung(kid), k = finde('kunden', kid) || {}; if (!p) wahl = 'jahr';
  let bis = iso(new Date(new Date().getFullYear() + 1, new Date().getMonth() + 1, 0)), text = 'Alles, was überfällig ist oder bis ' + monatText(monatNr(bis)) + ' fällig wird';
  if (wahl === 'pruefung') { bis = p.ende || p.beginn || iso(new Date(p.jahr, p.quartal * 3, 0)); if (bis < heute()) bis = heute(); text = pruefungTitel(p) + ': alles, was bis ' + de(bis) + ' fällig ist'; }
  const ende = monatNr(bis), m = {}, dazu = function (a, name, art, z, wo, n, f) {
    const x = m[a.key] = m[a.key] || { artikel: a, name: name, art: art, n: 0, von: f, wo: {} }; x.n += n; x.von = Math.min(x.von, f); const w = zKuerzel(z) + (wo ? ' ' + wo : ''); x.wo[w] = (x.wo[w] || 0) + n;
  };
  fristenVon(kid).forEach(function (x) {
    if (x.art === 'akku') { if (x.von <= ende) { const a = akkuArtikel(x.v.ah); dazu(a, x.was, '', x.z, x.v.name, 2, x.von); } return; }
    if (x.art === 'amx') { x.fs.forEach(function (f) { if (f <= ende) dazu({ key: 'amx|' + (x.ssd || 'ohne'), nr: '' }, x.was, '', x.z, amxName(x.amx), 1, f); }); return; }
    x.melder.forEach(function (r, i) { if (x.fs[i] > ende) return; const a = melderArtikel(x.z, r); dazu(a, a.name, a.art, x.z, '', 1, x.fs[i]); });
  });
  const schwach = []; zentralenVon(kid).forEach(function (z) { versorgungen(z).forEach(function (v) { const b = versBruecke(v); if (b.reicht === false) schwach.push({ wo: versTitel(z, v), text: versTitel(z, v) + ': ' + akkuText(v.ah) + ' reichen für ' + zahl(b.std) + ' h, Soll ' + b.soll + ' h. Nötig sind mindestens ' + zahlKurz(b.noetig) + ' Ah.' }); }); });
  return { kunde: k.name || '', wahl: wahl, pruefung: p, text: text, stand: heute(), schwach: schwach, ohne: melderOhneDatum(kid), zeilen: Object.keys(m).map(function (x) { const e = m[x]; return { artikel: e.artikel, name: e.name, art: e.art, n: e.n, von: e.von, fuer: Object.keys(e.wo).map(function (w) { return e.wo[w] + ' × ' + w; }).join(', ') }; }).sort(function (a, b) { return a.von - b.von || a.name.localeCompare(b.name, 'de'); }) };
}
AKT.bestellliste = function (b) { bestellDialog(b.dataset.id, 'pruefung'); };
function bestellDialog(kid, wahl) {
  const d = bestellDaten(kid, wahl), wk = function (v, t) { const an = d.wahl === v; return '<button type="button" class="btn klein' + (an ? ' aktivbtn' : '') + '" data-bw="' + v + '" aria-pressed="' + an + '"' + (v === 'pruefung' && !d.pruefung ? ' disabled title="Es ist keine Prüfung angelegt"' : '') + '>' + t + '</button>'; };
  dialog('<div class="dlgbreit"></div><h3>Bestellliste <small class="hinweis">' + h(d.kunde) + '</small></h3><div class="leiste"><span class="wahlgr">' + wk('pruefung', 'Nächste Prüfung') + wk('jahr', 'Nächste 12 Monate') + '</span><span class="hinweis">' + h(d.text) + '</span></div>' +
    (d.zeilen.length ? '<div class="breitwrap"><table class="liste avz"><thead><tr><th class="r">Anzahl</th><th>Artikel</th><th>Art.-Nr.</th><th>Für</th><th>Fällig ab</th></tr></thead><tbody>' + d.zeilen.map(function (x, i) {
      const f = fristAusNr(x.von); return '<tr><td class="r nowrap"><b>' + x.n + ' ×</b></td><td>' + h(x.name) + (x.art ? ' <span class="hinweis">(' + x.art + ')</span>' : '') + '</td><td><input class="artnr" data-artikel="' + i + '" value="' + h(artikelNr(x.artikel)) + '" placeholder="eintragen" aria-label="Artikelnummer ' + h(x.name) + '"></td><td>' + h(x.fuer) + '</td><td>' + fristMarke(f) + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="leer">In diesem Zeitraum ist nichts fällig.</p>') +
    (d.schwach.length ? '<div class="hinweisbox pruefen"><b>Akkus mit unzureichender Kapazität</b>' + d.schwach.map(function (x) { return '<p>' + h(x.text) + '</p>'; }).join('') + '<p class="hinweis">Oben nicht mitgezählt.</p></div>' : '') + (d.ohne ? ohneDatumHinweis(d.ohne) : '') +
    (d.zeilen.length ? '<p class="hinweis">Art.-Nr. kommt aus dem Report oder wird hier einmal eingetragen und gilt dann für denselben Artikel bei allen Kunden.</p>' : '') +
    '<div class="leiste"><button type="button" class="btn primaer" id="blExcel"' + (d.zeilen.length || d.schwach.length ? '' : ' disabled') + '>Als Excel speichern</button><button class="btn dezent" value="abbr">Schließen</button></div>', null);
  const dlg = $('#dialog'), merken = function (e) { artikelNrSetzen(d.zeilen[+e.dataset.artikel].artikel, e.value); };
  $$('[data-artikel]', dlg).forEach(function (e) { e.addEventListener('change', function () { merken(e); }); e.addEventListener('keydown', function (x) { if (x.key === 'Enter') { x.preventDefault(); merken(e); } }); });
  $$('[data-bw]', dlg).forEach(function (b) { b.onclick = function () { $$('[data-artikel]', dlg).forEach(merken); dlg.onclose = null; dlg.close(); bestellDialog(kid, b.dataset.bw); const n = $('#dialog [data-bw="' + b.dataset.bw + '"]'); if (n) n.focus(); }; });
  $$('a[href]', dlg).forEach(function (a) { a.addEventListener('click', function () { dlg.close(); }); });
  $('#blExcel').onclick = async function () {
    try {
      $$('[data-artikel]', dlg).forEach(merken); const x = bestellDaten(kid, d.wahl); x.zeilen.forEach(function (y) { y.nr = artikelNr(y.artikel); y.faellig = monatText(y.von); y.ueber = fristAusNr(y.von).status === 'ueber'; });
      const name = dateiname('Bestellliste_' + d.kunde + '_' + heute()) + '.xlsx'; download(await MXExport.bestelllisteXlsx(x), name); toast('Bestellliste gespeichert: ' + name, 'ok');
    } catch (e) { console.error(e); toast('Fehler: ' + e.message, 'fehler'); }
  };
}

// ---------- Infocenter ----------
// Glocke im Kopf: Zahl der offenen Hinweise. Fälligkeiten gehören nicht hinein, sonst stünde dort immer etwas: Sie haben ihren eigenen Menüpunkt.
function infoHinweise() {
  if (!D || istUebung()) return []; const l = [];
  if (einst('sicherungAn') === false) l.push({ t: 'Tägliche Sicherung ist ausgeschaltet', x: 'Es wird gerade keine automatische Sicherung angelegt.', k: 'Zu den Sicherungen', z: '#/einstellungen/sicherung' });
  if (modus === 'lokal') l.push({ t: 'Daten liegen nur in diesem Browser', x: 'Mit einem Programmordner bleiben sie auch erhalten, wenn der Browser aufgeräumt wird.', k: 'Programmordner wählen', z: '#/einstellungen/ordner' });
  if (exportStufe()) l.push({ t: D.meta.letzterExport ? 'Letzter Export vor ' + exportTage() + ' Tagen' : 'Noch kein Export dieser Daten', x: 'Ein Export ist die Kopie für den Abgleich mit anderen PCs und falls dieser Ordner verloren geht.', k: 'Exportieren', z: '#/daten' });
  if (updateNeuer()) l.push({ t: 'Version ' + updateInfo.version + ' ist verfügbar', x: 'Deine Daten bleiben beim Update erhalten.', k: 'Zu Version & Update', z: '#/einstellungen/update' });
  // 1.10.0: eine gemeinsame Zeile, nur für die eigenen Kunden und erst zwei Wochen nach dem Ende, damit die Glocke nicht ständig etwas zeigt
  const m = meineKunden(), p = m ? alle('pruefungen').filter(function (x) { return m[x.kundeId] && finde('kunden', x.kundeId) && endeVorbei(x, 14); }).sort(neuestePruefungZuerst) : [];
  if (p.length) l.push({ t: nichtAbgeschlossenText(p), x: p.slice(0, 3).map(function (x) { return (p.length > 1 ? pruefungKurz(x) + ', ' : '') + kundeName(x.kundeId); }).join(' · ') + (p.length > 3 ? ' und weitere' : ''), k: p.length > 1 ? 'Zum Hauptmenü' : 'Zur Prüfung', z: p.length > 1 ? '#/menu' : '#/pruefung/' + p[0].id });
  return l;
}
function infoGlocke() {
  const g = document.getElementById('glocke'); if (!g) return; const n = infoHinweise().length; g.parentNode.hidden = !D;
  g.innerHTML = ICONS.glocke + (n ? '<i aria-hidden="true">' + n + '</i>' : ''); g.title = 'Infocenter' + (n ? ': ' + mehrzahl(n, 'offener Hinweis', 'offene Hinweise') : ''); g.setAttribute('aria-label', g.title);
}
function infoZu(fokus) { const e = document.getElementById('infofeld'); if (!e) return; e.remove(); const g = document.getElementById('glocke'); if (g) { g.setAttribute('aria-expanded', 'false'); if (fokus) g.focus(); } }
function infoAuf() {
  if (document.getElementById('infofeld')) return infoZu(true); if (!D) return;
  const g = document.getElementById('glocke'), l = infoHinweise(), e = document.createElement('div'), knopf = function (t, z) { return '<a class="btn klein" href="' + z + '">' + h(t) + '</a>'; };
  e.id = 'infofeld'; e.tabIndex = -1; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Infocenter');
  e.innerHTML = '<h3>Infocenter</h3>' + (l.length ? '' : '<p class="leer">Keine offenen Hinweise.</p>') + l.map(function (x) { return '<div class="hinweisbox pruefen"><b>' + h(x.t) + '</b><p>' + h(x.x) + '</p>' + knopf(x.k, x.z) + '</div>'; }).join('') +
    '<h4>Letzte Meldungen</h4>' + (MELDUNGEN.length ? '<ul class="verl">' + MELDUNGEN.slice(-12).reverse().map(function (m) { const d = new Date(m.t); return '<li><span>' + zwei(d.getHours()) + ':' + zwei(d.getMinutes()) + '</span><span' + (m.typ === 'fehler' ? ' class="rot"' : '') + '>' + h(m.text) + '</span></li>'; }).join('') + '</ul>' : '<p class="leer">Noch keine.</p>') + '<p class="hinweis">Meldungen seit dem Start von MX Check.</p>';
  g.parentNode.appendChild(e); g.setAttribute('aria-expanded', 'true');
  const r = e.getBoundingClientRect(); if (r.left < 8) e.style.right = 'calc(' + (r.left - 8) + 'px / var(--zoom,1))';
  e.addEventListener('click', function (x) { if (x.target.closest('a,button')) infoZu(); }); e.focus({ preventScroll: true });
}
document.addEventListener('mousedown', function (e) { const f = document.getElementById('infofeld'); if (f && !f.contains(e.target) && !e.target.closest('#glocke')) infoZu(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.getElementById('infofeld') && !$('dialog[open]')) { e.preventDefault(); infoZu(true); } });
