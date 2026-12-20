/* MX Check – Hauptprogramm */
(function () {
  'use strict';

  // ---------- Hilfsfunktionen ----------
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };
  const h = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  const uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  const heute = function () { return iso(new Date()); };
  function parseIso(s) { const p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function de(s) { if (!s) return ''; const p = s.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
  const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  // Suche: "LB14 & LB16", "LB14, LB16", "LB14 oder LB16" = eines davon; Leerzeichen = alle Wörter
  function filterPasst(felder, f) {
    f = String(f || '').trim().toLowerCase(); if (!f) return true;
    const text = felder.map(function (x) { return x == null ? '' : String(x); }).join(' ').toLowerCase();
    const kompakt = text.replace(/\s+/g, '');
    return f.split(/\s*(?:&|,|;|\||\+|\boder\b)\s*/).filter(Boolean).some(function (teil) {
      return text.includes(teil) || kompakt.includes(teil.replace(/\s+/g, '')) || teil.split(/\s+/).every(function (w) { return text.includes(w); });
    });
  }
  function einbauDatum(e) {
    const t = String(e || '').trim(); let m = t.match(/^(\d{1,2})\s*[\/.\-]\s*(\d{2}|\d{4})$/), mon, jahr;
    if (m) { mon = +m[1]; jahr = +m[2]; } else { m = t.match(/^(\d{4})$/); if (!m) return null; mon = 1; jahr = +m[1]; }
    if (jahr < 100) jahr += 2000; if (mon < 1 || mon > 12) return null; return { mon: mon, jahr: jahr };
  }
  function tauschInfo(e) {
    const d = einbauDatum(e); if (!d) return null;
    const fmon = d.jahr * 12 + d.mon - 1 + 120; const now = new Date(); const jetzt = now.getFullYear() * 12 + now.getMonth();
    const txt = ('0' + (fmon % 12 + 1)).slice(-2) + '/' + Math.floor(fmon / 12);
    return { text: txt, status: fmon <= jetzt ? 'ueber' : (fmon - jetzt <= 12 ? 'bald' : '') };
  }
  function tauschZelle(r) { const t = tauschInfo(r.einbau); return '<td class="tausch ' + (t ? t.status : '') + '" title="' + (t ? (t.status === 'ueber' ? 'Austausch fällig (10 Jahre)' : t.status === 'bald' ? 'Austausch innerhalb von 12 Monaten fällig' : '') : '') + '">' + (t ? t.text : '') + '</td>'; }
  function tauschHinweis(melder) {
    let u = 0, b = 0; melder.forEach(function (r) { const t = tauschInfo(r.einbau); if (t && t.status === 'ueber') u++; else if (t && t.status === 'bald') b++; });
    const ohne = melder.filter(function (r) { return !einbauDatum(r.einbau); }).length;
    return '<p class="tauschinfo">' + (u ? '<span class="tausch ueber">' + u + ' Melder über 10 Jahre – Austausch fällig</span> ' : '') + (b ? '<span class="tausch bald">' + b + ' Melder in den nächsten 12 Monaten fällig</span> ' : '') + (!u && !b && ohne < melder.length ? '<span class="tausch ok">Kein Melder über 10 Jahre</span> ' : '') + (ohne ? '<span class="hinweis">' + ohne + ' ohne Einbaudatum</span>' : '') + '</p>';
  }
  function kundeOrt(k) { return [k.plz, k.ort].filter(Boolean).join(' '); }
  function plzOrt(t) { const m = String(t || '').trim().match(/^(\d{4,5})\s+(.+)$/); return m ? { plz: m[1], ort: m[2] } : { plz: '', ort: String(t || '').trim() }; }
  function zahl(v) { return (Math.round((Number(v) || 0) * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function minuten(s) { const m = String(s || '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; }
  function stdBerechnen(von, bis, pauseMin) {
    const a = minuten(von), b = minuten(bis); if (a == null || b == null) return 0;
    let d = b - a; if (d < 0) d += 1440; d -= (Number(pauseMin) || 0);
    return Math.max(0, Math.round(d / 60 * 100) / 100);
  }
  function arbeitstage(von, bis) {
    const out = []; if (!von || !bis) return out;
    const d = parseIso(von), e = parseIso(bis); let n = 0;
    while (d <= e && n < 400) { if (d.getDay() !== 0 && d.getDay() !== 6) out.push(iso(d)); d.setDate(d.getDate() + 1); n++; }
    return out;
  }
  function montag(d) { const x = new Date(d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
  function kw(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 86400000 + 1) / 7); }
  function dateiname(s) { return String(s || '').replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_').slice(0, 80); }
  function toast(msg, typ) {
    const t = document.createElement('div'); t.className = 'toast ' + (typ || ''); t.textContent = msg;
    document.body.appendChild(t); const ms = msg && msg.length > 120 ? 6000 : 2800; setTimeout(function () { t.classList.add('weg'); }, ms); setTimeout(function () { t.remove(); }, ms + 600);
  }
  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  const aktJahr = function () { return new Date().getFullYear(); };
  const aktQuartal = function () { return Math.floor(new Date().getMonth() / 3) + 1; };

  // Technischer Platz
  const TP_RE = /^6-\d{6}-\d{3}-\d{2}(-\d{3})?$/;
  function tpNorm(s) { return String(s || '').trim().replace(/\s+/g, '').replace(/–/g, '-'); }
  function tpTeile(tp) { const m = tpNorm(tp).match(/^6-(\d+)(-\d+)?(-\d+)?(-\d+)?$/); return m ? { nr: m[1], bereich: m[2] || '', suffix: m[3] || '', extra: m[4] || '' } : { nr: tpNorm(tp).replace(/^6-/, ''), bereich: '', suffix: '', extra: '' }; }
  function tpUnter(tp) { const m = tpNorm(tp).match(/^6-\d{6}-\d{3}-\d{2}-(\d{3})$/); return m ? +m[1] : 0; }
  // Rolle der Zentrale (1.3.0): Art (HZ/UZ/EZ/Sonstige) und Nummer getrennt gespeichert, Kürzel daraus (HZ1, UZ4, EZ1).
  // Rolle = Unterordnung, nicht Funktion (z. B. eine Gas-UZ bleibt UZ). Bei „Sonstige“ wird das Kürzel frei eingetippt.
  // `rolle` (alter Text „Hauptzentrale“ / „Unterzentrale 4“ / „Sonstige“) wird weiter mitgeschrieben, damit ältere
  // Versionen beim Datenaustausch die Zentrale richtig anzeigen.
  const ROLLEN_ART = { HZ: 'Hauptzentrale', UZ: 'Unterzentrale', EZ: 'Einzelzentrale', SO: 'Sonstige' };
  const ROLLEN_AUSWAHL = Object.keys(ROLLEN_ART).map(function (k) { return { v: k, t: ROLLEN_ART[k] + (k === 'SO' ? '' : ' (' + k + ')') }; });
  function rolleAusTp(tp) { const u = tpUnter(tp); return u ? 'Unterzentrale ' + u : 'Hauptzentrale'; }
  function rolleAltText(art, nr) { return art === 'UZ' ? 'Unterzentrale ' + (nr || 1) : art === 'SO' ? 'Sonstige' : 'Hauptzentrale'; }
  // alter Text → Art/Nummer; Hauptzentrale bekommt die Zentralennummer aus dem Report (sonst 1)
  function rolleAusAltText(z) {
    const r = String(z.rolle || '').trim(); const m = r.match(/^Unterzentrale\s*(\d+)/);
    if (m) return { art: 'UZ', nr: m[1] };
    if (r === 'Sonstige') return { art: 'SO', nr: '' };
    const zn = z.report && z.report.projekt && String(z.report.projekt.zentralennummer || '').trim();
    if (zn && /^\d+$/.test(zn) && +zn > 0) return { art: 'HZ', nr: String(+zn) };
    const imNamen = String(z.name || '').match(/\bHZ\s*0*(\d+)\b/i); // ohne Report: „HZ 97“ in der Bezeichnung
    return { art: 'HZ', nr: imNamen && +imNamen[1] > 0 ? String(+imNamen[1]) : '1' };
  }
  // Migration + Abgleich: fehlt die neue Rolle oder passt sie nicht mehr zum alten Text (in älterer Version geändert) → neu ableiten
  function rolleNormalisieren(z) {
    if (!z.rolle) z.rolle = rolleAusTp(z.tp);
    if (z.rolleArt && ROLLEN_ART[z.rolleArt] && rolleAltText(z.rolleArt, z.rolleNr) === z.rolle) return false;
    const r = rolleAusAltText(z); z.rolleArt = r.art; z.rolleNr = r.nr; if (z.kuerzel == null) z.kuerzel = ''; z.rolle = rolleAltText(r.art, r.nr); return true;
  }
  function rolleSetzen(z, art, nr, kuerzel) {
    z.rolleArt = ROLLEN_ART[art] ? art : 'HZ'; z.rolleNr = z.rolleArt === 'SO' ? '' : String(nr || '').replace(/\D/g, '') || '1';
    if (kuerzel != null) z.kuerzel = String(kuerzel).trim(); z.rolle = rolleAltText(z.rolleArt, z.rolleNr);
  }
  function rolleArt(z) { return z && ROLLEN_ART[z.rolleArt] ? z.rolleArt : rolleAusAltText(z || {}).art; }
  function rolleNr(z) { return z && ROLLEN_ART[z.rolleArt] ? z.rolleNr : rolleAusAltText(z || {}).nr; }
  // Kürzel für Anzeige und Dateinamen: HZ1, UZ4, EZ1 – bei Sonstige das eingetippte Kürzel (sonst die Bezeichnung)
  function zKuerzel(z) { if (!z) return ''; const a = rolleArt(z); return a === 'SO' ? (String(z.kuerzel || '').trim() || String(z.name || '').trim() || 'Zentrale') : a + rolleNr(z); }
  // Langtext: „Unterzentrale 4“, „Hauptzentrale 1“, „Einzelzentrale 1“, „Sonstige“
  function zentralenArt(z) { const a = rolleArt(z); return ROLLEN_ART[a] + (a === 'SO' ? '' : ' ' + rolleNr(z)); }
  // Sortierung: HZ, EZ, UZ1, UZ2 …, Sonstige
  function rollenRang(z) { if (!z) return 1000; const a = rolleArt(z), n = +rolleNr(z) || 0; return a === 'HZ' ? n / 1000 : a === 'EZ' ? 0.5 + n / 1000 : a === 'UZ' ? 1 + n : 500; }
  function rollenIndex(z) { return rollenRang(z); }

  // „FMZ 6000“ / „FMZ 5000“ ohne Modell: Vorbelegung aus dem Report-Import (1.3.0), genaues Modell bleibt Handauswahl
  const ZENTRALEN = ['FMZ 6000', 'Clunid FMZ6000 D04', 'Clunid FMZ6000 D14', 'Clunid FMZ6000 D21', 'Clunid FMZ6000 D40', 'FMZ 5000', 'FMZ 5000 / Mod S', 'FMZ 5000 / Mod 4', 'FMZ 5000 / Mod 12', 'FMZ 5000 / Mod XL 21HE', 'FMZ 5000 / Mod XL 31HE', 'FMZ 5000 / Mod XL 96', 'FMZ 5000 / Mod XL 128', 'FMZ 4100 / Gab 6', 'FMZ 4100 / Gab 24', 'FMZ 4100 / Gab 24 sub', 'FMZ 4100 / Gab 32', 'FMZ 4100 / Gab 36', 'FMZ 4100 / Gab 96', 'FMZ 4100 / Gab 128', 'FMZ 3000', 'FMZ 2001'];
  const AUFTRAGSARTEN = ['Wartung', 'Inspektion', 'Reparatur', 'Erweiterung', 'Sonstiges'];
  const STATUS = ['geplant', 'in Arbeit', 'abgeschlossen'];
  const KATEGORIEN = { auftrag: 'Auftrag', tuev: 'TÜV', urlaub: 'Urlaub', krank: 'Krank', schulung: 'Schulung', buero: 'Büro', sonst: 'Sonstiges' };
  // Einstellungen aus Startdatei / mitarbeiter.js: neue Namen MXCHECK_*, alte Namen aus früheren Versionen gelten weiter
  function CFG(n) { const a = window['MXCHECK_' + n]; return a !== undefined ? a : window['MXFLOW_' + n]; }
  const START_MA = Array.isArray(CFG('MITARBEITER')) ? CFG('MITARBEITER').map(function (n) { return String(n).trim(); }).filter(Boolean) : []; // Vorbelegung neuer Datendateien aus mitarbeiter.js im Programmordner (fehlt sie: leer)
  const PROFIL = CFG('PROFIL') ? '|' + CFG('PROFIL') : '';
  // Interne Speicher-Schlüssel im Browser behalten bewusst den alten Namen (mxflow-…), damit vorhandene Stände weiter gefunden werden.
  const LS_KEY = 'mxflow-daten-sicherung' + PROFIL;
  const HANDLE_KEY = 'handle' + PROFIL;
  const DATEINAME = CFG('DATEINAME') || 'mxcheck-daten.json';
  const ALT_DATEINAMEN = [DATEINAME.replace(/^mxcheck/i, 'mxflow'), 'mxflow-daten.json'].filter(function (n, i, a) { return n !== DATEINAME && a.indexOf(n) === i; }); // Datendatei älterer Versionen
  const STARTDATEIEN = ['MX Check starten.html', 'MX FLOW starten.html'];
  const AKT_SPAETER = [];
  const VERSION = '1.3.1';
  const VERSION_TEXT = (CFG('TEST') ? 'Testversion ' : 'Version ') + VERSION; // Änderungen siehe Changelog.txt
  const NAME = 'MX Check';
  document.addEventListener('DOMContentLoaded', function () { const m = document.querySelector('.marke'); if (m) m.innerHTML = '<span class="logo">MX</span> Check <small class="version">' + VERSION_TEXT + '</small>'; document.title = NAME + ' ' + VERSION_TEXT; kopfKnoepfe(); });

  // ---------- Darstellung: Hell / Dunkel / wie Windows (1.1.0) ----------
  // Gilt je PC (nicht in der Datendatei). Exporte (PDF/Excel) und Druck bleiben immer hell.
  const DESIGN_KEY = 'mxcheck-design';
  const DESIGNS = { auto: 'Wie Windows', hell: 'Hell', dunkel: 'Dunkel' };
  const SVG = function (inhalt) { return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inhalt + '</svg>'; };
  const ICONS = {
    hell: SVG('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    dunkel: SVG('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    auto: SVG('<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>'),
    zahnrad: SVG('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>')
  };
  function designWahl() { let v = null; try { v = localStorage.getItem(DESIGN_KEY); } catch (e) { /* egal */ } return DESIGNS[v] ? v : 'auto'; }
  const dunkelAbfrage = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function designAnwenden() {
    const w = designWahl(); const dunkel = w === 'dunkel' || (w === 'auto' && !!(dunkelAbfrage && dunkelAbfrage.matches));
    document.documentElement.classList.toggle('dunkel', dunkel);
    const b = document.getElementById('designKnopf');
    if (b) { b.innerHTML = ICONS[w]; b.title = 'Darstellung: ' + DESIGNS[w] + (w === 'auto' ? ' (zurzeit ' + (dunkel ? 'dunkel' : 'hell') + ')' : '') + ' – klicken zum Wechseln'; }
  }
  function designSetzen(w) { try { localStorage.setItem(DESIGN_KEY, w); } catch (e) { /* egal */ } designAnwenden(); if (D && /^#\/einstellungen/.test(location.hash)) neuZeichnen(); }
  designAnwenden();
  if (dunkelAbfrage) { const f = function () { if (designWahl() === 'auto') designAnwenden(); }; if (dunkelAbfrage.addEventListener) dunkelAbfrage.addEventListener('change', f); else if (dunkelAbfrage.addListener) dunkelAbfrage.addListener(f); }
  window.addEventListener('storage', function (e) { if (e.key === DESIGN_KEY) designAnwenden(); });
  function kopfKnoepfe() {
    const fb = document.getElementById('fbKnopf'); if (!fb || document.getElementById('designKnopf')) return;
    const d = document.createElement('button'); d.type = 'button'; d.id = 'designKnopf'; d.className = 'kopficon';
    d.onclick = function () { const folge = { hell: 'dunkel', dunkel: 'auto', auto: 'hell' }; designSetzen(folge[designWahl()]); toast('Darstellung: ' + DESIGNS[designWahl()]); };
    const z = document.createElement('a'); z.id = 'einstKnopf'; z.className = 'kopficon'; z.href = '#/einstellungen'; z.title = 'Einstellungen'; z.innerHTML = ICONS.zahnrad;
    fb.parentNode.insertBefore(d, fb); fb.parentNode.insertBefore(z, fb);
    designAnwenden();
  }
  const KOLLEKTIONEN = ['mitarbeiter', 'kunden', 'anlagen', 'pruefungen', 'auftraege', 'planung', 'feedback'];

  // ---------- Daten ----------
  function leer() {
    const t = Date.now();
    return { meta: { version: 2, erstellt: new Date().toISOString(), gespeichert: null }, mitarbeiter: START_MA.map(function (n) { return { id: uid(), name: n, aktiv: true, geaendert: t }; }), kunden: [], anlagen: [], pruefungen: [], auftraege: [], planung: [] };
  }
  let D = null, fileHandle = null, modus = null, saveTimer = null, saving = false, dirty = false;

  const alle = function (k) { return (D[k] || []).filter(function (x) { return !x.geloescht; }); };
  const finde = function (k, id) { return (D[k] || []).find(function (x) { return x.id === id; }); };
  function touch(rec) { if (rec) rec.geaendert = Date.now(); speichern(); }
  function speichern() { dirty = true; statusAnzeigen(); clearTimeout(saveTimer); saveTimer = setTimeout(jetztSpeichern, 500); }
  async function jetztSpeichern() {
    if (saving) { saveTimer = setTimeout(jetztSpeichern, 300); return; }
    saving = true; D.meta.gespeichert = new Date().toISOString();
    const json = JSON.stringify(D); zuletztGesehen = json;
    try { localStorage.setItem(LS_KEY, json); } catch (e) { /* ignorieren */ }
    if (modus === 'datei' && fileHandle) {
      try { const w = await fileHandle.createWritable(); await w.write(json); await w.close(); dirty = false; }
      catch (e) { console.error(e); toast('Speichern in die Datendatei fehlgeschlagen: ' + e.message, 'fehler'); }
    } else dirty = false;
    saving = false; statusAnzeigen();
  }
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- Mehrere Fenster/Tabs gleichzeitig (1.0.2) ----------
  // Ist MX Check in zwei Tabs/Fenstern offen, hielt bisher jeder Tab seinen eigenen Stand: Anzeigen (z. B. Ist/Rest im
  // Kundenblatt) blieben alt, und das Speichern im anderen Tab überschrieb frisch erfasste Zeiten. Jetzt übernimmt jeder Tab
  // Änderungen der anderen (pro Datensatz der neuere Stand, wie beim Import) und zeichnet die Ansicht neu.
  let zuletztGesehen = '', auffrischen = false;
  function ansichtAuffrischen() {
    const ae = document.activeElement; const dlg = $('#dialog'), fbd = $('#fbDialog');
    if ((ae && ae.closest && ae.closest('#main') && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) || (dlg && dlg.open) || (fbd && fbd.open)) { auffrischen = true; return; }
    auffrischen = false; neuZeichnen();
  }
  function fremdenStandUebernehmen(txt) {
    if (!D || !txt || txt === zuletztGesehen) return;
    zuletztGesehen = txt; let f; try { f = JSON.parse(txt); } catch (e) { return; }
    const st = zusammenfuehren(f); if (st.neu || st.aktualisiert) ansichtAuffrischen();
  }
  async function fremdenStandPruefen() {
    if (!D || saving) return;
    let txt = null;
    try { txt = (modus === 'datei' && fileHandle) ? await (await fileHandle.getFile()).text() : localStorage.getItem(LS_KEY); } catch (e) { return; }
    fremdenStandUebernehmen(txt);
  }
  window.addEventListener('storage', function (e) { if (e.key === LS_KEY && e.newValue) fremdenStandUebernehmen(e.newValue); });
  window.addEventListener('focus', fremdenStandPruefen);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') fremdenStandPruefen(); });
  document.addEventListener('focusout', function () { if (auffrischen) setTimeout(function () { if (auffrischen) ansichtAuffrischen(); }, 50); });
  document.addEventListener('close', function (e) { if (auffrischen && e.target && (e.target.id === 'dialog' || e.target.id === 'fbDialog')) setTimeout(ansichtAuffrischen, 50); }, true);

  function idb() { return new Promise(function (res, rej) { const r = indexedDB.open('mxflow', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }
  async function kvSet(k, v) { const db = await idb(); return new Promise(function (res) { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = res; }); }
  async function kvGet(k) { const db = await idb(); return new Promise(function (res) { const r = db.transaction('kv', 'readonly').objectStore('kv').get(k); r.onsuccess = function () { res(r.result); }; r.onerror = function () { res(null); }; }); }
  async function kvKeys() { const db = await idb(); return new Promise(function (res) { const r = db.transaction('kv', 'readonly').objectStore('kv').getAllKeys(); r.onsuccess = function () { res(r.result || []); }; r.onerror = function () { res([]); }; }); }
  const fsOk = typeof window.showOpenFilePicker === 'function';
  const JSON_TYP = [{ description: 'MX Check Daten', accept: { 'application/json': ['.json'] } }];

  // Daten vereinheitlichen + Übernahme aus Version 1
  function normalisieren(d) {
    KOLLEKTIONEN.forEach(function (k) { d[k] = d[k] || []; });
    d.meta = d.meta || {};
    // 1.1.0: Datum des letzten Exports steht in der Datendatei (übersteht Updates). Fehlt es, zählt die Erinnerung ab jetzt.
    if (!d.meta.letzterExport && !d.meta.exportZaehlungAb) d.meta.exportZaehlungAb = new Date().toISOString();
    d.kunden.forEach(function (k) {
      if (!k.plz && k.ort) { const m = String(k.ort).trim().match(/^(\d{4,5})\s+(.+)$/); if (m) { k.plz = m[1]; k.ort = m[2]; } }
      if (!Array.isArray(k.kontakte)) { k.kontakte = (k.ansprechpartner || k.telefon) ? [{ id: 'k1', name: k.ansprechpartner || '', funktion: '', telefon: k.telefon || '', email: '' }] : []; }
    });
    d.anlagen.forEach(function (a) {
      a.melder = a.melder || []; a.gwAnzahl = a.gwAnzahl || {}; a.pruefjahre = a.pruefjahre || {};
      if (a.tp && typeof a.tp === 'object') { const t = a.tp; a.tp = t.nr ? ('6-' + t.nr + (t.bereich && t.bereich !== '--' ? t.bereich : '') + (t.suffix || '') + (t.extra || '')) : ''; }
      a.tp = a.tp || '';
      rolleNormalisieren(a);
      gwZeilenNachziehen(a);
    });
    const neu = [];
    d.auftraege.forEach(function (a) {
      if (Array.isArray(a.positionen)) { // Version 1: ein Auftrag mit mehreren Anlagen -> je Anlage ein Auftrag
        const pos = a.positionen; delete a.positionen;
        if (pos.length) {
          pos.forEach(function (p, i) {
            const zs = (a.zeiten || []).filter(function (z) { return z.positionId === p.id; });
            const mas = []; zs.forEach(function (z) { if (mas.indexOf(z.mitarbeiterId) < 0) mas.push(z.mitarbeiterId); });
            neu.push({ id: i === 0 ? a.id : uid(), kundeId: a.kundeId, zentraleId: p.anlageId, pruefungId: '', auftragsnummer: p.auftragsnummer || '', art: /Wartung/.test(a.art || '') ? 'Wartung' : (/Inspektion/.test(a.art || '') ? 'Inspektion' : 'Sonstiges'), richtzeit: p.vorgabe || '', beginn: a.beginn || '', ende: a.ende || '', status: a.status || 'geplant', notiz: a.notiz || '', mitarbeiter: mas, zeiten: zs.map(function (z) { return { id: z.id, datum: z.datum, mitarbeiterId: z.mitarbeiterId, von: z.von, bis: z.bis, pauseMin: z.pauseMin || 0, std: z.std, notiz: z.notiz || '' }; }), geaendert: Date.now(), geloescht: a.geloescht });
          });
          return;
        }
      }
      a.mitarbeiter = a.mitarbeiter || []; a.zeiten = a.zeiten || [];
      neu.push(a);
    });
    d.auftraege = neu;
    d.meta.version = 2;
    mitarbeiterEntdoppeln(d);
    return d;
  }
  // 1.3.0: Grenzwertlinien in der Prüfliste mit Loop = Liniennummer und Adresse „GW“ (bisher leer). Nur leere Felder werden gefüllt.
  function gwZeilenNachziehen(z) {
    if (!z.report || !Array.isArray(z.report.grenzwertLinien)) return;
    const linie = {}; z.report.grenzwertLinien.forEach(function (g) { if (linie[g.gruppe] == null) linie[g.gruppe] = g.linie; });
    z.melder.forEach(function (r) {
      if (r.art !== 'grenzwert' || (r.loop !== '' && r.loop != null) || (r.adresse !== '' && r.adresse != null)) return;
      const l = linie[String(r.gruppe)]; if (l == null) return; r.loop = /^\d+$/.test(String(l)) ? Number(l) : l; r.adresse = 'GW';
    });
  }
  // Doppelte Mitarbeiter zusammenführen (1.0.4): Jede neu angelegte Datendatei bekommt die Kollegen aus mitarbeiter.js mit
  // eigenen IDs. Beim Import einer Datei eines anderen PCs kamen so alle Kollegen doppelt. Gleicher Name = gleiche Person:
  // behalten wird immer die kleinste ID (auf jedem PC gleich), die anderen werden als `zusammengefuehrtMit` markiert und
  // alle Verweise (Aufträge, Zeiten, Prüfungen, Planung) umgeschrieben.
  function maSchluessel(n) { return String(n || '').trim().toLowerCase().replace(/\s+/g, ' '); }
  function mitarbeiterEntdoppeln(d) {
    const map = {}; const gruppen = {};
    d.mitarbeiter.forEach(function (m) {
      if (m.zusammengefuehrtMit) { map[m.id] = m.zusammengefuehrtMit; return; }
      if (m.geloescht) return; const k = maSchluessel(m.name); if (!k) return;
      (gruppen[k] = gruppen[k] || []).push(m);
    });
    Object.keys(gruppen).forEach(function (k) {
      const g = gruppen[k]; if (g.length < 2) return;
      g.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
      const keep = g[0];
      g.slice(1).forEach(function (m) { map[m.id] = keep.id; m.geloescht = true; m.zusammengefuehrtMit = keep.id; m.geaendert = Date.now(); });
    });
    if (!Object.keys(map).length) return 0;
    const ziel = function (id) { let n = 0; while (map[id] && map[id] !== id && n++ < 20) id = map[id]; return id; };
    const liste = function (arr) { return (arr || []).map(ziel).filter(function (x, i, a) { return a.indexOf(x) === i; }); };
    let n = 0;
    d.auftraege.forEach(function (a) {
      const vorher = JSON.stringify([a.mitarbeiter, a.zeiten.map(function (z) { return z.mitarbeiterId; })]);
      a.mitarbeiter = liste(a.mitarbeiter);
      a.zeiten.forEach(function (z) { z.mitarbeiterId = ziel(z.mitarbeiterId); });
      // gleicher Tag + gleiche Person jetzt doppelt? Der neuere Eintrag bleibt.
      const proTag = {};
      a.zeiten.forEach(function (z, i) { const k = z.datum + '|' + z.mitarbeiterId; const alt = proTag[k]; if (alt == null || (z.geaendert || 0) >= (a.zeiten[alt].geaendert || 0)) proTag[k] = i; });
      const rest = a.zeiten.filter(function (z, i) { return proTag[z.datum + '|' + z.mitarbeiterId] === i; });
      if (rest.length !== a.zeiten.length) { a.zeitenGeloescht = a.zeitenGeloescht || {}; a.zeiten.forEach(function (z) { if (rest.indexOf(z) < 0) a.zeitenGeloescht[z.id] = Date.now(); }); a.zeiten = rest; }
      if (JSON.stringify([a.mitarbeiter, a.zeiten.map(function (z) { return z.mitarbeiterId; })]) !== vorher) n++;
    });
    (d.pruefungen || []).forEach(function (p) { if (p.mitarbeiter) p.mitarbeiter = liste(p.mitarbeiter); });
    (d.planung || []).forEach(function (p) { if (p.mitarbeiterId) p.mitarbeiterId = ziel(p.mitarbeiterId); });
    return n;
  }
  // Programmordner: einmal pro PC wählen, darin Unterordner "daten" und "feedback"
  const ORDNER_KEY = 'ordner' + PROFIL;
  const ORDNER_GLOBAL = 'ordner_zuletzt' + (CFG('TEST') ? '_test' : '');
  let ordnerHandle = null;
  function zeitstempel() { const d = new Date(); return iso(d) + '_' + ('0' + d.getHours()).slice(-2) + ('0' + d.getMinutes()).slice(-2); }
  async function unterordner(name) { return ordnerHandle.getDirectoryHandle(name, { create: true }); }
  async function dateiSchreiben(dirHd, name, text) { const fh = await dirHd.getFileHandle(name, { create: true }); const w = await fh.createWritable(); await w.write(text); await w.close(); return fh; }
  async function sicherungAnlegen(txt, grund) {
    if (!ordnerHandle || !txt || !txt.trim()) return null;
    try { const dd = await unterordner('daten'); const sd = await dd.getDirectoryHandle('sicherungen', { create: true }); const n = DATEINAME.replace(/\.json$/i, '') + '_' + grund + '_' + zeitstempel() + '.json'; await dateiSchreiben(sd, n, txt); return n; } catch (e) { console.error(e); return null; }
  }
  async function dateiLaden(handle) {
    const txt = await (await handle.getFile()).text();
    let roh = null; try { roh = txt.trim() ? JSON.parse(txt) : null; } catch (e) { throw new Error('Die Datei „' + handle.name + '“ ist keine gültige MX-Check-Datendatei.'); }
    // Datendatei aus einer anderen Programmversion: vor der Umstellung eine Sicherungskopie anlegen
    let sich = null;
    if (roh && (roh.meta || {}).appVersion !== VERSION) sich = await sicherungAnlegen(txt, 'vor-v' + VERSION);
    const vorherV = roh ? (roh.meta || {}).appVersion : null;
    D = normalisieren(roh || leer()); D.meta.appVersion = VERSION; fileHandle = handle; modus = 'datei';
    await kvSet(HANDLE_KEY, handle);
    await jetztSpeichern();
    $('#start').hidden = true; route(); toast('Datendatei „' + handle.name + '“ verbunden' + (sich ? ' (Sicherung der alten Version angelegt)' : ''));
    wasIstNeu(vorherV); exportBandZeigen(); taeglicheSicherung(false);
  }
  async function istProgrammordner(dir) {
    for (const n of STARTDATEIEN) { try { await dir.getFileHandle(n); return true; } catch (e) { /* weiter */ } }
    return false;
  }
  // Datendatei im Ordner "daten" suchen. Liegt dort nur die Datei einer älteren Version,
  // wird sie einmalig unter dem neuen Namen gespeichert; das Original kommt nach "daten/sicherungen".
  async function datendateiImOrdner(dd) {
    try { return await dd.getFileHandle(DATEINAME); } catch (e) { /* nicht da */ }
    for (const alt of ALT_DATEINAMEN) {
      let ah = null; try { ah = await dd.getFileHandle(alt); } catch (e) { continue; }
      const txt = await (await ah.getFile()).text();
      const neu = await dateiSchreiben(dd, DATEINAME, txt);
      if ((await (await neu.getFile()).text()) !== txt) throw new Error('Umstellung der Datendatei „' + alt + '“ fehlgeschlagen. Die alte Datei ist unverändert.');
      try { const sd = await dd.getDirectoryHandle('sicherungen', { create: true }); await dateiSchreiben(sd, alt.replace(/\.json$/i, '') + '_vor-MX-Check_' + zeitstempel() + '.json', txt); await dd.removeEntry(alt); }
      catch (e) { console.warn('Alte Datendatei bleibt liegen', e); }
      toast('Ältere Datendatei übernommen: ' + alt + ' → ' + DATEINAME + ' (Original in daten/sicherungen)', 'ok');
      return neu;
    }
    return null;
  }
  async function ordnerVorhanden(dir) { try { for await (const k of dir.keys()) { break; } return true; } catch (e) { return e.name !== 'NotFoundError'; } }
  async function ordnerOeffnen(dir, quelle) {
    if ((await dir.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await dir.requestPermission({ mode: 'readwrite' })) !== 'granted') return toast('Zugriff auf den Ordner wurde nicht erlaubt.', 'fehler');
    if (!(await istProgrammordner(dir)) && !confirm('Im Ordner „' + dir.name + '“ liegt keine Startdatei („MX Check starten.html“). Trotzdem als Programmordner verwenden?')) return;
    ordnerHandle = dir; await kvSet(ORDNER_KEY, dir); await kvSet(ORDNER_GLOBAL, dir);
    const dd = await unterordner('daten'); await unterordner('feedback');
    const fh = await datendateiImOrdner(dd);
    if (fh) return dateiLaden(fh);
    // Noch keine Datendatei im Ordner: vorhandene Daten anbieten
    const optionen = [];
    if (quelle && quelle.text) optionen.push({ t: quelle.titel, text: quelle.text });
    // alle bekannten Datendateien und Ordner auf diesem PC (auch aus anderen Programmordnern/Versionen)
    const keys = await kvKeys().catch(function () { return []; });
    const gesehen = [];
    const schonDa = async function (hd) { for (let i = 0; i < gesehen.length; i++) { if (await gesehen[i].isSameEntry(hd).catch(function () { return false; })) return true; } gesehen.push(hd); return false; };
    const handleKeys = [HANDLE_KEY].concat(keys.filter(function (k) { return /^handle/.test(k) && k !== HANDLE_KEY; }));
    for (const k of handleKeys) { const hd = await kvGet(k).catch(function () { return null; }); if (hd && !(await schonDa(hd))) optionen.push({ t: 'Datendatei „' + hd.name + '“' + (k === HANDLE_KEY ? ' (zuletzt hier verwendet)' : (/test/i.test(hd.name) ? ' (Testversion)' : '')), hd: hd }); }
    const ordnerKeys = [ORDNER_GLOBAL + '_vorher', ORDNER_GLOBAL].concat(keys.filter(function (k) { return /^ordner/.test(k); }));
    for (const k of ordnerKeys) { const od = await kvGet(k).catch(function () { return null; }); if (od && !(await od.isSameEntry(dir).catch(function () { return false; })) && !(await schonDa(od))) optionen.push({ t: 'Daten aus Programmordner „' + od.name + '“', ordner: od }); }
    const lsKeys = [LS_KEY].concat(Object.keys(localStorage).filter(function (k) { return /^mxflow-daten-sicherung/.test(k) && k !== LS_KEY; }));
    lsKeys.forEach(function (k) { const t = localStorage.getItem(k); if (t) optionen.push({ t: 'Gespeicherter Stand im Browser' + (k === LS_KEY ? '' : ' (andere Programmkopie)'), text: t }); });
    const neuAnlegen = async function (text) { const neu = await dateiSchreiben(dd, DATEINAME, text || ''); await dateiLaden(neu); };
    if (!optionen.length) return neuAnlegen('');
    const radio = function (o, i) { return '<label class="chk blockchk"><input type="radio" name="dUeb" value="' + i + '"' + (i === 0 ? ' checked' : '') + '> ' + (i === 0 ? '<b>' + h(o.t) + '</b> (empfohlen)' : h(o.t)) + '</label>'; };
    dialog('<h3>Daten übernehmen?</h3><p>Im Ordner „' + h(dir.name) + '“ gibt es noch keine Datendatei. Sollen vorhandene Daten übernommen werden? Das Original bleibt unverändert.</p>' +
      radio(optionen[0], 0) +
      '<label class="chk blockchk"><input type="radio" name="dUeb" value="leer"> Leer beginnen' + (START_MA.length ? ' (nur die ' + START_MA.length + ' Kollegen aus mitarbeiter.js im Mitarbeiterstamm)' : '') + '</label>' +
      (optionen.length > 1 ? '<details class="weitere"><summary>Andere Daten wählen (' + (optionen.length - 1) + ')</summary>' + optionen.slice(1).map(function (o, i) { return radio(o, i + 1); }).join('') + '</details>' : '') +
      '<div class="leiste"><button class="btn primaer" value="ok">Weiter</button></div>', async function () {
      const v = (document.querySelector('input[name="dUeb"]:checked') || {}).value;
      if (v === 'leer' || v == null) return neuAnlegen('');
      const o = optionen[+v]; let text = o.text || '';
      if (o.hd) { if ((await o.hd.queryPermission({ mode: 'read' })) !== 'granted' && (await o.hd.requestPermission({ mode: 'read' })) !== 'granted') return toast('Kein Zugriff auf die alte Datei. Bitte erneut versuchen.', 'fehler'); text = await (await o.hd.getFile()).text(); }
      if (o.ordner) {
        if ((await o.ordner.requestPermission({ mode: 'read' })) !== 'granted') return toast('Kein Zugriff auf den alten Ordner.', 'fehler');
        const od = await o.ordner.getDirectoryHandle('daten'); let f = null;
        for await (const eintrag of od.values()) { if (eintrag.kind === 'file' && /\.json$/i.test(eintrag.name) && (!f || eintrag.name === DATEINAME || (f.name !== DATEINAME && ALT_DATEINAMEN.indexOf(eintrag.name) >= 0))) f = eintrag; }
        if (!f) return toast('Im alten Ordner wurde keine Datendatei gefunden.', 'fehler'); text = await (await f.getFile()).text();
      }
      await neuAnlegen(text); toast('Daten übernommen. Das Original wurde nicht verändert.', 'ok');
    });
  }
  async function ordnerWaehlen(quelle) {
    const alt = await kvGet(ORDNER_GLOBAL).catch(function () { return null; });
    const dir = await window.showDirectoryPicker({ id: 'mxflow-programm', mode: 'readwrite' });
    if (alt && !(await alt.isSameEntry(dir).catch(function () { return false; }))) await kvSet(ORDNER_GLOBAL + '_vorher', alt);
    return ordnerOeffnen(dir, quelle);
  }
  async function startDialog() {
    const box = $('#start'); box.hidden = false;
    const letzter = fsOk ? await kvGet(HANDLE_KEY).catch(function () { return null; }) : null;
    let ordner = fsOk && window.showDirectoryPicker ? await kvGet(ORDNER_KEY).catch(function () { return null; }) : null;
    let ordnerWeg = '';
    if (ordner && !(await ordnerVorhanden(ordner))) { ordnerWeg = ordner.name; ordner = null; } // umbenannt oder verschoben
    const lokal = localStorage.getItem(LS_KEY);
    box.innerHTML = '<div class="startbox"><h1><span class="logo">MX</span> Check</h1><p class="hinweis">' + VERSION_TEXT + '</p>' +
      (ordnerWeg ? '<p class="warn">Der bisherige Programmordner „' + h(ordnerWeg) + '“ wurde nicht mehr gefunden (umbenannt oder verschoben). Bitte den Ordner einmal neu wählen – die Daten darin werden automatisch übernommen.</p>' : '') +
      (fsOk && window.showDirectoryPicker ? (ordner ? '<button class="btn gross primaer" data-s="ordner">Starten<br><small>Programmordner „' + h(ordner.name) + '“</small></button>' :
        '<p>Wähle einmalig den <b>MX-Check-Programmordner</b> (der Ordner, in dem „MX Check starten.html“ liegt). Daten und Feedback werden dann automatisch in den Unterordnern „daten“ und „feedback“ gespeichert.</p>' +
        '<button class="btn gross primaer" data-s="ordnerNeu">Programmordner wählen …</button>') +
        '<details class="weitere"><summary>Weitere Möglichkeiten</summary>' +
        (ordner ? '<button class="btn gross" data-s="ordnerNeu">Anderen Programmordner wählen …</button>' : '') +
        (letzter ? '<button class="btn gross" data-s="letzte">Zuletzt verwendete Datendatei direkt öffnen<br><small>' + h(letzter.name) + '</small></button>' : '') +
        '<button class="btn gross" data-s="oeffnen">Andere Datendatei öffnen …</button>' :
        '<p class="warn">Dieser Browser kann nicht direkt auf Dateien schreiben. Bitte MX Check mit <b>Microsoft Edge</b> oder <b>Google Chrome</b> öffnen.</p><details class="weitere" open><summary>Weitere Möglichkeiten</summary>') +
      '<button class="btn gross dezent" data-s="lokal">Ohne Datendatei arbeiten (nur dieser PC)' + (lokal ? '<br><small>letzter Stand im Browser vorhanden</small>' : '') + '</button></details></div>';
    box.onclick = async function (e) {
      const b = e.target.closest('[data-s]'); if (!b) return;
      try {
        if (b.dataset.s === 'ordner') { await ordnerOeffnen(ordner); }
        else if (b.dataset.s === 'ordnerNeu') { await ordnerWaehlen(); }
        else if (b.dataset.s === 'letzte') { if (await letzter.requestPermission({ mode: 'readwrite' }) !== 'granted') return toast('Zugriff wurde nicht erlaubt.', 'fehler'); await dateiLaden(letzter); }
        else if (b.dataset.s === 'oeffnen') { const [hd] = await window.showOpenFilePicker({ types: JSON_TYP }); if (await hd.requestPermission({ mode: 'readwrite' }) !== 'granted') return; await dateiLaden(hd); }
        else if (b.dataset.s === 'neu') { const hd = await window.showSaveFilePicker({ suggestedName: DATEINAME, types: JSON_TYP }); const w = await hd.createWritable(); await w.write(''); await w.close(); await dateiLaden(hd); }
        else if (b.dataset.s === 'lokal') { const roh = lokal ? JSON.parse(lokal) : null; D = normalisieren(roh || leer()); modus = 'lokal'; fileHandle = null; jetztSpeichern(); box.hidden = true; route(); wasIstNeu(roh && (roh.meta || {}).appVersion); exportBandZeigen(); }
      } catch (err) { if (err.name !== 'AbortError') { console.error(err); toast('Fehler: ' + err.message, 'fehler'); } }
    };
  }
  function statusAnzeigen() {
    const el = $('#status'); if (!el) return;
    if (modus === 'datei') el.innerHTML = (dirty ? '<span class="punkt gelb"></span>speichert …' : '<span class="punkt gruen"></span>gespeichert') + ' · ' + h(fileHandle.name);
    else if (modus === 'lokal') el.innerHTML = '<span class="punkt rot"></span>nur in diesem Browser · <a href="#/daten">Datendatei verbinden</a>';
    if (D && modus) el.innerHTML += '<br><a href="#/daten" class="exportinfo" title="Daten exportieren (Abgleich/Sicherung)">' + exportText() + '</a>';
  }
  // ---------- Export-Erinnerung (1.1.0) ----------
  const EXPORT_HINWEIS = { woche: { t: 'Wöchentlich', stufen: [7, 14, 30] }, monat: { t: 'Monatlich', stufen: [30, 45, 60] }, aus: { t: 'Aus', stufen: null } };
  const EXP_WEG_KEY = 'mxcheck-exporthinweis-weg' + PROFIL;
  function einst(k) { const e = (D && D.meta.einstellungen) || {}; const std = { sicherungAn: true, sicherungAnzahl: 10, exportHinweis: 'woche' }; return e[k] !== undefined ? e[k] : std[k]; }
  function einstSetzen(k, v) { D.meta.einstellungen = D.meta.einstellungen || {}; D.meta.einstellungen[k] = v; speichern(); }
  function exportTage() {
    const ab = D.meta.letzterExport || D.meta.exportZaehlungAb; if (!ab) return 0;
    const a = new Date(ab); a.setHours(0, 0, 0, 0); const j = new Date(); j.setHours(0, 0, 0, 0);
    return Math.max(0, Math.round((j - a) / 86400000));
  }
  function exportText() {
    if (!D.meta.letzterExport) return 'Noch kein Export' + (exportTage() ? ' (seit ' + exportTage() + (exportTage() === 1 ? ' Tag' : ' Tagen') + ')' : '');
    const t = exportTage(); return 'Letzter Export: ' + (t === 0 ? 'heute' : t === 1 ? 'gestern' : 'vor ' + t + ' Tagen');
  }
  function exportStufe() { const st = (EXPORT_HINWEIS[einst('exportHinweis')] || EXPORT_HINWEIS.woche).stufen; if (!st || !D) return 0; const t = exportTage(); return t >= st[2] ? 3 : t >= st[1] ? 2 : t >= st[0] ? 1 : 0; }
  function exportBandZeigen() {
    let band = document.getElementById('exportBand');
    const stufe = D && modus ? exportStufe() : 0;
    let weg = null; try { weg = localStorage.getItem(EXP_WEG_KEY); } catch (e) { /* egal */ }
    if (!stufe || (stufe === 1 && weg === heute())) { if (band) band.remove(); return; }
    if (!band) { band = document.createElement('div'); band.id = 'exportBand'; const hd = document.querySelector('header'); if (hd && hd.parentNode) hd.parentNode.insertBefore(band, hd.nextSibling); else document.body.prepend(band); }
    band.className = 'stufe' + stufe;
    const t = exportTage();
    band.innerHTML = (stufe === 1 ? '<span>Tipp: ' : '<b>') + (D.meta.letzterExport ? 'Seit ' + t + ' Tagen keine Daten exportiert.' : 'Noch kein Export dieser Daten (seit ' + t + ' Tagen).') + (stufe === 1 ? '</span>' : '</b>') +
      '<span class="hinweis">' + (stufe === 3 ? 'Bitte jetzt exportieren – der Export ist die Kopie für den Abgleich und falls der Stick verloren geht.' : 'Ein Export sichert die Daten und dient zum Abgleich mit anderen PCs.') + '</span>' +
      '<button type="button" class="btn klein primaer" id="exportBandJetzt">Jetzt exportieren</button>' +
      (stufe === 1 ? '<button type="button" class="btn klein dezent" id="exportBandZu" title="Heute nicht mehr anzeigen">Heute ausblenden</button>' : '');
    band.querySelector('#exportBandJetzt').onclick = function () { Promise.resolve(AKT.datenExport()).catch(function (e) { toast('Fehler: ' + e.message, 'fehler'); }); };
    const zu = band.querySelector('#exportBandZu'); if (zu) zu.onclick = function () { try { localStorage.setItem(EXP_WEG_KEY, heute()); } catch (e) { /* egal */ } band.remove(); };
  }
  // ---------- Tägliche Sicherung (1.1.0) ----------
  // Beim ersten Öffnen des Tages eine Kopie der Datendatei nach daten/sicherungen; die letzten N (Einstellung, Std. 10) bleiben.
  let sicherungGeprueft = 0;
  async function sicherungsOrdner() { const dd = await unterordner('daten'); return dd.getDirectoryHandle('sicherungen', { create: true }); }
  async function sicherungenListe() {
    if (!ordnerHandle) return [];
    const sd = await sicherungsOrdner(); const l = [];
    for await (const e of sd.values()) { if (e.kind === 'file' && /\.json$/i.test(e.name)) { let t = 0; try { t = (await e.getFile()).lastModified; } catch (x) { /* egal */ } l.push({ n: e.name, t: t }); } }
    return l.sort(function (a, b) { return b.t - a.t || b.n.localeCompare(a.n); }).map(function (x) { return x.n; }); // neueste zuerst
  }
  async function taeglicheSicherung(erzwingen) {
    if (!D || !ordnerHandle || modus !== 'datei') return null;
    if (!erzwingen && (!einst('sicherungAn') || Date.now() - sicherungGeprueft < 3600000)) return null;
    sicherungGeprueft = Date.now();
    try {
      const praefix = DATEINAME.replace(/\.json$/i, '') + '_taeglich_';
      const liste = (await sicherungenListe()).filter(function (n) { return n.indexOf(praefix) === 0; });
      let neu = null;
      if (!liste.some(function (n) { return n.indexOf(praefix + heute()) === 0; })) { neu = await sicherungAnlegen(JSON.stringify(D), 'taeglich'); if (neu) liste.unshift(neu); }
      const anzahl = Math.max(1, +einst('sicherungAnzahl') || 10);
      if (liste.length > anzahl) { const sd = await sicherungsOrdner(); for (const n of liste.slice(anzahl)) { try { await sd.removeEntry(n); } catch (e) { console.warn(e); } } }
      return neu;
    } catch (e) { console.warn('Tägliche Sicherung nicht möglich', e); return null; }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { taeglicheSicherung(false); exportBandZeigen(); } });
  // Zeiten eines Auftrags einzeln abgleichen (1.0.3): tragen zwei Kollegen auf verschiedenen PCs Zeiten in denselben Auftrag ein,
  // bleiben beim Import beide erhalten. Gelöschte Zeiten merkt sich der Auftrag in `zeitenGeloescht` (id -> Zeitpunkt).
  function auftragZusammen(lok, fr) {
    const neuer = (fr.geaendert || 0) > (lok.geaendert || 0) ? fr : lok;
    const erg = Object.assign({}, neuer);
    const tomb = Object.assign({}, lok.zeitenGeloescht || {});
    Object.keys(fr.zeitenGeloescht || {}).forEach(function (k) { const v = fr.zeitenGeloescht[k]; if (!tomb[k] || v > tomb[k]) tomb[k] = v; });
    const byId = {};
    [lok, fr].forEach(function (a) { (a.zeiten || []).forEach(function (z) {
      const g = z.geaendert || a.geaendert || 0; const alt = byId[z.id];
      if (!alt || g > alt.g || (g === alt.g && a === neuer)) byId[z.id] = { z: z, g: g };
    }); });
    let liste = Object.keys(byId).map(function (k) { return byId[k]; }).filter(function (x) { return !(tomb[x.z.id] && tomb[x.z.id] >= x.g); });
    // gleicher Tag + gleicher Mitarbeiter doppelt (auf zwei PCs getrennt erfasst): der neuere Eintrag gilt
    const proTag = {};
    liste.forEach(function (x) { const k = x.z.datum + '|' + x.z.mitarbeiterId; const alt = proTag[k]; if (!alt || x.g > alt.g || (x.g === alt.g && x.z.id > alt.z.id)) proTag[k] = x; });
    liste = liste.filter(function (x) { const ok = proTag[x.z.datum + '|' + x.z.mitarbeiterId] === x; if (!ok) tomb[x.z.id] = Math.max(tomb[x.z.id] || 0, x.g); return ok; });
    const reihenfolge = (lok.zeiten || []).map(function (z) { return z.id; });
    liste.sort(function (x, y) { const a = reihenfolge.indexOf(x.z.id), b = reihenfolge.indexOf(y.z.id); if (a >= 0 && b >= 0) return a - b; if (a >= 0) return -1; if (b >= 0) return 1; return (x.z.datum || '').localeCompare(y.z.datum || ''); });
    erg.zeiten = liste.map(function (x) { return x.z; });
    erg.mitarbeiter = (lok.mitarbeiter || []).concat(fr.mitarbeiter || []).filter(function (m, i, arr) { return arr.indexOf(m) === i; });
    if (Object.keys(tomb).length) erg.zeitenGeloescht = tomb; else delete erg.zeitenGeloescht;
    if (lok.zuordnungNein || fr.zuordnungNein) erg.zuordnungNein = true; // 1.2.0: „So lassen“ gilt auf allen Rechnern
    erg.geaendert = Math.max(lok.geaendert || 0, fr.geaendert || 0);
    return erg;
  }
  function zusammenfuehren(fremd) {
    fremd = normalisieren(fremd); const stat = { neu: 0, aktualisiert: 0 };
    KOLLEKTIONEN.forEach(function (k) { fremd[k].forEach(function (r) {
      const i = D[k].findIndex(function (x) { return x.id === r.id; });
      if (i < 0) { D[k].push(r); stat.neu++; }
      else if (k === 'auftraege') { const erg = auftragZusammen(D[k][i], r); if (JSON.stringify(erg) !== JSON.stringify(D[k][i])) { D[k][i] = erg; stat.aktualisiert++; } }
      else if ((r.geaendert || 0) > (D[k][i].geaendert || 0)) { D[k][i] = r; stat.aktualisiert++; }
    }); });
    const vorM = D.mitarbeiter.filter(function (m) { return !m.geloescht; }).length;
    mitarbeiterEntdoppeln(D);
    const weg = vorM - D.mitarbeiter.filter(function (m) { return !m.geloescht; }).length;
    if (weg) { stat.aktualisiert++; stat.maZusammen = weg; }
    return stat;
  }
  function zeitSetzen(a, i, e) { e.geaendert = Date.now(); if (i >= 0) a.zeiten[i] = e; else a.zeiten.push(e); }
  function zeitEntfernen(a, i) { const z = a.zeiten[i]; if (!z) return; a.zeitenGeloescht = a.zeitenGeloescht || {}; a.zeitenGeloescht[z.id] = Date.now(); a.zeiten.splice(i, 1); }

  // ---------- Router ----------
  const ui = { filter: {}, quartal: {}, jahr: {}, tag: {}, prPlan: {}, stdStart: {}, auOffen: {} };
  let letzteAnsicht = '';
  function route() {
    if (!D) return;
    const parts = (location.hash.replace(/^#\/?/, '') || 'menu').split('/').map(decodeURIComponent);
    const name = parts[0];
    const bereich = { menu: 'menu', kunde: 'menu', zentrale: 'menu', pruefung: 'menu', pruefliste: 'menu', auftrag: 'menu', stunden: 'menu' }[name] || name;
    $$('nav a').forEach(function (a) { a.classList.toggle('aktiv', a.dataset.bereich === bereich); });
    const ek = document.getElementById('einstKnopf'); if (ek) ek.classList.toggle('aktiv', bereich === 'einstellungen');
    const v = VIEWS[name] || VIEWS.menu;
    const y = window.scrollY;
    const gleich = location.hash === letzteAnsicht;
    const tabScroll = gleich ? $$('#main .tabwrap, #main .stdwrap').map(function (t) { return [t.scrollTop, t.scrollLeft]; }) : [];
    $('#main').innerHTML = v.apply(null, parts.slice(1));
    if (gleich) $$('#main .tabwrap, #main .stdwrap').forEach(function (t, i) { if (tabScroll[i]) { t.scrollTop = tabScroll[i][0]; t.scrollLeft = tabScroll[i][1]; } });
    kundeImKopf(parts);
    statusAnzeigen();
    if (name === 'einstellungen') sicherungInfoZeigen();
    if (location.hash === letzteAnsicht) window.scrollTo(0, y); else window.scrollTo(0, 0);
    letzteAnsicht = location.hash;
  }
  function neuZeichnen() { route(); }
  window.addEventListener('hashchange', route);
  function kundeImKopf(parts) {
    let kid = null;
    if (parts[0] === 'kunde') kid = parts[1];
    else if (parts[0] === 'zentrale' || parts[0] === 'pruefliste') { const z = finde('anlagen', parts[1]); kid = z && z.kundeId; }
    else if (parts[0] === 'stunden') { const x = finde('pruefungen', parts[1]) || finde('auftraege', parts[1]); kid = x && x.kundeId; }
    else if (parts[0] === 'pruefung' || parts[0] === 'auftrag') { const x = finde(parts[0] === 'pruefung' ? 'pruefungen' : 'auftraege', parts[1]); kid = x && x.kundeId; }
    const k = kid && finde('kunden', kid);
    $('#kundeKopf').innerHTML = k ? 'Kunde: <a href="#/kunde/' + k.id + '">' + h(k.name) + '</a> <a class="wechsel" href="#/menu" title="Anderen Kunden wählen">wechseln</a>' : '';
  }

  // ---------- Bausteine ----------
  function feld(label, inner, cls) { return '<label class="feld ' + (cls || '') + '"><span>' + label + '</span>' + inner + '</label>'; }
  function inp(bind, val, typ, extra) { return '<input type="' + (typ || 'text') + '" data-b="' + bind + '" value="' + h(val) + '" ' + (extra || '') + '>'; }
  function sel(bind, val, opts, leerText, attr) {
    let o = leerText != null ? '<option value="">' + h(leerText) + '</option>' : '';
    opts.forEach(function (x) { const v = typeof x === 'object' ? x.v : x, t = typeof x === 'object' ? x.t : x; o += '<option value="' + h(v) + '"' + (String(v) === String(val == null ? '' : val) ? ' selected' : '') + '>' + h(t) + '</option>'; });
    return '<select ' + (bind ? 'data-b="' + bind + '"' : '') + ' ' + (attr || '') + '>' + o + '</select>';
  }
  function kundeName(id) { const k = finde('kunden', id); return k ? k.name : '–'; }
  // Hinweise / Besonderheiten je Kunde und Zentrale (1.0.3, wie Betreiberbuch; nicht im Export)
  function hinweisFeld(typ, rec, titel) {
    return '<div class="hinweisbox"><label><b>Hinweise / Besonderheiten</b> <small>' + h(titel) + ' – worauf man achten muss (nicht im Export)</small></label>' +
      '<textarea rows="' + Math.min(8, Math.max(2, String(rec.hinweise || '').split('\n').length + 1)) + '" data-b="' + typ + ':' + rec.id + ':hinweise" placeholder="z. B. Schlüssel beim Pförtner, Zentrale im Keller, Melder in Halle 3 nur mit Hubsteiger …">' + h(rec.hinweise || '') + '</textarea></div>';
  }
  function hinweisAnzeige(eintraege) {
    const da = eintraege.filter(function (e) { return e && e.rec && String(e.rec.hinweise || '').trim(); });
    if (!da.length) return '';
    return '<div class="hinweisbox lesen"><b>Hinweise / Besonderheiten</b>' + da.map(function (e) { return '<div class="hw"><small>' + h(e.titel) + (e.link ? ' · <a href="' + e.link + '">bearbeiten</a>' : '') + '</small><div class="hwtext">' + h(e.rec.hinweise) + '</div></div>'; }).join('') + '</div>';
  }
  // Suche in Aufbau/Prüfliste: 1.3.0 auch Modul, Loop und Adresse (z. B. „GW“, „S1-M7“)
  function melderSuchfelder(r, mitBem) { return [r.gruppe, r.typ, r.ort, r.ebene, r.stgrp, r.relais, r.einbau, r.modul, r.loop, r.adresse].concat(mitBem ? [r.bemerkung] : []); }
  // Umfang nach Zeilenart, z. B. „173 Loop · 10 GW · 23 StLi · 3 Relais · 37 Aktoren“
  function umfangText(z) {
    const n = {}; z.melder.forEach(function (r) { const k = r.art === 'steuer' ? 'stli' : r.art; n[k] = (n[k] || 0) + 1; });
    const t = [['loop', 'Loop'], ['grenzwert', 'GW'], ['stli', 'StLi'], ['relais', 'Relais'], ['aktor', 'Aktoren'], ['manuell', 'von Hand']].filter(function (x) { return n[x[0]]; }).map(function (x) { return n[x[0]] + ' ' + x[1]; });
    return t.join(' · ');
  }
  function zKurztitel(z) { return zKuerzel(z) + (z.name && z.name !== zKuerzel(z) ? ' · ' + z.name : ''); }
  // Auswahllisten: Rolle zuerst, z. B. „Unterzentrale 3 · Meldebereiche / Schredder (6-…)“ (1.0.3)
  function zAuswahlName(z) { return zKurztitel(z) + (z.tp ? ' (' + z.tp + ')' : ''); }
  function zName(z) { return z ? (z.name || zKuerzel(z)) + (z.tp ? ' (' + z.tp + ')' : '') : 'ohne Zentrale'; }
  function maName(id) { const m = finde('mitarbeiter', id); return m ? m.name : '?'; }
  function maSortiert() { return alle('mitarbeiter').slice().sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'de', { sensitivity: 'base' }); }); }
  function aktiveMA() { return maSortiert().filter(function (m) { return m.aktiv !== false; }); }
  function zentralenVon(kid) { return alle('anlagen').filter(function (z) { return z.kundeId === kid; }).sort(function (a, b) { return (rollenIndex(a) - rollenIndex(b)) || tpNorm(a.tp).localeCompare(tpNorm(b.tp)); }); }
  function ist(a) { return a.zeiten.reduce(function (s, z) { return s + (z.std || 0); }, 0); }
  function belastungKlasse(p) { return p > 100 ? 'ueber' : p > 85 ? 'knapp' : ''; } // gleiche Farben für Auftrag und Summen (1.2.1)
  function belastungsBalken(a) {
    const r = Number(a.richtzeit) || 0, i = ist(a); const p = r ? Math.round(i / r * 100) : 0;
    return '<div class="belastung ' + belastungKlasse(p) + '"><i style="width:' + Math.min(100, p) + '%"></i></div><small>' + (r ? p + ' %' : 'keine Richtzeit') + '</small>';
  }
  const STATUS_TAG = function (s) { return '<span class="tag ' + String(s || '').replace(/\s/g, '') + '">' + h(s) + '</span>'; };

  // ---------- Ansichten ----------
  const VIEWS = {};

  // Hauptmenü: Kunde wählen oder anlegen
  VIEWS.menu = function () {
    const f = (ui.filter.kunden || '').toLowerCase();
    const list = alle('kunden').filter(function (k) {
      if (!f) return true;
      const tps = zentralenVon(k.id).map(function (z) { return z.tp + ' ' + z.name; }).join(' ');
      return filterPasst([k.name, k.plz, k.ort, tps], f);
    }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    const offen = alle('auftraege').filter(function (a) { return a.status !== 'abgeschlossen'; });
    return '<div class="menukopf"><h2>Hauptmenü</h2><p>Welcher Kunde soll bearbeitet werden?</p></div>' +
      '<div class="leiste"><input class="suche gross" autofocus placeholder="Kunde, Ort oder Technischen Platz suchen …" data-filter="kunden" value="' + h(ui.filter.kunden || '') + '">' +
      '<button class="btn primaer" data-a="kundeNeuDialog">+ Neuen Kunden anlegen</button></div>' +
      (list.length ? '<div class="kundenkarten">' + list.map(function (k) {
        const zs = zentralenVon(k.id);
        const of = offen.filter(function (a) { return a.kundeId === k.id; }).length;
        const pr = alle('pruefungen').filter(function (p) { return p.kundeId === k.id; }).sort(function (a, b) { return (b.jahr * 10 + b.quartal) - (a.jahr * 10 + a.quartal); })[0];
        return '<a class="kundenkarte" href="#/kunde/' + k.id + '"><b>' + h(k.name) + '</b>' + '<span>' + h(kundeOrt(k)) + '</span>' +
          '<small>' + zs.length + ' Zentrale' + (zs.length === 1 ? '' : 'n') + (zs[0] ? ' · ' + h(zs[0].tp) : '') + '</small>' +
          '<small>' + (pr ? 'Zuletzt: ' + h(pr.art) + ' Q' + pr.quartal + '/' + pr.jahr : 'noch keine Prüfung') + (of ? ' · <span class="rot">' + of + ' offene Aufträge</span>' : '') + '</small></a>';
      }).join('') + '</div>' : '<p class="leer">' + (f ? 'Kein Kunde gefunden. Leg ihn über „Neuen Kunden anlegen“ an.' : 'Noch keine Kunden. Leg den ersten Kunden an.') + '</p>');
  };

  // Kundenblatt
  VIEWS.kunde = function (id) {
    const k = finde('kunden', id); if (!k || k.geloescht) return '<p>Kunde nicht gefunden. <a href="#/menu">Zum Hauptmenü</a></p>';
    const zs = zentralenVon(id);
    const jahr = ui.jahr[id] || aktJahr();
    const pr = alle('pruefungen').filter(function (p) { return p.kundeId === id; });
    const au = auftraegeSortieren(alle('auftraege').filter(function (a) { return a.kundeId === id; }));
    const B = 'kunde:' + id + ':';
    const jahreMit = Array.from(new Set(pr.map(function (p) { return p.jahr; }))).filter(function (j) { return j !== jahr; }).sort().reverse();
    return '<h2>' + h(k.name) + ' <small>' + h([k.strasse, kundeOrt(k)].filter(Boolean).join(', ')) + '</small></h2>' + hinweisFeld('kunde', k, 'Kunde') +
      '<details class="karte"' + (ui.stammOffen ? ' open' : '') + ' data-stamm><summary><b>Kundendaten</b> anzeigen / bearbeiten</summary><div class="raster" style="margin-top:10px">' +
      feld('Name', inp(B + 'name', k.name)) + feld('Straße', inp(B + 'strasse', k.strasse)) + feld('PLZ', inp(B + 'plz', k.plz)) + feld('Ort', inp(B + 'ort', k.ort)) +
      feld('Notiz', inp(B + 'notiz', k.notiz), 'breit') +
      '</div><h4>Ansprechpartner</h4>' + ((k.kontakte || []).length ? '<table class="liste eingabe"><thead><tr><th>Name</th><th>Funktion</th><th>Telefon</th><th>E-Mail</th><th></th></tr></thead><tbody>' + k.kontakte.map(function (c, i) {
        return '<tr>' + ['name', 'funktion', 'telefon', 'email'].map(function (f) { return '<td><input data-kontakt="' + id + ':' + i + ':' + f + '" value="' + h(c[f] || '') + '"' + (f === 'funktion' ? ' placeholder="z. B. Haustechnik"' : '') + '></td>'; }).join('') + '<td><button class="x" data-a="kontaktWeg" data-id="' + id + '" data-i="' + i + '" title="entfernen">×</button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="leer">Noch kein Ansprechpartner.</p>') +
      '<div class="leiste"><button class="btn klein" data-a="kontaktNeu" data-id="' + id + '">+ Ansprechpartner</button></div>' +
      '<div><div class="gefahr"><button class="btn rot" data-a="kundeLoeschen" data-id="' + id + '">Kunde löschen</button></div></details>' +

      '<h3>Brandmeldezentralen</h3>' +
      (zs.length ? '<table class="liste"><thead><tr><th>Technischer Platz</th><th>Kürzel</th><th>Bezeichnung</th><th>Typ Zentrale</th><th class="r">Melder/Elemente</th><th></th></tr></thead><tbody>' + zs.map(function (z) {
        return '<tr><td><b>' + h(z.tp || '–') + '</b></td><td title="' + h(zentralenArt(z)) + '"><b>' + h(zKuerzel(z)) + '</b></td><td>' + h(z.name) + '</td><td>' + h(z.zentrale) + '</td><td class="r">' + z.melder.length + '</td><td class="r nowrap"><a class="btn klein" href="#/zentrale/' + z.id + '">Ansehen</a> <a class="btn klein" href="#/zentrale/' + z.id + '/bearbeiten">Bearbeiten</a></td></tr>';
      }).join('') + '</tbody></table>' : '<p class="leer">Noch keine Zentrale angelegt.</p>') +
      '<div class="leiste"><button class="btn primaer" data-a="zentraleNeuDialog" data-id="' + id + '">+ Zentrale hinzufügen</button></div>' +

      '<h3>Inspektion & Wartung</h3>' +
      '<div class="leiste"><button class="btn" data-a="jahrWechsel" data-id="' + id + '" data-v="-1">←</button><b class="jahr">' + jahr + '</b><button class="btn" data-a="jahrWechsel" data-id="' + id + '" data-v="1">→</button><span class="hinweis">Pro Jahr 3 Inspektionen (1 Melder je Meldegruppe) und 1 Wartung (alle Melder).</span></div>' +
      '<div class="quartale">' + [1, 2, 3, 4].map(function (q) {
        const p = pr.find(function (x) { return x.jahr === jahr && x.quartal === q; });
        if (!p) return '<div class="qkarte leerq"><div class="qtitel">' + q + '. Quartal ' + jahr + '</div><p class="hinweis">noch nicht angelegt</p>' +
          '<button class="btn" data-a="pruefungNeu" data-id="' + id + '" data-j="' + jahr + '" data-q="' + q + '" data-art="Inspektion">+ Inspektion</button> <button class="btn" data-a="pruefungNeu" data-id="' + id + '" data-j="' + jahr + '" data-q="' + q + '" data-art="Wartung">+ Wartung</button></div>';
        const st = pruefungStand(p);
        return '<a class="qkarte ' + (p.art === 'Wartung' ? 'wartung' : 'inspektion') + '" href="#/pruefung/' + p.id + '"><div class="qtitel">' + q + '. Quartal ' + jahr + '</div><b>' + h(p.art) + '</b> ' + STATUS_TAG(p.status) +
          '<div class="balken breit"><i style="width:' + st.prozent + '%"></i></div><small>' + st.text + '</small>' + (p.beginn ? '<small>' + de(p.beginn) + (p.ende ? ' – ' + de(p.ende) : '') + '</small>' : '') + '</a>';
      }).join('') + '</div>' +
      (jahreMit.length ? '<details class="karte"><summary><b>Vergangene / andere Jahre</b> (' + jahreMit.join(', ') + ')</summary><table class="liste kompakt" style="margin-top:8px"><thead><tr><th>Jahr</th><th>Quartal</th><th>Art</th><th>Zeitraum</th><th>Stand</th><th>Status</th></tr></thead><tbody>' +
        pr.filter(function (p) { return p.jahr !== jahr; }).sort(function (a, b) { return (b.jahr * 10 + b.quartal) - (a.jahr * 10 + a.quartal); }).map(function (p) {
          return '<tr class="klick" data-go="#/pruefung/' + p.id + '"><td>' + p.jahr + '</td><td>Q' + p.quartal + '</td><td>' + h(p.art) + '</td><td>' + de(p.beginn) + (p.ende ? ' – ' + de(p.ende) : '') + '</td><td>' + pruefungStand(p).text + '</td><td>' + STATUS_TAG(p.status) + '</td></tr>';
        }).join('') + '</tbody></table></details>' : '') +

      '<h3>Aufträge</h3>' + kundenAuftraege(id, au) +
      '<div class="leiste"><button class="btn" data-a="auftragNeu" data-kunde="' + id + '" data-art="Reparatur">+ Reparaturauftrag</button><button class="btn" data-a="auftragNeu" data-kunde="' + id + '" data-art="Erweiterung">+ Erweiterungsauftrag</button><button class="btn dezent" data-a="auftragNeu" data-kunde="' + id + '" data-art="Sonstiges">+ Sonstiger Auftrag</button></div>';
  };

  // Reihenfolge (1.0.4): Aufträge aus Inspektion/Wartung zuerst (neuester Zeitraum oben), darin Hauptzentrale, UZ 1, 2, 3 …;
  // Extra-Aufträge (Reparatur, Erweiterung, Sonstiges) am Ende.
  function auftraegeSortieren(list) {
    return list.slice().sort(function (a, b) {
      const ea = a.pruefungId ? 0 : 1, eb = b.pruefungId ? 0 : 1; if (ea !== eb) return ea - eb;
      if (!ea) { const pa = finde('pruefungen', a.pruefungId) || {}, pb = finde('pruefungen', b.pruefungId) || {}; const q = ((pb.jahr || 0) * 10 + (pb.quartal || 0)) - ((pa.jahr || 0) * 10 + (pa.quartal || 0)); if (q) return q; }
      else { const d = (b.beginn || '').localeCompare(a.beginn || ''); if (d) return d; }
      const r = rollenRang(finde('anlagen', a.zentraleId)) - rollenRang(finde('anlagen', b.zentraleId)); if (r) return r;
      return String(a.auftragsnummer || '').localeCompare(String(b.auftragsnummer || ''));
    });
  }
  function zZelle(z) { return z ? '<b>' + h(zKuerzel(z)) + '</b>' + (z.name ? ' · ' + h(z.name) : '') + (z.tp ? '<br><small>' + h(z.tp) + '</small>' : '') : '<small>ohne Zentrale</small>'; }
  function auftragsTabelle(list, ohneKunde) {
    if (!list.length) return '<p class="leer">Keine Aufträge vorhanden.</p>';
    return '<table class="liste"><thead><tr><th>Auftragsnr.</th>' + (ohneKunde ? '' : '<th>Kunde</th>') + '<th>Zentrale</th><th>Art</th><th>Zeitraum</th><th class="r">Richtzeit</th><th class="r">Ist</th><th class="r">Rest</th><th>Belastung</th><th>Status</th></tr></thead><tbody>' +
      list.map(function (a) {
        const i = ist(a), r = Number(a.richtzeit) || 0;
        return '<tr class="klick" data-go="#/auftrag/' + a.id + '"><td><b>' + h(a.auftragsnummer || '(ohne Nr.)') + '</b>' + (a.beschreibung ? '<br><small class="beschr">' + h(a.beschreibung) + '</small>' : '') + '</td>' + (ohneKunde ? '' : '<td>' + h(kundeName(a.kundeId)) + '</td>') + '<td>' + zZelle(finde('anlagen', a.zentraleId)) + '</td><td>' + h(a.art) + '</td><td>' + de(a.beginn) + (a.ende ? ' – ' + de(a.ende) : '') + '</td><td class="r">' + zahl(r) + '</td><td class="r">' + zahl(i) + '</td><td class="r ' + (r - i < 0 ? 'rot' : '') + '">' + zahl(r - i) + '</td><td style="min-width:110px">' + belastungsBalken(a) + '</td><td>' + STATUS_TAG(a.status) + '</td></tr>';
      }).join('') + '</tbody>' + (function () {
        const RZ = list.reduce(function (t, a) { return t + (Number(a.richtzeit) || 0); }, 0), I = list.reduce(function (t, a) { return t + ist(a); }, 0);
        return '<tfoot><tr class="summe"><td><b>Gesamt</b> <small>(' + list.length + (list.length === 1 ? ' Auftrag' : ' Aufträge') + ')</small></td>' + (ohneKunde ? '' : '<td></td>') + '<td></td><td></td><td></td><td class="r"><b>' + zahl(RZ) + '</b></td><td class="r"><b>' + zahl(I) + '</b></td><td class="r ' + (RZ - I < 0 ? 'rot' : '') + '"><b>' + zahl(RZ - I) + '</b></td><td>' + (RZ ? '<div class="balken ' + belastungKlasse(Math.round(I / RZ * 100)) + '"><i style="width:' + Math.min(100, Math.round(I / RZ * 100)) + '%"></i></div><small>' + Math.round(I / RZ * 100) + ' %</small>' : '') + '</td><td></td></tr></tfoot>';
      })() + '</table>';
  }

  // ---------- 1.2.0: Aufträge je Prüfung ----------
  // Hauptaufträge = je Zentrale ein Inspektions-/Wartungsauftrag; alles andere, was einer Prüfung zugeordnet ist, sind „weitere Aufträge“.
  function istHauptauftrag(a) { return a.art === 'Inspektion' || a.art === 'Wartung'; }
  function pruefungVon(a) { const p = a.pruefungId && finde('pruefungen', a.pruefungId); return p && !p.geloescht ? p : null; }
  function pruefungTitel(p) { return p.art + ' ' + p.jahr + ' Q' + p.quartal; }
  function quartalNr(d) { const x = parseIso(d); return x.getFullYear() * 10 + Math.floor(x.getMonth() / 3) + 1; }
  function pruefungenVon(kid) { return alle('pruefungen').filter(function (p) { return p.kundeId === kid; }).sort(function (a, b) { return (b.jahr * 10 + b.quartal) - (a.jahr * 10 + a.quartal); }); }
  // laufende Prüfung: offene Prüfung im aktuellen Quartal, sonst die neueste offene (nicht in der Zukunft); abgeschlossene nie (1.2.1)
  function laufendePruefung(kid) {
    const pr = pruefungenVon(kid), q = quartalNr(heute());
    const nr = function (p) { return p.jahr * 10 + p.quartal; };
    return pr.find(function (p) { return nr(p) === q && p.status !== 'abgeschlossen'; }) || pr.find(function (p) { return nr(p) <= q && p.status !== 'abgeschlossen'; }) || null;
  }
  function auftraegeDerPruefung(p) {
    const zs = zentralenVon(p.kundeId);
    const zi = function (a) { const i = zs.findIndex(function (z) { return z.id === a.zentraleId; }); return i < 0 ? 99 : i; };
    const au = alle('auftraege').filter(function (a) { return a.pruefungId === p.id; });
    return {
      haupt: au.filter(istHauptauftrag).sort(function (x, y) { return zi(x) - zi(y); }),
      zusatz: au.filter(function (a) { return !istHauptauftrag(a); }).sort(function (x, y) { return (x.beginn || '').localeCompare(y.beginn || '') || String(x.auftragsnummer || '').localeCompare(String(y.auftragsnummer || '')); })
    };
  }
  // Auswahl „Gehört zu Prüfung“ (1.2.1): offene + laufendes/letztes Jahr, neueste oben; Rest hinter „Ältere Prüfungen …“
  function pruefungOpt(p) { return { v: p.id, t: pruefungTitel(p) + (p.status === 'abgeschlossen' ? ' (abgeschlossen)' : '') }; }
  function pruefungAuswahl(kid, wert, bind, attr) {
    const pr = pruefungenVon(kid), j = aktJahr();
    const kurz = pr.filter(function (p) { return p.status !== 'abgeschlossen' || p.jahr >= j - 1 || p.id === wert; });
    const opts = kurz.map(pruefungOpt); const rest = pr.length - kurz.length;
    if (rest) opts.push({ v: '__mehr', t: 'Ältere Prüfungen … (' + rest + ')' });
    return sel(bind, wert, opts, '– keine (Extra-Auftrag) –', 'data-prsel="' + kid + '" data-wert="' + h(wert || '') + '" ' + (attr || ''));
  }
  document.addEventListener('change', function (e) {
    const el = e.target; if (!el.matches || !el.matches('select[data-prsel]')) return;
    if (el.value !== '__mehr') { el.dataset.wert = el.value; return; }
    e.stopImmediatePropagation();
    el.innerHTML = '<option value="">– keine (Extra-Auftrag) –</option>' + pruefungenVon(el.dataset.prsel).map(function (p) { const o = pruefungOpt(p); return '<option value="' + h(o.v) + '">' + h(o.t) + '</option>'; }).join('');
    el.value = el.dataset.wert || ''; el.focus();
  }, true);
  function summenHtml(list) {
    const RZ = list.reduce(function (t, a) { return t + (Number(a.richtzeit) || 0); }, 0), I = list.reduce(function (t, a) { return t + ist(a); }, 0);
    return '<span class="ausumme">Richtzeit <b>' + zahl(RZ) + '</b> · Ist <b>' + zahl(I) + '</b> · Rest <b class="' + (RZ - I < 0 ? 'rot' : '') + '">' + zahl(RZ - I) + '</b> Std.' +
      (RZ ? ' <span class="balken mini ' + belastungKlasse(Math.round(I / RZ * 100)) + '"><i style="width:' + Math.min(100, Math.round(I / RZ * 100)) + '%"></i></span> ' + Math.round(I / RZ * 100) + ' %' : '') + '</span>';
  }
  // Altaufträge ohne Prüfung: Vorschlag je Prüfung, in deren Quartal die meisten Stunden des Auftrags liegen
  function zuordnungsVorschlaege(kid) {
    const pr = pruefungenVon(kid); const grp = {}; const liste = [];
    alle('auftraege').filter(function (a) { return a.kundeId === kid && !pruefungVon(a) && !a.zuordnungNein && a.zeiten.length; }).forEach(function (a) {
      const std = {}; a.zeiten.forEach(function (z) { if (!z.datum) return; const k = quartalNr(z.datum); std[k] = (std[k] || 0) + (Number(z.std) || 0) + 1e-6; });
      const k = Object.keys(std).sort(function (x, y) { return std[y] - std[x]; })[0]; if (!k) return;
      const p = pr.find(function (x) { return x.jahr * 10 + x.quartal === +k; }); if (!p) return;
      if (!grp[p.id]) { grp[p.id] = { p: p, auftraege: [] }; liste.push(grp[p.id]); }
      grp[p.id].auftraege.push(a);
    });
    return liste;
  }
  function vorschlagHtml(v) {
    const n = v.auftraege.length, p = v.p;
    const ids = v.auftraege.map(function (a) { return a.id; }).join(',');
    return '<div class="zuordnen"><span>' + (n === 1 ? '1 Auftrag hat' : n + ' Aufträge haben') + ' Zeiten in Q' + p.quartal + ' ' + p.jahr + ' (' + v.auftraege.map(function (a) { return h(a.auftragsnummer || '(ohne Nr.)'); }).join(', ') + '). ' +
      (n === 1 ? 'Ihn' : 'Sie') + ' der ' + h(p.art) + ' Q' + p.quartal + ' zuordnen?</span> <button class="btn klein primaer" data-a="zuordnenJa" data-p="' + p.id + '" data-ids="' + ids + '">Zuordnen</button> <button class="btn klein" data-a="zuordnenNein" data-ids="' + ids + '">So lassen</button></div>';
  }
  function auftragsBlock(schluessel, titel, zusatzKopf, list, offenStd, inhaltVorn) {
    const offen = ui.auOffen[schluessel] !== undefined ? ui.auOffen[schluessel] : offenStd;
    return '<details class="karte augruppe"' + (offen ? ' open' : '') + ' data-augrp="' + schluessel + '" data-std="' + (offenStd ? 1 : 0) + '"><summary><b>' + h(titel) + '</b> ' + zusatzKopf +
      ' <small>(' + list.length + (list.length === 1 ? ' Auftrag' : ' Aufträge') + ')</small> ' + (list.length ? summenHtml(list) : '') + '</summary>' + (inhaltVorn || '') + auftragsTabelle(list, true) + '</details>';
  }
  function kundenAuftraege(kid, au) {
    const lauf = laufendePruefung(kid);
    let html = '';
    pruefungenVon(kid).forEach(function (p) {
      const g = auftraegeDerPruefung(p); const list = g.haupt.concat(g.zusatz);
      if (!list.length && p !== lauf) return;
      html += auftragsBlock(kid + ':' + p.id, pruefungTitel(p), STATUS_TAG(p.status) + ' <a class="klein" href="#/pruefung/' + p.id + '">zur Prüfung</a>', list, p.status !== 'abgeschlossen', '');
    });
    const ohne = auftraegeSortieren(au.filter(function (a) { return !pruefungVon(a); }));
    if (ohne.length) {
      const vs = zuordnungsVorschlaege(kid);
      html += auftragsBlock(kid + ':ohne', 'Ohne Prüfung', '', ohne, vs.length > 0 || ohne.some(function (a) { return a.status !== 'abgeschlossen'; }), vs.map(vorschlagHtml).join(''));
    }
    return html || '<p class="leer">Keine Aufträge vorhanden.</p>';
  }

  function gruppenSchluessel(r) { if (r.gruppe !== '' && r.gruppe != null) return 'G' + r.gruppe; if (r.stgrp !== '' && r.stgrp != null) return 'S' + r.stgrp; if (r.relais !== '' && r.relais != null) return 'R' + r.modul + '-' + r.relais; return ''; }
  // Inspektion: Gruppe erledigt, wenn ein Melder abgehakt ist ODER alle Melder der Gruppe „n.m.“ sind (1.0.3)
  function gruppenStand(z, pj, q) {
    const g = {};
    z.melder.forEach(function (r) { const k = gruppenSchluessel(r); if (!k) return; const v = (pj.haken[r.id] || {})[q]; const x = g[k] = g[k] || { ok: false, alleNm: true }; if (v === true) x.ok = true; if (v !== 'nm') x.alleNm = false; });
    Object.keys(g).forEach(function (k) { g[k].nm = !g[k].ok && g[k].alleNm; g[k].erledigt = g[k].ok || g[k].nm; });
    return g;
  }
  function zentraleQuartalStand(z, jahr, q, art) {
    const pj = z.pruefjahre[jahr] || { haken: {} };
    if (art === 'Wartung') {
      const n = z.melder.filter(function (r) { return (pj.haken[r.id] || {})[q]; }).length;
      const nm = z.melder.filter(function (r) { return (pj.haken[r.id] || {})[q] === 'nm'; }).length;
      return { ist: n, soll: z.melder.length, einheit: 'Melder', nm: nm };
    }
    const gruppen = gruppenStand(z, pj, q); const ks = Object.keys(gruppen);
    return { ist: ks.filter(function (k) { return gruppen[k].erledigt; }).length, soll: ks.length, einheit: 'Gruppen', nm: ks.filter(function (k) { return gruppen[k].nm; }).length };
  }
  function pruefungStand(p) {
    let i = 0, s = 0;
    zentralenVon(p.kundeId).forEach(function (z) { const st = zentraleQuartalStand(z, String(p.jahr), p.quartal, p.art); i += st.ist; s += st.soll; });
    return { prozent: s ? Math.round(i / s * 100) : 0, text: i + ' / ' + s + (p.art === 'Wartung' ? ' Melder' : ' Gruppen') + ' geprüft' };
  }

  // Zentrale ansehen / bearbeiten
  VIEWS.zentrale = function (id, modusZ) {
    const z = finde('anlagen', id); if (!z || z.geloescht) return '<p>Zentrale nicht gefunden.</p>';
    const bearbeiten = modusZ === 'bearbeiten';
    const f = (ui.filter['m' + id] || '').toLowerCase();
    const zeilen = z.melder.filter(function (r) { return filterPasst(melderSuchfelder(r, true), f); });
    const jahre = Object.keys(z.pruefjahre).sort().reverse();
    const kopf = '<div class="kopfzeile"><a href="#/kunde/' + z.kundeId + '">← Kundenblatt</a></div>' +
      '<h2>' + h(z.name || zKuerzel(z)) + ' <small>' + h(z.tp) + ' · ' + h(zKuerzel(z)) + ' (' + h(zentralenArt(z)) + ')</small></h2>' +
      '<div class="tabs"><a class="tab ' + (bearbeiten ? '' : 'aktiv') + '" href="#/zentrale/' + id + '">Ansehen</a><a class="tab ' + (bearbeiten ? 'aktiv' : '') + '" href="#/zentrale/' + id + '/bearbeiten">Bearbeiten</a></div>' +
      hinweisAnzeige([{ rec: finde('kunden', z.kundeId), titel: 'Kunde', link: '#/kunde/' + z.kundeId }]) + hinweisFeld('anlage', z, 'Zentrale');
    const suche = '<input class="suche" placeholder="Suchen, z. B. LB14 &amp; LB16" title="Mehrere Begriffe mit &amp; , oder | trennen = alle Treffer zu einem der Begriffe. Leerzeichen = alle Wörter müssen vorkommen." data-filter="m' + id + '" value="' + h(ui.filter['m' + id] || '') + '">';
    if (!bearbeiten) {
      const gruppen = new Set(z.melder.map(gruppenSchluessel).filter(Boolean)).size;
      return kopf + '<div class="karte"><div class="infoliste">' +
        '<div><span>Technischer Platz</span><b>' + h(z.tp || '–') + '</b></div><div><span>Bezeichnung</span><b>' + h(z.name || '–') + '</b></div><div><span>Typ Zentrale</span><b>' + h(z.zentrale || '–') + '</b></div>' +
        '<div><span>Installationsort</span><b>' + h(z.installationsort || '–') + '</b></div><div><span>Objekt</span><b>' + h(z.objekt || '–') + '</b></div><div><span>Umfang</span><b>' + z.melder.length + ' Zeilen · ' + gruppen + ' Gruppen</b>' + (z.melder.length ? '<small class="hinweis umfang">' + h(umfangText(z)) + '</small>' : '') + '</div>' +
        (z.reportName ? '<div><span>Aufbau aus Report</span><b>' + h(z.reportName) + (z.reportDatum ? ' (' + de(z.reportDatum) + ')' : '') + '</b></div>' : '') +
        (z.notiz ? '<div><span>Notiz</span><b>' + h(z.notiz) + '</b></div>' : '') + '</div></div>' +
        (jahre.length ? '<div class="leiste"><span>Prüflisten:</span>' + jahre.map(function (j) { return '<a class="btn" href="#/pruefliste/' + id + '/' + j + '">' + j + '</a>'; }).join('') + '</div>' : '') +
        '<h3>Aufbau <small>(' + z.melder.length + ' Zeilen)</small></h3>' + (z.melder.length ? tauschHinweis(z.melder) : '') + '<div class="leiste">' + suche + '</div>' +
        '<div class="tabwrap"><table class="liste kompakt"><thead><tr><th>Relais</th><th>Stgrp</th><th>Gruppe</th><th>Melder</th><th>Typ</th><th>Einbau</th><th>Tausch bis</th><th>Ebene</th><th>Ort</th><th>Modul</th><th>Loop</th><th>Adresse</th><th>Bemerkung</th></tr></thead><tbody>' +
        zeilen.map(function (r) { return '<tr class="art-' + r.art + '"><td>' + h(r.relais) + '</td><td>' + h(r.stgrp) + '</td><td>' + h(r.gruppe) + '</td><td>' + h(r.melder) + '</td><td>' + h(r.typ) + '</td><td>' + h(r.einbau) + '</td>' + tauschZelle(r) + '<td>' + h(r.ebene) + '</td><td>' + h(r.ort) + '</td><td>' + h(r.modul) + '</td><td>' + h(r.loop) + '</td><td>' + h(r.adresse) + '</td><td>' + h(r.bemerkung) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' + (z.melder.length ? '' : '<p class="leer">Noch kein Aufbau. Unter „Bearbeiten“ einen Projektreport übernehmen oder Zeilen von Hand anlegen.</p>');
    }
    const B = 'anlage:' + id + ':';
    const gw = (z.gwListe || []).map(function (g) { return { gruppe: g.gruppe, modul: g.modul, linie: g.linie, text: g.text, anzahl: z.gwAnzahl[g.gruppe] != null ? z.gwAnzahl[g.gruppe] : 1 }; });
    const MZ = function (r, k, w) { return '<td><input data-m="' + id + ':' + r.id + ':' + k + '" value="' + h(r[k]) + '"' + (w ? ' style="width:' + w + '"' : '') + '></td>'; };
    return kopf + '<div class="karte"><div class="raster">' +
      feld('Technischer Platz', '<input data-tp="' + id + '" value="' + h(z.tp) + '" placeholder="6-012345-678-90">') +
      rollenFelder(rolleArt(z), rolleNr(z), z.kuerzel, B) + feld('Bezeichnung', inp(B + 'name', z.name, 'text', 'placeholder="z. B. Gaslöschung, Halle 3"')) + feld('Typ Zentrale', sel(B + 'zentrale', z.zentrale, ZENTRALEN, '– wählen –')) +
      feld('Objekt', inp(B + 'objekt', z.objekt)) + feld('Installationsort', inp(B + 'installationsort', z.installationsort), 'breit') + feld('Notiz', inp(B + 'notiz', z.notiz), 'breit') +
      '</div></div>' +
      '<h3>Aufbau <small>(' + z.melder.length + ' Zeilen)</small></h3>' +
      '<div class="leiste"><label class="btn primaer">Aufbau aus Projektreport (PDF) übernehmen …<input type="file" accept=".pdf" hidden data-import="' + id + '"></label>' +
      '<button class="btn" data-a="zeileNeu" data-id="' + id + '">+ Zeile</button>' + suche + '</div>' +
      (z.melder.length ? tauschHinweis(z.melder) : '') +
      (zeilen.length ? '<div class="leiste klein bulk">Für ' + (f ? 'alle ' + zeilen.length + ' gefundenen' : 'alle ' + zeilen.length) + ' Zeilen setzen: <b>Einbau</b> <input id="bulkEinbau" placeholder="MM/JJJJ" style="width:80px"> Ebene <input id="bulkEbene" style="width:80px"> <button class="btn" data-a="bulkSetzen" data-id="' + id + '">Übernehmen</button> <span class="hinweis">Tipp: erst oben suchen (z. B. eine Gruppe), dann nur diese setzen.</span></div>' : '') +
      (gw.length ? '<details class="karte"' + (ui.gwOffen ? ' open' : '') + ' data-gw><summary><b>Grenzwertgruppen</b> – Anzahl Melder je Gruppe (' + gw.length + ' Gruppen, nicht im Report enthalten)</summary><table class="liste kompakt"><thead><tr><th>Gruppe</th><th>Modul / Linie</th><th>Bezeichnung</th><th>Anzahl Melder</th></tr></thead><tbody>' +
        gw.map(function (g) { return '<tr><td>' + h(g.gruppe) + '</td><td>' + h(g.modul) + ' / ' + h(g.linie) + '</td><td>' + h(g.text) + '</td><td><input type="number" min="0" max="99" style="width:60px" data-gw="' + id + ':' + g.gruppe + '" value="' + g.anzahl + '"></td></tr>'; }).join('') + '</tbody></table></details>' : '') +
      '<div class="tabwrap"><table class="liste eingabe"><thead><tr><th>Relais</th><th>Stgrp</th><th>Gruppe</th><th>Melder</th><th>Typ</th><th>Einbau (MM/JJJJ)</th><th>Tausch bis</th><th>Ebene</th><th>Ort</th><th>Modul</th><th>Loop</th><th>Adresse</th><th>Bemerkung (dauerhaft)</th><th></th></tr></thead><tbody>' +
      zeilen.map(function (r) {
        return '<tr class="art-' + r.art + '">' + MZ(r, 'relais', '44px') + MZ(r, 'stgrp', '56px') + MZ(r, 'gruppe', '56px') + MZ(r, 'melder', '40px') + MZ(r, 'typ', '100px') + MZ(r, 'einbau', '70px') + tauschZelle(r) + MZ(r, 'ebene', '56px') + MZ(r, 'ort', '260px') + MZ(r, 'modul', '40px') + MZ(r, 'loop', '36px') + MZ(r, 'adresse', '44px') + MZ(r, 'bemerkung', '200px') +
          '<td><button class="x" title="Zeile löschen" data-a="zeileWeg" data-id="' + id + '" data-r="' + r.id + '">×</button></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="hinweis">Zeilenfarben: weiß = Loop-Melder, gelb = Grenzwertlinie, blau = Steuergruppe/Aktor, grün = Relais. Einbau als MM/JJJJ eintragen.</p>' +
      '<div class="gefahr"><button class="btn rot" data-a="zentraleLoeschen" data-id="' + id + '">Zentrale löschen</button></div>';
  };

  function exportPfadBeispiel(p) {
    const k = finde('kunden', p.kundeId) || {}; const z = zentralenVon(p.kundeId).filter(function (x) { return x.melder.length; })[0];
    return [ordnerName(k.ort, 'Ohne Ort'), ordnerName(k.name, 'Ohne Kundenname'), z ? ordnerName(z.tp, 'Ohne TP') : 'TP', '01_Melderprüfliste', (z ? prueflistenName(z, p.jahr) : 'HZ1_Melderprüfliste_' + p.jahr) + '.xlsx'].join('\\');
  }
  // Prüfung (Inspektion/Wartung eines Quartals)
  // 1.2.2: beide Tabellen der Prüfung mit gleichen Spalten (exakt untereinander); Auftrag = Beschreibung fett, darunter Nummer + Stunden
  const PR_COLS = '<colgroup><col style="width:30%"><col style="width:34%"><col style="width:20%"><col style="width:16%"></colgroup>';
  function prZentrale(z) { return z ? '<b>' + h(z.name || zKuerzel(z)) + (z.name ? ' · ' + h(zKuerzel(z)) : '') + '</b><br><small>' + h(z.tp) + '</small>' : '<small>ohne Zentrale</small>'; }
  function prAuftrag(a) {
    const nr = h(a.auftragsnummer || '(ohne Nr.)'), std = zahl(ist(a)) + ' / ' + zahl(a.richtzeit) + ' Std.';
    return a.beschreibung ? '<a href="#/auftrag/' + a.id + '"><b>' + h(a.beschreibung) + '</b></a><br><small>' + nr + ' · ' + std + '</small>'
      : '<a href="#/auftrag/' + a.id + '"><b>' + nr + '</b></a><br><small>' + std + '</small>';
  }
  VIEWS.pruefung = function (id) {
    const p = finde('pruefungen', id); if (!p || p.geloescht) return '<p>Prüfung nicht gefunden.</p>';
    const zs = zentralenVon(p.kundeId);
    const ag = auftraegeDerPruefung(p); const au = ag.haupt;
    const B = 'pruefung:' + id + ':';
    const pTeam = p.mitarbeiter = p.mitarbeiter || [];
    const team = pTeam.map(function (m) { return finde('mitarbeiter', m); }).filter(Boolean);
    return '<div class="kopfzeile"><a href="#/kunde/' + p.kundeId + '">← Kundenblatt</a></div>' +
      '<h2>' + h(p.art) + ' ' + p.quartal + '. Quartal ' + p.jahr + ' <small>' + h(kundeName(p.kundeId)) + '</small></h2>' +
      '<p class="hinweis">' + (p.art === 'Wartung' ? 'Wartung: alle Melder prüfen.' : 'Inspektion: je Meldegruppe einen Melder prüfen (Melder selbst auswählen).') + '</p>' +
      hinweisAnzeige([{ rec: finde('kunden', p.kundeId), titel: 'Kunde', link: '#/kunde/' + p.kundeId }].concat(zs.map(function (z) { return { rec: z, titel: zKurztitel(z), link: '#/zentrale/' + z.id }; }))) +
      '<div class="karte"><div class="raster">' + feld('Art', sel(B + 'art', p.art, ['Inspektion', 'Wartung'])) + feld('Status', sel(B + 'status', p.status, ['offen', 'abgeschlossen'])) +
      feld('Beginn', inp(B + 'beginn', p.beginn, 'date')) + feld('Ende', inp(B + 'ende', p.ende, 'date')) + feld('Notiz', inp(B + 'notiz', p.notiz), 'breit') + '</div></div>' +
      '<h3>Team dieser ' + h(p.art) + '</h3><div class="leiste">' + team.map(function (m) { return '<span class="chip">' + h(m.name) + ' <button class="x" data-a="maVonPruefung" data-id="' + id + '" data-m="' + m.id + '" title="entfernen">×</button></span>'; }).join('') +
      sel('', '', aktiveMA().filter(function (m) { return pTeam.indexOf(m.id) < 0; }).map(function (m) { return { v: m.id, t: m.name }; }), '+ Mitarbeiter hinzufügen', 'data-prma="' + id + '"') +
      (team.length ? '' : '<span class="hinweis">Wähle aus, wer bei dieser ' + h(p.art) + ' dabei ist. Neue Aufträge übernehmen das Team.</span>') + '</div>' +
      '<div class="leiste"><a class="btn primaer" href="#/stunden/' + id + '">Stundenblatt öffnen (Zeiten wie Stundenvorlage)</a><button class="btn" data-a="exportStundenPruefung" data-id="' + id + '">Stundenberechnung (Excel)</button></div>' +
      '<h3>Zentralen & Prüflisten</h3>' +
      (zs.length ? '<table class="liste prtab">' + PR_COLS + '<thead><tr><th>Zentrale</th><th>Auftrag</th><th>Prüfstand</th><th></th></tr></thead><tbody>' + zs.map(function (z) {
        const st = zentraleQuartalStand(z, String(p.jahr), p.quartal, p.art);
        const a = au.find(function (x) { return x.zentraleId === z.id; });
        const pz = st.soll ? Math.round(st.ist / st.soll * 100) : 0;
        return '<tr><td>' + prZentrale(z) + '</td>' +
          '<td>' + (a ? prAuftrag(a) : '<button class="btn klein" data-a="auftragFuerZentrale" data-id="' + id + '" data-z="' + z.id + '">+ Auftrag anlegen</button>') + '</td>' +
          '<td style="min-width:180px"><div class="balken breit"><i style="width:' + pz + '%"></i></div><small>' + st.ist + ' / ' + st.soll + ' ' + st.einheit + '</small></td>' +
          '<td class="r"><button class="btn primaer" data-a="prueflisteOeffnen" data-id="' + id + '" data-z="' + z.id + '">Prüfliste bearbeiten</button></td></tr>';
      }).join('') + '</tbody></table>' : '<p class="leer">Dieser Kunde hat noch keine Zentrale. <a href="#/kunde/' + p.kundeId + '">Zentrale hinzufügen</a></p>') +
      '<h3>Weitere Aufträge <small>(Reparatur, Erweiterung, Sonstiges)</small></h3>' +
      (ag.zusatz.length ? '<table class="liste prtab">' + PR_COLS + '<thead><tr><th>Zentrale</th><th>Auftrag</th><th>Art</th><th class="r">Status</th></tr></thead><tbody>' + ag.zusatz.map(function (a) {
        return '<tr><td>' + prZentrale(finde('anlagen', a.zentraleId)) + '</td><td>' + prAuftrag(a) + '</td><td>' + h(a.art) + '</td><td class="r">' + STATUS_TAG(a.status) + '</td></tr>';
      }).join('') + '</tbody></table>' : '<p class="leer">Keine weiteren Aufträge zu dieser ' + h(p.art) + '.</p>') +
      '<div class="leiste"><button class="btn" data-a="auftragNeu" data-kunde="' + p.kundeId + '" data-pruefung="' + id + '" data-art="Reparatur">+ Reparaturauftrag</button><button class="btn" data-a="auftragNeu" data-kunde="' + p.kundeId + '" data-pruefung="' + id + '" data-art="Erweiterung">+ Erweiterungsauftrag</button><button class="btn dezent" data-a="auftragNeu" data-kunde="' + p.kundeId + '" data-pruefung="' + id + '" data-art="Sonstiges">+ Sonstiger Auftrag</button></div>' +
      '<div class="karte prsumme"><b>Gesamt dieser ' + h(p.art) + '</b> <small>(' + (ag.haupt.length + ag.zusatz.length) + (ag.haupt.length + ag.zusatz.length === 1 ? ' Auftrag' : ' Aufträge') + ')</small> ' + summenHtml(ag.haupt.concat(ag.zusatz)) + '</div>' +
      pruefungPlanung(p, team) +
      '<h3>Prüflisten exportieren</h3><div class="karte"><p>Speichert die Melderprüfliste jeder Zentrale als <b>Excel</b> (Original-Vorlage) und <b>PDF</b> in einer festen Ordnerstruktur je Kunde und Zentrale, z. B.:</p>' +
      '<p class="pfadbsp"><code>' + h(exportPfadBeispiel(p)) + '</code></p>' +
      '<p class="hinweis">Als Ziel den obersten Ordner wählen (z. B. den USB-Stick) – die Unterordner Ort, Kunde und Technischer Platz legt MX Check selbst an. Ort und Kunde kommen aus dem Kundenblatt. Zentralen ohne Melder werden übersprungen. Die Stundenberechnung gibt es über den eigenen Knopf oben.</p>' +
      '<div class="leiste">' + (window.showDirectoryPicker ? '<button class="btn primaer" data-a="exportOrdner" data-id="' + id + '">In Ordner speichern … (z. B. USB-Stick)</button>' : '') + '<button class="btn" data-a="exportZip" data-id="' + id + '">Als ZIP herunterladen</button></div></div>' +
      '<div class="gefahr"><button class="btn rot" data-a="pruefungLoeschen" data-id="' + id + '">Prüfung löschen</button> <small class="hinweis">Die Haken in den Prüflisten bleiben erhalten.</small></div>';
  };

  // Prüfliste einer Zentrale für ein Jahr
  function pruefjahr(z, jahr) {
    const pj = z.pruefjahre[jahr] = z.pruefjahre[jahr] || {};
    pj.quartale = pj.quartale || {}; pj.haken = pj.haken || {}; pj.bem = pj.bem || {}; return pj;
  }
  VIEWS.pruefliste = function (id, jahr, pruefungId) {
    const z = finde('anlagen', id); if (!z || z.geloescht) return '<p>Zentrale nicht gefunden.</p>';
    const pr = pruefungId && finde('pruefungen', pruefungId);
    const pj = pruefjahr(z, jahr);
    const aq = pr ? pr.quartal : (ui.quartal[id] || aktQuartal()); // nur dieses Quartal ist bearbeitbar
    const art = pr ? pr.art : '';
    const f = (ui.filter['p' + id] || '').toLowerCase();
    const nurOffen = ui.filter['po' + id];
    const gs = gruppenStand(z, pj, aq); const gruppeOk = {}; Object.keys(gs).forEach(function (k) { if (gs[k].erledigt) gruppeOk[k] = true; });
    const zeilen = z.melder.filter(function (r) {
      if (!filterPasst(melderSuchfelder(r), f)) return false;
      if (nurOffen) { if (art === 'Inspektion') return !gruppeOk[gruppenSchluessel(r)]; return !(pj.haken[r.id] || {})[aq]; }
      return true;
    });
    const QF = [['jahr', 'Jahr'], ['quartal', 'Quartal'], ['zeitraum', 'Zeitraum'], ['arbeitsauftrag', 'Arbeitsauftrag'], ['geprueft', 'Geprüft durch']];
    const st = zentraleQuartalStand(z, jahr, aq, art === 'Inspektion' ? 'Inspektion' : 'Wartung');
    const back = pr ? '#/pruefung/' + pr.id : '#/zentrale/' + id;
    let letzteGruppe = null;
    return '<div class="kopfzeile"><a href="' + back + '">← ' + (pr ? h(pr.art) + ' Q' + pr.quartal + '/' + pr.jahr : 'Zentrale') + '</a></div>' +
      '<h2>Melderprüfliste ' + h(jahr) + ' <small>' + h(z.name) + ' · ' + h(z.tp) + (art ? ' · ' + h(art) + ' ' + aq + '. Quartal' : '') + '</small></h2>' +
      hinweisAnzeige([{ rec: finde('kunden', z.kundeId), titel: 'Kunde', link: '#/kunde/' + z.kundeId }, { rec: z, titel: zKurztitel(z), link: '#/zentrale/' + z.id }]) +
      '<div class="karte"><table class="qkopf"><thead><tr><th></th>' + ['I.', 'II.', 'III.', 'IV.'].map(function (t, i) { return '<th class="' + (aq === i + 1 ? 'akt' : '') + '">' + t + '</th>'; }).join('') + '</tr></thead><tbody>' +
      QF.map(function (q) { return '<tr><th>' + q[1] + '</th>' + [1, 2, 3, 4].map(function (n) { const d = pj.quartale[n] || {}; return '<td class="' + (aq === n ? 'akt' : 'nurlesen') + '"><input data-q="' + id + ':' + jahr + ':' + n + ':' + q[0] + '" value="' + h(d[q[0]]) + '"' + (aq === n ? '' : ' readonly tabindex="-1" title="Nur das ' + aq + '. Quartal ist bearbeitbar"') + '></td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>' +
      '<div class="fortschritt"><b>' + aq + '. Quartal:</b> ' + st.ist + ' / ' + st.soll + ' ' + st.einheit + ' erledigt' + (st.nm ? ' (davon ' + st.nm + ' nicht prüfbar)' : '') + '<div class="balken breit"><i style="width:' + (st.soll ? Math.round(st.ist / st.soll * 100) : 0) + '%"></i></div></div>' +
      '<div class="leiste">' + (pr ? '<span>Bearbeitbar: <b>' + aq + 'Q</b> (' + h(pr.art) + ' ' + aq + '. Quartal); andere Quartale nur ansehen.</span>' : '<span>Quartal:</span>' + [1, 2, 3, 4].map(function (n) { return '<button class="btn ' + (aq === n ? 'primaer' : '') + '" data-a="quartal" data-id="' + id + '" data-q="' + n + '">' + n + 'Q</button>'; }).join('')) +
      '<input class="suche" placeholder="Suchen, z. B. LB14 &amp; LB16" title="Mehrere Begriffe mit &amp; , oder | trennen = alle Treffer zu einem der Begriffe. Leerzeichen = alle Wörter müssen vorkommen." data-filter="p' + id + '" value="' + h(ui.filter['p' + id] || '') + '">' +
      '<label class="chk"><input type="checkbox" data-filterchk="po' + id + '"' + (nurOffen ? ' checked' : '') + '> ' + (art === 'Inspektion' ? 'nur Gruppen ohne geprüften Melder' : 'nur offene') + '</label>' +
      (art !== 'Inspektion' ? '<button class="btn" data-a="alleHaken" data-id="' + id + '" data-j="' + jahr + '" data-q="' + aq + '" data-v="1">Alle ' + zeilen.length + ' angezeigten in ' + aq + 'Q abhaken</button>' : '') +
      '<button class="btn dezent" data-a="alleHaken" data-id="' + id + '" data-j="' + jahr + '" data-q="' + aq + '" data-v="0">Haken in ' + aq + 'Q zurücksetzen …</button></div>' +
      '<div class="leiste"><button class="btn primaer" data-a="exportPLxlsx" data-id="' + id + '" data-j="' + jahr + '">Excel (Original-Vorlage)</button><button class="btn primaer" data-a="exportPLpdf" data-id="' + id + '" data-j="' + jahr + '">PDF</button></div>' +
      '<div class="tabwrap"><table class="liste pruef"><thead><tr><th>Relais</th><th>Stgrp</th><th>Gruppe</th><th>Melder</th><th>Typ</th><th>Einbau</th><th>Tausch bis</th><th>Ebene</th><th>Ort</th>' + [1, 2, 3, 4].map(function (n) { return '<th class="q ' + (aq === n ? 'akt' : '') + '">' + n + 'Q</th>'; }).join('') + '<th>Modul</th><th>Loop</th><th>Adr.</th><th>Bemerkung ' + h(jahr) + '</th></tr></thead><tbody>' +
      zeilen.map(function (r) {
        const hk = pj.haken[r.id] || {}; const g = gruppenSchluessel(r);
        const neueGruppe = g !== letzteGruppe; letzteGruppe = g;
        const gOk = art === 'Inspektion' && gruppeOk[g];
        return '<tr class="art-' + r.art + (hk[aq] ? ' erledigt' : '') + (neueGruppe ? ' gstart' : '') + (gOk && !hk[aq] ? ' gruppeok' : '') + '"><td>' + h(r.relais) + '</td><td>' + h(r.stgrp) + '</td><td>' + h(r.gruppe) + '</td><td>' + h(r.melder) + '</td><td>' + h(r.typ) + '</td><td>' + h(r.einbau) + '</td>' + tauschZelle(r) + '<td>' + h(r.ebene) + '</td><td class="ort">' + h(r.ort) + '</td>' +
          [1, 2, 3, 4].map(function (n) {
            const nm = hk[n] === 'nm'; const grund = (pj.nmGrund || {})[r.id + '_' + n] || '';
            if (aq !== n) return '<td class="q nurlesen"><span class="haken fix' + (hk[n] === true ? ' an' : '') + (nm ? ' nm' : '') + '"' + (nm && grund ? ' title="Prüfen nicht möglich: ' + h(grund) + '"' : '') + '>' + (hk[n] === true ? 'x' : nm ? 'n.m.' : '') + '</span></td>';
            return '<td class="q ' + (aq === n ? 'akt' : '') + '"><button class="haken' + (hk[n] === true ? ' an' : '') + (nm ? ' nm' : '') + '" data-a="haken" data-id="' + id + '" data-j="' + jahr + '" data-r="' + r.id + '" data-q="' + n + '"' + (nm ? ' title="Prüfen nicht möglich' + (grund ? ': ' + h(grund) : '') + ' – Klick entfernt"' : '') + '>' + (hk[n] === true ? 'x' : nm ? 'n.m.' : '') + '</button>' +
              (aq === n && !hk[n] ? '<button class="nmknopf" data-a="nichtMoeglich" data-id="' + id + '" data-j="' + jahr + '" data-r="' + r.id + '" data-q="' + n + '" title="Prüfen nicht möglich">n.m.</button>' : '') + '</td>'; }).join('') +
          '<td>' + h(r.modul) + '</td><td>' + h(r.loop) + '</td><td>' + h(r.adresse) + '</td><td><input data-bem="' + id + ':' + jahr + ':' + r.id + '" value="' + h(pj.bem[r.id] != null ? pj.bem[r.id] : '') + '" placeholder="' + h(r.bemerkung || '') + '"></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="hinweis">' + (art === 'Inspektion' ? 'Grau hinterlegt = in dieser Gruppe ist schon ein Melder geprüft. Stehen alle Melder einer Gruppe auf „n.m.“, zählt die Gruppe als erledigt. ' : '') + '„n.m.“ neben dem Kästchen = Prüfen nicht möglich (mit Begründung); steht im Export als „n.m.“, die Begründung in der Bemerkung.</p>';
  };

  // Auftrag mit Zeiterfassung
  VIEWS.auftrag = function (id) {
    const a = finde('auftraege', id); if (!a || a.geloescht) return '<p>Auftrag nicht gefunden.</p>';
    const B = 'auftrag:' + id + ':';
    const zs = zentralenVon(a.kundeId);
    const pr = alle('pruefungen').filter(function (p) { return p.kundeId === a.kundeId; }).sort(function (x, y) { return (y.jahr * 10 + y.quartal) - (x.jahr * 10 + x.quartal); });
    const i = ist(a), r = Number(a.richtzeit) || 0;
    const tag = ui.tag[id] || (ui.tag[id] = vorschlagTag(a));
    const mas = a.mitarbeiter.map(function (m) { return finde('mitarbeiter', m); }).filter(Boolean);
    const tage = Array.from(new Set(a.zeiten.map(function (z) { return z.datum; }))).sort();
    const prf = a.pruefungId && finde('pruefungen', a.pruefungId);
    const tagHatZeiten = a.zeiten.some(function (z) { return z.datum === tag; });
    return '<div class="kopfzeile"><a href="#/kunde/' + a.kundeId + '">← Kundenblatt</a>' + (prf ? ' · <a href="#/pruefung/' + prf.id + '">' + h(prf.art) + ' Q' + prf.quartal + '/' + prf.jahr + '</a>' : '') + '</div>' +
      '<h2>Auftrag ' + h(a.auftragsnummer || '(ohne Nummer)') + ' <small>' + h(a.art) + ' · ' + h(zName(finde('anlagen', a.zentraleId))) + '</small></h2>' + (a.beschreibung ? '<p class="beschrKopf">' + h(a.beschreibung) + '</p>' : '') +
      '<div class="kennzahlen"><div><b>' + zahl(r) + '</b>Richtzeit (Std.)</div><div><b>' + zahl(i) + '</b>verbraucht</div><div class="' + (r - i < 0 ? 'rot' : '') + '"><b>' + zahl(r - i) + '</b>noch übrig</div><div style="min-width:220px"><b>' + (r ? Math.round(i / r * 100) + ' %' : '–') + '</b>Belastung' + belastungsBalken(a) + '</div></div>' +
      '<div class="karte"><div class="raster">' +
      feld('Auftragsnummer', inp(B + 'auftragsnummer', a.auftragsnummer, 'text', 'placeholder="z. B. 991234567"')) + feld('Beschreibung (was steckt hinter der Nummer?)', '<textarea rows="2" data-b="' + B + 'beschreibung" placeholder="z. B. Wartung BMA Halle 3, Austausch Melder Gruppe 12 …">' + h(a.beschreibung || '') + '</textarea>', 'breit') + feld('Art', sel(B + 'art', a.art, AUFTRAGSARTEN)) +
      feld('Zentrale', sel(B + 'zentraleId', a.zentraleId, zs.map(function (z) { return { v: z.id, t: zAuswahlName(z) }; }), '– ohne Zentrale –')) +
      feld('Gehört zu Prüfung', pruefungAuswahl(a.kundeId, a.pruefungId, B + 'pruefungId')) +
      feld('Richtzeit (Std.)', inp(B + 'richtzeit', a.richtzeit, 'number', 'step="0.5" min="0"')) + feld('Status', sel(B + 'status', a.status, STATUS)) +
      feld('Beginn', inp(B + 'beginn', a.beginn, 'date')) + feld('Ende', inp(B + 'ende', a.ende, 'date')) + feld('Notiz', inp(B + 'notiz', a.notiz), 'breit') +
      '</div></div>' +

      '<h3>Mitarbeiter auf dem Auftrag</h3><div class="leiste">' + mas.map(function (m) { return '<span class="chip">' + h(m.name) + ' <button class="x" data-a="maVomAuftrag" data-id="' + id + '" data-m="' + m.id + '" title="entfernen">×</button></span>'; }).join('') +
      maAuswahl(a, prf) + (prf && (prf.mitarbeiter || []).some(function (m) { return a.mitarbeiter.indexOf(m) < 0; }) ? '<button class="btn klein" data-a="teamUebernehmen" data-id="' + id + '">Team der ' + h(prf.art) + ' übernehmen</button>' : '') + '</div>' +

      '<div class="leiste"><a class="btn primaer" href="#/stunden/' + (prf ? prf.id : id) + '">Zeiten im Stundenblatt erfassen</a>' + (prf ? '<span class="hinweis">Das Stundenblatt der ' + h(prf.art) + ' zeigt alle Zentralen und Zusatzaufträge zusammen.</span>' : '') + '</div>' +

      (tage.length ? '<h3>Übersicht der erfassten Zeiten</h3><div class="tabwrap zeitwrap"><table class="liste stundengitter"><thead><tr><th>Mitarbeiter</th><th class="r">Gesamt</th>' + tage.map(function (d) { return '<th class="r">' + WT[parseIso(d).getDay()] + '<br>' + de(d).slice(0, 6) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        alle('mitarbeiter').filter(function (m) { return a.zeiten.some(function (z) { return z.mitarbeiterId === m.id; }); }).map(function (m) {
          const zm = a.zeiten.filter(function (z) { return z.mitarbeiterId === m.id; });
          return '<tr><td><b>' + h(m.name) + '</b></td><td class="r"><b>' + zahl(zm.reduce(function (s, z) { return s + z.std; }, 0)) + '</b></td>' + tage.map(function (d) {
            const e = zm.find(function (z) { return z.datum === d; });
            return '<td class="r" title="' + (e ? h(e.von + '–' + e.bis + ', Pause ' + e.pauseMin + ' min') : '') + '">' + (e ? zahl(e.std) : '') + '</td>';
          }).join('') + '</tr>';
        }).join('') +
        '<tr class="summe"><td>Summe Tag</td><td class="r">' + zahl(i) + '</td>' + tage.map(function (d) { return '<td class="r">' + zahl(a.zeiten.filter(function (z) { return z.datum === d; }).reduce(function (s, z) { return s + z.std; }, 0)) + '</td>'; }).join('') + '</tr>' +
        '</tbody></table></div>' : '') +

      '<div class="leiste"><button class="btn" data-a="exportStunden" data-id="' + id + '">Stundenberechnung (Excel)</button><button class="btn" data-a="inPlanung" data-id="' + id + '">Mitarbeiter in Planung eintragen (Beginn–Ende)</button>' + (a.status !== 'abgeschlossen' ? '<button class="btn" data-a="abschliessen" data-id="' + id + '">Auftrag abschließen</button>' : '') + '</div>' +
      '<div class="gefahr"><button class="btn rot" data-a="auftragLoeschen" data-id="' + id + '">Auftrag löschen</button></div>';
  };
  function maAuswahl(a, prf) {
    const frei = aktiveMA().filter(function (m) { return a.mitarbeiter.indexOf(m.id) < 0; });
    const t = prf ? (prf.mitarbeiter || []) : [];
    const opt = function (m) { return '<option value="' + m.id + '">' + h(m.name) + '</option>'; };
    const imTeam = frei.filter(function (m) { return t.indexOf(m.id) >= 0; }), rest = frei.filter(function (m) { return t.indexOf(m.id) < 0; });
    return '<select data-mazu="' + a.id + '"><option value="">+ Mitarbeiter hinzufügen</option>' + (imTeam.length ? '<optgroup label="Team der ' + h(prf.art) + '">' + imTeam.map(opt).join('') + '</optgroup><optgroup label="Weitere">' + rest.map(opt).join('') + '</optgroup>' : rest.map(opt).join('')) + '</select>';
  }

  // ---------- Stundenblatt (wie Stundenvorlage) ----------
  function kurzZentrale(z) { return zKuerzel(z); }
  function stundenZeilen(p) {
    // 1.2.0: nur die Aufträge, die dieser Prüfung zugeordnet sind (Aufträge ohne Prüfung haben ihr eigenes Stundenblatt)
    return auftraegeDerPruefung(p);
  }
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
    const rows = p ? stundenZeilen(p) : { haupt: [au], zusatz: [] }; const alleA = rows.haupt.concat(rows.zusatz);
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
      const s = alleA.reduce(function (t, a) { return t + a.zeiten.filter(function (z) { return z.mitarbeiterId === m.id; }).reduce(function (x, z) { return x + z.std; }, 0); }, 0);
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
      const sum = a.zeiten.filter(function (x) { return x.mitarbeiterId === ma.id; }).reduce(function (s, x) { return s + x.std; }, 0);
      return '<tr data-auf="' + a.id + '"><td class="fix f1"><b>' + h(label) + '</b></td><td class="fix f2"><a href="#/auftrag/' + a.id + '">' + h(a.auftragsnummer || '(ohne Nr.)') + '</a><br><small>' + h(a.beschreibung || (z ? z.name || '' : a.art)) + '</small></td><td class="fix f3 r"><b class="zsum">' + zahl(sum) + '</b><br><small class="agsum" title="Auftrag gesamt: alle Mitarbeiter">alle: ' + zahl(ist(a)) + '</small></td>' +
        tage.map(function (t) {
          const e = a.zeiten.find(function (x) { return x.datum === t && x.mitarbeiterId === ma.id; });
          return '<td class="t0"><input class="sv" data-d="' + t + '" data-f="von" value="' + h(e ? e.von : '') + '"></td><td><input class="sv" data-d="' + t + '" data-f="bis" value="' + h(e ? e.bis : '') + '"></td>' +
            '<td><select class="sv" data-d="' + t + '" data-f="pause">' + ['', 0, 15, 30, 45, 60, 75, 90].map(function (v) { return '<option value="' + v + '"' + ((e ? String(e.pauseMin) : '') === String(v) ? ' selected' : '') + '>' + (v === '' ? '' : v) + '</option>'; }).join('') + '</select></td>' +
            '<td class="std" data-std="' + t + '">' + (e ? zahl(e.std) : '') + '</td>';
        }).join('') + '</tr>';
    };
    html += rows.haupt.map(function (a) { return zeile(a, kurzZentrale(finde('anlagen', a.zentraleId)) || a.art); }).join('');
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
      const s = a ? a.zeiten.filter(function (z) { return z.mitarbeiterId === tb.dataset.ma; }).reduce(function (x, z) { return x + (z.std || 0); }, 0) : 0;
      $('.zsum', tr).textContent = zahl(s); g += s;
      const ag = $('.agsum', tr); if (ag && a) { ag.textContent = 'alle: ' + zahl(ist(a)); ga += ist(a); } });
    const gea = $('#stdGesamtAlle'); if (gea) gea.textContent = 'alle: ' + zahl(ga);
    $$('td[data-tsum]', tb).forEach(function (td) { const v = ts[td.dataset.tsum] || 0; td.textContent = v ? zahl(v) : ''; });
    const ge = $('#stdGesamt'); if (ge) ge.textContent = zahl(g);
    const tab = $('.mareiter .aktivbtn small'); if (tab) { const maId = tb.dataset.ma; const all = alle('auftraege').filter(function (x) { return $('tr[data-auf="' + x.id + '"]', tb); }); tab.textContent = zahl(all.reduce(function (t, x) { return t + x.zeiten.filter(function (z) { return z.mitarbeiterId === maId; }).reduce(function (y, z) { return y + z.std; }, 0); }, 0)) + ' h'; }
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
  function naechsterArbeitstag(d) { const x = parseIso(d); do { x.setDate(x.getDate() + 1); } while (x.getDay() === 0 || x.getDay() === 6); return iso(x); }
  function vorschlagTag(a) {
    const t = heute();
    if (a.beginn && (t < a.beginn || (a.ende && t > a.ende))) {
      const d = Array.from(new Set(a.zeiten.map(function (z) { return z.datum; }))).sort();
      return d.length ? naechsterArbeitstag(d[d.length - 1]) : a.beginn;
    }
    return t;
  }

  // Planung
  function planungsRaster(mo, wochen, kompakt, maListe) {
    const tage = []; for (let w = 0; w < wochen; w++) for (let i = 0; i < 5; i++) { const d = new Date(mo); d.setDate(d.getDate() + w * 7 + i); tage.push(iso(d)); }
    const pl = alle('planung');
    let html = '<div class="tabwrap"><table class="planung' + (kompakt ? ' kompakt' : '') + '"><thead><tr><th></th>';
    tage.forEach(function (d, i) { const dt = parseIso(d); html += '<th class="' + (i % 5 === 0 ? 'wstart' : '') + (d === heute() ? ' heute' : '') + '">' + (i % 5 === 0 ? '<small>KW ' + kw(dt) + '</small><br>' : '') + WT[dt.getDay()] + ' ' + de(d).slice(0, 6) + '</th>'; });
    html += '</tr></thead><tbody>';
    (maListe || aktiveMA()).forEach(function (m) {
      html += '<tr><th>' + h(m.name) + '</th>';
      tage.forEach(function (d, i) {
        const e = pl.filter(function (p) { return p.mitarbeiterId === m.id && p.datum === d; });
        html += '<td class="' + (i % 5 === 0 ? 'wstart' : '') + (d === heute() ? ' heute' : '') + '" data-a="planZelle" data-ma="' + m.id + '" data-d="' + d + '">' + e.map(function (p) { return '<div class="pe k-' + (p.kat || 'sonst') + '" title="' + h(p.text) + '">' + h(p.text || KATEGORIEN[p.kat]) + '</div>'; }).join('') + '</td>';
      });
      html += '</tr>';
    });
    return html + '</tbody></table></div>';
  }
  function pruefungPlanung(p, team) {
    const st = ui.prPlan[p.id] || (p.beginn ? parseIso(p.beginn) : new Date());
    const mo = montag(st);
    let w = ui.planWochen || 2;
    if (p.beginn && p.ende && !ui.planWochenGesetzt) w = Math.min(6, Math.max(1, Math.ceil((parseIso(p.ende) - montag(parseIso(p.beginn))) / 864e5 / 7 + 0.01)));
    const inhalt = '<div class="leiste noprint"><button class="btn" data-a="prPlanWoche" data-id="' + p.id + '" data-v="-7">← Woche</button><button class="btn" data-a="prPlanWoche" data-id="' + p.id + '" data-v="0">' + (p.beginn ? 'Beginn' : 'Heute') + '</button><button class="btn" data-a="prPlanWoche" data-id="' + p.id + '" data-v="7">Woche →</button>' +
      [1, 2, 4].map(function (n) { return '<button class="btn ' + (w === n ? 'aktivbtn' : 'dezent') + '" data-a="planWochen" data-v="' + n + '">' + n + ' Wo.</button>'; }).join('') + '<button class="btn" data-a="drucken">Drucken / PDF</button></div>' +
      (team.length ? '' : '<p class="hinweis">Noch kein Team ausgewählt, deshalb werden alle Mitarbeiter gezeigt.</p>') +
      '<p class="hinweis noprint">Auf ein Feld klicken, um einen Eintrag hinzuzufügen oder zu ändern (z. B. TÜV, Urlaub). Legende: ' + Object.keys(KATEGORIEN).map(function (k) { return '<span class="pe k-' + k + ' inline">' + KATEGORIEN[k] + '</span>'; }).join(' ') + '</p>' +
      planungsRaster(mo, w, false, team.length ? team : null);
    return p.art === 'Wartung' ? '<h3>Planung <small>ab KW ' + kw(mo) + '</small></h3>' + inhalt :
      '<details class="karte"' + (ui.prPlanOffen ? ' open' : '') + ' data-prplan><summary><b>Planung</b> anzeigen</summary>' + inhalt + '</details>';
  }
  VIEWS.planung = function (start) {
    const mo = montag(start ? parseIso(start) : new Date()); const w = ui.planWochen || 2;
    const vor = new Date(mo); vor.setDate(vor.getDate() - 7); const nach = new Date(mo); nach.setDate(nach.getDate() + 7);
    return '<h2>Planung <small>ab KW ' + kw(mo) + '</small></h2><div class="leiste noprint"><a class="btn" href="#/planung/' + iso(vor) + '">← Woche</a><a class="btn" href="#/planung">Heute</a><a class="btn" href="#/planung/' + iso(nach) + '">Woche →</a>' +
      [1, 2, 4].map(function (n) { return '<button class="btn ' + (w === n ? 'aktivbtn' : 'dezent') + '" data-a="planWochen" data-v="' + n + '">' + n + ' Wo.</button>'; }).join('') + '<button class="btn" data-a="drucken">Drucken / PDF</button></div>' +
      '<p class="hinweis noprint">Auf ein Feld klicken, um einen Eintrag hinzuzufügen oder zu ändern. Legende: ' + Object.keys(KATEGORIEN).map(function (k) { return '<span class="pe k-' + k + ' inline">' + KATEGORIEN[k] + '</span>'; }).join(' ') + '</p>' + planungsRaster(mo, w, false);
  };
  VIEWS.mitarbeiter = function () {
    return '<h2>Mitarbeiter <small>Gesamtstamm</small></h2><div class="leiste"><button class="btn primaer" data-a="maNeu">+ Mitarbeiter</button></div><table class="liste eingabe"><thead><tr><th>Name</th><th>Aktiv</th><th></th></tr></thead><tbody>' +
      maSortiert().map(function (m) {
        return '<tr><td>' + inp('ma:' + m.id + ':name', m.name) + '</td><td><input type="checkbox" data-b="ma:' + m.id + ':aktiv"' + (m.aktiv !== false ? ' checked' : '') + '></td><td><button class="x" data-a="maWeg" data-id="' + m.id + '">×</button></td></tr>';
      }).join('') + '</tbody></table><p class="hinweis">Das ist der Gesamtstamm aller Kollegen. Wer bei einer Wartung oder Inspektion dabei ist, wählst du direkt in der jeweiligen Prüfung aus (Team). „Aktiv“ nur bei Kollegen abwählen, die ganz ausgeschieden sind; ihre Zeiten bleiben erhalten.</p>';
  };
  VIEWS.auftraege = function () {
    const list = alle('auftraege').filter(function (a) { return a.status !== 'abgeschlossen'; }).sort(function (a, b) { return (a.beginn || '').localeCompare(b.beginn || ''); });
    return '<h2>Offene Aufträge (alle Kunden)</h2>' + auftragsTabelle(list, false);
  };
  VIEWS.daten = function () {
    return '<h2>Daten & Abgleich <small>' + VERSION_TEXT + ' · Versionsverlauf, Update und Sicherungen: <a href="#/einstellungen">Einstellungen</a></small></h2><div class="karte"><h3>Datendatei</h3>' +
      (modus === 'datei' ? '<p>Verbunden mit <b>' + h(fileHandle.name) + '</b>. Jede Änderung wird sofort dort gespeichert.</p>' : '<p class="warn">Zurzeit ist keine Datendatei verbunden. Die Daten liegen nur in diesem Browser.</p>') +
      (fsOk ? '<div class="leiste"><button class="btn" data-a="dateiWechseln">Andere Datendatei öffnen …</button><button class="btn" data-a="dateiSpeichernUnter">Aktuelle Daten als neue Datendatei speichern …</button></div>' : '') + '</div>' +
      (window.showDirectoryPicker ? '<div class="karte"><h3>Programmordner</h3>' + (ordnerHandle ? '<p>Verbunden mit <b>' + h(ordnerHandle.name) + '</b>. Daten liegen in „daten“, Feedback in „feedback“, Sicherungskopien in „daten/sicherungen“.</p>' : '<p class="warn">Kein Programmordner verbunden. Empfohlen: einmal den Ordner wählen, in dem „MX Check starten.html“ liegt. Die aktuellen Daten werden dorthin übernommen.</p>') +
        '<div class="leiste"><button class="btn' + (ordnerHandle ? '' : ' primaer') + '" data-a="ordnerVerbinden">' + (ordnerHandle ? 'Anderen Programmordner wählen …' : 'Programmordner wählen …') + '</button></div></div>' : '') +
      '<div class="karte"><h3>Abgleich zwischen PCs</h3><p><b>Exportieren</b> erzeugt eine Kopie aller Daten (Dateiname mit Datum und Uhrzeit, Ort frei wählbar). <b>Importieren</b> führt eine solche Kopie mit den Daten hier zusammen: Neue Einträge kommen dazu, bei gleichen Einträgen gewinnt der zuletzt geänderte.</p><p class="hinweis">' + exportText() + (D.meta.letzterExport ? ' (' + new Date(D.meta.letzterExport).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + ')' : '') + '</p>' +
      '<div class="leiste"><button class="btn primaer" data-a="datenExport">Daten exportieren</button><label class="btn">Daten importieren …<input type="file" accept=".json" hidden data-datenimport></label></div></div>' +
      feedbackKarte() +
      '<div class="karte"><h3>Statistik</h3><p>' + alle('kunden').length + ' Kunden · ' + alle('anlagen').length + ' Zentralen · ' + alle('pruefungen').length + ' Prüfungen · ' + alle('auftraege').length + ' Aufträge · ' + alle('mitarbeiter').length + ' Mitarbeiter · zuletzt gespeichert ' + (D.meta.gespeichert ? new Date(D.meta.gespeichert).toLocaleString('de-DE') : '–') + '</p></div>';
  };

  VIEWS.einstellungen = function () {
    const w = designWahl();
    const radios = function (name, werte, akt) { return Object.keys(werte).map(function (k) { return '<label class="chk blockchk"><input type="radio" name="' + name + '" value="' + k + '" data-einst="' + name + '"' + (k === akt ? ' checked' : '') + '> ' + (typeof werte[k] === 'string' ? werte[k] : werte[k].t) + '</label>'; }).join(''); };
    const st = EXPORT_HINWEIS[einst('exportHinweis')] || EXPORT_HINWEIS.woche;
    return '<h2>Einstellungen <small>' + VERSION_TEXT + '</small></h2>' +
      '<div class="karte"><h3>Darstellung</h3><p class="hinweis">Gilt nur auf diesem PC. Auch über das Symbol oben rechts umschaltbar. Exporte und Ausdrucke bleiben immer hell.</p>' +
      '<div class="designwahl">' + Object.keys(DESIGNS).map(function (k) { return '<label class="designopt' + (k === w ? ' aktiv' : '') + '"><input type="radio" name="design" value="' + k + '" data-einst="design"' + (k === w ? ' checked' : '') + '>' + ICONS[k] + '<span>' + DESIGNS[k] + '</span></label>'; }).join('') + '</div></div>' +
      '<div class="karte"><h3>Sicherung</h3>' +
      '<label class="chk blockchk"><input type="checkbox" data-einst="sicherungAn"' + (einst('sicherungAn') ? ' checked' : '') + '> Täglich automatisch sichern (beim ersten Öffnen des Tages)</label>' +
      feld('Anzahl täglicher Sicherungen, die aufbewahrt werden', '<input type="number" min="1" max="365" style="width:90px" data-einst="sicherungAnzahl" value="' + h(einst('sicherungAnzahl')) + '">') +
      (ordnerHandle ? '<p class="hinweis">Sicherungen liegen im Programmordner „' + h(ordnerHandle.name) + '“ unter „daten/sicherungen“. Ältere tägliche Sicherungen werden automatisch gelöscht, andere Sicherungen (vor Updates, „Jetzt sichern“) bleiben.</p><div id="sicherungInfo" class="hinweis"></div>' : '<p class="warn">Automatische Sicherungen brauchen den Programmordner (unter „Daten“ → Programmordner). Ohne ihn lädt „Jetzt sichern“ eine Kopie in den Download-Ordner.</p>') +
      '<div class="leiste"><button class="btn primaer" data-a="jetztSichern">Jetzt sichern</button></div></div>' +
      '<div class="karte"><h3>Export-Erinnerung</h3><p>Erinnert daran, die Daten regelmäßig zu exportieren (Abgleich mit anderen PCs und Kopie außerhalb des Sticks). ' + h(exportText()) + '.</p>' +
      radios('exportHinweis', EXPORT_HINWEIS, einst('exportHinweis')) +
      (st.stufen ? '<p class="hinweis">Ab ' + st.stufen[0] + ' Tagen ein dezenter Hinweis (für den Tag ausblendbar), ab ' + st.stufen[1] + ' Tagen ein gelbes Band, ab ' + st.stufen[2] + ' Tagen ein rotes Band, das erst nach einem Export verschwindet.</p>' : '<p class="hinweis">Keine Erinnerung. Der letzte Export steht trotzdem oben rechts im Kopf.</p>') + '</div>' +
      '<div class="karte"><h3>Programm</h3><p class="hinweis">Versionsverlauf, Online-Update und „Update einspielen“.</p></div>' + versionsKarte();
  };
  async function sicherungInfoZeigen() {
    const el = $('#sicherungInfo'); if (!el || !ordnerHandle) return;
    try { const l = await sicherungenListe(); const t = l.filter(function (n) { return /_taeglich_/.test(n); }); el.textContent = l.length ? l.length + ' Sicherungen im Ordner, davon ' + t.length + ' tägliche. Neueste: ' + l[0] : 'Noch keine Sicherung im Ordner.'; } catch (e) { el.textContent = ''; }
  }
  AKT_SPAETER.push(function () {
    AKT.jetztSichern = async function () {
      await jetztSpeichern(); const txt = JSON.stringify(D);
      if (ordnerHandle) { const n = await sicherungAnlegen(txt, 'manuell'); if (n) { toast('Gesichert: daten/sicherungen/' + n, 'ok'); return sicherungInfoZeigen(); } toast('Sicherung im Programmordner nicht möglich, lade stattdessen herunter.', 'fehler'); }
      const n2 = DATEINAME.replace(/\.json$/i, '') + '_sicherung_' + zeitstempel() + '.json'; download(new Blob([txt], { type: 'application/json' }), n2); toast('Sicherung heruntergeladen: ' + n2, 'ok');
    };
  });
  document.addEventListener('change', function (e) {
    const el = e.target; if (!el.dataset || !el.dataset.einst || el.closest('dialog')) return;
    const k = el.dataset.einst;
    if (k === 'design') return designSetzen(el.value);
    if (!D) return;
    if (k === 'sicherungAn') { einstSetzen(k, el.checked); if (el.checked) taeglicheSicherung(true).then(sicherungInfoZeigen); return; }
    if (k === 'sicherungAnzahl') { const n = Math.max(1, Math.min(365, Math.round(+el.value) || 10)); el.value = n; einstSetzen(k, n); taeglicheSicherung(true).then(sicherungInfoZeigen); toast('Es werden die letzten ' + n + ' täglichen Sicherungen aufbewahrt.', 'ok'); return; }
    if (k === 'exportHinweis') { einstSetzen(k, el.value); exportBandZeigen(); neuZeichnen(); }
  });

  // ---------- Versionen: Was ist neu, Versionsverlauf, Update ----------
  const CHANGELOG = Array.isArray(CFG('CHANGELOG')) ? CFG('CHANGELOG') : [];
  // Reihenfolge für den Versionsvergleich: angezeigter Verlauf + frühere Nummern (vor 1.0.0, nicht angezeigt)
  const VERGLEICH = CHANGELOG.concat(Array.isArray(window.MXCHECK_FRUEHER) ? window.MXCHECK_FRUEHER : []);
  const GEPLANT = Array.isArray(CFG('GEPLANT')) ? CFG('GEPLANT') : [];
  const NEU_KEY = 'mxflow-zuletzt-gesehen' + PROFIL;
  function versionNr(v) { return String(v || '').replace(/^\D+/, '').trim(); }
  // neuer = weiter oben im Changelog (funktioniert auch, wenn die Nummer später neu beginnt); sonst Zahlenvergleich
  function versionVergleich(a, b) {
    a = versionNr(a); b = versionNr(b); if (a === b) return 0;
    const ia = VERGLEICH.findIndex(function (c) { return c.version === a; }), ib = VERGLEICH.findIndex(function (c) { return c.version === b; });
    if (ia >= 0 && ib >= 0) return ia < ib ? 1 : -1;
    const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
    for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1; }
    return 0;
  }
  function changelogHtml(eintraege) {
    return eintraege.map(function (c) {
      let html = '<div class="clversion"><h4>' + h(c.titel) + '</h4>', liste = false;
      (c.bloecke || []).forEach(function (b) {
        if (b.t === 'li') { if (!liste) { html += '<ul>'; liste = true; } html += '<li>' + h(b.x) + '</li>'; return; }
        if (liste) { html += '</ul>'; liste = false; }
        html += b.t === 'h' ? '<p class="clkopf">' + h(b.x) + '</p>' : '<p>' + h(b.x) + '</p>';
      });
      return html + (liste ? '</ul>' : '') + '</div>';
    }).join('');
  }
  function geplantHtml() { return GEPLANT.length ? '<ul>' + GEPLANT.map(function (g) { return '<li>' + h(g) + '</li>'; }).join('') + '</ul>' : '<p class="leer">Zurzeit nichts eingetragen.</p>'; }
  function wasIstNeu(vorherAusDaten) {
    let vorher = null; try { vorher = localStorage.getItem(NEU_KEY); localStorage.setItem(NEU_KEY, VERSION); } catch (e) { return; }
    vorher = vorher || vorherAusDaten; if (!vorher || versionVergleich(vorher, VERSION) >= 0) return;
    const neu = CHANGELOG.filter(function (c) { return versionVergleich(c.version, vorher) > 0 && versionVergleich(c.version, VERSION) <= 0; });
    if (!neu.length) return;
    dialog('<h3>Was ist neu in ' + VERSION_TEXT + '?</h3><div class="clbox">' + changelogHtml(neu) + '</div><p class="hinweis">Alle Änderungen und was als Nächstes geplant ist: unter „Einstellungen“ (Zahnrad oben rechts) → Programm.</p><div class="leiste"><button class="btn primaer" value="abbr">Alles klar</button></div>', function () {});
  }
  function versionsKarte() {
    return '<div class="karte"><h3>Versionsverlauf <small>' + VERSION_TEXT + '</small></h3>' +
      '<h4>Geplant</h4>' + geplantHtml() + '<p class="hinweis">Nur die nächsten Schritte, ohne Gewähr.</p>' +
      '<details><summary>Alle Änderungen anzeigen (' + CHANGELOG.length + ' Versionen)</summary><div class="clbox">' + changelogHtml(CHANGELOG) + '</div></details>' +
      updateKarteHtml() +
      '<h4>Update einspielen</h4><p>Neue Version als Zip-Datei (z. B. <i>MX-Check_v1.1.0.zip</i>) auswählen. Ersetzt werden nur die Programmdateien. Daten, Feedback, mitarbeiter.js und die Startdatei bleiben, das bisherige Programm wird vorher in „daten/sicherungen“ gesichert.</p>' +
      (ordnerHandle ? '<div class="leiste"><label class="btn">Update einspielen …<input type="file" accept=".zip" hidden data-updatezip></label></div>' : '<p class="warn">Dafür zuerst unter „<a href="#/daten">Daten</a>“ → Programmordner den Programmordner wählen.</p>') + '</div>';
  }

  // ---------- Online-Update-Prüfung (GitHub, öffentliches Repo SaschOr/mx-check) ----------
  // Beim Start (nur mit Internet) wird die neueste Version abgefragt. Ohne Internet passiert nichts.
  const UPDATE_API = 'https://api.github.com/repos/SaschOr/mx-check/releases/latest';
  const UPDATE_SEITE = 'https://github.com/SaschOr/mx-check/releases/latest';
  const UPD_KEY = 'mxcheck-update-ausgeblendet' + PROFIL;
  let updateInfo = null; // {version, url, zip, notizen, datum} oder {fehler}
  async function updatePruefen(manuell) {
    if (!window.fetch || (location.protocol !== 'file:' && location.protocol !== 'https:' && location.protocol !== 'http:')) return null;
    try {
      const ctl = window.AbortController ? new AbortController() : null; const t = ctl ? setTimeout(function () { ctl.abort(); }, 8000) : null;
      const r = await fetch(UPDATE_API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', signal: ctl ? ctl.signal : undefined });
      if (t) clearTimeout(t);
      if (!r.ok) throw new Error('GitHub antwortet mit ' + r.status);
      const j = await r.json(); const v = versionNr(j.tag_name || j.name || '');
      if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error('Unbekannte Versionsangabe');
      const zip = (j.assets || []).find(function (a) { return /\.zip$/i.test(a.name); });
      updateInfo = { version: v, url: j.html_url || UPDATE_SEITE, zip: zip ? zip.browser_download_url : '', zipName: zip ? zip.name : '', notizen: j.body || '', datum: j.published_at || '' };
    } catch (e) { updateInfo = { fehler: e.name === 'AbortError' ? 'Zeitüberschreitung' : (e.message || 'keine Verbindung') }; }
    updateInfo.geprueft = new Date();
    updateBandZeigen(manuell);
    if (D && /^#\/(daten|einstellungen)/.test(location.hash)) neuZeichnen();
    return updateInfo;
  }
  function updateNeuer() { return !!(updateInfo && updateInfo.version && versionVergleich(updateInfo.version, VERSION) > 0); }
  function updateBandZeigen(manuell) {
    let band = document.getElementById('updateBand');
    let weg = null; try { weg = localStorage.getItem(UPD_KEY); } catch (e) { /* egal */ }
    if (!updateNeuer() || (!manuell && weg === updateInfo.version)) { if (band) band.remove(); return; }
    if (!band) { band = document.createElement('div'); band.id = 'updateBand'; const hd = document.querySelector('header'); if (hd && hd.parentNode) hd.parentNode.insertBefore(band, hd.nextSibling); else document.body.prepend(band); }
    band.innerHTML = '<b>' + NAME + ' ' + h(updateInfo.version) + ' ist da</b> <span>(hier läuft ' + h(VERSION) + ')</span>' +
      (updateInfo.zip ? '<a class="btn klein primaer" href="' + h(updateInfo.zip) + '" target="_blank" rel="noopener">Herunterladen</a>' : '') +
      '<a class="btn klein" href="' + h(updateInfo.url) + '" target="_blank" rel="noopener">Was ist neu?</a>' +
      // 1.3.0: Zip direkt aus dem Band einspielen (vorher nur über Einstellungen)
      '<label class="btn klein" id="updateBandZip" title="Heruntergeladene Zip-Datei wählen – ersetzt nur die Programmdateien, Daten bleiben">Update einspielen …<input type="file" accept=".zip" hidden data-updatezip></label>' +
      '<span class="hinweis">Erst herunterladen, dann „Update einspielen“ und die Zip-Datei wählen.</span>' +
      '<button type="button" class="btn klein dezent" id="updateBandZu" title="Erst wieder bei der nächsten neuen Version anzeigen">Ausblenden</button>';
    band.querySelector('#updateBandZip').addEventListener('click', function (e) {
      if (ordnerHandle) return; e.preventDefault();
      toast('Für das Update braucht MX Check den Programmordner: bitte zuerst unter „Daten“ → Programmordner wählen.', 'fehler');
    });
    band.querySelector('#updateBandZu').onclick = function () { try { localStorage.setItem(UPD_KEY, updateInfo.version); } catch (e) { /* egal */ } band.remove(); };
  }
  function updateKarteHtml() {
    let t;
    if (!updateInfo) t = '<p class="hinweis">Noch nicht geprüft.</p>';
    else if (updateInfo.fehler) t = '<p class="hinweis">Prüfung nicht möglich (' + h(updateInfo.fehler) + '). Ohne Internet ist das normal.</p>';
    else if (updateNeuer()) t = '<p class="warn"><b>Version ' + h(updateInfo.version) + ' ist verfügbar.</b> ' + (updateInfo.zip ? '<a href="' + h(updateInfo.zip) + '" target="_blank" rel="noopener">' + h(updateInfo.zipName || 'Zip herunterladen') + '</a> · ' : '') + '<a href="' + h(updateInfo.url) + '" target="_blank" rel="noopener">Seite der Version</a><br>Herunterladen und dann hier unten mit „Update einspielen …“ die Zip-Datei wählen.</p>';
    else t = '<p>Du hast die neueste Version (' + h(VERSION) + ').</p>';
    return '<h4>Online nach Updates suchen</h4>' + t + '<div class="leiste"><button class="btn" data-a="updatePruefen">Jetzt prüfen</button>' + (updateInfo && updateInfo.geprueft ? '<small class="hinweis">zuletzt geprüft ' + updateInfo.geprueft.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + '</small>' : '') + '</div>';
  }
  AKT_SPAETER.push(function () { AKT.updatePruefen = async function () { toast('Suche nach Updates …'); const i = await updatePruefen(true); if (i && i.fehler) toast('Update-Prüfung nicht möglich: ' + i.fehler, 'fehler'); else if (!updateNeuer()) toast('Du hast die neueste Version.', 'ok'); }; });
  document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { updatePruefen(false); }, 1500); });
  // Fortschrittsfenster beim Update (1.0.3). Während des Updates warnt der Browser beim Schließen.
  let updateLaeuft = false;
  window.addEventListener('beforeunload', function (e) { if (updateLaeuft) { e.preventDefault(); e.returnValue = ''; } });
  function updFenster(titel, text, prozent, fertig) {
    let el = $('#updFenster');
    if (titel === null && text === undefined) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'updFenster'; el.className = 'updfenster'; el.innerHTML = '<div class="updbox"><h3></h3><p class="updwarn"></p><div class="balken breit"><i></i></div><p class="updtext"></p><div class="leiste"></div></div>'; document.body.appendChild(el); }
    if (titel) $('h3', el).textContent = titel;
    $('.updwarn', el).textContent = fertig ? 'Das Update ist abgeschlossen.' : 'Bitte den Browser NICHT schließen und nicht neu laden, bis das Update fertig ist.';
    $('.updwarn', el).classList.toggle('ok', !!fertig);
    if (text != null) $('.updtext', el).textContent = text;
    if (prozent != null) $('.balken i', el).style.width = prozent + '%';
    $('.leiste', el).innerHTML = fertig ? '<button class="btn primaer" id="updNeuLaden">Jetzt neu laden</button>' : '';
    const b = $('#updNeuLaden'); if (b) b.onclick = function () { location.reload(); };
  }
  async function updateEinspielen(file) {
    if (!ordnerHandle) return toast('Bitte zuerst den Programmordner wählen.', 'fehler');
    if ((await ordnerHandle.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await ordnerHandle.requestPermission({ mode: 'readwrite' })) !== 'granted') return toast('Kein Schreibzugriff auf den Programmordner.', 'fehler');
    const zip = await JSZip.loadAsync(file);
    const appEintrag = Object.keys(zip.files).find(function (n) { return /(^|\/)app\/js\/app\.js$/.test(n); });
    if (!appEintrag) return toast('Das ist kein MX-Check-Paket (app/js/app.js fehlt).', 'fehler');
    const praefix = appEintrag.slice(0, appEintrag.length - 'app/js/app.js'.length);
    const neuJs = await zip.file(appEintrag).async('string');
    const m = neuJs.match(/const VERSION = '([^']+)'/); const neuV = m ? m[1] : '?';
    // Reihenfolge der Versionen aus dem Changelog des NEUEN Pakets (neueste zuerst), sonst Zahlenvergleich
    const neuCl = zip.file(praefix + 'app/js/changelog.js') ? await zip.file(praefix + 'app/js/changelog.js').async('string') : '';
    const neuListe = (neuCl.match(/"version": "[^"]+"/g) || []).map(function (x) { return x.slice(12, -1); });
    function istAelter(v) { const a = neuListe.indexOf(versionNr(v)), b = neuListe.indexOf(VERSION); if (a >= 0 && b >= 0) return a > b; return versionVergleich(v, VERSION) < 0; }
    if (!zip.file(praefix + 'app/start.js')) return toast('Dieses Paket ist zu alt für das Update-Verfahren.', 'fehler');
    // Läuft dieses Programm wirklich aus dem gewählten Ordner?
    let ordnerV = null; try { const t = await (await (await (await (await ordnerHandle.getDirectoryHandle('app')).getDirectoryHandle('js')).getFileHandle('app.js')).getFile()).text(); const mm = t.match(/const VERSION = '([^']+)'/); ordnerV = mm && mm[1]; } catch (e) { ordnerV = null; }
    let frage = 'Update von Version ' + VERSION + ' auf Version ' + neuV + ' einspielen?\n\nErsetzt werden die Programmdateien (Ordner „app“, Anleitung, Changelog) im Ordner „' + ordnerHandle.name + '“. Daten, Feedback, mitarbeiter.js und die Startdatei bleiben unverändert.';
    if (neuV === VERSION) frage = 'Die Zip-Datei enthält dieselbe Version (' + neuV + '). Trotzdem neu einspielen?';
    else if (neuV !== '?' && istAelter(neuV)) frage = 'Achtung: Version ' + neuV + ' ist ÄLTER als die laufende Version ' + VERSION + '. Trotzdem einspielen?';
    if (ordnerV && ordnerV !== VERSION) frage += '\n\nHinweis: Im gewählten Ordner liegt Version ' + ordnerV + ', hier läuft ' + VERSION + '. Ist das der richtige Programmordner?';
    if (!confirm(frage)) return;
    updateLaeuft = true; updFenster('Update auf Version ' + neuV + ' läuft …', 'Daten werden gespeichert …', 0);
    try {
    await jetztSpeichern();
    updFenster(null, 'Sicherung des bisherigen Programms wird erstellt …', 5);
    // 1) Sicherung des bisherigen Programms
    const alt = new JSZip();
    async function sichern(dir, pfad) { for await (const e of dir.values()) { if (e.kind === 'file') alt.file(pfad + e.name, await e.getFile()); else await sichern(e, pfad + e.name + '/'); } }
    await sichern(await ordnerHandle.getDirectoryHandle('app'), 'app/');
    for (const n of ['Anleitung.txt', 'Changelog.txt'].concat(STARTDATEIEN)) { try { alt.file(n, await (await ordnerHandle.getFileHandle(n)).getFile()); } catch (e) { /* fehlt */ } }
    const sd = await (await unterordner('daten')).getDirectoryHandle('sicherungen', { create: true });
    const sichName = 'programm_v' + VERSION + '_' + zeitstempel() + '.zip';
    await dateiSchreiben(sd, sichName, await alt.generateAsync({ type: 'blob' }));
    const gesamt = Object.keys(zip.files).filter(function (n) { const e = zip.files[n]; if (e.dir || n.indexOf(praefix) !== 0) return false; const rel = n.slice(praefix.length); return /^app\//.test(rel) || rel === 'Anleitung.txt' || rel === 'Changelog.txt'; }).length;
    updFenster(null, 'Sicherung fertig. Neue Programmdateien werden geschrieben …', 20);
    // 2) neue Programmdateien schreiben
    let anzahl = 0;
    async function schreiben(rel, inhalt) {
      const teile = rel.split('/'); let dir = ordnerHandle;
      for (let i = 0; i < teile.length - 1; i++) dir = await dir.getDirectoryHandle(teile[i], { create: true });
      await dateiSchreiben(dir, teile[teile.length - 1], inhalt); anzahl++;
      if (gesamt) updFenster(null, 'Neue Programmdateien: ' + Math.min(anzahl, gesamt) + ' von ' + gesamt, 20 + Math.round(Math.min(anzahl, gesamt) / gesamt * 80));
    }
    for (const n of Object.keys(zip.files)) {
      const e = zip.files[n]; if (e.dir || n.indexOf(praefix) !== 0) continue;
      const rel = n.slice(praefix.length);
      if (/^app\//.test(rel) || rel === 'Anleitung.txt' || rel === 'Changelog.txt') await schreiben(rel, await e.async('blob'));
      else if (rel === 'mitarbeiter.js') { let da = true; try { await ordnerHandle.getFileHandle('mitarbeiter.js'); } catch (x) { da = false; } if (!da) await schreiben(rel, await e.async('blob')); }
    }
    updateLaeuft = false;
    updFenster('Update auf Version ' + neuV + ' fertig', anzahl + ' Dateien geschrieben. Sicherung des alten Programms: daten/sicherungen/' + sichName, 100, true);
    } catch (err) { updateLaeuft = false; updFenster(null); throw err; }
  }

  // ---------- Feedback ----------
  const FB_KEY = 'feedbackdatei' + PROFIL;
  function fbDateiname(name, version) { return 'MX-Check-Feedback_' + String(name || 'ohne-Name').trim().replace(/[\\\/:*?"<>|]+/g, '').replace(/\s+/g, '-') + '_v' + String(version || VERSION).replace(/^\D+/, '') + '.txt'; }
  function feedbackText(name, version) {
    const liste = alle('feedback').filter(function (f) { return name == null || ((f.name || '') === name && (f.version || '') === version); });
    return 'MX Check – Feedback' + (name != null ? ' von ' + name + ' · ' + version : '') + (CFG('TEST') ? ' (Testversion)' : '') + '\r\n' + '='.repeat(40) + '\r\n\r\n' + liste.sort(function (a, b) { return a.zeit.localeCompare(b.zeit); }).map(function (f, i) {
      return '#' + (i + 1) + ' ' + f.art + ' · ' + f.zeitText + (f.erledigt ? ' · ERLEDIGT' : '') + '\r\nVon: ' + (f.name || '–') + ' · ' + (f.version || '') + (f.browser ? ' · ' + f.browser : '') + '\r\nSeite: ' + f.seite + ' (' + f.ansicht + ')\r\n' + f.text.replace(/\n/g, '\r\n') + '\r\n';
    }).join('\r\n');
  }
  async function feedbackDateiSchreiben(neuWaehlen, f) {
    if (f && ordnerHandle && !neuWaehlen) {
      const fd = await unterordner('feedback'); const n = fbDateiname(f.name, f.version);
      await dateiSchreiben(fd, n, new Blob(['\ufeff' + feedbackText(f.name || '', f.version || '')], { type: 'text/plain' })); return 'feedback/' + n;
    }
    if (!window.showSaveFilePicker) return false;
    let hd = neuWaehlen ? null : await kvGet(FB_KEY).catch(function () { return null; });
    if (hd && (await hd.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await hd.requestPermission({ mode: 'readwrite' })) !== 'granted') hd = null;
    if (!hd) {
      const opt = { suggestedName: f ? fbDateiname(f.name, f.version) : 'MX-Check-Feedback.txt', types: [{ description: 'Textdatei', accept: { 'text/plain': ['.txt'] } }] };
      if (fileHandle) opt.startIn = fileHandle;
      hd = await window.showSaveFilePicker(opt);
    }
    const w = await hd.createWritable(); await w.write(new Blob(['\ufeff' + feedbackText()], { type: 'text/plain' })); await w.close();
    try { await kvSet(FB_KEY, hd); } catch (e) { /* ignorieren */ }
    return hd.name;
  }

  const FB_MAIL = 'mxcheck.feedback@gmail.com';
  function fbBetreff(f) { return '[MX Check ' + String(f.version || VERSION).replace(/^\D+/, '') + (CFG('TEST') ? ' Test' : '') + '] ' + (f.art || 'Feedback') + ' – ' + (f.name || 'ohne Name'); }
  function fbBildname(f) { const z = new Date(f.zeit); const p = function (n) { return ('0' + n).slice(-2); }; return fbDateiname(f.name, f.version).replace(/\.txt$/, '') + '_' + z.getFullYear() + '-' + p(z.getMonth() + 1) + '-' + p(z.getDate()) + '_' + p(z.getHours()) + p(z.getMinutes()) + p(z.getSeconds()) + '.png'; }
  function browserInfo() {
    const ua = navigator.userAgent || ''; let m, b = 'unbekannter Browser';
    if ((m = ua.match(/Edg\/(\d+)/))) b = 'Edge ' + m[1];
    else if ((m = ua.match(/OPR\/(\d+)/))) b = 'Opera ' + m[1];
    else if ((m = ua.match(/Firefox\/(\d+)/))) b = 'Firefox ' + m[1];
    else if ((m = ua.match(/Chrome\/(\d+)/))) b = 'Chrome ' + m[1];
    else if ((m = ua.match(/Version\/(\d+).*Safari/))) b = 'Safari ' + m[1];
    const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'unbekannt';
    return b + ' / ' + os;
  }
  function fbMailText(f, bildHinweis, ganz) {
    let t = 'Art: ' + f.art + '\r\nVon: ' + (f.name || '–') + '\r\nVersion: ' + (f.version || VERSION_TEXT) + (f.browser ? '\r\nBrowser: ' + f.browser : '') + '\r\nZeit: ' + f.zeitText + '\r\nSeite: ' + (f.seite || '–') + ' (' + (f.ansicht || '') + ')\r\n\r\n' + f.text.replace(/\r?\n/g, '\r\n');
    if (!ganz && t.length > 1500) t = t.slice(0, 1500) + '\r\n[… gekürzt, vollständiger Text in der Feedback-Datei]';
    if (bildHinweis) t += '\r\n\r\n' + bildHinweis;
    return t;
  }
  function fbMailOeffnen(f, bildHinweis) {
    const a = document.createElement('a');
    a.href = 'mailto:' + FB_MAIL + '?subject=' + encodeURIComponent(fbBetreff(f)) + '&body=' + encodeURIComponent(fbMailText(f, bildHinweis));
    document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500);
  }
  // Outlook-Entwurf (1.1.0): .eml mit „X-Unsent: 1“ öffnet Outlook als neue, noch nicht gesendete Mail – mit Bild als Anhang.
  function b64Utf8(t) { return btoa(unescape(encodeURIComponent(t))); }
  function b64Zeilen(b) { return b.replace(/.{1,76}/g, '$&\r\n'); }
  function blobB64(blob) { return new Promise(function (res, rej) { const r = new FileReader(); r.onload = function () { res(String(r.result).replace(/^data:[^,]*,/, '')); }; r.onerror = rej; r.readAsDataURL(blob); }); }
  async function fbEml(f, bild, bildName) {
    const grenze = 'mxcheck-' + uid();
    let t = 'X-Unsent: 1\r\nTo: ' + FB_MAIL + '\r\nSubject: =?UTF-8?B?' + b64Utf8(fbBetreff(f)) + '?=\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="' + grenze + '"\r\n\r\n' +
      '--' + grenze + '\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n' + b64Zeilen(b64Utf8(fbMailText(f, bild ? 'Bildschirmfoto: im Anhang (' + bildName + ')' : '', true))) + '\r\n';
    if (bild) t += '--' + grenze + '\r\nContent-Type: image/png; name="' + bildName + '"\r\nContent-Disposition: attachment; filename="' + bildName + '"\r\nContent-Transfer-Encoding: base64\r\n\r\n' + b64Zeilen(await blobB64(bild)) + '\r\n';
    return t + '--' + grenze + '--\r\n';
  }
  async function fbEmlOeffnen(f, bild) {
    const bn = bild ? fbBildname(f) : '';
    const n = 'MX-Check-Feedback_' + dateiname(f.art || 'Feedback') + '_' + dateiname(f.name || '') + '.eml';
    download(new Blob([await fbEml(f, bild, bn)], { type: 'message/rfc822' }), n);
    return n;
  }
  async function bildInZwischenablage(blob) {
    try { if (!blob || !navigator.clipboard || !window.ClipboardItem) return false; await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); return true; } catch (e) { console.warn(e); return false; }
  }
  async function seitenfoto() {
    if (!window.html2canvas) return null;
    // Offenes Fenster (z. B. „Prüfen nicht möglich“) mit aufs Bild: html2canvas kennt die oberste Ebene von <dialog> nicht,
    // darum wird es in der Kopie an seiner sichtbaren Stelle normal platziert (1.1.1).
    const dl = $('#dialog'); const dr = dl && dl.open ? dl.getBoundingClientRect() : null;
    try {
      const c = await window.html2canvas(document.body, { x: window.scrollX, y: window.scrollY, width: window.innerWidth, height: window.innerHeight, windowWidth: document.documentElement.clientWidth, scale: Math.min(window.devicePixelRatio || 1, 1.5), logging: false, backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff',
        ignoreElements: function (el) { return el.id === 'fbDialog' || (el.classList && el.classList.contains('dlgfb')) || (el.classList && el.classList.contains('toast')); },
        onclone: function (doc) {
          const kd = doc.getElementById('dialog');
          if (kd && dr) { kd.style.cssText += ';position:absolute;margin:0;inset:auto;left:' + (dr.left + window.scrollX) + 'px;top:' + (dr.top + window.scrollY) + 'px;width:' + dr.width + 'px;height:' + dr.height + 'px;max-height:none;box-shadow:0 0 0 4000px rgba(0,0,0,.35);z-index:9999'; }
          // html2canvas kennt <details> nicht: eingeklappte Inhalte ausblenden
          doc.querySelectorAll('details').forEach(function (d) { const offen = d.hasAttribute('open'); Array.from(d.children).forEach(function (c) { if (c.tagName === 'SUMMARY') { c.style.display = 'block'; c.style.listStyle = 'none'; c.textContent = (offen ? '▾ ' : '▸ ') + c.textContent; } else if (!offen) c.style.display = 'none'; }); });
        } });
      return await new Promise(function (res) { c.toBlob(res, 'image/png'); });
    } catch (e) { console.warn('Seitenfoto nicht möglich', e); return null; }
  }
  async function fbBildSpeichern(f, blob) {
    if (!blob) return null; const n = fbBildname(f);
    if (ordnerHandle) { try { await dateiSchreiben(await unterordner('feedback'), n, blob); return 'feedback/' + n; } catch (e) { console.warn(e); } }
    download(blob, n); return n + ' (Downloads)';
  }
  async function fbBildLaden(f) {
    if (!f.bild || !ordnerHandle || !/^feedback\//.test(f.bild)) return null;
    try { const fh = await (await unterordner('feedback')).getFileHandle(f.bild.replace(/^feedback\//, '')); return await fh.getFile(); } catch (e) { return null; }
  }
  function fbBildHinweis(ort, inAblage) {
    if (!ort) return '';
    return 'Bildschirmfoto: ' + ort + (inAblage ? '\r\nDas Bild ist in der Zwischenablage – bitte hier mit Strg+V einfügen oder die Datei anhängen.' : '\r\nBitte die Bilddatei an diese Mail anhängen.');
  }
  function emlHinweis(n) { toast('Outlook-Mail erstellt: „' + n + '“ – im Download-Bereich anklicken, dann in Outlook auf Senden.', 'ok'); }
  function feedbackKarte() {
    const fbAlle = alle('feedback').sort(function (a, b) { return b.zeit.localeCompare(a.zeit); });
    const nErl = fbAlle.filter(function (f) { return f.erledigt; }).length;
    const fb = ui.fbErledigte ? fbAlle : fbAlle.filter(function (f) { return !f.erledigt; });
    return '<div class="karte"><h3>Feedback <small>(' + (fbAlle.length - nErl) + ' offen' + (nErl ? ', ' + nErl + ' erledigt' : '') + ')</small></h3>' +
      (nErl ? '<label class="chk"><input type="checkbox" data-filterchk="fbErledigte"' + (ui.fbErledigte ? ' checked' : '') + '> Erledigte anzeigen</label>' : '') +
      (fb.length ? '<table class="liste"><thead><tr><th>Zeit</th><th>Von</th><th>Art</th><th>Seite</th><th>Text</th><th>Erledigt</th><th></th></tr></thead><tbody>' + fb.map(function (f) {
        return '<tr><td class="nowrap">' + h(f.zeitText) + '<br><small>' + h(f.version || '') + (f.browser ? '<br>' + h(f.browser) : '') + '</small></td><td>' + h(f.name || '–') + '</td><td>' + h(f.art) + '</td><td>' + h(f.seite) + '</td><td style="white-space:pre-wrap">' + h(f.text) + (f.bild ? '<br><small>Bild: ' + h(f.bild) + '</small>' : '') + '</td><td><input type="checkbox" data-b="feedback:' + f.id + ':erledigt"' + (f.erledigt ? ' checked' : '') + '></td><td class="nowrap"><button class="btn klein" data-a="feedbackEml" data-id="' + f.id + '" title="Outlook-Entwurf an ' + FB_MAIL + ' (mit Bild als Anhang)">Outlook</button> <button class="btn klein dezent" data-a="feedbackMail" data-id="' + f.id + '" title="Per E-Mail-Link an ' + FB_MAIL + ' (Bild mit Strg+V einfügen)">E-Mail</button></td></tr>'; }).join('') + '</tbody></table>' : (fbAlle.length ? '<p class="leer">Alles erledigt.</p>' : '<p class="leer">Noch kein Feedback. Oben rechts auf „Feedback“ klicken.</p>')) +
      '<div class="leiste"><button class="btn" data-a="feedbackDatei">Feedback-Datei speichern / neu wählen …</button><button class="btn dezent" data-a="feedbackDownload">Als Textdatei herunterladen</button></div></div>';
  }
  AKT_SPAETER.push(function () {
    AKT.feedback = function () {
      const offen = $('#dialog') && $('#dialog').open ? $('#dialog h3') : null; // 1.1.1: Feedback auch aus einem offenen Fenster
      const titel = (($('#main h2') ? $('#main h2').textContent : '') + (offen ? ' › Fenster „' + offen.textContent + '“' : '')).replace(/\s+/g, ' ').trim();
      let bild = null, bildUrl = null, bildArt = 'seite'; const fotoProm = seitenfoto();
      function bildZeigen() {
        const box = $('#fbBildBox'); if (!box) return;
        if (bildUrl) URL.revokeObjectURL(bildUrl); bildUrl = bild ? URL.createObjectURL(bild) : null;
        box.innerHTML = bild ? '<img src="' + bildUrl + '" alt="Bildschirmfoto" class="fbbild"><div class="leiste"><small>' + (bildArt === 'seite' ? 'Bild der aktuellen Seite' : 'Eigenes Bild') + '</small><button type="button" class="btn klein dezent" id="fbBildWeg">Bild entfernen</button></div>' : '<p class="hinweis">Kein Bild angehängt.</p>';
        const w = $('#fbBildWeg'); if (w) w.onclick = function () { bild = null; bildZeigen(); };
      }
      function eigenesBild(b) { if (!b) return; bild = b; bildArt = 'eigen'; bildZeigen(); toast('Bild übernommen', 'ok'); }
      const onOk = async function (dlg, wert) {
        const text = $('#fbText').value.trim(); if (!text) return toast('Kein Text eingegeben, nichts gespeichert.', 'fehler');
        const name = $('#fbName').value.trim(); if (!name) return toast('Bitte deinen Namen eintragen, damit Rückfragen möglich sind. Nichts gespeichert.', 'fehler');
        try { localStorage.setItem('mxflow-fbname', name); } catch (e) { /* ignorieren */ }
        const mitBild = $('#fbMitBild') ? $('#fbMitBild').checked : false; const b = mitBild ? bild : null;
        const inAblage = wert === 'mail' && b ? await bildInZwischenablage(b) : false;
        const jetzt = new Date();
        const fbNeu = { id: uid(), zeit: jetzt.toISOString(), zeitText: de(iso(jetzt)) + ' ' + ('0' + jetzt.getHours()).slice(-2) + ':' + ('0' + jetzt.getMinutes()).slice(-2), art: $('#fbArt').value, name: name, version: VERSION_TEXT, browser: browserInfo(), text: text, seite: titel, ansicht: location.hash, erledigt: false, geaendert: Date.now() };
        const ort = wert === 'eml' && !ordnerHandle ? null : await fbBildSpeichern(fbNeu, b); if (ort) fbNeu.bild = ort; // ohne Programmordner steckt das Bild nur im Outlook-Anhang
        D.feedback.push(fbNeu); speichern();
        let n = null; try { n = await feedbackDateiSchreiben(false, fbNeu); } catch (e) { /* Datei optional */ }
        if (wert === 'eml') { try { await jetztSpeichern(); } catch (e) { /* ignorieren */ } const en = await fbEmlOeffnen(fbNeu, b); emlHinweis(en); }
        else if (wert === 'mail') { try { await jetztSpeichern(); } catch (e) { /* ignorieren */ } fbMailOeffnen(fbNeu, fbBildHinweis(ort, inAblage)); toast('Feedback gespeichert, E-Mail wird geöffnet' + (inAblage ? ' – Bild mit Strg+V einfügen' : ''), 'ok'); }
        else toast('Danke! Feedback gespeichert' + (n ? ' (auch in ' + n + ')' : '') + (ort ? ', Bild: ' + ort : ''), 'ok');
      };
      onOk.werte = ['mail', 'eml'];
      dialog('<h3>Feedback / Fehler melden</h3><p class="hinweis">Seite: <b>' + h(titel || location.hash) + '</b> – wird automatisch mit Datum, Uhrzeit und Browser (' + h(browserInfo()) + ') gespeichert.</p>' +
        '<div class="fbadresse">Feedback-Adresse: <b id="fbAdr">' + FB_MAIL + '</b> <button type="button" class="btn klein dezent" id="fbAdrKopieren">Adresse kopieren</button><br><small>Feedback kann auch von jedem anderen Gerät (z. B. Handy) direkt an diese Adresse geschickt werden.</small></div>' +
        feld('Dein Name (für Rückfragen)', '<input id="fbName" value="' + h(localStorage.getItem('mxflow-fbname') || '') + '" placeholder="Vor- und Nachname">') +
        feld('Art', '<select id="fbArt"><option>Fehler</option><option>Verbesserung</option><option>Frage</option></select>') +
        feld('Was ist dir aufgefallen?', '<textarea id="fbText" rows="5" placeholder="Was hast du gemacht, was ist passiert, was hättest du erwartet?"></textarea>') +
        '<div class="fbbildbereich"><label class="chk"><input type="checkbox" id="fbMitBild" checked> Bildschirmfoto anhängen</label>' +
        '<div id="fbBildBox"><p class="hinweis">Bild der aktuellen Seite wird erstellt …</p></div>' +
        '<p class="hinweis">Eigenes Bild: mit <b>Windows + Umschalt + S</b> einen Ausschnitt aufnehmen und hier mit <b>Strg + V</b> einfügen – oder <label class="link"><input type="file" id="fbBildDatei" accept="image/*" hidden><u>Bilddatei wählen</u></label>.</p></div>' +
        '<div class="leiste"><button class="btn primaer" value="eml" title="Speichert das Feedback und erstellt einen fertigen Outlook-Entwurf an ' + FB_MAIL + ' – Bildschirmfoto als Anhang">Speichern &amp; Outlook-Mail erstellen</button><button class="btn" value="mail" title="Öffnet das Standard-Mailprogramm. Das Bild liegt in der Zwischenablage und muss mit Strg+V eingefügt werden.">Per E-Mail-Link</button><button class="btn" value="ok">Nur speichern</button><button class="btn dezent" value="abbr">Abbrechen</button></div>' +
        '<p class="hinweis klein">Outlook-Mail: Die Datei (.eml) erscheint im Download-Bereich des Browsers – anklicken, Outlook öffnet die fertige Mail mit Bild im Anhang. E-Mail-Link: Bild ist in der Zwischenablage, in der Mail mit <b>Strg + V</b> einfügen.</p>', onOk, fbDialogEl());
      const dlg = fbDialogEl();
      const kb = $('#fbAdrKopieren'); if (kb) kb.onclick = function () {
        const ok = function () { toast('Adresse kopiert: ' + FB_MAIL, 'ok'); };
        const alt = function () { const r = document.createRange(); r.selectNodeContents($('#fbAdr')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); ok(); } catch (e) { toast('Adresse markiert – mit Strg+C kopieren'); } };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(FB_MAIL).then(ok, alt); else alt();
      };
      dlg.onpaste = function (e) { const it = Array.from((e.clipboardData || {}).items || []).find(function (i) { return i.type.indexOf('image/') === 0; }); if (it) { e.preventDefault(); eigenesBild(it.getAsFile()); } };
      const fi = $('#fbBildDatei'); if (fi) fi.onchange = function () { if (fi.files[0]) eigenesBild(fi.files[0]); };
      fotoProm.then(function (b) { if (!bild && b) { bild = b; bildArt = 'seite'; } if ($('#fbBildBox')) bildZeigen(); });
      setTimeout(function () { const t = $('#fbName') && !$('#fbName').value ? $('#fbName') : $('#fbText'); if (t) t.focus(); }, 50);
    };
    AKT.feedbackEml = async function (b) {
      const f = finde('feedback', b.dataset.id); if (!f) return;
      const datei = await fbBildLaden(f); const n = await fbEmlOeffnen(f, datei ? new Blob([await datei.arrayBuffer()], { type: 'image/png' }) : null); emlHinweis(n);
    };
    AKT.feedbackMail = async function (b) {
      const f = finde('feedback', b.dataset.id); if (!f) return;
      const datei = await fbBildLaden(f); const inAblage = datei ? await bildInZwischenablage(new Blob([await datei.arrayBuffer()], { type: 'image/png' })) : false;
      fbMailOeffnen(f, fbBildHinweis(f.bild, inAblage));
    };
    AKT.feedbackDatei = async function () { try { const n = await feedbackDateiSchreiben(true); toast('Gespeichert in ' + n, 'ok'); } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'fehler'); } };
    AKT.ordnerVerbinden = async function () {
      try {
        const dir = await window.showDirectoryPicker({ id: 'mxflow-programm', mode: 'readwrite' });
        if ((await dir.requestPermission({ mode: 'readwrite' })) !== 'granted') return;
        const dd = await dir.getDirectoryHandle('daten', { create: true }); await dir.getDirectoryHandle('feedback', { create: true });
        const fh = await datendateiImOrdner(dd);
        const vorher = ordnerHandle; ordnerHandle = dir; await kvSet(ORDNER_KEY, dir); await kvSet(ORDNER_GLOBAL, dir); if (vorher) await kvSet(ORDNER_GLOBAL + '_vorher', vorher);
        if (fh && (await fh.getFile()).size > 0) { if (!confirm('Im Ordner „' + dir.name + '“ gibt es schon Daten. Zu diesen Daten wechseln? (Die aktuellen Daten bleiben an ihrem alten Ort erhalten.)')) { ordnerHandle = vorher; return; } await jetztSpeichern(); return dateiLaden(fh); }
        await jetztSpeichern(); const neu = await dateiSchreiben(dd, DATEINAME, JSON.stringify(D)); fileHandle = neu; modus = 'datei'; await kvSet(HANDLE_KEY, neu); await jetztSpeichern(); neuZeichnen();
        toast('Daten in „' + dir.name + '/daten“ übernommen. Ab jetzt wird dort gespeichert.', 'ok');
      } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'fehler'); }
    };
    AKT.feedbackDownload = function () { download(new Blob(['\ufeff' + feedbackText()], { type: 'text/plain' }), 'MX-Check-Feedback_' + heute() + '.txt'); };
  });

  // ---------- Projektreport ----------
  // Fortschritt beim Lesen (FMZ-6000-Reports haben oft mehrere hundert Seiten)
  function lesenFenster(name, text, prozent) {
    let el = $('#lesenFenster');
    if (text == null) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'lesenFenster'; el.className = 'updfenster'; el.innerHTML = '<div class="updbox"><h3>Projektreport wird gelesen …</h3><p class="hinweis"></p><div class="balken breit"><i></i></div><p class="updtext"></p></div>'; document.body.appendChild(el); }
    $('.hinweis', el).textContent = name || ''; $('.updtext', el).textContent = text; $('.balken i', el).style.width = (prozent || 0) + '%';
  }
  async function pdfSeiten(file) {
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; const pages = []; let defekt = 0; const kaputt = [];
    for (let i = 1; i <= doc.numPages; i++) {
      if (i === 1 || i % 10 === 0 || i === doc.numPages) { lesenFenster(file.name, 'Seite ' + i + ' von ' + doc.numPages, Math.round(i / doc.numPages * 100)); await new Promise(function (r) { setTimeout(r, 0); }); }
      // einzelne beschädigte Seiten (kommt bei Schaltplan-Seiten am Ende vor) überspringen statt den ganzen Import abzubrechen
      try { const pg = await doc.getPage(i); pages.push(MXReport.itemsToLines((await pg.getTextContent()).items)); } catch (e) { pages.push([]); defekt++; kaputt.push(i); }
    }
    pages.defekt = defekt; pages.kaputt = kaputt;
    return pages;
  }
  // Kaputte Seiten nur hinter den Schaltplänen (FMZ-6000-Reports enden damit) → kein Melder fehlt, nur milder Hinweis (1.3.1)
  function nurSchaltplanAmEnde(pages) {
    const k = pages.kaputt || []; if (!k.length) return false;
    const erste = Math.min.apply(null, k); if (erste <= 1 || k.length !== pages.length - erste + 1) return false; // nur ein zusammenhängender Block bis zur letzten Seite
    const vorher = pages[erste - 2] || []; return vorher.some(function (l) { return /^Schaltplan\b/.test(String(l.text || '').trim()); });
  }
  async function reportLesen(file) {
    let res;
    try { const pages = await pdfSeiten(file); res = MXReport.parseReport(pages); if (pages.defekt) { if (nurSchaltplanAmEnde(pages)) res.hinweis = pages.defekt + ' beschädigte Schaltplan-Seite(n) am Ende des PDFs übersprungen – Melderdaten vollständig.'; else res.warnungen.push(pages.defekt + ' Seite(n) des PDFs ließen sich nicht lesen und wurden übersprungen.'); } }
    finally { lesenFenster(); }
    if (!res.loopMelder.length && !res.grenzwertLinien.length) throw new Error('Im PDF wurden keine Melder gefunden. Ist es eine Projektdokumentation einer FMZ 5000 oder FMZ 6000?' + (res.typ === '5000' && res.warnungen.length ? ' ' + res.warnungen.join(' ') : ''));
    return res;
  }
  function zeilenId(r) {
    switch (r.art) {
      case 'loop': return 'L-' + r.modul + '-' + r.loop + '-' + r.adresse;
      case 'grenzwert': return 'G-' + r.gruppe + '-' + r.melder;
      case 'steuer': return 'S-' + r.stgrp + '-' + r.modul + '-' + r.typ;
      case 'aktor': return 'A-' + r.modul + '-' + r.loop + '-' + r.adresse + '-' + r.stgrp;
      case 'relais': return 'R-' + r.modul + '-' + r.relais;
      default: return 'M-' + uid();
    }
  }
  function melderNeuAufbauen(z) {
    const alt = {}; z.melder.forEach(function (r) { alt[r.id] = r; });
    const neu = MXReport.toRows(z.report, z.gwAnzahl).map(function (r) {
      r.id = zeilenId(r); const o = alt[r.id];
      // „4  3“ o. ä. als Ort stammt aus einem Lesefehler bis 1.2.4 (Zahlenspalten am Zeilenende) – nicht übernehmen
      if (o) ['einbau', 'ebene', 'bemerkung', 'relais', 'stgrp', 'typ', 'ort'].forEach(function (k) { if (o[k] !== '' && o[k] != null && !(k === 'ort' && /^\d+\s+\d+$/.test(String(o[k]).trim()))) r[k] = o[k]; });
      return r;
    });
    z.melder = neu.concat(z.melder.filter(function (r) { return r.art === 'manuell'; }));
  }
  function reportAnwenden(z, res, file) {
    z.report = { typ: res.typ || '5000', loopMelder: res.loopMelder, grenzwertLinien: res.grenzwertLinien, steuerLinien: res.steuerLinien, aktoren: res.aktoren, relais: res.relais, gruppenTexte: res.gruppenTexte, projekt: res.projekt };
    z.gwListe = res.grenzwertLinien; z.reportName = file.name; z.reportDatum = heute();
    if (!z.name && res.projekt.anlage) z.name = res.projekt.anlage;
    if (!z.zentrale) z.zentrale = res.typ === '6000' ? 'FMZ 6000' : 'FMZ 5000'; // von Hand gewählter Typ bleibt
    if (!z.installationsort) z.installationsort = [res.projekt.strasse, res.projekt.ort].filter(Boolean).join(', ');
    melderNeuAufbauen(z); touch(z);
    toast((res.typ === '6000' ? 'FMZ 6000: ' : '') + res.loopMelder.length + ' Loop-Melder, ' + res.grenzwertLinien.length + ' Grenzwertlinien, ' + (res.steuerLinien.length + res.aktoren.length) + ' Steuergruppen/Aktoren übernommen.' + (res.hinweis ? ' ' + res.hinweis : ''), 'ok');
    if (res.warnungen && res.warnungen.length) reportWarnungen(res.warnungen, file);
  }
  // Was der Report-Import nicht lesen konnte, muss sichtbar sein – sonst fehlen Melder unbemerkt in der Prüfliste (1.2.5)
  function reportWarnungen(w, file) {
    setTimeout(function () {
      dialog('<h3>Hinweis zum Report-Import</h3><p class="hinweis">' + h(file && file.name || '') + '</p>' +
        w.map(function (x) { return '<p class="warn">' + h(x) + '</p>'; }).join('') +
        '<p class="hinweis">Bitte die Melderliste mit dem Report vergleichen und fehlende Melder mit „+ Zeile“ ergänzen. Gern den Report per Feedback schicken, damit der Import verbessert werden kann.</p>' +
        '<div class="leiste"><button class="btn primaer" value="ok">Verstanden</button></div>', function () {});
    }, 50);
  }
  function tpVergeben(tp, ausser) { tp = tpNorm(tp); return tp && alle('anlagen').find(function (z) { return z.id !== ausser && tpNorm(z.tp) === tp; }); }

  // ---------- Dialoge ----------
  // Feedback-Fenster liegt in einem eigenen <dialog>, damit es auch über einem offenen Fenster aufgeht (1.1.1).
  // Die Start-HTML bleibt bei Updates unverändert, deshalb wird das Element hier bei Bedarf angelegt.
  function fbDialogEl() { let d = $('#fbDialog'); if (!d) { d = document.createElement('dialog'); d.id = 'fbDialog'; document.body.appendChild(d); } return d; }
  // Solange ein Fenster offen ist, ist der Feedback-Knopf im Kopf gesperrt – darum ein eigener Knopf im Fenster.
  const DLG_FB = '<button type="button" class="btn klein fb dlgfb" data-a="feedback" title="Fehler melden oder Verbesserung vorschlagen (mit Bild dieses Fensters)">Feedback</button>';
  function dialog(html, onOk, el) {
    const dlg = el || $('#dialog'); dlg.innerHTML = '<form method="dialog">' + (el ? '' : DLG_FB) + html + '</form>';
    dlg.onclose = function () { const w = dlg.returnValue; if (w === 'ok' || (onOk && ((w === 'mail' && onOk.mitMail) || (onOk.werte && onOk.werte.indexOf(w) >= 0)))) Promise.resolve(onOk(dlg, w)).catch(function (e) { console.error(e); toast(e.message, 'fehler'); }); };
    dlg.returnValue = ''; dlg.showModal();
    const f = dlg.querySelector('input:not([type=hidden])'); if (f) f.focus();
  }
  // Vorschlag für eine neue Zentrale: erste fehlt → HZ1, sonst nächste freie UZ-Nummer
  function rolleVorschlag(kid) {
    const zs = kid ? zentralenVon(kid) : [];
    if (!zs.some(function (z) { const a = rolleArt(z); return a === 'HZ' || a === 'EZ'; })) return { art: 'HZ', nr: '1' };
    for (let i = 1; i <= 99; i++) { if (!zs.some(function (z) { return rolleArt(z) === 'UZ' && +rolleNr(z) === i; })) return { art: 'UZ', nr: String(i) }; }
    return { art: 'SO', nr: '' };
  }
  // Rolle + Nummer (+ Kürzel bei Sonstige). Mit `bind` direkt an die Zentrale gebunden, sonst Dialogfelder dRolle/dRolleNr/dKuerzel
  function rollenFelder(art, nr, kuerzel, bind) {
    const so = art === 'SO';
    return '<div class="rollenfelder">' + feld('Rolle', sel(bind ? bind + 'rolleArt' : '', art, ROLLEN_AUSWAHL, null, bind ? '' : 'id="dRolle"')) +
      '<label class="feld rnr"' + (so ? ' hidden' : '') + '><span>Nummer</span><input ' + (bind ? 'data-b="' + bind + 'rolleNr"' : 'id="dRolleNr"') + ' value="' + h(nr) + '" inputmode="numeric" style="width:70px"></label>' +
      '<label class="feld rkz"' + (so ? '' : ' hidden') + '><span>Kürzel</span><input ' + (bind ? 'data-b="' + bind + 'kuerzel"' : 'id="dKuerzel"') + ' value="' + h(kuerzel || '') + '" placeholder="z. B. GLZ1" style="width:110px"></label></div>';
  }
  // Rolle aus dem Report: FMZ 6000 nennt Einzel-/Haupt-/Unterzentrale + Zentralennummer, FMZ 5000 nur bei Hauptzentralen eindeutig
  function rolleAusReport(res) {
    const p = (res && res.projekt) || {}; const zn = String(p.zentralennummer || '').trim(); const nr = /^\d+$/.test(zn) && +zn > 0 ? String(+zn) : '1';
    if (res && res.typ === '6000') { const t = String(p.zentralentyp || ''); if (/^Einzel/i.test(t)) return { art: 'EZ', nr: nr }; if (/^Haupt/i.test(t)) return { art: 'HZ', nr: nr }; if (/^Unter/i.test(t)) return { art: 'UZ', nr: nr }; return null; }
    if (/^Hauptzentrale/i.test(String(p.projekttyp || ''))) return { art: 'HZ', nr: nr };
    return null;
  }
  function zentraleFormular(mitKunde, kid) {
    return (mitKunde ? feld('Kundenname', '<input id="dKName">') + '<div class="raster2">' + feld('Straße', '<input id="dKStr">') + feld('PLZ', '<input id="dKPlz">') + feld('Ort', '<input id="dKOrt">') + '</div><h4>Erste Brandmeldezentrale (optional)</h4>' : '') +
      feld('Technischer Platz', '<input id="dTP" placeholder="6-012345-678-90">') +
      rollenFelder(rolleVorschlag(kid).art, rolleVorschlag(kid).nr, '') +
      feld('Bezeichnung', '<input id="dName" placeholder="z. B. Gaslöschung, Halle 3">') +
      feld('Projektreport (PDF) für den Aufbau – optional (FMZ 5000 oder FMZ 6000)', '<input type="file" id="dPdf" accept=".pdf">') +
      '<p class="hinweis">Steht im Report die Rolle (FMZ 6000: Einzel-/Haupt-/Unterzentrale, FMZ 5000: Hauptzentrale), wird sie samt Zentralennummer übernommen.</p>' +
      (mitKunde ? '<p class="hinweis">Ohne Kundennamen werden Name und Adresse aus dem Report übernommen.</p>' : '');
  }
  document.addEventListener('change', function (e) {
    if (!e.target || e.target.id !== 'dRolle') return; const box = e.target.closest('.rollenfelder'); const so = e.target.value === 'SO';
    box.querySelector('.rnr').hidden = so; box.querySelector('.rkz').hidden = !so;
  });
  function dialogRolle() { const r = $('#dRolle'); return r ? { art: r.value, nr: ($('#dRolleNr') || {}).value, kuerzel: ($('#dKuerzel') || {}).value } : null; }
  async function zentraleAnlegen(kid, tp, name, file, res, rolle) {
    tp = tpNorm(tp);
    if (tp && !TP_RE.test(tp) && !confirm('„' + tp + '“ sieht nicht wie ein Technischer Platz aus (6-012345-678-90 oder 6-012345-678-90-001). Trotzdem verwenden?')) return null;
    const dop = tpVergeben(tp); if (dop) { toast('Technischer Platz ' + tp + ' gibt es schon bei ' + kundeName(dop.kundeId) + '.', 'fehler'); return null; }
    if (file && !res) res = await reportLesen(file);
    const k = finde('kunden', kid);
    const vor = rolle || rolleVorschlag(kid); const ausReport = rolleAusReport(res);
    const z = { id: uid(), kundeId: kid, tp: tp, rolle: '', kuerzel: '', name: name || '', objekt: k ? k.name : '', installationsort: k ? [k.strasse, kundeOrt(k)].filter(Boolean).join(', ') : '', zentrale: '', notiz: '', melder: [], gwAnzahl: {}, pruefjahre: {}, geaendert: Date.now() };
    if (ausReport) rolleSetzen(z, ausReport.art, ausReport.nr, ''); else rolleSetzen(z, vor.art, vor.nr, vor.kuerzel);
    D.anlagen.push(z);
    if (res) reportAnwenden(z, res, file); else touch(z);
    return z;
  }

  // ---------- Exporte ----------
  function prueflistenDaten(z, jahr) {
    const pj = pruefjahr(z, jahr); const quartale = {};
    [1, 2, 3, 4].forEach(function (q) { quartale[q] = Object.assign({}, pj.quartale[q] || {}); });
    const zeilen = z.melder.map(function (r) {
      const hk = pj.haken[r.id] || {}; const nmText = [1, 2, 3, 4].filter(function (n) { return hk[n] === 'nm'; }).map(function (n) { const g = (pj.nmGrund || {})[r.id + '_' + n]; return n + 'Q nicht prüfbar' + (g ? ': ' + g : ''); }).join('; ');
      const bem = [pj.bem[r.id] || r.bemerkung || '', nmText].filter(Boolean).join(' · ');
      return Object.assign({}, r, { q: hk, bemerkung: bem });
    });
    return { info: { objekt: z.objekt || kundeName(z.kundeId), tp: tpTeile(z.tp), tpText: z.tp, installationsort: z.installationsort, zentrale: z.zentrale }, quartale: quartale, zeilen: zeilen };
  }
  function stundenDaten(auftraege, titel) {
    const a0 = auftraege[0] || {};
    const pos = auftraege.map(function (a) { const z = finde('anlagen', a.zentraleId) || {}; return { id: a.id, zentrale: istHauptauftrag(a) ? (z.name || a.art || '') : (a.art || '') + (z.name ? ' – ' + z.name : ''), anlage: z.installationsort || z.objekt || '', anlagennummer: z.tp || '', auftragsnummer: a.auftragsnummer || '', vorgabe: a.richtzeit }; });
    const zeiten = []; auftraege.forEach(function (a) { a.zeiten.forEach(function (z) { zeiten.push(Object.assign({}, z, { positionId: a.id })); }); });
    const maIds = []; zeiten.forEach(function (z) { if (maIds.indexOf(z.mitarbeiterId) < 0) maIds.push(z.mitarbeiterId); });
    const mas = alle('mitarbeiter').filter(function (m) { return maIds.indexOf(m.id) >= 0; }).map(function (m) { return { id: m.id, name: m.name }; });
    const beginn = auftraege.map(function (a) { return a.beginn; }).filter(Boolean).sort()[0] || '';
    const ende = auftraege.map(function (a) { return a.ende || a.beginn; }).filter(Boolean).sort().slice(-1)[0] || beginn;
    const tage = arbeitstage(beginn, ende); zeiten.forEach(function (z) { if (tage.indexOf(z.datum) < 0) tage.push(z.datum); }); tage.sort();
    return { objekt: kundeName(a0.kundeId), art: titel || a0.art, beginn: beginn, ende: ende, positionen: pos, mitarbeiter: mas, zeiten: zeiten, tage: tage };
  }
  // Ordner-/Dateinamen: Leerzeichen und Umlaute bleiben, nur in Windows verbotene Zeichen werden ersetzt
  function ordnerName(s, ersatz) { const t = String(s || '').replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 100); return t || ersatz; }
  function prueflistenName(z, jahr) { return ordnerName(zKuerzel(z), 'Zentrale') + '_Melderprüfliste_' + jahr; }
  // 1.3.0: Export der Prüfung in fester Ordnerstruktur je Kunde und Zentrale, Dateiname Kürzel_Melderprüfliste_Jahr (.xlsx + .pdf).
  // Zentralen ohne Melder werden übersprungen. Die Stundenberechnung gehört nicht dazu (eigener Knopf).
  async function pruefungDateien(p) {
    const files = []; const jahr = String(p.jahr); const k = finde('kunden', p.kundeId) || {};
    const basisPfad = [ordnerName(k.ort, 'Ohne Ort'), ordnerName(k.name, 'Ohne Kundenname')];
    const ohne = [];
    for (const z of zentralenVon(p.kundeId)) {
      if (!z.melder.length) { ohne.push(zKuerzel(z)); continue; }
      const d = prueflistenDaten(z, jahr); const n = prueflistenName(z, jahr);
      const pfad = basisPfad.concat([ordnerName(z.tp, 'Ohne TP ' + ordnerName(zKuerzel(z), '')), '01_Melderprüfliste']);
      files.push({ pfad: pfad, name: n + '.xlsx', blob: await MXExport.prueflisteXlsx(d.info, d.quartale, d.zeilen) });
      files.push({ pfad: pfad, name: n + '.pdf', blob: MXExport.prueflistePdf(d.info, d.quartale, d.zeilen) });
    }
    return { basis: dateiname(kundeName(p.kundeId) + '_' + p.art + '_Q' + p.quartal + '_' + jahr), files: files, ohneMelder: ohne };
  }
  async function stundenPruefungBlob(p) {
    const ag = auftraegeDerPruefung(p); const au = ag.haupt.concat(ag.zusatz); if (!au.length) return null;
    return { name: dateiname('Stundenberechnung_' + kundeName(p.kundeId) + '_' + p.art + '_Q' + p.quartal + '_' + p.jahr) + '.xlsx', blob: await MXExport.stundenXlsx(stundenDaten(au, p.art + ' Q' + p.quartal + '/' + p.jahr)) };
  }

  // ---------- Aktionen ----------
  const AKT = {};
  AKT_SPAETER.forEach(function (f) { f(); });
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
  AKT.kundeLoeschen = function (b) {
    const id = b.dataset.id;
    if (!confirm('Kunde mit allen Zentralen, Prüfungen und Aufträgen löschen?')) return;
    const k = finde('kunden', id); k.geloescht = true; touch(k);
    ['anlagen', 'pruefungen', 'auftraege'].forEach(function (c) { D[c].forEach(function (x) { if (x.kundeId === id && !x.geloescht) { x.geloescht = true; x.geaendert = Date.now(); } }); });
    location.hash = '#/menu';
  };
  AKT.zentraleLoeschen = function (b) { if (!confirm('Zentrale mit Aufbau und allen Prüflisten löschen?')) return; const z = finde('anlagen', b.dataset.id); z.geloescht = true; touch(z); location.hash = '#/kunde/' + z.kundeId; };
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
    D.pruefungen.push(p); speichern(); location.hash = '#/pruefung/' + p.id;
  };
  AKT.pruefungLoeschen = function (b) { if (!confirm('Prüfung löschen?')) return; const p = finde('pruefungen', b.dataset.id); p.geloescht = true; touch(p); location.hash = '#/kunde/' + p.kundeId; };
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
    const jahr = String(p.jahr), q = p.quartal; const pj = pruefjahr(z, jahr); const d = pj.quartale[q] = pj.quartale[q] || {};
    const a = auftraegeDerPruefung(p).haupt.find(function (x) { return x.zentraleId === z.id; });
    if (!d.jahr) d.jahr = jahr;
    if (!d.quartal) d.quartal = String(q);
    const beg = p.beginn || (a && a.beginn), end = p.ende || (a && a.ende);
    if (!d.zeitraum && beg) d.zeitraum = de(beg).slice(0, 6) + (end && end !== beg ? '–' + de(end).slice(0, 6) : '');
    if (!d.arbeitsauftrag && a && a.auftragsnummer) d.arbeitsauftrag = a.auftragsnummer;
    if (!d.geprueft && a) { const n = alle('mitarbeiter').filter(function (m) { return a.zeiten.some(function (zz) { return zz.mitarbeiterId === m.id; }) || a.mitarbeiter.indexOf(m.id) >= 0; }).map(function (m) { return m.name.split(' ').slice(-1)[0]; }); if (n.length) d.geprueft = n.join(', '); }
    ui.quartal[z.id] = q; touch(z);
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
  AKT.auftragLoeschen = function (b) { if (!confirm('Auftrag mit allen erfassten Zeiten löschen?')) return; const a = finde('auftraege', b.dataset.id); a.geloescht = true; touch(a); location.hash = '#/kunde/' + a.kundeId; };
  AKT.maVomAuftrag = function (b) {
    const a = finde('auftraege', b.dataset.id); const n = a.zeiten.filter(function (z) { return z.mitarbeiterId === b.dataset.m; }).length;
    if (n && !confirm(maName(b.dataset.m) + ' hat ' + n + ' Tage auf diesem Auftrag. Trotzdem entfernen? Die Zeiten bleiben erhalten.')) return;
    a.mitarbeiter = a.mitarbeiter.filter(function (m) { return m !== b.dataset.m; }); touch(a); neuZeichnen();
  };
  AKT.maVonPruefung = function (b) { const p = finde('pruefungen', b.dataset.id); p.mitarbeiter = (p.mitarbeiter || []).filter(function (m) { return m !== b.dataset.m; }); touch(p); neuZeichnen(); };
  AKT.teamUebernehmen = function (b) { const a = finde('auftraege', b.dataset.id); const p = finde('pruefungen', a.pruefungId); (p.mitarbeiter || []).forEach(function (m) { if (a.mitarbeiter.indexOf(m) < 0) a.mitarbeiter.push(m); }); touch(a); neuZeichnen(); };
  AKT.kontaktNeu = function (b) { const k = finde('kunden', b.dataset.id); k.kontakte = k.kontakte || []; k.kontakte.push({ id: uid(), name: '', funktion: '', telefon: '', email: '' }); ui.stammOffen = true; touch(k); neuZeichnen(); const f = $$('[data-kontakt$=":name"]').pop(); if (f) f.focus(); };
  AKT.kontaktWeg = function (b) { const k = finde('kunden', b.dataset.id); const c = k.kontakte[+b.dataset.i]; if (c && (c.name || c.telefon) && !confirm('Ansprechpartner „' + (c.name || c.telefon) + '“ entfernen?')) return; k.kontakte.splice(+b.dataset.i, 1); touch(k); neuZeichnen(); };
  AKT.tagWechsel = function (b) { const id = b.dataset.id; const d = parseIso(ui.tag[id]); do { d.setDate(d.getDate() + Number(b.dataset.v)); } while (d.getDay() === 0 || d.getDay() === 6); ui.tag[id] = iso(d); neuZeichnen(); };
  AKT.tagWaehlen = function (b) { ui.tag[b.dataset.id] = b.dataset.d; neuZeichnen(); const t = $('.tageserfassung'); if (t) t.scrollIntoView({ behavior: 'smooth' }); };
  function zeileRechnen(tr) { tr.querySelector('.tzStd').textContent = zahl(stdBerechnen(tr.querySelector('.tzVon').value, tr.querySelector('.tzBis').value, tr.querySelector('.tzPause').value)); }
  AKT.pausePlus = function (b) {
    const tr = b.closest('tr'); const inpP = tr.querySelector('.tzPause');
    inpP.value = b.dataset.v === '0' ? 0 : (Number(inpP.value) || 0) + Number(b.dataset.v);
    tr.querySelector('.tzPauseText').textContent = inpP.value + ' min'; zeileRechnen(tr);
  };
  AKT.zeitenAngleichen = function () {
    const rows = $$('tr[data-tz]'); if (!rows.length) return; const r0 = rows[0];
    rows.slice(1).forEach(function (tr) { tr.querySelector('.tzVon').value = r0.querySelector('.tzVon').value; tr.querySelector('.tzBis').value = r0.querySelector('.tzBis').value; tr.querySelector('.tzPause').value = r0.querySelector('.tzPause').value; tr.querySelector('.tzPauseText').textContent = r0.querySelector('.tzPause').value + ' min'; zeileRechnen(tr); });
  };
  AKT.tagSpeichern = function (b) {
    const a = finde('auftraege', b.dataset.id); const tag = ui.tag[a.id]; let n = 0;
    $$('tr[data-tz]').forEach(function (tr) {
      const mid = tr.dataset.tz; const dabei = tr.querySelector('.tzDabei').checked;
      const i = a.zeiten.findIndex(function (z) { return z.datum === tag && z.mitarbeiterId === mid; });
      if (!dabei) { if (i >= 0) zeitEntfernen(a, i); return; }
      const von = tr.querySelector('.tzVon').value, bis = tr.querySelector('.tzBis').value, pause = Number(tr.querySelector('.tzPause').value) || 0;
      if (minuten(von) == null || minuten(bis) == null) return;
      const e = { id: i >= 0 ? a.zeiten[i].id : uid(), datum: tag, mitarbeiterId: mid, von: von, bis: bis, pauseMin: pause, std: stdBerechnen(von, bis, pause), notiz: tr.querySelector('.tzNotiz').value };
      zeitSetzen(a, i, e); n++;
      ui.vorlage = { von: von, bis: bis, pauseMin: pause };
    });
    if (a.status === 'geplant' && n) a.status = 'in Arbeit';
    if (n && (!a.beginn || tag < a.beginn)) a.beginn = tag;
    touch(a); ui.tag[a.id] = naechsterArbeitstag(tag); neuZeichnen();
    toast(n + ' Mitarbeiter für ' + de(tag) + ' gespeichert', 'ok');
  };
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
  AKT.maNeu = function () { D.mitarbeiter.push({ id: uid(), name: 'Neuer Mitarbeiter', aktiv: true, geaendert: Date.now() }); speichern(); neuZeichnen(); };
  AKT.maWeg = function (b) {
    const m = finde('mitarbeiter', b.dataset.id);
    const n = alle('auftraege').reduce(function (t, a) { return t + a.zeiten.filter(function (z) { return z.mitarbeiterId === m.id; }).length; }, 0);
    if (n) return toast(m.name + ' hat ' + n + ' Zeiteinträge. Bitte stattdessen auf „inaktiv“ setzen.', 'fehler');
    if (!confirm(m.name + ' löschen?')) return; m.geloescht = true; touch(m); neuZeichnen();
  };
  AKT.datenExport = async function () {
    const name = 'mxcheck-export_' + zeitstempel() + '.json';
    const vorher = D.meta.letzterExport; D.meta.letzterExport = new Date().toISOString();
    const blob = new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' });
    if (window.showSaveFilePicker) {
      try { const hd = await window.showSaveFilePicker({ id: 'mxcheck-export', suggestedName: name, types: JSON_TYP }); const w = await hd.createWritable(); await w.write(blob); await w.close(); toast('Exportiert: ' + hd.name, 'ok'); }
      catch (e) { D.meta.letzterExport = vorher; if (e.name === 'AbortError') return; throw e; }
    } else { download(blob, name); toast('Exportiert: ' + name + ' (Downloads)', 'ok'); }
    speichern(); exportBandZeigen(); neuZeichnen();
  };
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
    const tr = el.closest && el.closest('tr[data-tz]'); if (tr) zeileRechnen(tr);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches && e.target.matches('.suche[data-filter="kunden"]')) { const k = $('.kundenkarte'); if (k) location.hash = k.getAttribute('href'); } });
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
      if (el.dataset.tag) { ui.tag[el.dataset.tag] = el.value || heute(); return neuZeichnen(); }
      if (el.dataset.mazu) { const a = finde('auftraege', el.dataset.mazu); if (val && a.mitarbeiter.indexOf(val) < 0) { a.mitarbeiter.push(val); touch(a); const pp = a.pruefungId && finde('pruefungen', a.pruefungId); if (pp) { pp.mitarbeiter = pp.mitarbeiter || []; if (pp.mitarbeiter.indexOf(val) < 0) { pp.mitarbeiter.push(val); touch(pp); } } } return neuZeichnen(); }
      if (el.dataset.prma) { const pp = finde('pruefungen', el.dataset.prma); pp.mitarbeiter = pp.mitarbeiter || []; if (val && pp.mitarbeiter.indexOf(val) < 0) { pp.mitarbeiter.push(val); touch(pp); } return neuZeichnen(); }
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
        const st = zusammenfuehren(JSON.parse(await file.text())); speichern(); neuZeichnen(); toast('Import: ' + st.neu + ' neu, ' + st.aktualisiert + ' aktualisiert' + (st.maZusammen ? ', ' + st.maZusammen + ' doppelte Mitarbeiter zusammengeführt' : ''), 'ok');
      }
    } catch (err) { console.error(err); toast('Fehler: ' + err.message, 'fehler'); }
  });

  window.MXApp = { get daten() { return D; }, zusammenfuehren: zusammenfuehren, normalisieren: normalisieren, _test: { updateEinspielen: updateEinspielen, updatePruefen: updatePruefen, ordnerOeffnen: ordnerOeffnen, datendateiImOrdner: datendateiImOrdner, ordnerSetzen: function (hd) { ordnerHandle = hd; }, taeglicheSicherung: taeglicheSicherung, fbEml: fbEml, exportBandZeigen: exportBandZeigen, dateiLaden: dateiLaden, wasIstNeu: wasIstNeu, versionVergleich: versionVergleich, stdBerechnen: stdBerechnen, tpTeile: tpTeile, prueflistenDaten: prueflistenDaten, filterPasst: filterPasst } };
  document.addEventListener('DOMContentLoaded', startDialog);
})();
