/* MX Check – Einstellungen: Seiten (Benutzer, Programmordner, Sicherungen, Mitarbeiter, Papierkorb), Mitarbeiter zusammenführen */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Einstellungen (1.4.0: Benutzer | Programmordner | Sicherungen (1.4.1) | Version & Update | Mitarbeiter | Meldertypen (1.9.0) | Papierkorb) ----------
const EINST_TABS = [['benutzer', 'Benutzer'], ['ordner', 'Programmordner'], ['sicherung', 'Sicherungen'], ['update', 'Version & Update'], ['mitarbeiter', 'Mitarbeiter'], ['meldertypen', 'Meldertypen'], ['papierkorb', 'Papierkorb']];
VIEWS.einstellungen = function (tab) {
  // 1.10.1: Das Zahnrad öffnet den zuletzt benutzten Tab, gemerkt bis der Browser geschlossen wird. Links mit Tab gehen direkt dorthin.
  const ohne = !tab; tab = tabWahl('einstellungen', '', EINST_TABS.map(function (t) { return t[0]; }), tab, 'benutzer');
  if (ohne) history.replaceState(null, '', '#/einstellungen/' + tab); // die Adresse nennt immer den offenen Tab
  const nPk = papierkorbListe().length;
  return '<h2>Einstellungen <small>' + VERSION_TEXT + '</small></h2><div class="tabs">' + EINST_TABS.map(function (t) { return '<a class="tab' + (t[0] === tab ? ' aktiv' : '') + '" href="#/einstellungen/' + t[0] + '">' + h(t[1]) + (t[0] === 'papierkorb' && nPk ? ' <small>(' + nPk + ')</small>' : '') + '</a>'; }).join('') + '</div>' +
    EINST_ANSICHT[tab]();
};
const radios = function (name, werte, akt) { return Object.keys(werte).map(function (k) { return '<label class="chk blockchk"><input type="radio" name="' + name + '" value="' + k + '" data-einst="' + name + '"' + (k === akt ? ' checked' : '') + '> ' + (typeof werte[k] === 'string' ? werte[k] : werte[k].t) + '</label>'; }).join(''); };
function einstOrtHinweis(was) { return '<p class="hinweis">' + was + (ordnerHandle ? ' Gespeichert im Programmordner „' + h(ordnerHandle.name) + '“ (daten/einstellungen.json) – reist also mit dem Stick.' : ' Zurzeit nur in diesem Browser gespeichert (kein Programmordner verbunden).') + '</p>'; }
const EINST_ANSICHT = {
  meldertypen: function () { return meldertypenSeite(); }, // fristen.js
  benutzer: function () {
    const b = benutzer(), w = designWahl(); const st = EXPORT_HINWEIS[einst('exportHinweis')] || EXPORT_HINWEIS.woche; const m = b && benutzerMa(b);
    return '<div class="karte"><h3>Wer arbeitet an diesem PC?</h3>' +
      (b ? '<p>Angemeldet als <b>' + h(benutzerName(b)) + '</b> · Kürzel <b>' + h(benutzerKuerzel(b)) + '</b>' + (m ? ' <span class="hinweis">(Name und Kürzel änderst du unter <a href="#/einstellungen/mitarbeiter">Mitarbeiter</a>)</span>' : '') + '</p>' +
        (m ? '' : '<div class="raster">' + feld('Vorname', '<input data-benutzer="vorname" value="' + h(b.vorname) + '">') + feld('Nachname', '<input data-benutzer="nachname" value="' + h(b.nachname) + '">') + feld('Kürzel', '<input data-benutzer="kuerzel" value="' + h(b.kuerzel) + '" placeholder="' + h(maInitialen(b)) + '">') + '</div>') :
        '<p>Noch kein Name gewählt.</p>') +
      '<p class="hinweis">' + NAME_ZWECK + ' Im Dateinamen eines Exports steht nur das Kürzel. Kein Passwort – jeder kann wechseln.</p>' +
      '<div class="leiste"><button class="btn" data-a="benutzerWechseln">' + (b ? 'Benutzer wechseln …' : 'Name wählen …') + '</button></div></div>' +
      '<div class="karte"><h3>Darstellung</h3>' + einstOrtHinweis('Gilt für ' + (b ? h(benutzerName(b)) : 'die Arbeit ohne Namen') + '. Auch über das Symbol oben rechts umschaltbar. Exporte und Ausdrucke bleiben immer hell.') +
      '<div class="designwahl">' + Object.keys(DESIGNS).map(function (k) { return '<label class="designopt' + (k === w ? ' aktiv' : '') + '"><input type="radio" name="design" value="' + k + '" data-einst="design"' + (k === w ? ' checked' : '') + '>' + ICONS[k] + '<span>' + DESIGNS[k] + '</span></label>'; }).join('') + '</div>' +
      '<h4>Schriftgröße</h4>' + radios('schrift', SCHRIFTEN, schriftWahl()) + '<p class="hinweis">Zusätzlich geht jederzeit Strg + Mausrad.</p>'  + '</div>' +
      '<div class="karte"><h3>Export-Erinnerung</h3><p>Erinnert daran, die Daten regelmäßig zu exportieren (Abgleich mit anderen PCs und Kopie außerhalb des Sticks). ' + h(exportText()) + '.</p>' +
      radios('exportHinweis', EXPORT_HINWEIS, einst('exportHinweis')) +
      (st.stufen ? '<p class="hinweis">Ab ' + st.stufen[0] + ' Tagen ein dezenter Hinweis (für den Tag ausblendbar), ab ' + st.stufen[1] + ' Tagen ein gelbes Band, ab ' + st.stufen[2] + ' Tagen ein rotes Band, das erst nach einem Export verschwindet.</p>' : '<p class="hinweis">Keine Erinnerung. Der letzte Export steht trotzdem oben rechts im Kopf.</p>') +
      '<p class="hinweis">Das Datum des letzten Exports gehört zu den Daten (Datendatei), die Erinnerung selbst zum Benutzer.</p></div>' +
      '<div class="karte"><h3>Datenimport</h3><p>Beim Import werden die Prüflisten-Haken je Melder abgeglichen: Haken beider Seiten bleiben erhalten. Hat derselbe Melder auf beiden Seiten verschiedene Einträge, gilt der neuere.</p>' +
      '<label class="chk blockchk"><input type="checkbox" data-einst="importAbweichungen"' + (einst('importAbweichungen') !== false ? ' checked' : '') + '> Nach dem Import eine kurze Liste der abweichenden Haken zeigen</label></div>' +
      '<div class="karte"><h3>Entwicklermodus</h3><p>Zeigt unter <a href="#/daten">Daten</a> das Feedback von allen statt nur dein eigenes. Dort lässt sich auch der Stand setzen (neu, geplant, erledigt, abgelehnt). Zum Arbeiten nicht nötig.</p>' +
      '<label class="chk blockchk"><input type="checkbox" data-einst="entwickler"' + (bEinst('entwickler') ? ' checked' : '') + '> Entwicklermodus einschalten</label></div>';
  },
  ordner: function () {
    return '<div class="karte"><h3>Programmordner</h3>' + (ordnerHandle ? '<p>Verbunden mit <b>' + h(ordnerHandle.name) + '</b>. Daten in „daten“, Einstellungen in „daten/einstellungen.json“, Sicherungen in „daten/sicherungen“, Feedback in „feedback“.</p>' : '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Kein Programmordner verbunden. Empfohlen: einmal den Ordner wählen, in dem „MX Check starten.html“ liegt. Die aktuellen Daten werden dorthin übernommen. Bis dahin gelten die Einstellungen nur in diesem Browser.</div>') +
      (window.showDirectoryPicker ? '<div class="leiste"><button class="btn' + (ordnerHandle ? '' : ' primaer') + '" data-a="ordnerVerbinden">' + (ordnerHandle ? 'Anderen Programmordner wählen …' : 'Programmordner wählen …') + '</button></div>' : '') +
      '<p class="hinweis">Diese Einstellungen gelten für alle, die mit diesem Programmordner arbeiten: <a href="#/einstellungen/sicherung">Sicherungen</a> und der Update-Kanal unter <a href="#/einstellungen/update">Version &amp; Update</a>.</p></div>' +
      '<div class="karte"><h3>Datendatei</h3>' + (modus === 'datei' ? '<p>Verbunden mit <b>' + h(fileHandle.name) + '</b>. Jede Änderung wird sofort dort gespeichert.</p>' : '<div class="hinweisbox dringend"><b>Dringend:</b> Zurzeit ist keine Datendatei verbunden. Die Daten liegen nur in diesem Browser.</div>') +
      (fsOk ? '<div class="leiste"><button class="btn" data-a="dateiWechseln">Andere Datendatei öffnen …</button><button class="btn" data-a="dateiSpeichernUnter">Aktuelle Daten als neue Datendatei speichern …</button></div>' : '') + '</div>';
  },
  sicherung: sicherungSeite,
  update: function () { return versionsKarte(); },
  mitarbeiter: mitarbeiterSeite,
  papierkorb: papierkorbSeite
};
AKT.benutzerWechseln = function () { benutzerWechselnDialog(); };
// Mitarbeiter (1.4.0): Vor-/Nachname + Kürzel, sortierbar, Zeile zum Neuanlegen; mit Zeiten nur „inaktiv“
function mitarbeiterSeite() {
  const s = ui.maSort || { k: 'nachname', ab: false };
  const wert = function (m) { return s.k === 'aktiv' ? (m.aktiv !== false ? 0 : 1) : s.k === 'kuerzel' ? maKuerzel(m) : String(m[s.k] || ''); };
  const list = alle('mitarbeiter').slice().sort(function (a, b) { const x = wert(a), y = wert(b); const r = typeof x === 'number' ? x - y : x.localeCompare(y, 'de', { sensitivity: 'base' }); return (s.ab ? -r : r) || String(a.nachname || '').localeCompare(String(b.nachname || ''), 'de') || String(a.vorname || '').localeCompare(String(b.vorname || ''), 'de'); });
  const kopf = function (k, t, cls) { return '<th class="sortierbar' + (cls ? ' ' + cls : '') + '"><button type="button" data-a="maSortieren" data-k="' + k + '" title="Nach ' + t + ' sortieren">' + t + (s.k === k ? (s.ab ? ' ▼' : ' ▲') : '') + '</button></th>'; };
  const zeiten = {}; alle('auftraege').forEach(function (a) { a.zeiten.forEach(function (z) { zeiten[z.mitarbeiterId] = (zeiten[z.mitarbeiterId] || 0) + 1; }); });
  const b = benutzer(); const bm = b && benutzerMa(b);
  const kzAnz = {}; list.forEach(function (m) { const k = maKuerzel(m).toUpperCase(); if (k) kzAnz[k] = (kzAnz[k] || 0) + 1; });
  const kzDoppelt = function (m) { return kzAnz[maKuerzel(m).toUpperCase()] > 1; };
  // 1.5.1: ähnliche Namen – vielleicht dieselbe Person (Tippfehler)?
  const paare = maAehnlichePaare();
  const aehnlich = paare.length ? '<div class="hinweisbox pruefen maaehnlich"><b>Bitte prüfen: Ähnliche Namen – vielleicht dieselbe Person?</b>' + paare.map(function (p) {
    // vorgeschlagen bleibt der ausgeschriebene Vorname (nicht „T.“), dann der Eintrag mit mehr Zeiten/Einträgen (im Fenster änderbar)
    const gew = function (m) { const u = maUmfang(m.id); return (/^[^\s.]{0,2}\.?$/.test(String(m.vorname || '').trim()) ? 0 : 1e9) + u.zeiten * 1000 + (u.auftraege + u.pruefungen + u.planung + u.benutzer) * 10 + String(m.name || '').length / 100; };
    const ziel = gew(p[0]) >= gew(p[1]) ? p[0] : p[1]; const weg = ziel === p[0] ? p[1] : p[0];
    return '<div class="mapaar"><span><b>' + h(weg.name) + '</b> und <b>' + h(ziel.name) + '</b></span> <button class="btn klein" data-a="maZusammen" data-id="' + weg.id + '" data-ziel="' + ziel.id + '">Zusammenführen …</button> <button class="btn klein dezent" data-a="maNichtGleich" data-a1="' + p[0].id + '" data-a2="' + p[1].id + '">Ist nicht dieselbe Person</button></div>';
  }).join('') + '</div>' : '';
  const inaktiv = list.filter(function (m) { return m.aktiv === false; });
  const zeile = function (m) {
    const n = zeiten[m.id] || 0;
    return '<tr class="' + (m.aktiv === false ? 'inaktiv' : '') + '"><td>' + inp('ma:' + m.id + ':nachname', m.nachname) + '</td><td>' + inp('ma:' + m.id + ':vorname', m.vorname) + '</td><td>' + inp('ma:' + m.id + ':kuerzel', m.kuerzel, 'text', 'placeholder="' + h(maInitialen(m)) + '" class="kz' + (kzDoppelt(m) ? ' doppelt" title="' + KZ_DOPPELT_TITEL : '') + '"') + (bm && bm.id === m.id ? ' <small class="hinweis" title="Angemeldeter Benutzer">du</small>' : '') + '</td>' +
      '<td class="mitte"><input type="checkbox" data-b="ma:' + m.id + ':aktiv"' + (m.aktiv !== false ? ' checked' : '') + '></td>' +
      '<td class="mitte aktionen">' + (list.length > 1 ? '<button class="x zus" data-a="maZusammen" data-id="' + m.id + '" title="Mit einem anderen Mitarbeiter zusammenführen (z. B. Tippfehler-Doppelte)">⇄</button>' : '') + (n ? '<span class="x aus" title="Hat ' + n + ' Zeiteinträge – kann nicht gelöscht werden, nur auf „inaktiv“ gesetzt werden">×</span>' : '<button class="x" data-a="maWeg" data-id="' + m.id + '" title="Löschen (30 Tage im Papierkorb)">×</button>') + '</td></tr>';
  };
  return '<div class="karte"><h3>Mitarbeiter <small>(' + list.filter(function (m) { return m.aktiv !== false; }).length + ' aktiv, ' + list.length + ' gesamt)</small></h3>' + aehnlich +
    '<table class="liste eingabe matab"><thead><tr>' + kopf('nachname', 'Nachname') + kopf('vorname', 'Vorname') + kopf('kuerzel', 'Kürzel') + kopf('aktiv', 'Aktiv', 'mitte') + '<th></th></tr></thead><tbody>' +
    '<tr class="maneu"><td><input id="maNeuN" data-entwurf placeholder="Nachname"></td><td><input id="maNeuV" data-entwurf placeholder="Vorname"></td><td><input id="maNeuK" data-entwurf placeholder="Kürzel" class="kz"></td><td colspan="2"><button class="btn klein primaer" data-a="maAnlegen">+ Anlegen</button></td></tr>' +
    list.filter(function (m) { return m.aktiv !== false; }).map(zeile).join('') +
    // 1.8.0: Inaktive stehen eingeklappt darunter
    (inaktiv.length ? '<tr class="mainaktiv"><td colspan="5"><button type="button" class="btn klein dezent" data-a="maInaktive" aria-expanded="' + !!ui.maInaktive + '">' + WINKEL + 'Inaktive (' + inaktiv.length + ')</button></td></tr>' + (ui.maInaktive ? inaktiv.map(zeile).join('') : '') : '') +
    '</tbody></table>' +
    '<p class="hinweis">Gesamtstamm aller Kollegen. Wer bei einer Wartung oder Inspektion dabei ist, wählst du in der Prüfung aus (Team); eine neue Prüfung schlägt das Team der letzten Prüfung desselben Kunden vor. Ohne eingetragenes Kürzel gelten die Initialen (grau). Wer schon Zeiten hat, kann nicht gelöscht, nur auf „inaktiv“ gesetzt werden – die Zeiten bleiben erhalten. Doppelte Einträge (z. B. Tippfehler) führst du mit ⇄ zusammen.</p></div>';
}
// Papierkorb (1.4.0): was in den letzten 30 Tagen gelöscht wurde (ohne das, was mit einem Kunden mitgelöscht wurde)
function pkTitel(k, r) {
  if (k === 'kunden') return 'Kunde „' + r.name + '“';
  if (k === 'anlagen') return 'Zentrale ' + zKurztitel(r);
  if (k === 'pruefungen') return pruefungTitel(r);
  if (k === 'auftraege') return 'Auftrag ' + auftragNr(r);
  return 'Mitarbeiter ' + (r.name || '');
}
function papierkorbListe() {
  if (!D) return [];
  const l = []; const jetzt = new Date();
  PK_ARTEN.concat('mitarbeiter').forEach(function (k) { (D[k] || []).forEach(function (r) {
    if (!r.geloescht || !r.geloeschtAm || r.entfernt || r.zusammengefuehrtMit || pkAblauf(r) <= jetzt) return;
    if (r.geloeschtMit) { const kd = finde('kunden', r.geloeschtMit); if (kd && kd.geloescht) return; } // hängt am gelöschten Kunden
    l.push({ k: k, r: r });
  }); });
  return l.sort(function (a, b) { return String(b.r.geloeschtAm).localeCompare(String(a.r.geloeschtAm)); });
}
function papierkorbSeite() {
  const l = papierkorbListe();
  const detail = function (k, r) {
    if (k === 'kunden') { const n = function (c) { return mitGeloescht(c, r.id).length; }; return [n('anlagen') + ' Zentralen', n('pruefungen') + ' Prüfungen', n('auftraege') + ' Aufträge'].join(' · '); }
    if (k === 'anlagen') return kundeName(r.kundeId) + (r.tp ? ' · ' + r.tp : '') + ' · ' + (r.melder || []).length + ' Zeilen';
    if (k === 'pruefungen') return kundeName(r.kundeId);
    if (k === 'auftraege') return kundeName(r.kundeId) + ' · ' + aufArt(r) + ' · ' + zahl(ist(r)) + ' Std.';
    return '';
  };
  return '<div class="karte"><h3>Papierkorb <small>(' + l.length + ')</small></h3><p class="hinweis">Gelöschte Kunden, Zentralen, Prüfungen, Aufträge und Mitarbeiter bleiben ' + PAPIERKORB_TAGE + ' Tage ab dem Löschen wiederherstellbar (die Frist reist mit jedem Export mit). Danach wird der Inhalt endgültig entfernt; nur ein Lösch-Vermerk bleibt, damit ein alter Export eines Kollegen den Eintrag nicht zurückholt.</p>' +
    (l.length ? '<table class="liste"><thead><tr><th>Was</th><th>Details</th><th>Gelöscht am</th><th>Endgültig weg ab</th><th></th></tr></thead><tbody>' + l.map(function (x) {
      return '<tr><td><b>' + h(pkTitel(x.k, x.r)) + '</b></td><td><small>' + h(detail(x.k, x.r)) + '</small></td><td>' + h(datumDe(x.r.geloeschtAm)) + '</td><td>' + h(datumDe(pkAblauf(x.r))) + '</td><td class="r"><button class="btn klein" data-a="wiederherstellen" data-k="' + x.k + '" data-id="' + x.r.id + '">Wiederherstellen</button></td></tr>';
    }).join('') + '</tbody></table>' : '<p class="leer">Der Papierkorb ist leer.</p>') + '</div>';
}
// ---------- Einstellungen → Sicherungen (1.4.1) ----------
function mbText(b) { return b >= 1048576 ? zahl(b / 1048576).replace(/0$/, '') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
function datumZeit(t) { const d = new Date(t); return datumDe(d) + ', ' + zwei(d.getHours()) + ':' + zwei(d.getMinutes()); }
function sicherungSeite() {
  const lsBox = SICH_STATUS.lsZuGross ? (modus === 'datei' ? '<div class="hinweisbox"><b>Info:</b> Die Zusatzkopie im Browser ließ sich nicht speichern. Das ist kein Problem: die Datendatei und die Sicherungen im Programmordner sind vollständig.</div>' : '<div class="hinweisbox dringend"><b>Dringend:</b> Speichern im Browser nicht möglich. Ohne Datendatei ist das der einzige Speicherort – bitte jetzt unter <a href="#/einstellungen/ordner">Programmordner</a> eine Datendatei anlegen oder unter <a href="#/daten">Daten</a> exportieren.</div>') : '';
  const fehlerBox = SICH_STATUS.fehler ? '<div class="hinweisbox dringend"><b>Dringend:</b> Die letzte Sicherung ist fehlgeschlagen (' + h(datumZeit(SICH_STATUS.fehler.zeit)) + '): ' + h(SICH_STATUS.fehler.text) + '. Ist der Stick voll oder schreibgeschützt? Mit „Jetzt sichern“ erneut versuchen.</div>' : '';
  const ausBox = einst('sicherungAn') ? '' : '<div class="hinweisbox pruefen" id="sichAus"><b>Bitte prüfen:</b> Die tägliche Sicherung ist ausgeschaltet. Schalte sie hier wieder ein, damit bei einem Fehler nicht viel verloren geht.</div>';
  return lsBox + fehlerBox + ausBox + '<div class="karte"><h3>Sicherung</h3>' +
    '<div id="sicherungInfo" class="sichinfo">' + (ordnerHandle ? 'Sicherungen werden gelesen …' : '') + '</div>' +
    '<label class="chk blockchk"><input type="checkbox" data-einst="sicherungAn"' + (einst('sicherungAn') ? ' checked' : '') + '> Täglich automatisch sichern (beim ersten Öffnen des Tages)</label>' +
    feld('Anzahl täglicher Sicherungen, die aufbewahrt werden', '<input type="number" min="1" max="365" style="width:90px" data-einst="sicherungAnzahl" value="' + h(einst('sicherungAnzahl')) + '">') +
    (ordnerHandle ? '<p class="hinweis">Sicherungen liegen unter „daten/sicherungen“, getrennt nach Art: täglich (wie eingestellt), vor Update (5), Programm vor Update (5), vor Import (10), vor Wiederherstellen (5), „Jetzt sichern“ (alle). Ältere werden automatisch gelöscht. Jede Sicherung wird nach dem Schreiben zurückgelesen und geprüft.</p>' : '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Automatische Sicherungen brauchen den <a href="#/einstellungen/ordner">Programmordner</a>. Ohne ihn lädt „Jetzt sichern“ eine Kopie in den Download-Ordner.</div>') +
    '<div class="leiste"><button class="btn primaer" data-a="jetztSichern">Jetzt sichern</button></div></div>' +
    sich2Karte() +
    '<div class="karte"><h3>Sicherung wiederherstellen ' + frage('sicherung') + '</h3><p class="hinweis">Holt einen früheren Stand der Daten zurück. Vorher zeigt MX Check einen Vergleich und sichert den jetzigen Stand. Ältere Sicherungen werden dabei automatisch auf die aktuelle Version umgestellt. Das Programm selbst bleibt unverändert (ältere Programmversionen werden nicht zurückgespielt).</p>' +
    '<div id="sicherungListe">' + (ordnerHandle ? '' : '<p class="leer">Ohne Programmordner gibt es keine Liste – eine Sicherungsdatei lässt sich aber direkt öffnen.</p>') + '</div>' +
    '<div class="leiste"><button class="btn" data-a="sichAusDatei">Sicherung aus Datei öffnen …</button></div></div>';
}
function sich2KnopfText() { return sich2Frei ? 'Jetzt kopieren' : 'Zugriff erlauben und jetzt kopieren'; }
function sich2Karte() {
  if (!window.showDirectoryPicker) return '';
  const i = sich2Info(); const hd = sich2Handle;
  return '<div class="karte"><h3>Zweiter Sicherungsort <small>(optional, gilt nur auf diesem PC)</small></h3>' +
    '<p class="hinweis">Die tägliche Sicherung und „Jetzt sichern“ werden zusätzlich in einen weiteren Ordner kopiert, am besten auf einem anderen Laufwerk. So bleibt eine Kopie, auch wenn der Programmordner verloren geht oder das Laufwerk kaputt ist. Dort bleiben ebenfalls die letzten ' + sichAnzahl('taeglich') + ' täglichen.</p>' +
    (hd ? '<p>Ordner: <b>' + h(hd.name) + '</b>' + (i.zuletzt ? ' · letzte Kopie ' + h(datumZeit(i.zuletzt)) : ' · noch keine Kopie') + '</p>' +
      (i.fehler ? '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> ' + h(i.fehler) + '</div>' : '') +
      '<div class="leiste"><button class="btn" data-a="sich2Erlauben">' + sich2KnopfText() + '</button><button class="btn" data-a="sich2Waehlen">Anderen Ordner wählen …</button><button class="btn dezent" data-a="sich2Weg">Nicht mehr verwenden</button></div>'
      : '<div class="leiste"><button class="btn" data-a="sich2Waehlen">Ordner wählen …</button></div>') + '</div>';
}
async function sicherungInfoZeigen() {
  const el = $('#sicherungInfo'), li = $('#sicherungListe');
  if (!el && !li) return;
  if (!sich2Geladen) { await sich2Laden(); if (/^#\/einstellungen\/sicherung/.test(location.hash) && sich2Handle) return neuZeichnen(); }
  if (sich2Handle) { await sich2Zugriff(false); const k = $('[data-a="sich2Erlauben"]'); if (k) k.textContent = sich2KnopfText(); }
  if (!ordnerHandle) return;
  let l = []; try { l = await sicherungenAlle(); } catch (e) { if (el) el.textContent = 'Sicherungen konnten nicht gelesen werden: ' + e.message; return; }
  if (el) {
    const summe = l.reduce(function (s, x) { return s + x.groesse; }, 0); const daten = l.filter(function (x) { return x.art !== 'programm' && x.art !== 'sonstige'; });
    const je = Object.keys(SICH_ARTEN).map(function (a) { const n = l.filter(function (x) { return x.art === a; }).length; return n ? SICH_ARTEN[a].t + ' ' + n : ''; }).filter(Boolean);
    const sonst = l.filter(function (x) { return x.art === 'sonstige'; }).length; if (sonst) je.push('Sonstige ' + sonst);
    el.innerHTML = l.length ? '<b>Letzte Sicherung: ' + h(datumZeit((daten[0] || l[0]).zeit)) + ' (' + h(sichArtText((daten[0] || l[0]).art)) + ')</b> · ' + l.length + ' Dateien · ' + h(mbText(summe)) + '<br><small>' + h(je.join(' · ')) + '</small>' : 'Noch keine Sicherung im Ordner.';
  }
  if (li) {
    const daten = l.filter(function (x) { return x.art !== 'programm'; });
    li.innerHTML = daten.length ? '<div class="tabwrap sichwrap"><table class="liste"><thead><tr><th>Datum</th><th>Art</th><th class="r">Größe</th><th></th></tr></thead><tbody>' + daten.map(function (x) {
      return '<tr><td>' + h(datumZeit(x.zeit)) + '</td><td>' + h(sichArtText(x.art, x.name)) + '</td><td class="r">' + h(mbText(x.groesse)) + '</td><td class="r"><button class="btn klein" data-a="sichWiederherstellen" data-pfad="' + h(x.pfad) + '">Wiederherstellen …</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="leer">Noch keine Datensicherung vorhanden.</p>';
  }
}
function sichArtText(art, name) {
  if (art === 'vor-update') { const m = String(name || '').match(/_vor-v([^_]+)_/); return 'Vor Update' + (m ? ' auf ' + m[1] : ''); }
  return SICH_ARTEN[art] ? SICH_ARTEN[art].t : 'Sonstige';
}
AKT.jetztSichern = async function () {
  // zuerst fragen: Der Browser zeigt die Zugriffsfrage nur kurz nach dem Klick
  const zweiter = ordnerHandle && await sich2Laden(), zugriff = zweiter && await sich2Zugriff(true);
  await jetztSpeichern(); const txt = JSON.stringify(D);
  if (ordnerHandle) {
    const n = await sicherungAnlegen(txt, 'manuell');
    if (n) {
      uebGesichertMerken();
      const kopie = zweiter && await sich2Kopieren(n.split('/').pop(), txt);
      if (zweiter && !kopie) toast('Gesichert, aber nur im Programmordner. ' + (zugriff ? 'Die Kopie im zweiten Ort hat nicht geklappt.' : 'Für den zweiten Ort fehlt der Zugriff.'), 'hinweis');
      else toast('Gesichert: daten/sicherungen/' + n + (kopie ? ' (auch im zweiten Ort)' : ''), 'ok');
      return neuZeichnen();
    }
    toast('Sicherung im Programmordner nicht möglich, lade stattdessen herunter.', 'fehler');
  }
  const n2 = DATEISTAMM + '_sicherung_' + zeitstempel() + '.json'; download(new Blob([txt], { type: 'application/json' }), n2); toast('Sicherung heruntergeladen: ' + n2, 'ok');
};
AKT.sich2Waehlen = async function () {
  let dir; try { dir = await window.showDirectoryPicker({ id: 'mxcheck-sicherung2', mode: 'readwrite' }); } catch (e) { if (e.name === 'AbortError') return; throw e; }
  if (ordnerHandle && (await ordnerHandle.isSameEntry(dir).catch(function () { return false; }))) return toast('Das ist der Programmordner selbst. Bitte einen Ordner außerhalb wählen (z. B. auf dem PC).', 'fehler');
  sich2Handle = dir; sich2Geladen = true; await kvSet(SICH2_KEY, dir); sich2InfoSetzen({ zuletzt: null, datei: null, fehler: null, id: null });
  sich2Gemeldet = false; sich2Abgelehnt = false;
  try { await sich2KennungUebernehmen(); } catch (e) { console.warn(e); }
  const ok = await sich2Nachziehen(); toast(ok ? 'Zweiter Sicherungsort: „' + dir.name + '“. Die neueste tägliche Sicherung wurde dorthin kopiert.' : 'Zweiter Sicherungsort: „' + dir.name + '“ (Kopie folgt mit der nächsten täglichen Sicherung).', 'ok'); neuZeichnen();
};
AKT.sich2Erlauben = async function () {
  if (!(await sich2Zugriff(true))) return toast('Zugriff auf den Ordner wurde nicht erlaubt.', 'fehler');
  sich2InfoSetzen({ fehler: null }); sich2Abgelehnt = false; sich2Gemeldet = false; const ok = await sich2Nachziehen(); if (ok) toast('Zweiter Sicherungsort ist aktuell.', 'ok'); else if (!sich2Info().fehler) toast('Noch keine tägliche Sicherung zum Kopieren vorhanden.'); neuZeichnen();
};
AKT.sich2Weg = async function () {
  if (!confirm('Zweiten Sicherungsort nicht mehr verwenden? Die Dateien dort bleiben erhalten.')) return;
  sich2Handle = null; await kvSet(SICH2_KEY, null); lsLoeschen(SICH2_LS); toast('Zweiter Sicherungsort entfernt.', 'ok'); neuZeichnen();
};
// Kennzahlen für den Vergleich Sicherung ↔ jetzt
function datenKennzahlen(d) {
  const a = function (k) { return (d[k] || []).filter(function (x) { return !x.geloescht; }); };
  const au = a('auftraege'); const pr = a('pruefungen');
  return [
    ['Kunden', a('kunden').length], ['Zentralen', a('anlagen').length],
    ['Prüfungen', pr.length + ' (' + pr.filter(function (p) { return p.status === 'abgeschlossen'; }).length + ' abgeschlossen)'],
    ['Prüflisten-Haken', (d.anlagen || []).filter(function (z) { return !z.geloescht; }).reduce(function (s, z) { Object.keys(z.pruefjahre || {}).forEach(function (j) { const hk = (z.pruefjahre[j] || {}).haken || {}; Object.keys(hk).forEach(function (r) { Object.keys(hk[r] || {}).forEach(function (q) { if (hk[r][q]) s++; }); }); }); return s; }, 0)],
    ['Aufträge', au.length], ['Zeiteinträge', au.reduce(function (s, x) { return s + (x.zeiten || []).length; }, 0)],
    ['Stunden gesamt', zahl(summen(au).ist)], ['Mitarbeiter', a('mitarbeiter').length],
    ['Zuletzt gespeichert', d.meta && d.meta.gespeichert ? datumZeit(d.meta.gespeichert) : '–'], ['Programmversion', (d.meta && d.meta.appVersion) || 'älter / unbekannt']
  ];
}
async function sichWiederherstellenDialog(txt, titel) {
  let roh; try { roh = JSON.parse(txt); } catch (e) { return toast('Die Sicherung „' + titel + '“ ist beschädigt und kann nicht gelesen werden.', 'fehler'); }
  if (!roh || typeof roh !== 'object' || (!roh.kunden && !roh.meta)) return toast('„' + titel + '“ ist keine MX-Check-Datensicherung.', 'fehler');
  if (uebungMischt(roh)) return;
  const altV = (roh.meta || {}).appVersion; const neu = normalisieren(roh); // ältere Sicherungen auf die aktuelle Version umstellen
  const s = datenKennzahlen(neu), j = datenKennzahlen(D);
  dialog('<h3>Sicherung wiederherstellen?</h3><p><b>' + h(titel) + '</b></p>' +
    '<table class="liste sichvergleich"><thead><tr><th></th><th class="r">Sicherung</th><th class="r">Jetzt</th></tr></thead><tbody>' + s.map(function (x, i) {
      const anders = String(x[1]) !== String(j[i][1]); return '<tr' + (anders ? ' class="anders"' : '') + '><td>' + h(x[0]) + '</td><td class="r">' + h(x[1]) + '</td><td class="r">' + h(j[i][1]) + '</td></tr>';
    }).join('') + '</tbody></table>' +
    '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Alles, was nach dieser Sicherung eingetragen wurde, ist danach nicht mehr in den Daten. Der jetzige Stand wird vorher gesichert (Art „Vor Wiederherstellen“) und lässt sich genauso zurückholen.' + (altV && altV !== VERSION ? ' Die Sicherung stammt aus Version ' + h(altV) + ' und wird automatisch umgestellt.' : '') + ' ' + (offenText() ? '<b>' + h(offenText()) + '.</b> Dort zuerst MX Check schließen, sonst kommen die neueren Einträge von dort wieder dazu.' : 'Andere offene MX-Check-Fenster vorher schließen.') + '</div>' +
    '<div class="leiste"><button class="btn primaer" value="ok">Wiederherstellen</button><button class="btn dezent" value="abbr">Abbrechen</button></div>', async function () {
    const gesichert = await standSichern('vor-wiederherstellen'); if (!gesichert) return;
    const letzterExport = D.meta.letzterExport;
    const war = D; D = neu; D.meta.appVersion = VERSION; uebWiederhergestellt(war);
    if (letzterExport && (!D.meta.letzterExport || letzterExport > D.meta.letzterExport)) D.meta.letzterExport = letzterExport;
    await jetztSpeichern({ ersetzen: true }); neuZeichnen(); exportBandZeigen();
    toast('Sicherung wiederhergestellt. Der vorherige Stand liegt in ' + (ordnerHandle ? 'daten/sicherungen/' + gesichert : 'den Downloads (' + gesichert + ')') + '.', 'ok');
  });
}
AKT.sichWiederherstellen = async function (el) {
  const teile = String(el.dataset.pfad || '').split('/'); let dir = await sicherungsOrdner();
  if (teile.length > 1) dir = await dir.getDirectoryHandle(teile[0]);
  let txt; try { txt = await (await (await dir.getFileHandle(teile[teile.length - 1])).getFile()).text(); } catch (e) { return toast('Sicherung nicht gefunden: ' + e.message, 'fehler'); }
  const art = teile.length > 1 ? teile[0] : 'sonstige';
  return sichWiederherstellenDialog(txt, sichArtText(art, teile[teile.length - 1]) + ' vom ' + datumZeit(sichZeit(teile[teile.length - 1]) || Date.now()));
};
AKT.sichAusDatei = async function () {
  let f;
  if (window.showOpenFilePicker) { try { const [hd] = await window.showOpenFilePicker({ types: JSON_TYP, id: 'mxcheck-sicherung2' }); f = await hd.getFile(); } catch (e) { if (e.name === 'AbortError') return; throw e; } }
  else { f = await new Promise(function (res) { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = function () { res(i.files[0]); }; i.click(); }); if (!f) return; }
  return sichWiederherstellenDialog(await f.text(), 'Datei „' + f.name + '“ (' + datumZeit(sichZeit(f.name) || f.lastModified) + ')');
};
document.addEventListener('change', function (e) {
  const el = e.target; if (!el.dataset || !el.dataset.einst || el.closest('dialog')) return;
  const k = el.dataset.einst;
  if (k === 'schrift') { bEinstSetzen('schrift', el.value); schriftAnwenden(); return; }
  if (k === 'design') return designSetzen(el.value);
  if (k === 'entwickler') { bEinstSetzen(k, el.checked); return; }
  if (!D) return;
  if (k === 'importAbweichungen') { einstSetzen(k, el.checked); return; }
  if (k === 'sicherungAn') { einstSetzen(k, el.checked); if (el.checked) taeglicheSicherung(true).then(sicherungInfoZeigen); neuZeichnen(); return; }
  if (k === 'sicherungAnzahl') { const n = Math.max(1, Math.min(365, Math.round(+el.value) || 10)); el.value = n; einstSetzen(k, n); taeglicheSicherung(true).then(sicherungInfoZeigen); toast('Es werden die letzten ' + n + ' täglichen Sicherungen aufbewahrt.', 'ok'); return; }
  if (k === 'exportHinweis') { einstSetzen(k, el.value); exportBandZeigen(); neuZeichnen(); }
  if (k === 'updateKanal') { einstSetzen(k, el.value); toast('Update-Kanal: ' + UPDATE_KANAELE[el.value].t, 'ok'); updatePruefen(true); }
});
// Name des Benutzers ohne Eintrag in der Mitarbeiterliste (Einstellungen → Benutzer)
document.addEventListener('change', function (e) {
  const el = e.target; if (!el.dataset || !el.dataset.benutzer) return; const b = benutzer(); if (!b) return;
  b[el.dataset.benutzer] = el.value.trim(); b.geaendert = Date.now(); esSpeichern(); kopfBenutzer();
});

// ---------- Mitarbeiter: anlegen, sortieren, löschen ----------
// Mitarbeiter (1.4.0): Zeile zum Neuanlegen unter der Tabelle, Spalten sortierbar
AKT.maAnlegen = function () {
  const v = $('#maNeuV').value.trim(), n = $('#maNeuN').value.trim(), k = $('#maNeuK').value.trim();
  if (!v && !n) { $('#maNeuV').focus(); return toast('Bitte Vor- und/oder Nachnamen eintragen.', 'fehler'); }
  const m = { vorname: v, nachname: n }; m.name = maNameAus(m);
  const dop = alle('mitarbeiter').find(function (x) { return normText(x.name) === normText(m.name); });
  if (dop) return toast('„' + m.name + '“ gibt es schon' + (dop.aktiv === false ? ' (inaktiv – Häkchen „Aktiv“ setzen)' : '') + '.', 'fehler');
  const ali = maAlias(m.name);
  if (ali) { const zz = finde('mitarbeiter', ali.zusammengefuehrtMit); return toast('„' + m.name + '“ wurde mit ' + (zz ? zz.name : 'einem anderen Mitarbeiter') + ' zusammengeführt und kann nicht neu angelegt werden.', 'fehler'); }
  maErstellen(v, n, k); entwurfLeeren(); neuZeichnen(); toast(m.name + ' angelegt.', 'ok');
  const f = $('#maNeuV'); if (f) f.focus();
};
function maErstellen(vorname, nachname, kuerzel, nichtGleich) {
  const m = { id: uid(), vorname: vorname, nachname: nachname, kuerzel: kuerzel || '', aktiv: true, geaendert: Date.now() }; m.name = maNameAus(m);
  if (nichtGleich && nichtGleich.length) m.nichtGleich = nichtGleich;
  D.mitarbeiter.push(m); speichern(); return m;
}
// 1.11.1: „Neuen Mitarbeiter anlegen …“ steht unten in jeder Namensauswahl. Das Fenster ist ein eigenes <dialog>, damit es auch
// über einem offenen Fenster aufgeht (AMX). fertig(id) bekommt den neuen oder den vorgeschlagenen Mitarbeiter.
const MA_NEU = '__neu', MA_NEU_TEXT = 'Neuen Mitarbeiter anlegen …', MA_NEU_OPT = '<option value="' + MA_NEU + '">' + MA_NEU_TEXT + '</option>';
function maNeuDialog(fertig) {
  let dlg = $('#maDialog'), id = ''; if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'maDialog'; document.body.appendChild(dlg); }
  dialog('<h3>Neuen Mitarbeiter anlegen</h3><p class="hinweis">Der Name steht danach auch unter Einstellungen in der Mitarbeiterliste.</p><div class="rasterklein">' + feld('Vorname', '<input id="mnV" autocomplete="off">') + feld('Nachname', '<input id="mnN" autocomplete="off">') + feld('Kürzel', '<input id="mnK" autocomplete="off" placeholder="z. B. SM" style="width:90px">') + '</div><div id="mnKz" role="status"></div><div id="mnFrage" role="alert"></div>' + dlgLeiste('Anlegen'), null, dlg);
  const w = function (s) { return $(s).value.trim().replace(/\s+/g, ' '); }, box = $('#mnFrage'), ok = $('button[value="ok"]', dlg);
  const neu = function (andere) { id = maErstellen(w('#mnV'), w('#mnN'), w('#mnK'), andere).id; dlg.close(); toast(maName(id) + ' angelegt.', 'ok'); };
  const zeigen = function (html) { box.innerHTML = html; ok.hidden = true; const b = $('button', box); if (b) b.focus(); box.scrollIntoView({ block: 'nearest' }); };
  dlg.onsubmit = function (e) {
    if (!e.submitter || e.submitter.value !== 'ok') return; e.preventDefault();
    const m = { vorname: w('#mnV'), nachname: w('#mnN') }; m.name = maNameAus(m);
    if (!m.name) { zeigen('<div class="hinweisbox dringend"><b>Bitte prüfen</b><p>Bitte Vor- und/oder Nachnamen eintragen.</p></div>'); ok.hidden = false; $('#mnV').focus(); return; }
    const l = maVorschlaege(m), gleich = l.gleich, inaktiv = function (x) { return x.aktiv === false ? ' (inaktiv)' : ''; }; if (!l.length) return neu();
    zeigen('<div class="hinweisbox pruefen"><b>' + (gleich ? h(m.name) + ' gibt es schon' + (normText(l[0].name) === normText(m.name) ? inaktiv(l[0]) : ' und gehört zu ' + h(l[0].name) + inaktiv(l[0])) + '.' : l.length === 1 ? 'Meinst du ' + h(l[0].name) + inaktiv(l[0]) + '?' : 'Meinst du einen von diesen?') + '</b>' +
      '<p>' + (gleich ? 'Ist es jemand anderes, ergänze den Namen, damit man beide unterscheiden kann.' : 'So ein ähnlicher Name steht schon in der Mitarbeiterliste.') + (l.some(inaktiv) ? ' Wer inaktiv ist, wird dabei wieder aktiv.' : '') + '</p>' +
      '<div class="leiste">' + l.map(function (x) { return '<button type="button" class="btn primaer" data-nimm="' + x.id + '">' + h(x.name) + ' nehmen</button>'; }).join('') + (gleich ? '' : '<button type="button" class="btn" data-doch>Nein, neu anlegen</button>') + '</div></div>');
    $$('[data-nimm]', box).forEach(function (b) { b.onclick = function () {
      const x = finde('mitarbeiter', b.dataset.nimm); if (!x || x.geloescht) return dlg.close(); // inzwischen von einem Kollegen gelöscht
      if (x.aktiv === false) { x.aktiv = true; touch(x); } id = x.id; dlg.close();
    }; });
    if (!gleich) $('[data-doch]', box).onclick = function () { neu(l.map(function (x) { return x.id; })); };
  };
  // Kürzel schon vergeben? Nur ein Hinweis, „Anlegen“ geht trotzdem. Ein Buchstabe zählt nur, wenn er selbst eingetippt ist (sonst beim Tippen des Vornamens).
  const kzPruefen = function () {
    const m = { vorname: w('#mnV'), nachname: w('#mnN'), kuerzel: w('#mnK') }, k = maKuerzel(m), l = m.kuerzel || k.length > 1 ? maMitKuerzel(k) : [], frei = l.length ? maKuerzelFrei(m) : '', namen = l.map(function (x) { return x.name + (x.aktiv === false ? ' (inaktiv)' : ''); });
    const html = !l.length ? '' : '<div class="hinweisbox pruefen"><b>' + h(k) + (l.length > 1 ? ' haben schon ' : ' hat schon ') + h(l.length > 2 ? namen[0] + ' und ' + (l.length - 1) + ' weitere' : namen.join(' und ')) + '.</b><p>Ein eigenes Kürzel verhindert Verwechslungen.</p>' +
      (frei ? '<div class="leiste"><button type="button" class="btn" data-kz="' + h(frei) + '">' + h(frei) + ' nehmen</button></div>' : '') + '</div>', kz = $('#mnKz');
    if (kz.dataset.html === html) return; kz.dataset.html = html; kz.innerHTML = html; // Gleiches nicht neu ansagen
    const b = $('[data-kz]', kz); if (b) b.onclick = function () { $('#mnK').value = b.dataset.kz; kzPruefen(); $('#mnK').focus(); };
  };
  dlg.oninput = function () { box.innerHTML = ''; ok.hidden = false; $('#mnK').placeholder = maInitialen({ vorname: w('#mnV'), nachname: w('#mnN') }) || 'z. B. SM'; kzPruefen(); };
  dlg.onclose = function () { if (id) fertig(id); };
}
// Wer hat dieses Kürzel schon? Verglichen wie in der Mitarbeiterliste: Groß und Klein egal, auch Inaktive.
function maMitKuerzel(k) { k = k.toUpperCase(); return k ? maSortiert().filter(function (x) { return maKuerzel(x).toUpperCase() === k; }) : []; }
// Freies Kürzel: Initialen, sonst mit einem weiteren Buchstaben des Nachnamens (CP → CPr), sonst mit Zahl.
function maKuerzelFrei(m) {
  const i = maInitialen(m) || m.kuerzel, rest = (m.nachname || m.vorname).slice(1).toLowerCase().replace(/[^a-zäöüß]/g, '').split('');
  const l = [i].concat(rest.map(function (c) { return i + c; })); for (let n = 2; n < 100; n++) l.push(i + n);
  return l.find(function (k) { return k.length > 1 && !maMitKuerzel(k).length; }) || '';
}
// Wer könnte gemeint sein? gleich = derselbe Name (auch ein zusammengeführter), sonst bis zu drei ähnliche. Hier wird strenger nachgefragt
// als in den Einstellungen: auch bei kurzen Vornamen (Ana/Anna), vertauschtem Vor- und Nachnamen und wenn nur ein Name eingetippt ist.
function maVorschlaege(m) {
  const k = normText(m.name), da = maSortiert(), dop = da.find(function (x) { return normText(x.name) === k; }), ali = !dop && maAlias(m.name), ziel = dop || (ali && finde('mitarbeiter', ali.zusammengefuehrtMit));
  if (ziel && !ziel.geloescht) { const l = [ziel]; l.gleich = true; return l; }
  const um = { vorname: m.nachname, nachname: m.vorname, name: maNameAus({ vorname: m.nachname, nachname: m.vorname }) }, ein = !m.vorname || !m.nachname;
  return da.filter(function (x) { return maAehnlich(m, x) || maAehnlich(um, x) || (!ein && normText(m.nachname) === normText(x.nachname) && levenshtein(normText(m.vorname), normText(x.vorname)) <= 1) || (ein && [x.vorname, x.nachname].some(function (t) { return t && vornamenPassen(k, t); })); }).slice(0, 3);
}
AKT.maInaktive = function () { ui.maInaktive = !ui.maInaktive; neuZeichnen(); const k = $('[data-a="maInaktive"]'); if (k) k.focus({ preventScroll: true }); };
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
  const z = function (n, e, m) { if (n) t.push(mehrzahl(n, e, m)); };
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
  // gleiche Planung doppelt (beide waren für denselben Tag in derselben Prüfung eingeplant): nur einmal behalten
  const pl = {};
  D.planung.forEach(function (p) {
    if (p.geloescht || p.mitarbeiterId !== ziel.id) return; const s = [p.datum, p.kat, p.pruefungId || p.auftragId || '', p.text || ''].join('|');
    if (pl[s]) { p.geloescht = true; p.geaendert = Date.now(); } else pl[s] = p;
  });
  // 4. Benutzer dieses Programmordners: Einträge des Doppelten zeigen jetzt auf den richtigen Mitarbeiter
  const bWeg = ES.benutzer.filter(function (b) { return b.maId === weg.id; });
  if (bWeg.length) {
    const bZiel = ES.benutzer.find(function (b) { return b.maId === ziel.id; });
    bWeg.forEach(function (b) {
      if (bZiel) { b.maId = ziel.id; return; } // wird gleich mit dem richtigen Eintrag zusammengefasst
      b.maId = ziel.id; b.vorname = ziel.vorname || ''; b.nachname = ziel.nachname || ''; b.kuerzel = ziel.kuerzel || ''; b.geaendert = Date.now();
    });
    esEntdoppeln(ES); esSpeichern(); kopfBenutzer();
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
        return '<tr><td>' + h(de(k.weg.datum)) + '<br><small>' + h(kundeName(k.a.kundeId) + ' · ' + aufArt(k.a) + (k.a.auftragsnummer ? ' ' + k.a.auftragsnummer : '')) + '</small></td>' +
          '<td><label class="chk"><input type="radio" name="' + nm + '" value="ziel" required' + (an === 'ziel' ? ' checked' : '') + '> ' + h(zeitKurz(k.ziel)) + '</label></td>' +
          '<td><label class="chk"><input type="radio" name="' + nm + '" value="weg" required' + (an === 'weg' ? ' checked' : '') + '> ' + h(zeitKurz(k.weg)) + '</label></td></tr>';
      }).join('') + '</tbody></table></div>' : '') +
    '<div class="leiste"><button class="btn primaer" value="ok"' + (ziel ? '' : ' disabled') + '>Zusammenführen</button><button class="btn dezent" value="abbr" formnovalidate>Abbrechen</button></div>', async function (dlg) {
    const z2 = finde('mitarbeiter', ($('#mzZiel', dlg) || {}).value); if (!z2 || z2.id !== (ziel && ziel.id)) return;
    const w = {}; konf.forEach(function (k, i) { const r = dlg.querySelector('input[name="mzK' + i + '"]:checked'); w[i] = r ? r.value : ''; });
    if (konf.some(function (k, i) { return !w[i]; })) { toast('Bitte für jeden doppelten Tag wählen, welcher Eintrag gilt.', 'fehler'); return maZusammenDialog(weg.id, ziel.id, w); }
    const gesichert = await standSichern('vor-zusammenfuehren'); if (!gesichert) return;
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
function vornamenPassen(a, b) {
  a = normText(a); b = normText(b);
  if (!a || !b || a === b) return true;
  const abk = function (x) { return /^[^\s.]{1,2}\.?$/.test(x); };
  if (abk(a) || abk(b)) return a[0] === b[0];
  return Math.min(a.length, b.length) >= 4 && levenshtein(a, b) <= 1;
}
function maAehnlich(a, b) {
  if ((a.nichtGleich || []).indexOf(b.id) >= 0 || (b.nichtGleich || []).indexOf(a.id) >= 0) return false;
  const na = normText(a.nachname), nb = normText(b.nachname); if (!na || !nb) return false;
  if (normText(a.name) === normText(b.name)) return true;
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
  a.nichtGleich = ohneDoppelte((a.nichtGleich || []).concat([c.id]));
  touch(a); neuZeichnen(); toast('Gemerkt: ' + a.name + ' und ' + c.name + ' sind verschiedene Personen.', 'ok');
};
