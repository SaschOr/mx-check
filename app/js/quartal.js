/* MX Check – Quartalswartung (1.11.0): Prüfungsart je Kunde, Vorschlag „wer ist dran“, Stand des Jahres */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Daten ----------
// kunde.turnus        'quartal' = Quartalswartung; leer = 3 Inspektionen + 1 Wartung
// kunde.steuerTurnus  'jahr' = Steuergruppen und Relais einmal im Jahr; leer = jedes Quartal
// kunde.minJeGruppe   false = bei der Quartalswartung muss nicht jede Gruppe bei jedem Termin dabei sein
// Beim Anlegen einer Prüfung gehen diese drei Angaben als Kopie mit. Eine spätere Umstellung beim Kunden ändert angelegte Prüfungen nicht.
// Eine Quartalswartung ist als art 'Inspektion' mit turnus 'quartal' gespeichert: Versionen bis 1.10.1 kennen nur Inspektion und Wartung. Sie
// zeigen sie als Inspektion, behandeln Aufträge und „Geprüft durch“ richtig und reichen die zusätzlichen Angaben unverändert weiter.
// Darum im Programm nie p.art anzeigen oder vergleichen, sondern prArt(p), bei Aufträgen aufArt(a).
const QUARTALSWARTUNG = 'Quartalswartung', PRUEF_REGELN = ['art', 'turnus', 'steuerTurnus', 'minJeGruppe'];
function prArt(p) { return p && p.art === 'Inspektion' && p.turnus === 'quartal' ? QUARTALSWARTUNG : (p && p.art) || ''; }
function aufArt(a) { const p = a.art === 'Inspektion' && a.pruefungId ? finde('pruefungen', a.pruefungId) : null; return p && prArt(p) === QUARTALSWARTUNG ? QUARTALSWARTUNG : a.art; }
function pruefungsArten(kid, dabei) {
  const l = ['Inspektion', 'Wartung'], k = finde('kunden', kid);
  if ((k && k.turnus === 'quartal') || dabei === QUARTALSWARTUNG) l.unshift(QUARTALSWARTUNG);
  return l;
}
function pruefungArtSetzen(p, art, regelnVomKunden) {
  p.art = art === QUARTALSWARTUNG ? 'Inspektion' : art; if (art === QUARTALSWARTUNG) p.turnus = 'quartal'; else delete p.turnus;
  if (!regelnVomKunden) return;
  const k = finde('kunden', p.kundeId) || {};
  if (k.steuerTurnus === 'jahr') p.steuerTurnus = 'jahr'; else delete p.steuerTurnus;
  if (k.minJeGruppe === false) p.minJeGruppe = false; else delete p.minJeGruppe;
}
function pruefungArtVon(z, w) { PRUEF_REGELN.forEach(function (f) { if (w[f] === undefined) delete z[f]; else z[f] = w[f]; }); }

// ---------- Vorschlag ----------
function istSteuerGruppe(k) { return /^[SR]/.test(k); }
// Mit diesem Quartal beginnt das Jahr des Kunden: Liegt seine erste Prüfung überhaupt in diesem Jahr, ist vorher nichts ausgefallen
function ersterTermin(p) { return vonKunde('pruefungen', p.kundeId).some(function (x) { return x.jahr < p.jahr; }) ? 1 : vonKunde('pruefungen', p.kundeId).reduce(function (q, x) { return x.jahr === p.jahr ? Math.min(q, x.quartal) : q; }, p.quartal); }
// Wann zuletzt geprüft (Jahr × 10 + Quartal, 0 = noch nie), vor diesem Termin. zaehlt(nr) = false lässt ein Quartal aus.
function zuletztGeprueft(z, p, zaehlt) {
  const jahre = Object.assign({}, (finde('anlagen', z.id) || {}).pruefjahre, z.pruefjahre), bis = prNr(p), mal = {};
  Object.keys(jahre).forEach(function (j) { const hk = (jahre[j] || {}).haken || {}; [1, 2, 3, 4].forEach(function (q) {
    const nr = j * 10 + q; if (nr >= bis || !zaehlt(nr)) return;
    Object.keys(hk).forEach(function (r) { if ((hk[r] || {})[q] === true && nr > (mal[r] || 0)) mal[r] = nr; });
  }); });
  return function (r) { return mal[r.id] || 0; };
}
function gruppenListe(z) {
  const g = {}, l = []; z.melder.forEach(function (r, i) { const k = gruppenSchluessel(r) || '?' + r.id; if (!g[k]) l.push(g[k] = { k: k, r: [] }); g[k].r.push({ r: r, i: i }); });
  return l;
}
// Quartalswartung, „reihum“: Was im Jahr noch fehlt, wird vor jedem Termin auf die übrigen Termine verteilt, mindestens ein Melder je Gruppe.
// Reste gehen von Gruppe zu Gruppe weiter, damit nicht jede kleine Gruppe aufrundet. dran = noch offen und heute vorgeschlagen.
// nurZahl: ohne Reihenfolge, für den Stand auf Karten und in Tabellen
function quartalsVorschlag(z, p, nurZahl) {
  const q = p.quartal, t = 5 - q, start = ersterTermin(p), haken = (z.pruefjahre[String(p.jahr)] || {}).haken || {}, wert = function (x, n) { return (haken[x.r.id] || {})[n]; };
  const bisher = nurZahl ? function () { return 0; } : zuletztGeprueft(z, p, function () { return true; }), aus = { ist: 0, soll: 0, nm: 0, dran: {} }; let rest = 0;
  gruppenListe(z).forEach(function (g) {
    const n = g.r.length, je = p.minJeGruppe === false || g.k[0] === '?' || (istSteuerGruppe(g.k) && p.steuerTurnus === 'jahr') ? 0 : 1;
    let vor = 0, seit = 0; const fehlt = [], da = [];
    g.r.forEach(function (x) {
      let erst = 0; for (let i = 1; i < q && !erst; i++) if (wert(x, i) === true) erst = i;
      if (!erst) { if (!wert(x, q)) fehlt.push(x); } else { if (erst < start) vor++; else seit++; if (!wert(x, q)) da.push(x); }
      if (wert(x, q) === 'nm') aus.nm++;
    });
    const offen = Math.max(0, n - Math.max(Math.floor(n * (start - 1) / 4), vor) - seit); let soll = Math.max(je, Math.floor(offen / t));
    if (!je || offen > t) { rest += offen % t / t; if (rest > .999) { soll++; rest--; } }
    const ab = g.r.filter(function (x) { return wert(x, q) === true; }).length;
    const nm = function (x) { for (let i = 1; i < q; i++) if (wert(x, i) === 'nm') return 0; return 1; };
    const reihe = function (l) { return nurZahl ? l : l.map(function (x) { return [nm(x), bisher(x.r), x.i, x]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; }).map(function (x) { return x[3]; }); };
    let neu = reihe(fehlt).slice(0, Math.max(0, soll - ab));
    if (ab + neu.length < je) neu = reihe(da).slice(0, 1); // im Jahr schon alle geprüft: trotzdem einer je Termin
    neu.forEach(function (x) { aus.dran[x.r.id] = true; });
    aus.soll += soll; aus.ist += soll - neu.length;
  });
  return aus;
}
// Inspektion: je Gruppe der Melder, der am längsten bei keiner Inspektion dran war, über die Jahre hinweg. Die Wartung zählt nicht mit,
// dort kommen ohnehin alle dran. Ist eine Gruppe erledigt, ist niemand mehr dran.
function inspektionsVorschlag(z, p) {
  const pj = z.pruefjahre[String(p.jahr)] || { haken: {} }, stand = gruppenStand(z, pj, p.quartal, p), dran = {}, wartung = {};
  vonKunde('pruefungen', p.kundeId).forEach(function (x) { if (prArt(x) === 'Wartung') wartung[prNr(x)] = true; });
  const bisher = zuletztGeprueft(z, p, function (nr) { return !wartung[nr]; });
  gruppenListe(z).forEach(function (g) {
    if (!stand[g.k] || stand[g.k].erledigt) return;
    const x = g.r.filter(function (y) { return !(pj.haken[y.r.id] || {})[p.quartal]; }).sort(function (a, b) { return bisher(a.r) - bisher(b.r) || a.i - b.i; })[0];
    if (x) dran[x.r.id] = true;
  });
  return { dran: dran };
}
function vorschlagFuer(z, p) { return prArt(p) === QUARTALSWARTUNG ? quartalsVorschlag(z, p) : inspektionsVorschlag(z, p); }

// ---------- Prüfliste: „Vorschlag“ / „Alle“ ----------
// '' = kein Umschalter (Wartung, abgeschlossen, Prüfliste ohne Prüfung), sonst 'vorschlag' oder 'alle'
function plModus(p) { return !p || eingefroren(p) || prArt(p) === 'Wartung' ? '' : ui.plModus || 'vorschlag'; }
function plPruefung(zid) { const m = location.hash.match(/^#\/pruefliste\/([^/]+)\/[^/]+\/([^/?]+)/); return m && decodeURIComponent(m[1]) === zid ? finde('pruefungen', decodeURIComponent(m[2])) : null; }
function plUmschalter(z, pj, p) {
  const dran = vorschlagFuer(z, p).dran, n = z.melder.filter(function (r) { return dran[r.id] || (pj.haken[r.id] || {})[p.quartal]; }).length, akt = plModus(p);
  return '<span class="wahlgr">' + [['vorschlag', 'Vorschlag', n, 'Wer in diesem Quartal dran ist, dazu alles schon Eingetragene'], ['alle', 'Alle', z.melder.length, 'Die ganze Liste, der Vorschlag ist blau umrandet']].map(function (x) {
    return '<button type="button" class="btn' + (x[0] === akt ? ' aktivbtn' : '') + '" data-a="uiWahl" data-feld="plModus" data-v="' + x[0] + '" aria-pressed="' + (x[0] === akt) + '" title="' + x[3] + '">' + x[1] + ' ' + x[2] + '</button>'; }).join('') + '</span>';
}
// Die Suche unter „Vorschlag“ sucht nur dort. Gibt es in der ganzen Liste mehr, steht das über der Tabelle.
function plMehrTreffer(z, gezeigt) {
  const f = (ui.filter['p' + z.id] || '').toLowerCase(); if (!f) return '';
  const n = z.melder.filter(function (r) { return filterPasst(melderSuchfelder(r), f); }).length - gezeigt;
  return n > 0 ? '<p class="hinweis noprint">Die Suche zeigt nur den Vorschlag. <button type="button" class="btn klein" data-a="uiWahl" data-feld="plModus" data-v="alle">' + mehrzahl(n, 'weiteren Treffer', 'weitere Treffer') + ' unter „Alle“ zeigen</button></p>' : '';
}
function PRUEF_TEXT(p) {
  const a = prArt(p); if (a === 'Wartung') return 'Wartung: alle Melder prüfen';
  if (a === QUARTALSWARTUNG) return 'MX Check schlägt die Melder vor, zuerst die, die ' + p.jahr + ' noch fehlen';
  return 'Inspektion: je Meldegruppe einen Melder prüfen, MX Check schlägt ihn vor' + (p.steuerTurnus === 'jahr' ? ' (Steuergruppen und Relais nur bei der Wartung)' : '');
}

// ---------- Stand des Jahres ----------
function jahrStand(z, jahr) {
  const hk = (z.pruefjahre[jahr] || {}).haken || {}, s = { ist: 0, soll: z.melder.length, nm: 0 };
  z.melder.forEach(function (r) { const w = hk[r.id] || {}, l = [1, 2, 3, 4].map(function (q) { return w[q]; }); if (l.indexOf(true) >= 0) s.ist++; else if (l.indexOf('nm') >= 0) s.nm++; });
  return s;
}
function jahrText(z, jahr) { const s = jahrStand(z, jahr); return s.soll ? '<br><span class="hinweis">Jahr ' + jahr + ': ' + s.ist + ' von ' + mehrzahl(s.soll, 'Melder', 'Meldern') + '</span>' : ''; }
function jahrZeile(kid, jahr) {
  const prs = vonKunde('pruefungen', kid).filter(function (p) { return p.jahr === jahr; }).sort(neuestePruefungZuerst); if (!prs.length) return '';
  // Vergangenes Jahr, alles abgeschlossen: Es zählt der letzte eingefrorene Stand, nicht der heutige Aufbau der Zentralen
  const zs = jahr < aktJahr() && prs.every(eingefroren) ? pruefungZentralen(prs[0]) : zentralenVon(kid);
  const s = zs.reduce(function (x, z) { const y = jahrStand(z, String(jahr)); x.ist += y.ist; x.soll += y.soll; x.nm += y.nm; return x; }, { ist: 0, soll: 0, nm: 0 }); if (!s.soll) return '';
  return '<div class="karte jahrzeile"><b>Jahr ' + jahr + '</b><div class="balken breit"><i style="width:' + Math.round(s.ist / s.soll * 100) + '%"></i></div><span>' + s.ist + ' von ' + mehrzahl(s.soll, 'Melder', 'Meldern') + ' geprüft</span>' +
    (s.nm ? '<span class="hinweis">' + s.nm + (s.nm === 1 ? ' war' : ' waren') + (jahr < aktJahr() ? '' : ' bisher') + ' nicht möglich</span>' : '') + '</div>';
}

// ---------- Kundendaten und „Neue Prüfung“ ----------
function turnusWahl(bind, wert, attr) { return sel(bind, wert || '', [{ v: '', t: '3 Inspektionen + 1 Wartung' }, { v: 'quartal', t: QUARTALSWARTUNG }], null, attr); }
function turnusFelder(k) {
  const B = 'kunde:' + k.id + ':';
  return '<h4>Prüfungen</h4><div class="raster">' + feld('Prüfungen im Jahr', turnusWahl(B + 'turnus', k.turnus)) +
    feld('Steuergruppen und Relais prüfen', sel(B + 'steuerTurnus', k.steuerTurnus || '', [{ v: '', t: 'jedes Quartal' }, { v: 'jahr', t: 'einmal im Jahr' }])) + '</div>' +
    (k.turnus === 'quartal' ? '<label class="chk mitw"><input type="checkbox" data-b="' + B + 'minJeGruppe"' + (k.minJeGruppe === false ? '' : ' checked') + '> Bei jedem Termin mindestens 1 Melder je Gruppe</label>' : '') +
    '<p class="hinweis">Eine Umstellung gilt ab der nächsten neuen Prüfung. Laufende und abgeschlossene Prüfungen bleiben, wie sie sind.</p>';
}
function vorschlagText(kid, jahr, q, art) {
  if (art !== QUARTALSWARTUNG) return '';
  const p = { kundeId: kid, jahr: jahr, quartal: q }; pruefungArtSetzen(p, art, true);
  const l = zentralenVon(kid).sort(zSortierung).map(function (z) { return { z: z, n: quartalsVorschlag(z, p, true).soll }; }).filter(function (x) { return x.z.melder.length; }); if (!l.length) return '';
  const n = l.reduce(function (s, x) { return s + x.n; }, 0), alle = l.reduce(function (s, x) { return s + x.z.melder.length; }, 0);
  return 'Vorschlag für dieses Quartal: <b>' + n + ' von ' + mehrzahl(alle, 'Melder', 'Meldern') + '</b>' + (l.length > 1 ? ' (' + l.map(function (x) { return '<span class="nowrap">' + h(zKuerzel(x.z)) + ' ' + x.n + '</span>'; }).join(', ') + ')' : '') + '. Fällt ein Termin aus, verteilt MX Check den Rest neu.';
}
