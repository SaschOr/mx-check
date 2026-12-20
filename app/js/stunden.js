/* MX Check – Stundenblatt (wie Stundenvorlage) */
// Teil des Hauptprogramms (bis 1.3.2 alles in app.js). Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Stundenblatt (wie Stundenvorlage) ----------
function zeitNorm(v) {
  v = String(v || '').trim().replace(/[.,;h ]/g, ':'); if (!v) return '';
  let m = v.match(/^(\d{1,2}):(\d{1,2})$/); if (m) return ('0' + m[1]).slice(-2) + ':' + ('0' + m[2]).slice(-2);
  m = v.match(/^(\d{1,4})$/); if (!m) return null;
  const d = m[1]; let hh, mm;
  if (d.length <= 2) { hh = +d; mm = 0; } else { hh = +d.slice(0, d.length - 2); mm = +d.slice(-2); }
  if (hh > 23 || mm > 59) return null; return ('0' + hh).slice(-2) + ':' + ('0' + mm).slice(-2);
}
VIEWS.stunden = function (pid, maId) {
  let p = finde('pruefungen', pid); let au = null;
  if (!p || p.geloescht) { au = finde('auftraege', pid); if (!au || au.geloescht) return '<p>Nicht gefunden.</p>'; }
  const teamIds = p ? (p.mitarbeiter || []) : au.mitarbeiter;
  const team = teamIds.map(function (m) { return finde('mitarbeiter', m); }).filter(Boolean);
  const rows = p ? auftraegeDerPruefung(p) : { haupt: [au], zusatz: [] }; const alleA = rows.haupt.concat(rows.zusatz);
  if (!p) p = { id: au.id, kundeId: au.kundeId, beginn: au.beginn, ende: au.ende, art: 'Auftrag', nurAuftrag: true };
  // Mitarbeiter mit Zeiten auch zeigen
  alleA.forEach(function (a) { a.zeiten.forEach(function (z) { if (!team.some(function (m) { return m.id === z.mitarbeiterId; })) { const m = finde('mitarbeiter', z.mitarbeiterId); if (m) team.push(m); } }); });
  const ma = finde('mitarbeiter', maId) || team[0];
  let html = p.nurAuftrag ? '<div class="kopfzeile"><a href="#/kunde/' + p.kundeId + '">← Kundenblatt</a> · <a href="#/auftrag/' + au.id + '">Auftrag ' + h(au.auftragsnummer || '') + '</a></div>' +
    '<h2>Stundenblatt <small>' + h(au.art) + 'auftrag ' + h(au.auftragsnummer || '') + ' · ' + h(kundeName(p.kundeId)) + '</small></h2>' :
    '<div class="kopfzeile"><a href="#/kunde/' + p.kundeId + '">← Kundenblatt</a> · <a href="#/pruefung/' + p.id + '">' + h(p.art) + ' Q' + p.quartal + '/' + p.jahr + '</a></div>' +
    '<h2>Stundenblatt <small>' + h(p.art) + ' ' + p.quartal + '. Quartal ' + p.jahr + ' · ' + h(kundeName(p.kundeId)) + '</small></h2>';
  const maZu = sel('', '', aktiveMA().filter(function (m) { return !team.some(function (t) { return t.id === m.id; }); }).map(function (m) { return { v: m.id, t: m.name }; }), '+ Mitarbeiter', 'data-stdma="' + pid + '"');
  if (!team.length) return html + '<p class="leer">Noch kein Mitarbeiter ausgewählt. Wer war dabei?</p><div class="leiste">' + maZu + '</div>';
  if (!alleA.length) return html + '<p class="leer">Noch keine Aufträge. Lege in der <a href="#/pruefung/' + p.id + '">' + h(p.art) + '</a> je Zentrale einen Auftrag an.</p>';
  // Zeitraum
  const startD = ui.stdStart[pid] || montag(p.beginn ? parseIso(p.beginn) : (rows.haupt[0] && rows.haupt[0].beginn ? parseIso(rows.haupt[0].beginn) : new Date()));
  let wochen = ui.stdWochen || 2;
  if (!ui.stdWochen && p.beginn && p.ende) wochen = Math.min(6, Math.max(1, Math.ceil((parseIso(p.ende) - montag(parseIso(p.beginn))) / 864e5 / 7 + 0.01)));
  const tage = [];
  for (let i = 0; i < wochen * 7; i++) { const d = new Date(startD); d.setDate(d.getDate() + i); const t = iso(d); const we = d.getDay() === 0 || d.getDay() === 6;
    if (!we || ui.stdWE || alleA.some(function (a) { return a.zeiten.some(function (z) { return z.datum === t && z.mitarbeiterId === ma.id; }); })) tage.push(t); }
  html += '<div class="leiste mareiter">' + team.map(function (m) {
    const s = alleA.reduce(function (t, a) { return t + stdVonMa(a, m.id); }, 0);
    return '<a class="btn ' + (m.id === ma.id ? 'aktivbtn' : '') + '" href="#/stunden/' + pid + '/' + m.id + '">' + h(m.name) + ' <small>' + zahl(s) + ' h</small></a>'; }).join('') + maZu + '</div>' +
    '<div class="leiste noprint"><button class="btn" data-a="stdWoche" data-id="' + pid + '" data-v="-7">← Woche</button><button class="btn" data-a="stdWoche" data-id="' + pid + '" data-v="0">' + (p.beginn ? 'Beginn' : 'Heute') + '</button><button class="btn" data-a="stdWoche" data-id="' + pid + '" data-v="7">Woche →</button>' +
    [1, 2, 3, 4].map(function (n) { return '<button class="btn ' + (wochen === n ? 'aktivbtn' : 'dezent') + '" data-a="stdWochen" data-v="' + n + '">' + n + ' Wo.</button>'; }).join('') +
    '<label class="chk"><input type="checkbox" data-filterchk="stdWE"' + (ui.stdWE ? ' checked' : '') + '> Sa/So zeigen</label></div>' +
    '<p class="hinweis">Spalte „Gesamt“: oben die Stunden des gewählten Mitarbeiters, darunter „alle“ = Auftrag gesamt (alle Mitarbeiter). Uhrzeit kurz tippen: <b>7</b> = 07:00, <b>730</b> = 07:30, <b>16.15</b> = 16:15. Mit Tab zum nächsten Feld. Pause ist 30 min vorbelegt, sobald Von und Bis drin sind. Eingaben werden sofort gespeichert.</p>';
  // Wochen-Gruppen
  const wGruppen = []; tage.forEach(function (t) { const k = kw(parseIso(t)); const g = wGruppen[wGruppen.length - 1]; if (g && g.kw === k) g.n++; else wGruppen.push({ kw: k, n: 1 }); });
  const fixK = '<th class="fix f1" rowspan="3">Zentrale</th><th class="fix f2" rowspan="3">Auftrag</th><th class="fix f3 r" rowspan="3">Gesamt</th>';
  html += '<div class="tabwrap stdwrap"><table class="stdblatt" data-ma="' + ma.id + '"><thead><tr>' + fixK + wGruppen.map(function (g) { return '<th class="woche" colspan="' + (g.n * 4) + '">KW ' + g.kw + '</th>'; }).join('') + '</tr>' +
    '<tr>' + tage.map(function (t) { const d = parseIso(t); return '<th class="tagk' + (t === heute() ? ' heute' : '') + '" colspan="4">' + WT[d.getDay()] + ' ' + de(t).slice(0, 6) + ' <button class="btn mini" data-a="stdVortag" data-d="' + t + '" title="Zeiten vom vorherigen Tag übernehmen">⇐</button></th>'; }).join('') + '</tr>' +
    '<tr>' + tage.map(function () { return '<th class="sub t0">Von</th><th class="sub">Bis</th><th class="sub">Pause</th><th class="sub std">Std.</th>'; }).join('') + '</tr></thead><tbody>';
  const zeile = function (a, label) {
    const z = finde('anlagen', a.zentraleId);
    const sum = stdVonMa(a, ma.id);
    return '<tr data-auf="' + a.id + '"><td class="fix f1"><b>' + h(label) + '</b></td><td class="fix f2"><a href="#/auftrag/' + a.id + '">' + h(a.auftragsnummer || '(ohne Nr.)') + '</a><br><small>' + h(a.beschreibung || (z ? z.name || '' : a.art)) + '</small></td><td class="fix f3 r"><b class="zsum">' + zahl(sum) + '</b><br><small class="agsum" title="Auftrag gesamt: alle Mitarbeiter">alle: ' + zahl(ist(a)) + '</small></td>' +
      tage.map(function (t) {
        const e = a.zeiten.find(function (x) { return x.datum === t && x.mitarbeiterId === ma.id; });
        return '<td class="t0"><input class="sv" data-d="' + t + '" data-f="von" value="' + h(e ? e.von : '') + '"></td><td><input class="sv" data-d="' + t + '" data-f="bis" value="' + h(e ? e.bis : '') + '"></td>' +
          '<td><select class="sv" data-d="' + t + '" data-f="pause">' + ['', 0, 15, 30, 45, 60, 75, 90].map(function (v) { return '<option value="' + v + '"' + ((e ? String(e.pauseMin) : '') === String(v) ? ' selected' : '') + '>' + (v === '' ? '' : v) + '</option>'; }).join('') + '</select></td>' +
          '<td class="std" data-std="' + t + '">' + (e ? zahl(e.std) : '') + '</td>';
      }).join('') + '</tr>';
  };
  html += rows.haupt.map(function (a) { return zeile(a, zKuerzel(finde('anlagen', a.zentraleId)) || a.art); }).join('');
  if (rows.zusatz.length) html += '<tr class="trenner"><td class="fix f1" colspan="3"><small>Zusatzaufträge</small></td><td colspan="' + tage.length * 4 + '"></td></tr>' + rows.zusatz.map(function (a, i) { return zeile(a, a.art === 'Sonstiges' ? 'Zusatz ' + (i + 1) : a.art); }).join('');
  html += '<tr class="summe"><td class="fix f1">Summe</td><td class="fix f2"></td><td class="fix f3 r"><b id="stdGesamt"></b><br><small id="stdGesamtAlle" title="Auftrag gesamt: alle Mitarbeiter"></small></td>' + tage.map(function (t) { return '<td colspan="3"></td><td class="std" data-tsum="' + t + '"></td>'; }).join('') + '</tr>';
  html += '</tbody></table></div>' + (p.nurAuftrag ? '' : '<p class="hinweis">Weitere Aufträge (Reparatur, Erweiterung) legst du in der <a href="#/pruefung/' + p.id + '">' + h(p.art) + '</a> unter „Weitere Aufträge“ an; alle Aufträge dieser ' + h(p.art) + ' erscheinen hier automatisch.</p>');
  setTimeout(stdSummen, 0);
  return html;
}
function stdSummen() {
  const tb = $('table.stdblatt'); if (!tb) return; let g = 0, ga = 0; const ts = {};
  $$('tr[data-auf]', tb).forEach(function (tr) {
    $$('td[data-std]', tr).forEach(function (td) { const v = parseFloat((td.textContent || '0').replace(',', '.')) || 0; ts[td.dataset.std] = (ts[td.dataset.std] || 0) + v; });
    const a = finde('auftraege', tr.dataset.auf); // Gesamt = alle Tage dieses Mitarbeiters, auch außerhalb der angezeigten Wochen
    const s = a ? stdVonMa(a, tb.dataset.ma) : 0;
    $('.zsum', tr).textContent = zahl(s); g += s;
    const ag = $('.agsum', tr); if (ag && a) { ag.textContent = 'alle: ' + zahl(ist(a)); ga += ist(a); } });
  const gea = $('#stdGesamtAlle'); if (gea) gea.textContent = 'alle: ' + zahl(ga);
  $$('td[data-tsum]', tb).forEach(function (td) { const v = ts[td.dataset.tsum] || 0; td.textContent = v ? zahl(v) : ''; });
  const ge = $('#stdGesamt'); if (ge) ge.textContent = zahl(g);
  const tab = $('.mareiter .aktivbtn small'); if (tab) { const maId = tb.dataset.ma; const all = alle('auftraege').filter(function (x) { return $('tr[data-auf="' + x.id + '"]', tb); }); tab.textContent = zahl(all.reduce(function (t, x) { return t + stdVonMa(x, maId); }, 0)) + ' h'; }
}
function stdZelleSpeichern(tr, d, maId, quelleFeld) {
  const a = finde('auftraege', tr.dataset.auf);
  const vonEl = $('input[data-d="' + d + '"][data-f="von"]', tr), bisEl = $('input[data-d="' + d + '"][data-f="bis"]', tr), pEl = $('select[data-d="' + d + '"][data-f="pause"]', tr);
  [vonEl, bisEl].forEach(function (el) { el.classList.remove('unvollst'); const n = zeitNorm(el.value); if (n === null) { el.classList.add('fehlerfeld'); } else { el.classList.remove('fehlerfeld'); el.value = n; } });
  const von = zeitNorm(vonEl.value), bis = zeitNorm(bisEl.value);
  const i = a.zeiten.findIndex(function (z) { return z.datum === d && z.mitarbeiterId === maId; });
  const stdTd = $('td[data-std="' + d + '"]', tr);
  if (von && bis) {
    if (pEl.value === '') pEl.value = '30';
    const pause = Number(pEl.value) || 0;
    const e = { id: i >= 0 ? a.zeiten[i].id : uid(), datum: d, mitarbeiterId: maId, von: von, bis: bis, pauseMin: pause, std: stdBerechnen(von, bis, pause), notiz: i >= 0 ? a.zeiten[i].notiz : '' };
    zeitSetzen(a, i, e);
    if (a.mitarbeiter.indexOf(maId) < 0) a.mitarbeiter.push(maId);
    if (a.status === 'geplant') a.status = 'in Arbeit';
    stdTd.textContent = zahl(e.std); touch(a);
  } else if (i >= 0) {
    // Von oder Bis gelöscht/ungültig: Eintrag entfernen (vorher blieb der alte Wert gespeichert und zählte weiter im Ist)
    zeitEntfernen(a, i); stdTd.textContent = ''; touch(a);
    if (!von && !bis) pEl.value = ''; else [vonEl, bisEl].forEach(function (el) { if (!el.value.trim()) el.classList.add('unvollst'); });
  } else stdTd.textContent = '';
  stdSummen();
}
