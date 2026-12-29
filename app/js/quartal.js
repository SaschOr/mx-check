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
// Im 4. Quartal gibt es keinen späteren Termin: Wer im Jahr noch fehlt, bleibt dran, bis er selbst abgehakt oder „n.m.“ ist.
// ist / soll zählen ohne „n.m.“ (nm). Rückt für einen Ausgelassenen niemand nach, fällt er aus der Gesamtzahl.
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
    let ab = 0, neuAb = 0; g.r.forEach(function (x) { if (wert(x, q) !== true) return; ab++; let schon = false; for (let i = 1; i < q; i++) if (wert(x, i) === true) schon = true; if (!schon) neuAb++; });
    let ist = Math.min(q === 4 && offen ? neuAb : ab, soll);
    const nm = function (x) { for (let i = 1; i < q; i++) if (wert(x, i) === 'nm') return 0; return 1; };
    const reihe = function (l) { return nurZahl ? l : l.map(function (x) { return [nm(x), bisher(x.r), x.i, x]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; }).map(function (x) { return x[3]; }); };
    let neu = reihe(fehlt).slice(0, soll - ist);
    if (ist + neu.length < je) { if (ab) ist = 1; else neu = reihe(da).slice(0, 1); } // im Jahr schon alle geprüft: trotzdem einer je Termin
    neu.forEach(function (x) { aus.dran[x.r.id] = true; });
    aus.soll += ist + neu.length; aus.ist += ist;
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
// Erklärung über der Prüfliste. Auf Papier steht nur, was dort zu sehen ist.
function PL_TEXT(p) {
  const qw = prArt(p) === QUARTALSWARTUNG;
  return '<span class="noprint"><b>Blau umrandet</b> = Vorschlag, ' + (qw && p.quartal === 4 ? 'im 4. Quartal bleibt dran, wer ' + p.jahr + ' noch fehlt. ' : 'ein anderer Melder der Gruppe zählt genauso. ') + (qw ? '' : 'Grüner Haken = Gruppe erledigt. ') +
    '„n.m.“ = Prüfen nicht möglich, der nächste rückt nach.</span><span class="imdruck">' + (qw ? '' : 'Haken neben der Gruppe = Gruppe erledigt. ') + '„n.m.“ = Prüfen nicht möglich, Grund siehe Bemerkung.</span>';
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
function jahrPruefungen(kid, jahr) { return vonKunde('pruefungen', kid).filter(function (p) { return p.jahr === jahr; }).sort(neuestePruefungZuerst); }
// Vergangenes Jahr, alles abgeschlossen: Es zählt der letzte eingefrorene Stand, nicht der heutige Aufbau der Zentralen
function jahrZentralen(kid, jahr, prs) { return jahr < aktJahr() && prs.every(eingefroren) ? pruefungZentralen(prs[0]) : zentralenVon(kid).sort(zSortierung); }
function jahrZeile(kid, jahr) {
  const prs = jahrPruefungen(kid, jahr); if (!prs.length) return '';
  const zs = jahrZentralen(kid, jahr, prs);
  const s = zs.reduce(function (x, z) { const y = jahrStand(z, String(jahr)); x.ist += y.ist; x.soll += y.soll; x.nm += y.nm; return x; }, { ist: 0, soll: 0, nm: 0 }); if (!s.soll) return '';
  return '<div class="karte jahrzeile"><b>Jahr ' + jahr + '</b><div class="balken breit"><i style="width:' + Math.round(s.ist / s.soll * 100) + '%"></i></div><span>' + s.ist + ' von ' + mehrzahl(s.soll, 'Melder', 'Meldern') + ' geprüft</span>' +
    (s.nm ? '<span class="hinweis">' + s.nm + (s.nm === 1 ? ' war' : ' waren') + (jahr < aktJahr() ? '' : ' bisher') + ' nicht möglich</span>' : '') + (s.ist < s.soll ? '<a class="btn klein" href="#/nichtgeprueft/' + kid + '/' + jahr + '">Nicht geprüft ansehen</a>' : '') + '</div>';
}

// ---------- Seite „Nicht geprüft“ ----------
// Alle Melder eines Kunden, die im ganzen Jahr bei keiner Prüfung abgehakt sind, mit den eingetragenen Gründen
function quartaleText(l) { return l.length > 2 && l[l.length - 1] - l[0] === l.length - 1 ? 'Q' + l[0] + ' bis Q' + l[l.length - 1] : l.map(function (q) { return 'Q' + q; }).join(', ').replace(/, (Q\d)$/, ' und $1'); }
function nichtGeprueftGrund(pj, rid) { // gleiche Gründe zusammen: „Q2 kein Zutritt, Q3 und Q4 Bereich zugestellt“
  const hk = (pj.haken || {})[rid] || {}, l = []; let fehlt = true;
  [1, 2, 3, 4].forEach(function (q) { if (hk[q] !== 'nm') return; const g = String((pj.nmGrund || {})[rid + '_' + q] || '').trim(), alt = l.find(function (x) { return x.g === g; }); if (g) fehlt = false; if (alt) alt.q.push(q); else l.push({ g: g, q: [q] }); });
  return { fehlt: fehlt, text: fehlt ? '' : l.map(function (x) { return quartaleText(x.q) + ' ' + (x.g || 'ohne Grund'); }).join(', ') };
}
function nichtGeprueft(kid, jahr) {
  const prs = jahrPruefungen(kid, jahr), aus = { prs: prs, alle: 0, n: 0, ohneGrund: 0, zentralen: [] }; if (!prs.length) return aus;
  jahrZentralen(kid, jahr, prs).forEach(function (z) {
    const pj = z.pruefjahre[String(jahr)] || {}, hk = pj.haken || {}; aus.alle += z.melder.length;
    const l = z.melder.filter(function (r) { const w = hk[r.id] || {}; return ![1, 2, 3, 4].some(function (q) { return w[q] === true; }); }).map(function (r) { const g = nichtGeprueftGrund(pj, r.id); if (g.fehlt) aus.ohneGrund++; return { r: r, w: hk[r.id] || {}, g: g }; });
    aus.n += l.length; if (l.length) aus.zentralen.push({ z: z, l: l });
  });
  return aus;
}
function melderName(r) { const k = gruppenSchluessel(r); return k[0] === 'S' ? 'Stgrp ' + r.stgrp : k[0] === 'R' ? 'Relais ' + r.relais : [r.gruppe, r.melder].filter(function (x) { return x !== '' && x != null; }).join('/') || '–'; }
// Prüfliste des Jahres: am liebsten die offene Prüfung, dort lässt sich gleich abhaken, sonst die letzte mit dieser Zentrale
function jahrListe(prs, zid, jahr) {
  const l = prs.filter(function (p) { return !p.stand || standEintrag(p, zid); }), p = l.find(function (p) { return !eingefroren(p); }) || l[0];
  return '#/pruefliste/' + zid + '/' + jahr + (p ? '/' + p.id : '');
}
VIEWS.nichtgeprueft = function (kid, wahlJahr) {
  const k = finde('kunden', kid); if (!k || k.geloescht) return '<p>Kunde nicht gefunden.</p>';
  const jahr = Number(wahlJahr) || aktJahr(), x = nichtGeprueft(kid, jahr), start = x.prs.length ? ersterTermin({ kundeId: kid, jahr: jahr, quartal: 4 }) : 1; ui.jahr[kid] = jahr;
  const laeuft = jahr >= aktJahr() && !x.prs.some(function (p) { return p.quartal === 4 && p.status === 'abgeschlossen'; }), nav = function (n, name, pfeil) { return '<a class="btn" href="#/nichtgeprueft/' + kid + '/' + (jahr + n) + '" title="' + name + '" aria-label="' + name + '">' + pfeil + '</a>'; };
  return pfadZeile(kid, [['#/kunde/' + kid + '/pruefungen', 'Kundenblatt']]) + '<h2>Nicht geprüft ' + jahr + ' <small>' + h(k.name) + '</small></h2>' +
    '<div class="leiste">' + nav(-1, 'Jahr davor', '←') + '<b class="jahr">' + jahr + '</b>' + nav(1, 'Jahr danach', '→') + '<span class="hinweis">Melder, die das ganze Jahr bei keinem Termin geprüft wurden.</span></div>' +
    (!x.prs.length ? '<p class="leer">Für ' + jahr + ' ist noch keine Prüfung angelegt.</p>' : !x.alle ? '<p class="leer">Dieser Kunde hat noch keine Melder.</p>' : !x.n ? '<p>' + ICONS.haken + ' Alle ' + mehrzahl(x.alle, 'Melder', 'Melder') + ' wurden ' + jahr + ' geprüft.</p>' :
      '<p><b>' + x.n + ' von ' + mehrzahl(x.alle, 'Melder', 'Meldern') + '</b> ' + (x.n === 1 ? 'wurde ' : 'wurden ') + jahr + (laeuft ? ' bisher' : '') + ' nicht geprüft.' + (!laeuft && x.ohneGrund ? ' Bei ' + x.ohneGrund + ' fehlt der Grund.' : '') + '</p>' +
      (start > 1 ? '<p class="hinweis">Die erste Prüfung in MX Check war im ' + start + '. Quartal ' + jahr + '. Was davor geprüft wurde, steht hier nicht.</p>' : '') +
      '<table class="liste avz ngp"><thead><tr><th>Gruppe/Melder</th><th>Typ</th><th>Ort</th>' + [1, 2, 3, 4].map(function (q) { return '<th class="q">' + q + 'Q</th>'; }).join('') + '<th>Grund</th></tr></thead><tbody>' +
      x.zentralen.map(function (e) {
        return '<tr class="zkopf"><td colspan="8"><a href="' + jahrListe(x.prs, e.z.id, jahr) + '" title="Prüfliste ' + jahr + ' öffnen">' + h(zKurztitel(e.z)) + '</a></td></tr>' + e.l.map(function (m) {
          return '<tr><td class="nowrap"><b>' + h(melderName(m.r)) + '</b></td><td>' + h(m.r.typ) + '</td><td>' + h(m.r.ort) + '</td>' + [1, 2, 3, 4].map(function (q) { return '<td class="q"><span class="haken fix' + (m.w[q] === 'nm' ? ' nm">n.m.' : '">') + '</span></td>'; }).join('') +
            '<td>' + (h(m.g.text) || '<span class="hinweis">' + (laeuft ? 'noch offen' : 'kein Grund eingetragen') + '</span>') + '</td></tr>'; }).join('');
      }).join('') + '</tbody></table>');
};

// ---------- Erinnerung: im Jahr einmal Akkus messen und AMX-Filter tauschen ----------
// Solange die Prüfung offen ist, bis es im Jahr einmal eingetragen ist. Ein Eintrag zählt zum Jahr seiner Prüfung, ohne Prüfung zum Jahr des Datums.
function eintragJahr(m) { const p = m.pruefungId && finde('pruefungen', m.pruefungId); return p ? p.jahr : Number(String(m.datum || '').slice(0, 4)); }
function akkusOhneMessung(p) { return akkuZentralen(p).reduce(function (l, z) { return l.concat(versorgungen(z).filter(function (v) { return !(v.messungen || []).some(function (m) { return !messungLeer(m) && eintragJahr(m) === p.jahr; }); })); }, []).length; }
// Rohre einer AMX, deren Filter im Jahr noch nicht getauscht ist
function amxFilterOffen(a, jahr) { return amxRohre(a).filter(function (r, i) { return !amxEintraege(a).some(function (m) { return !m.nm && m['filter' + (i + 1)] && eintragJahr(m) === jahr; }); }).length; }
// Bei 3 Inspektionen + 1 Wartung gehört beides zur Wartung, bei der Quartalswartung zu jedem Termin
function jahrPflicht(p) { return prArt(p) !== 'Inspektion'; }
function jahrErinnerung(p, tab) {
  if (eingefroren(p) || !jahrPflicht(p)) return '';
  const l = [], teil = function (ziel, text, knopf) { l.push({ text: text, knopf: '<a class="btn klein" data-tab="' + ziel + '" href="#/pruefung/' + p.id + '/' + ziel + '">' + knopf + '</a>' }); };
  const ak = akkusOhneMessung(p), ax = amxAlle(p).filter(function (x) { return amxFilterOffen(x.a, p.jahr); }).map(function (x) { return x.a.nr; });
  if (ak && tab !== 'akkus') teil('akkus', 'Akkus messen (' + ak + ' von ' + akkuPruefStand(p).n + ')', 'Zu den Akkus');
  if (ax.length && tab !== 'amx') teil('amx', 'AMX-Filter tauschen (' + (ax.length > 4 ? ax.length + ' von ' + amxStand(p).n : 'AMX ' + h(ax.join(', '))) + ')', 'Zu den AMX');
  return l.length ? '<div class="hinweisbox einzeilig pruefen erinnerung"><b>' + p.jahr + ' noch offen</b><span>' + l.map(function (x) { return x.text; }).join(' · ') + '</span><span class="knoepfe">' + l.map(function (x) { return x.knopf; }).join('') + '</span></div>' : '';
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
