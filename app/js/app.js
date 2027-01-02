/* MX Check – Grundlagen: Hilfsfunktionen, Version, Darstellung, Daten laden/speichern/sichern, Programmordner */
// Erster Teil des Hauptprogramms. Die weiteren Teile lädt app/start.js in fester Reihenfolge danach;
// alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich. Die Versionszeile muss in dieser Datei bleiben (Update-Erkennung).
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
// gemeinsame kleine Helfer (1.6.1: vorher an mehreren Stellen einzeln)
function zwei(n) { return ('0' + n).slice(-2); }
function mehrzahl(n, eins, viele) { return n + ' ' + (n === 1 ? eins : viele); }
function normText(t) { return String(t || '').trim().toLowerCase().replace(/\s+/g, ' '); } // zum Vergleichen von Namen
function ohneDoppelte(l) { return l.filter(function (x, i, a) { return a.indexOf(x) === i; }); }
// Browser-Speicher: kann gesperrt oder voll sein, dann wie „nichts gespeichert“
function lsLesen(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSchreiben(k, wert) { try { localStorage.setItem(k, wert); return true; } catch (e) { return false; } }
function lsLoeschen(k) { try { localStorage.removeItem(k); } catch (e) { /* egal */ } }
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
// 1.9.0: Fristen in ganzen Monaten (Jahr × 12 + Monat): Melder 10 Jahre nach dem Einbau, Akkus 4 Jahre nach der Herstellung (1.11.1)
function monatNr(iso) { return +iso.slice(0, 4) * 12 + +iso.slice(5, 7) - 1; }
function monatText(n) { return zwei(n % 12 + 1) + '/' + Math.floor(n / 12); }
function fristAusNr(n) { const jetzt = monatNr(heute()); return { n: n, text: monatText(n), status: n <= jetzt ? 'ueber' : n - jetzt <= 12 ? 'bald' : '' }; }
function fristInfo(einbau, monate) { const d = einbauDatum(einbau); return d ? fristAusNr(d.jahr * 12 + d.mon - 1 + monate) : null; }
function fristSymbol(f) { return f.status === 'ueber' ? ICONS.warnung : f.status === 'bald' ? ICONS.uhr : ''; }
// bis: spätester Monat, wenn mehrere Teile zusammengefasst sind
function fristMarke(f, bis) { if (!f) return ''; const t = f.text + (bis && bis !== f.n ? ' – ' + monatText(bis) : ''); return f.status ? '<span class="tausch ' + f.status + '">' + fristSymbol(f) + t + '</span>' : t; }
// Nur Melder, deren Typ getauscht wird (Einstellungen → Meldertypen, siehe fristen.js)
function tauschZelle(r) { const t = melderFrist(r); return '<td class="tausch ' + (t ? t.status : '') + '" title="' + (t ? (t.status === 'ueber' ? 'Austausch fällig (10 Jahre)' : t.status === 'bald' ? 'Austausch innerhalb von 12 Monaten fällig' : '') : r.einbau && istMelder(r) && !wirdGetauscht(r) ? 'Dieser Typ steht auf „kein Tausch“' : '') + '">' + (t ? fristSymbol(t) + t.text : '') + '</td>'; }
function tauschHinweis(melder) {
  let u = 0, b = 0, ok = 0, ohne = 0; melder.forEach(function (r) { const t = melderFrist(r); if (!t) { if (ohneEinbauDatum(r)) ohne++; } else if (t.status === 'ueber') u++; else if (t.status === 'bald') b++; else ok++; });
  return '<p class="tauschinfo">' + (u ? '<span class="tausch ueber">' + ICONS.warnung + u + ' Melder über 10 Jahre – Austausch fällig</span> ' : '') + (b ? '<span class="tausch bald">' + ICONS.uhr + b + ' Melder in den nächsten 12 Monaten fällig</span> ' : '') + (!u && !b && ok ? '<span class="tausch ok">' + ICONS.haken + 'Kein Melder über 10 Jahre</span> ' : '') + (ohne ? '<span class="hinweis">' + ohne + ' ohne Einbaudatum</span>' : '') + '</p>';
}
function kundeOrt(k) { return [k.plz, k.ort].filter(Boolean).join(' '); }
function plzOrt(t) { const m = String(t || '').trim().match(/^(\d{4,5})\s+(.+)$/); return m ? { plz: m[1], ort: m[2] } : { plz: '', ort: String(t || '').trim() }; }
function datumDe(t) { const d = new Date(t); return zwei(d.getDate()) + '.' + zwei(d.getMonth() + 1) + '.' + d.getFullYear(); } // Zeitpunkt als 05.01.2026
function zahl(v) { return (Math.round((Number(v) || 0) * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
// 1.8.1: Uhrzeiten, die es nicht gibt (99:99), zählen nirgends mit. 24:00 aus alten Einträgen bleibt Mitternacht
function minuten(s) { const m = String(s || '').match(/^(\d{1,2}):(\d{2})/), n = m ? +m[1] * 60 + +m[2] : null; return n == null || +m[2] > 59 || n > 1440 ? null : n; }
// 1.7.0: Minuten, in denen sich zwei Zeiteinträge überschneiden (über Mitternacht zählt „bis“ zum nächsten Tag); 12:00 auf 12:00 = 0
function minutenDoppelt(x, y) {
  const spanne = function (z) { const v = minuten(z.von), b = minuten(z.bis); return v == null || b == null ? null : [v, b <= v ? b + 1440 : b]; };
  const a = spanne(x), b = spanne(y); return a && b ? Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0])) : 0;
}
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
// ---------- Meldungen unten (1.4.3) ----------
// Sie stapeln sich übereinander statt sich zu verdecken. Rot (fehler) bleibt stehen, bis man sie mit ✕ oder einer
// Aktion bestätigt. Gelb (hinweis) bleibt ca. 10 s, grün/normal 3 s (lange Texte 6 s). Alle selbst verschwindenden
// pausieren, solange der Mauszeiger darauf liegt. Gleicher Text zweimal = nur eine Meldung.
// opt: { aktionen: [{ t: 'Neu wählen', f: function }], bleibt: true, dauer: Millisekunden }. Rückgabe: Element mit .schliessen().
const MELDUNGEN = []; // seit dem Start, für das Infocenter (fristen.js); wird nirgends gespeichert
function toastStapel() { let s = document.getElementById('toastStapel'); if (!s) { s = document.createElement('div'); s.id = 'toastStapel'; document.body.appendChild(s); } return s; }
function toast(msg, typ, opt) {
  opt = opt || {}; const stapel = toastStapel();
  const gleich = Array.prototype.find.call(stapel.children, function (t) { return t.dataset.text === msg && !t.classList.contains('weg'); });
  if (gleich) return gleich;
  MELDUNGEN.push({ t: Date.now(), typ: typ || '', text: msg }); if (MELDUNGEN.length > 30) MELDUNGEN.shift();
  const t = document.createElement('div'); t.className = 'toast ' + (typ || ''); t.dataset.text = msg; t.setAttribute('role', typ === 'fehler' ? 'alert' : 'status');
  const txt = document.createElement('span'); txt.className = 'toasttext'; txt.textContent = msg; t.appendChild(txt);
  const bleibt = typ === 'fehler' || opt.bleibt;
  let timer = null, rest = opt.dauer ? opt.dauer : typ === 'hinweis' ? 10000 : (msg && msg.length > 120 ? 6000 : 3000), start = 0;
  t.schliessen = function () { if (t.classList.contains('weg')) return; clearTimeout(timer); t.classList.add('weg'); setTimeout(function () { t.remove(); }, 400); };
  if ((opt.aktionen || []).length || bleibt) {
    const l = document.createElement('span'); l.className = 'toastknoepfe';
    (opt.aktionen || []).forEach(function (a) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn klein'; b.textContent = a.t; b.onclick = function () { t.schliessen(); Promise.resolve(a.f()).catch(function (e) { toast('Fehler: ' + e.message, 'fehler'); }); }; l.appendChild(b); });
    if (bleibt) { const x = document.createElement('button'); x.type = 'button'; x.className = 'toastzu'; x.title = 'Verstanden – Meldung schließen'; x.textContent = '✕'; x.onclick = t.schliessen; l.appendChild(x); }
    t.appendChild(l);
  }
  if (!bleibt) {
    const laufen = function () { start = Date.now(); timer = setTimeout(t.schliessen, rest); };
    t.addEventListener('mouseenter', function () { clearTimeout(timer); rest = Math.max(1500, rest - (Date.now() - start)); });
    t.addEventListener('mouseleave', laufen); laufen();
  }
  stapel.appendChild(t);
  while (stapel.children.length > 6) { const alt = Array.prototype.find.call(stapel.children, function (x) { return !x.classList.contains('fehler'); }) || stapel.firstChild; alt.remove(); } // höchstens 6 auf einmal, rote zuletzt
  return t;
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  // 1.6.0: 60 s statt 1,5 s – langsame PCs und große Dateien brauchen manchmal länger, bis der Browser die Datei abholt
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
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

// „FMZ 6000“ / „FMZ 5000“ ohne Modell: Vorbelegung aus dem Report-Import (1.3.0), genaues Modell bleibt Handauswahl
const ZENTRALEN = ['FMZ 6000', 'Clunid FMZ6000 D04', 'Clunid FMZ6000 D14', 'Clunid FMZ6000 D21', 'Clunid FMZ6000 D40', 'FMZ 5000', 'FMZ 5000 / Mod S', 'FMZ 5000 / Mod 4', 'FMZ 5000 / Mod 12', 'FMZ 5000 / Mod XL 21HE', 'FMZ 5000 / Mod XL 31HE', 'FMZ 5000 / Mod XL 96', 'FMZ 5000 / Mod XL 128', 'FMZ 4100 / Gab 6', 'FMZ 4100 / Gab 24', 'FMZ 4100 / Gab 24 sub', 'FMZ 4100 / Gab 32', 'FMZ 4100 / Gab 36', 'FMZ 4100 / Gab 96', 'FMZ 4100 / Gab 128', 'FMZ 3000', 'FMZ 2001'];
const AUFTRAGSARTEN = ['Wartung', 'Inspektion', 'Reparatur', 'Erweiterung', 'Sonstiges'];
const STATUS = ['geplant', 'in Arbeit', 'abgeschlossen'];
// Einstellungen aus Startdatei / mitarbeiter.js (window.MXCHECK_*)
function CFG(n) { return window['MXCHECK_' + n]; }
const START_MA = Array.isArray(CFG('MITARBEITER')) ? CFG('MITARBEITER').map(function (n) { return String(n).trim(); }).filter(Boolean) : []; // Vorbelegung neuer Datendateien aus mitarbeiter.js im Programmordner (fehlt sie: leer)
const PROFIL = CFG('PROFIL') ? '|' + CFG('PROFIL') : '';
// Interne Speicher-Schlüssel im Browser behalten bewusst den alten Namen (mxflow-…), damit vorhandene Stände weiter gefunden werden.
const LS_KEY = 'mxflow-daten-sicherung' + PROFIL;
const HANDLE_KEY = 'handle' + PROFIL;
const DATEINAME = CFG('DATEINAME') || 'mxcheck-daten.json';
const DATEISTAMM = DATEINAME.replace(/\.json$/i, ''); // Anfang aller Sicherungsnamen
const STARTDATEI = 'MX Check starten.html';
// Aktionen der Knöpfe (data-a="…"); früh angelegt, damit jeder Programmteil seine Aktionen direkt eintragen kann
const AKT = {};
const VERSION = '1.11.1-vorab.2';
// Grundversion ohne Vorab-Zusatz (1.4.0-vorab.1 → 1.4.0): so heißt der Abschnitt im Changelog
const VERSION_BASIS = VERSION.replace(/-.*$/, '');
const VERSION_TEXT = (CFG('TEST') ? 'Testversion ' : 'Version ') + VERSION; // Änderungen siehe Changelog.txt
const NAME = 'MX Check';
document.addEventListener('DOMContentLoaded', function () { const m = document.querySelector('.marke'); if (m) m.innerHTML = '<span class="logo">MX</span> Check <small class="version">' + VERSION_TEXT + '</small>'; document.title = NAME + ' ' + VERSION_TEXT; kopfKnoepfe(); });

// ---------- Einstellungen (1.4.0): Benutzer und Programmordner getrennt ----------
// Benutzer-Einstellungen (Name, Darstellung, Export-Erinnerung) gelten je Benutzer, Programmordner-Einstellungen
// (Update-Kanal, Sicherungen) für den Ordner, in dem MX Check liegt. Beides steht in einer Datei im Programmordner
// (daten/einstellungen.json, reist mit dem Stick) und als Kopie im Browser (gilt dann auch ohne Programmordner).
// Die Datendatei bleibt davon unberührt; nur das Datum des letzten Exports steht weiter dort.
// Aufbau (Version 1, so vorbereitet, dass sich die Datei später exportieren/laden lässt):
//   { version, aktuell: Benutzer-ID, spaeter, verstandenOhneName, gast: {design, exportHinweis},
//     benutzer: [{ id, maId, vorname, nachname, kuerzel, design, schrift, bereiche, exportHinweis, hinweisVerstanden, geaendert }],
//     ordner: { updateKanal, sicherungAn, sicherungAnzahl, geaendert }, geaendert }
const ES_KEY = 'mxcheck-einstellungen' + PROFIL;
const ES_DATEI = 'einstellungen.json';
const DESIGN_KEY = 'mxcheck-design'; // bis 1.3.3: Darstellung je PC; bleibt als Startwert und für den Abgleich zwischen Tabs
function esNormalisieren(e) {
  e = e && typeof e === 'object' ? e : {};
  e.version = 1; e.benutzer = Array.isArray(e.benutzer) ? e.benutzer.filter(function (b) { return b && b.id; }) : [];
  e.ordner = e.ordner && typeof e.ordner === 'object' ? e.ordner : {}; e.gast = e.gast && typeof e.gast === 'object' ? e.gast : {};
  if (!e.gast.design) { const d = lsLesen(DESIGN_KEY); if (d) e.gast.design = d; }
  if (e.aktuell && !e.benutzer.some(function (b) { return b.id === e.aktuell; })) e.aktuell = '';
  return e;
}
let ES = (function () { let t = null; try { t = JSON.parse(lsLesen(ES_KEY) || 'null'); } catch (e) { /* egal */ } return esNormalisieren(t); })();
let esTimer = null;
function esSpeichern() {
  ES.geaendert = Date.now(); esVersuche = 0;
  lsSchreiben(ES_KEY, JSON.stringify(ES));
  clearTimeout(esTimer); esTimer = setTimeout(esInOrdner, 300);
}
// 1.8.1: Einstellungsdatei lesen. Schreibt ein anderer PC sie gerade, kurz warten und noch einmal lesen: Bis 1.8.0 galt jeder Fehler als
// „noch keine Datei“, und die Einstellungen der Kollegen wurden überschrieben. Ergebnis null = es gibt wirklich keine (oder sie ist leer).
// Bleibt sie unlesbar, kommt der Fehler nach oben und es wird nichts geschrieben. Bleibt der Inhalt unbrauchbar, wird sie beiseitegelegt.
const ES_PAUSEN = [150, 300, 600, 1200, 2500];
async function esDateiLesen(dd) {
  for (let i = 0; ; i++) {
    let text = null;
    try {
      text = await mitFrist((async function () { return (await (await dd.getFileHandle(ES_DATEI)).getFile()).text(); })(), 15000, 'Zeitüberschreitung beim Lesen der Einstellungen');
      return esNormalisieren(JSON.parse(text));
    } catch (e) {
      const fehlt = e.name === 'NotFoundError'; // auch für einen Augenblick, während ein anderer PC die Datei austauscht
      if (i < (fehlt ? 2 : e.name === 'TimeoutError' ? 0 : ES_PAUSEN.length)) { await warten(ES_PAUSEN[i]); continue; }
      if (fehlt || text != null && !text.trim()) return null;
      if (text == null) throw e;
      const n = 'einstellungen_beschaedigt_' + zeitstempel() + '.json'; await dateiSchreiben(dd, n, text);
      toast('Die Einstellungsdatei im Programmordner war beschädigt und wird neu angelegt. Die alte liegt im Ordner „daten“ als „' + n + '“. Deine Kundendaten sind nicht betroffen.', 'hinweis');
      return null;
    }
  }
}
let esKette = Promise.resolve(), esVersuche = 0;
function esInOrdner() { esKette = esKette.then(esSchreiben); return esKette; } // nacheinander, nie zwei zugleich
async function esSchreiben() {
  const ordner = ordnerHandle; if (!ordner) return;
  try {
    const dd = await unterordner('daten');
    // 1.8.0: Arbeiten mehrere PCs im selben Ordner, erst die Einstellungen der anderen Benutzer dazunehmen
    const f = await esDateiLesen(dd); if (ordnerHandle !== ordner) return;
    if (f) {
      esBenutzerDazu(ES, f); if ((f.ordner.geaendert || 0) > (ES.ordner.geaendert || 0)) ES.ordner = f.ordner;
      if (esEntdoppeln(ES)) { lsSchreiben(ES_KEY, JSON.stringify(ES)); kopfBenutzer(); }
    }
    await dateiSchreiben(dd, ES_DATEI, JSON.stringify(ES, null, 1)); esVersuche = 0;
  } catch (e) { console.warn('Einstellungen nicht im Programmordner gespeichert', e); esSpaeter(); }
}
// Bis dahin stehen sie im Browser. Nach zehn Versuchen erst wieder bei der nächsten Änderung oder beim nächsten Start
function esSpaeter() { if (esVersuche++ < 10) { clearTimeout(esTimer); esTimer = setTimeout(esInOrdner, 30000); } }
// je Benutzer gewinnt der neuere Stand
function esBenutzerDazu(ziel, quelle) { quelle.benutzer.forEach(function (b) { const i = ziel.benutzer.findIndex(function (x) { return x.id === b.id; }); if (i < 0) ziel.benutzer.push(b); else if ((b.geaendert || 0) > (ziel.benutzer[i].geaendert || 0)) ziel.benutzer[i] = b; }); }
// 1.8.0: Jeder Browser vergibt eigene ids. Wählen zwei PCs denselben Namen, stand er bisher doppelt in der Datei. Gleicher Mitarbeiter
// oder gleicher Name = derselbe Benutzer. Alle PCs behalten nach derselben Regel denselben Eintrag (kleinste id), die neueren
// Einstellungen gelten, „Verstanden“ und die gemerkten Klapptexte gehen nicht verloren. true = es wurde etwas zusammengefasst
function esEntdoppeln(e) {
  let anders = false; const bleibt = [], ersatz = {}, nameVon = function (b) { return normText(benutzerName(b)); };
  // Verweis auf den Mitarbeiter richtigstellen: Zusammengeführte und unbekannte ids zeigen auf den, der jetzt gemeint ist
  if (D) e.benutzer.forEach(function (b) { const m = benutzerMa(b); if (m && b.maId !== m.id) { b.maId = m.id; anders = true; } });
  const gleich = function (a, b) {
    if (a.maId && a.maId === b.maId) return true; if (!nameVon(a) || nameVon(a) !== nameVon(b)) return false;
    return !a.maId || !b.maId || !!D && !(benutzerMa(a) && benutzerMa(b)); // zwei Kollegen mit gleichem Namen in der Mitarbeiterliste bleiben zwei
  };
  e.benutzer.forEach(function (b) {
    const a = bleibt.find(function (x) { return gleich(x, b); }); if (!a) return bleibt.push(b);
    const neuer = (b.geaendert || 0) > (a.geaendert || 0) ? b : a, alt = neuer === a ? b : a, id = a.id < b.id ? a.id : b.id, zus = Object.assign({}, alt, neuer, { id: id, maId: neuer.maId || alt.maId || '' });
    ['bereiche', 'hinweisVerstanden'].forEach(function (k) { if (!zus[k] && alt[k]) zus[k] = alt[k]; });
    ersatz[a.id] = ersatz[b.id] = id; Object.assign(a, zus); anders = true;
  });
  while (ersatz[e.aktuell] && ersatz[e.aktuell] !== e.aktuell) e.aktuell = ersatz[e.aktuell];
  const weniger = bleibt.length < e.benutzer.length; e.benutzer = bleibt; if (weniger) esEntdoppeln(e); // erst zusammengefasst kann ein Dritter dazu passen
  return anders;
}
// Programmordner gewählt: Datei lesen und mit dem Stand im Browser zusammenführen (je Benutzer gewinnt der neuere Stand)
async function esAusOrdner() {
  if (!ordnerHandle) return;
  let f = null, lesbar = true;
  try { f = await esDateiLesen(await unterordner('daten')); } catch (e) { console.warn('Einstellungen im Programmordner nicht lesbar', e); lesbar = false; }
  if (f) {
    const lokal = ES; const erg = esNormalisieren(kopie(f));
    esBenutzerDazu(erg, lokal);
    // 1.6.0: gemerkte Klapptexte nicht verlieren, wenn der gültige Stand noch keine kennt
    const vonAlt = function (ziel, quelle) { if (ziel && quelle && !ziel.bereiche && quelle.bereiche) ziel.bereiche = quelle.bereiche; };
    erg.benutzer.forEach(function (b) { [lokal, f].forEach(function (q) { vonAlt(b, q.benutzer.find(function (x) { return x.id === b.id; })); }); }); vonAlt(erg.gast, lokal.gast);
    if ((lokal.ordner.geaendert || 0) > (erg.ordner.geaendert || 0)) erg.ordner = lokal.ordner;
    // Wer zuletzt an diesem Stick gearbeitet hat, steht in der Datei; fehlt dort jemand, gilt der Stand im Browser
    // 1.8.0: Hat ein anderer PC den Namen dort eingetragen, bleibt hier der Benutzer dieses PCs. Ist an diesem PC noch niemand
    // angemeldet und der Eingetragene arbeitet gerade woanders, wird nach dem Namen gefragt.
    const fremd = erg.aktuell && erg.aktuellVon && erg.aktuellVon !== geraet();
    if (lokal.aktuell && (!erg.aktuell || fremd)) erg.aktuell = lokal.aktuell;
    else if (fremd && await offenArbeitet(erg.benutzer.find(function (b) { return b.id === erg.aktuell; }))) { erg.aktuell = ''; erg.spaeter = false; }
    if (!erg.verstandenOhneName && lokal.verstandenOhneName) erg.verstandenOhneName = lokal.verstandenOhneName;
    if (lokal.spaeter && !erg.aktuell) erg.spaeter = true;
    if (erg.aktuell) erg.aktuellVon = geraet();
    esEntdoppeln(erg); ES = esNormalisieren(erg);
  }
  lsSchreiben(ES_KEY, JSON.stringify(ES));
  if (lesbar) await esInOrdner(); else esSpaeter(); // unlesbar: nicht überschreiben, später noch einmal
  designAnwenden(); kopfBenutzer();
}
function benutzer() { return ES.benutzer.find(function (b) { return b.id === ES.aktuell; }) || null; }
// Benutzer-Einstellung (Gast = ohne Namen); Programmordner-Einstellung
function bEinst(k) { const b = benutzer(); const q = b || ES.gast; return q[k]; }
function bEinstSetzen(k, v) { const b = benutzer(); if (b) { b[k] = v; b.geaendert = Date.now(); } else ES.gast[k] = v; esSpeichern(); }
function oEinst(k) { return ES.ordner[k]; }
function oEinstSetzen(k, v) { ES.ordner[k] = v; ES.ordner.geaendert = Date.now(); esSpeichern(); }

// ---------- Darstellung: Hell / Dunkel / wie Windows (1.1.0) ----------
// Gilt ab 1.4.0 je Benutzer (vorher je PC). Exporte (PDF/Excel) und Druck bleiben immer hell.
const DESIGNS = { auto: 'Wie Windows', hell: 'Hell', dunkel: 'Dunkel' };
const SVG = function (inhalt) { return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inhalt + '</svg>'; };
// kleine Linien-Symbole vor einem Text (Status nie nur über die Farbe, 1.6.0)
const SYM = function (inhalt) { return '<svg class="sym" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inhalt + '</svg>'; };
// Der eine Pfeil zum Aufklappen (1.10.1): dünner Winkel, zeigt nach rechts, offen nach unten. Bei <details> kommt er aus style.css von selbst
const WINKEL = '<i class="winkel" aria-hidden="true"></i>';
const ICONS = {
  haken: SYM('<path d="M3 8.5l3.2 3.2L13 4.8"/>'),
  kreis: SYM('<circle cx="8" cy="8" r="5.2"/>'),
  halb: SYM('<circle cx="8" cy="8" r="5.2"/><path d="M8 2.8a5.2 5.2 0 0 1 0 10.4z" fill="currentColor"/>'),
  strich: SYM('<path d="M3.5 8h9"/>'),
  uhr: SYM('<circle cx="8" cy="8" r="5.6"/><path d="M8 5v3.2l2 1.3"/>'),
  warnung: SYM('<path d="M8 2.4l6 10.8H2z"/><path d="M8 6.6v3M8 11.5v.1"/>'),
  hell: SVG('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  dunkel: SVG('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  auto: SVG('<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>'),
  person: SVG('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  glocke: SVG('<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
  zahnrad: SVG('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>')
};
function designWahl() { const v = bEinst('design'); return DESIGNS[v] ? v : 'auto'; }
const dunkelAbfrage = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function designAnwenden() {
  schriftAnwenden();
  const w = designWahl(); const dunkel = w === 'dunkel' || (w === 'auto' && !!(dunkelAbfrage && dunkelAbfrage.matches));
  document.documentElement.classList.toggle('dunkel', dunkel);
  const b = document.getElementById('designKnopf');
  if (b) { b.innerHTML = ICONS[w]; b.title = 'Darstellung: ' + DESIGNS[w] + (w === 'auto' ? ' (zurzeit ' + (dunkel ? 'dunkel' : 'hell') + ')' : '') + ' – klicken zum Wechseln'; }
}
// Schriftgröße (1.6.0): vergrößert die ganze Oberfläche, je Benutzer. Strg + Mausrad des Browsers geht weiterhin zusätzlich.
const SCHRIFTEN = { normal: { t: 'Normal', f: 1 }, gross: { t: 'Größer', f: 1.15 }, sehrgross: { t: 'Sehr groß', f: 1.3 } };
// 1.8.1: Jeder Ausdruck (auch Strg+P) ist hell, sonst stünde blasse Schrift auf weißem Papier
window.addEventListener('beforeprint', function () { document.documentElement.classList.remove('dunkel'); });
window.addEventListener('afterprint', designAnwenden);
function schriftWahl() { const v = bEinst('schrift'); return SCHRIFTEN[v] ? v : 'normal'; }
function schriftAnwenden() { const f = SCHRIFTEN[schriftWahl()].f; document.documentElement.style.zoom = f === 1 ? '' : f; document.documentElement.style.setProperty('--zoom', f); kopfAnpassen(); }
// Kopfzeile: Reicht der Platz nicht (kleines Fenster, große Schrift), wird sie in Stufen schmaler – zuerst der Speicherstand nur als Symbol
const KOPF_STUFEN = ['eng', 'enger', 'winzig'];
function kopfAnpassen() {
  const hd = document.querySelector('header'); if (!hd) return;
  KOPF_STUFEN.forEach(function (s) { hd.classList.remove(s); });
  KOPF_STUFEN.forEach(function (s) { if (hd.scrollWidth > hd.clientWidth) hd.classList.add(s); });
}
window.addEventListener('resize', function () { kopfAnpassen(); });
function designSetzen(w) { bEinstSetzen('design', w); lsSchreiben(DESIGN_KEY, w); designAnwenden(); if (D && /^#\/einstellungen/.test(location.hash)) neuZeichnen(); }
designAnwenden();
if (dunkelAbfrage) { const f = function () { if (designWahl() === 'auto') designAnwenden(); }; if (dunkelAbfrage.addEventListener) dunkelAbfrage.addEventListener('change', f); else if (dunkelAbfrage.addListener) dunkelAbfrage.addListener(f); }
// anderer Tab hat Einstellungen geändert (z. B. Darstellung oder Benutzer gewechselt)
window.addEventListener('storage', function (e) { if (e.key === ES_KEY && e.newValue) { try { ES = esNormalisieren(JSON.parse(e.newValue)); } catch (x) { return; } designAnwenden(); kopfBenutzer(); } });
function kopfKnoepfe() {
  const fb = document.getElementById('fbKnopf'); if (!fb || document.getElementById('designKnopf')) return;
  const d = document.createElement('button'); d.type = 'button'; d.id = 'designKnopf'; d.className = 'kopficon';
  d.onclick = function () { const folge = { hell: 'dunkel', dunkel: 'auto', auto: 'hell' }; designSetzen(folge[designWahl()]); toast('Darstellung: ' + DESIGNS[designWahl()]); };
  const z = document.createElement('a'); z.id = 'einstKnopf'; z.className = 'kopficon'; z.href = '#/einstellungen'; z.title = 'Einstellungen'; z.innerHTML = ICONS.zahnrad;
  // 1.4.0: Name des Benutzers im Kopf, Klick = Benutzer wechseln
  const bk = document.createElement('button'); bk.type = 'button'; bk.id = 'benutzerKnopf'; bk.className = 'benutzerknopf';
  bk.onclick = function () { if (D) benutzerWechselnDialog(); };
  fb.parentNode.insertBefore(bk, fb);
  // 1.9.0: Infocenter (Glocke) und Menüpunkt „Fälligkeiten“, beides in fristen.js
  const gw = document.createElement('span'), g = document.createElement('button'); gw.className = 'infowrap'; g.type = 'button'; g.id = 'glocke'; g.className = 'kopficon'; g.setAttribute('aria-expanded', 'false'); g.onclick = infoAuf; gw.appendChild(g); fb.parentNode.insertBefore(gw, fb); infoGlocke();
  const au = document.querySelector('nav a[data-bereich="auftraege"]'); if (au) au.insertAdjacentHTML('afterend', '<a href="#/faelligkeiten" data-bereich="faelligkeiten">Fälligkeiten</a>');
  fb.parentNode.insertBefore(d, fb); fb.parentNode.insertBefore(z, fb);
  // 1.4.0: Mitarbeiter stehen unter Einstellungen (die Startdatei wird bei Updates nicht ersetzt, darum hier ausblenden)
  const ma = document.querySelector('nav a[data-bereich="mitarbeiter"]'); if (ma) ma.remove();
  kopfSuche(); designAnwenden(); kopfBenutzer();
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
let aenderungNr = 0; // zählt Änderungen, damit eine Eingabe während des Speicherns nicht als gespeichert gilt
// 1.11.0: Eine große Datendatei zu schreiben dauert spürbar. Darum wartet MX Check bei ihr, bis 2,5 s nichts mehr geändert wurde, damit zügiges
// Abhaken nicht hakt, aber höchstens 15 s. Kleine Dateien (fast alle) speichern wie bisher nach 0,5 s.
const GROSSE_DATEI = { ab: 5e6, ruhe: 2500, hoechstens: 15000 };
let datenGroesse = 0, wartetSeit = 0;
function speicherPause() { return datenGroesse < GROSSE_DATEI.ab ? 500 : Math.max(0, Math.min(GROSSE_DATEI.ruhe, wartetSeit + GROSSE_DATEI.hoechstens - Date.now())); }
function speichern() { typenVergessen(); dirty = true; aenderungNr++; nachZahl = 0; wartetSeit = wartetSeit || Date.now(); statusAnzeigen(); clearTimeout(saveTimer); saveTimer = setTimeout(jetztSpeichern, speicherPause()); }
// Fenster verdeckt oder geschlossen: nicht mehr warten
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && D && wartetSeit && !saving) jetztSpeichern(); });
// 1.4.3: Die Kopie im Browser liegt in IndexedDB (viel Platz) statt in localStorage (ca. 5 MB, geteilt von allen
// MX-Check-Ordnern eines PCs). Ohne Datendatei ist sie der einzige Speicherort, mit Datendatei die Zwischenablage,
// falls die Datei gerade nicht erreichbar ist (Stick abgezogen, Netzlaufwerk weg).
const IDB_DATEN = 'daten' + PROFIL, IDB_UNGESP = 'ungespeichert' + PROFIL;
let dateiWegSeit = 0, dateiWegToast = null, dateiWegTimer = null; // solange die Datendatei nicht erreichbar ist (+ rote Meldung)
async function browserKopieSchreiben(json) {
  try { if (SICH_TEST.idbStoerung) throw new Error('simuliert: IndexedDB voll'); await kvSetPruefen(IDB_DATEN, json); }
  catch (e) {
    // seltener Notfall: auch IndexedDB scheitert → wie bisher localStorage versuchen
    console.warn('Kopie im Browser (IndexedDB) nicht gespeichert', e);
    return lsSchreiben(LS_KEY, json);
  }
  if (lsLesen(LS_KEY) != null) lsLoeschen(LS_KEY); // alter Platz wird frei
  return true;
}
// Gespeicherter Stand im Browser: IndexedDB, sonst (bis 1.4.2) localStorage – bei beiden der neuere
async function browserKopieLesen() {
  let a = null; try { a = await kvGet(IDB_DATEN); } catch (e) { a = null; } const b = lsLesen(LS_KEY);
  if (!a || !b) return a || b || null;
  const zeit = function (t) { try { return (JSON.parse(t).meta || {}).gespeichert || ''; } catch (e) { return ''; } };
  return zeit(b) > zeit(a) ? b : a;
}
async function dateiSchreibenMitFrist(json) {
  if (SICH_TEST.dateiStoerung) { const e = new Error('simuliert: Datei nicht gefunden'); e.name = 'NotFoundError'; throw e; }
  const hd = fileHandle, schreiben = function () { return mitFrist((async function () { const w = await hd.createWritable(); await w.write(json); await w.close(); })(), dateiFrist(json.length), 'Zeitüberschreitung beim Schreiben'); };
  // 1.8.0: ein zweiter Versuch, falls ein anderer PC die Datei gerade in dem Moment offen hat
  try { await schreiben(); } catch (e) { if (/^(NotFoundError|TimeoutError|NotAllowedError)$/.test(e.name)) throw e; await warten(400); await schreiben(); }
  dateiStandSetzen(hd, await hd.getFile().catch(function () { return null; }), json);
}
// 1.8.0: Vor dem Schreiben nachsehen, ob ein anderer PC inzwischen gespeichert hat, und zusammenführen (gemeinsam.js).
// o.ersetzen: Stand der Datei bewusst ersetzen (Sicherung wiederherstellen, „speichern unter“) · o.nach: aus der Nachkontrolle
async function jetztSpeichern(o) {
  const ersetzen = !!(o && o.ersetzen);
  if (ersetzen) while (saving) await warten(50);
  if (saving) { clearTimeout(saveTimer); saveTimer = setTimeout(jetztSpeichern, 300); return; }
  clearTimeout(saveTimer); wartetSeit = 0; saving = true; let leseFehler = null;
  if (modus === 'datei' && fileHandle && !ersetzen && !SICH_TEST.dateiStoerung) {
    const hd = fileHandle, d0 = D; let neu = null;
    try { neu = await dateiNachsehen(OFFEN.andere.length > 0, function () { return browserKopieSchreiben(JSON.stringify(D)); }); } catch (e) { leseFehler = e; }
    if (D !== d0 || fileHandle !== hd) { saving = false; return jetztSpeichern(); } // inzwischen andere Datendatei geöffnet
    if (neu) dateiStandDazu(neu);
  }
  const nr = aenderungNr; D.meta.gespeichert = new Date().toISOString();
  const json = JSON.stringify(D); zuletztGesehen = json; datenGroesse = json.length;
  const browserOk = await browserKopieSchreiben(json);
  SICH_STATUS.lsZuGross = !browserOk;
  try { if (window.BroadcastChannel) kanal().postMessage(json); } catch (e) { /* egal */ }
  if (modus === 'datei' && fileHandle) {
    try {
      if (leseFehler) throw leseFehler; // nicht blind überschreiben
      await dateiSchreibenMitFrist(json); if (nr === aenderungNr) dirty = false;
      if (dateiWegSeit) dateiWiederDa();
      nachkontrollePlanen();
    } catch (e) { console.error(e); dateiNichtErreichbar(e, browserOk); }
  } else if (browserOk && nr === aenderungNr) dirty = false;
  if (!browserOk && !SICH_STATUS.lsGemeldet) {
    SICH_STATUS.lsGemeldet = true;
    if (modus === 'datei') toast('Die Zusatzkopie im Browser ließ sich nicht speichern. Die Datendatei ist davon nicht betroffen.', 'hinweis');
    else toast('Speichern im Browser nicht möglich (Speicher voll). Bitte jetzt eine Datendatei anlegen oder die Daten exportieren – sonst gehen Änderungen verloren.', 'fehler');
  }
  saving = false; statusAnzeigen();
}
// 1.4.3: Datendatei während der Arbeit weg → Änderungen bleiben im Browser, rote Meldung mit „Erneut versuchen“,
// alle 5 s automatisch nachspeichern; danach grüne Bestätigung.
const DATEI_WEG_TEXT = 'Datendatei nicht erreichbar. Deine Änderungen sind vorläufig im Browser gesichert. Bitte das Laufwerk wieder verbinden (Stick einstecken bzw. Netzwerk prüfen) und MX Check offen lassen – danach wird automatisch nachgespeichert.';
function dateiNichtErreichbar(e, browserOk) {
  if (!browserOk) { toast('Speichern fehlgeschlagen: Datendatei nicht erreichbar und Kopie im Browser nicht möglich. Bitte MX Check offen lassen und das Laufwerk wieder verbinden.', 'fehler'); }
  kvSet(IDB_UNGESP, Date.now()).catch(function () {});
  dateiWegSeit = dateiWegSeit || Date.now();
  if (!dateiWegToast) dateiWegToast = toast(DATEI_WEG_TEXT, 'fehler', { aktionen: [{ t: 'Erneut versuchen', f: function () { dateiWegToast = null; return jetztSpeichern(); } }] });
  if (!dateiWegTimer) dateiWegTimer = setInterval(function () { if (!saving) jetztSpeichern(); }, 5000);
}
function dateiWiederDa() {
  clearInterval(dateiWegTimer); dateiWegTimer = null;
  dateiWegSeit = 0; VERB.fehler = 0; VERB.weg = false; if (dateiWegToast && dateiWegToast.schliessen) dateiWegToast.schliessen(); dateiWegToast = null;
  kvSet(IDB_UNGESP, null).catch(function () {});
  toast('Wieder verbunden – alle Änderungen gespeichert.', 'ok');
}
window.addEventListener('beforeunload', function (e) { if (dirty) { if (D && wartetSeit && !saving) jetztSpeichern(); e.preventDefault(); e.returnValue = ''; } });

// ---------- Mehrere Fenster/Tabs gleichzeitig (1.0.2) ----------
// Ist MX Check in zwei Tabs/Fenstern offen, hielt bisher jeder Tab seinen eigenen Stand: Anzeigen (z. B. Ist/Rest im
// Kundenblatt) blieben alt, und das Speichern im anderen Tab überschrieb frisch erfasste Zeiten. Jetzt übernimmt jeder Tab
// Änderungen der anderen (pro Datensatz der neuere Stand, wie beim Import) und zeichnet die Ansicht neu.
let zuletztGesehen = '', auffrischen = false;
function ansichtAuffrischen() {
  const ae = document.activeElement; const dlg = $('#dialog'), fbd = $('#fbDialog'), mad = $('#maDialog');
  if ((ae && ae.closest && ae.closest('#main') && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) || (dlg && dlg.open) || (fbd && fbd.open) || (mad && mad.open)) { auffrischen = true; return; }
  auffrischen = false; neuZeichnen();
}
function fremdenStandUebernehmen(txt) {
  if (!D || !txt || txt === zuletztGesehen) return;
  zuletztGesehen = txt; let f; try { f = JSON.parse(txt); } catch (e) { return; }
  fremdenStandDazu(f);
}
async function fremdenStandPruefen() {
  if (!D || saving || dateiWegSeit) return;
  if (modus === 'datei' && fileHandle) return nachkontrolle();
  let txt = null; try { txt = await browserKopieLesen(); } catch (e) { return; }
  fremdenStandUebernehmen(txt);
}
// 1.4.3: Die Browser-Kopie liegt in IndexedDB (kein storage-Ereignis mehr) → andere Tabs per BroadcastChannel informieren
let kanalObj = null;
function kanal() { if (!kanalObj) { kanalObj = new BroadcastChannel('mxcheck-daten' + PROFIL); kanalObj.onmessage = function (e) { if (typeof e.data === 'string') fremdenStandUebernehmen(e.data); }; } return kanalObj; }
if (window.BroadcastChannel) kanal();
window.addEventListener('storage', function (e) { if (e.key === LS_KEY && e.newValue) fremdenStandUebernehmen(e.newValue); });
window.addEventListener('focus', fremdenStandPruefen);
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') fremdenStandPruefen(); });
document.addEventListener('focusout', function () { if (auffrischen) setTimeout(function () { if (auffrischen) ansichtAuffrischen(); }, 50); });
document.addEventListener('close', function (e) { if (auffrischen && e.target && (e.target.id === 'dialog' || e.target.id === 'fbDialog' || e.target.id === 'maDialog')) setTimeout(ansichtAuffrischen, 50); }, true);

let idbVerbindung = null;
function idb() { if (idbVerbindung) return Promise.resolve(idbVerbindung); return new Promise(function (res, rej) { const r = indexedDB.open('mxflow', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { idbVerbindung = r.result; idbVerbindung.onclose = function () { idbVerbindung = null; }; idbVerbindung.onversionchange = function () { idbVerbindung.close(); idbVerbindung = null; }; res(r.result); }; r.onerror = function () { rej(r.error); }; }); }
// wie kvSet, meldet aber Fehler (z. B. Speicher voll) – für die Kopie der Daten
async function kvSetPruefen(k, v) { const db = await idb(); return new Promise(function (res, rej) { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); }; tx.onabort = function () { rej(tx.error || new Error('abgebrochen')); }; }); }
async function kvSet(k, v) { const db = await idb(); return new Promise(function (res) { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = res; }); }
async function kvGet(k) { const db = await idb(); return new Promise(function (res) { const r = db.transaction('kv', 'readonly').objectStore('kv').get(k); r.onsuccess = function () { res(r.result); }; r.onerror = function () { res(null); }; }); }
async function kvKeys() { const db = await idb(); return new Promise(function (res) { const r = db.transaction('kv', 'readonly').objectStore('kv').getAllKeys(); r.onsuccess = function () { res(r.result || []); }; r.onerror = function () { res([]); }; }); }
const fsOk = typeof window.showOpenFilePicker === 'function';
const JSON_TYP = [{ description: 'MX Check Daten', accept: { 'application/json': ['.json'] } }];

// ---------- Programmordner und Datendatei ----------
// Programmordner: einmal pro PC wählen, darin Unterordner "daten" und "feedback"
const ORDNER_KEY = 'ordner' + PROFIL;
const UEBUNG_KEY = 'uebung'; // + PROFIL: dieser Programmordner ist ein Übungsordner
const ORDNER_GLOBAL = 'ordner_zuletzt' + (CFG('TEST') ? '_test' : '');
let ordnerHandle = null;
function zeitstempel() { const d = new Date(); return iso(d) + '_' + zwei(d.getHours()) + zwei(d.getMinutes()); }
async function unterordner(name) { return ordnerHandle.getDirectoryHandle(name, { create: true }); }
async function dateiSchreiben(dirHd, name, text) { const fh = await dirHd.getFileHandle(name, { create: true }); const w = await fh.createWritable(); await w.write(text); await w.close(); return fh; }
async function dateiLaden(handle) {
  startSchritt(3);
  const datei = await handle.getFile(), txt = await datei.text();
  let roh = null; try { roh = txt.trim() ? JSON.parse(txt) : null; } catch (e) { throw new Error('Die Datei „' + handle.name + '“ ist keine gültige MX-Check-Datendatei.'); }
  if (CFG('UEBUNG') && !uebungsDaten(roh)) throw new Error('„' + handle.name + '“ enthält keine Übungsdaten. Echte Daten öffnest du in deinem normalen MX Check.');
  // Datendatei aus einer anderen Programmversion: vor der Umstellung eine Sicherungskopie anlegen
  // 1.4.1: Sicherungen älterer Versionen in Unterordner einsortieren und alte aufräumen (vor der neuen Sicherung)
  const fensterDa = !!document.getElementById('startFenster'); // 1.8.0: Ordnerwechsel im laufenden Programm: nur der normale Start schließt das Fenster selbst
  startSchritt(4);
  let sort = null; if (ordnerHandle) { try { sort = await sicherungenEinsortieren(function (i, n) { startFenster((startLaeuft ? 'Schritt 4 von 5: ' : '') + 'Sicherungen werden neu geordnet (' + i + ' von ' + n + ') …', Math.round(i / n * 100)); }); } catch (e) { console.warn('Sicherungen nicht einsortiert', e); } if (!fensterDa) startFenster(); }
  let sich = null;
  // 1.7.0: auch, solange noch alte Planungseinträge zu löschen sind (Krank, Urlaub, Schulung). Ohne Sicherung bleiben sie bis zum nächsten Öffnen.
  const persoenlich = planPersoenlich(roh);
  if (roh && ((roh.meta || {}).appVersion !== VERSION || persoenlich)) sich = await sicherungAnlegen(txt, 'vor-v' + VERSION);
  const vorherV = roh ? (roh.meta || {}).appVersion : null;
  D = normalisieren(roh || leer(), { planLassen: persoenlich && ordnerHandle && !sich }); D.meta.appVersion = VERSION; fileHandle = handle; modus = 'datei'; dateiStandSetzen(handle, datei, txt);
  // 1.4.3: Blieben beim letzten Mal Änderungen nur im Browser (Datendatei war nicht erreichbar), jetzt übernehmen
  let nachgeholt = null;
  try {
    if (await kvGet(IDB_UNGESP)) { const t = await kvGet(IDB_DATEN); if (t) nachgeholt = zusammenfuehren(JSON.parse(t)); await kvSet(IDB_UNGESP, null); }
  } catch (e) { console.warn('Browser-Stand nicht übernommen', e); }
  if (nachgeholt && (nachgeholt.neu || nachgeholt.aktualisiert)) setTimeout(function () { toast('Nicht gespeicherte Änderungen vom letzten Mal aus dem Browser übernommen (' + nachgeholt.neu + ' neu, ' + nachgeholt.aktualisiert + ' geändert).', 'ok', { bleibt: true }); }, 500);
  startSchritt(5);
  await kvSet(HANDLE_KEY, handle);
  await jetztSpeichern();
  $('#start').hidden = true; route(); toast('Datendatei „' + handle.name + '“ verbunden' + (sich ? ' (Sicherung der alten Version angelegt)' : ''));
  if (sort && (sort.verschoben || sort.entfernt)) setTimeout(function () { toast('Sicherungen neu geordnet: ' + sort.verschoben + ' Dateien in Unterordner einsortiert, ' + sort.entfernt + ' ältere entfernt (Einstellungen → Sicherungen).', 'ok'); }, 3200);
  nachDemStart(vorherV); exportBandZeigen(); taeglicheSicherung(false);
  setTimeout(programmSicherungVorab, 15000); offenStarten();
}
// Zugriff auf einen Ordner oder eine Datei prüfen, sonst danach fragen
async function zugriffErlaubt(hd, mode) { return (await hd.queryPermission({ mode: mode })) === 'granted' || (await hd.requestPermission({ mode: mode })) === 'granted'; }
async function istProgrammordner(dir) {
  try { await dir.getFileHandle(STARTDATEI); return true; } catch (e) { return false; }
}
// Datendatei im Ordner "daten" (null, wenn es noch keine gibt)
async function datendateiImOrdner(dd) {
  try { return await dd.getFileHandle(DATEINAME); } catch (e) { return null; }
}
async function ordnerVorhanden(dir) { try { for await (const k of dir.keys()) { break; } return true; } catch (e) { return e.name !== 'NotFoundError'; } }
// Eigenes Fenster als Rückfrage. Liefert den Wert des Knopfes, '' bei Esc
function nachfragen(html) { return new Promise(function (res) { dialog(html, null); const dlg = $('#dialog'); dlg.onclose = function () { res(dlg.returnValue); }; }); }
// 1.8.0: gemeinsame Prüfung für Startfenster und Einstellungen. Bis hierhin wird im Ordner nichts angelegt und nichts gemerkt.
// Ergebnis: 'ok', 'anderer' (gleich einen anderen wählen) oder '' (abgelehnt oder abgebrochen)
async function ordnerPruefen(dir) {
  if (!(await zugriffErlaubt(dir, 'readwrite'))) { toast('Zugriff auf den Ordner wurde nicht erlaubt.', 'fehler'); return ''; }
  startSchritt(1, 'pruefen');
  const ueb = !!CFG('UEBUNG'), leiste = function (mehr) { return '<div class="leiste"><button class="btn primaer" value="anderer">Anderen Ordner wählen …</button>' + (mehr || '') + '<button class="btn dezent" value="abbr">Abbrechen</button></div>'; };
  const inUebung = uebungsText(await ordnerDaten(dir));
  if (ueb && !inUebung) { toast('„' + dir.name + '“ ist nicht der Übungsordner. Bitte den Ordner wählen, aus dem du dieses MX Check gestartet hast.', 'fehler'); return ''; }
  if (ueb === inUebung && await istProgrammordner(dir)) return 'ok';
  startFenster(); // sonst liegt es über der Rückfrage
  const w = await nachfragen(ueb !== inUebung ?
    '<h3>Das ist der Übungsordner</h3><div class="hinweisbox pruefen"><b>Im Ordner „' + h(dir.name) + '“ liegen nur erfundene Übungsdaten.</b><p>Hier arbeitest du mit deinen echten Kunden. Zum Üben öffnest du „MX Check starten.html“ direkt im Übungsordner.</p></div>' + leiste() :
    '<h3>Ist das der richtige Ordner?</h3><div class="hinweisbox pruefen"><b>Im Ordner „' + h(dir.name) + '“ liegt „MX Check starten.html“ nicht.</b><p>Wähle den Ordner, in dem du diese Datei geöffnet hast. Nicht den Ordner darüber und nicht „app“ oder „daten“ darin.</p></div>' +
      leiste('<button class="btn" value="trotzdem" title="MX Check legt dort die Ordner „daten“ und „feedback“ an">Trotzdem verwenden</button>'));
  return w === 'trotzdem' ? 'ok' : w === 'anderer' ? w : '';
}
// Text der Datendatei in einem Ordner, '' ohne Datei
async function ordnerDaten(dir) { try { return await (await (await (await dir.getDirectoryHandle('daten')).getFileHandle(DATEINAME)).getFile()).text(); } catch (e) { return ''; } }
// Den Übungsordner nie als Quelle für „Daten übernehmen?“ merken
async function ordnerMerken(dir) {
  ordnerHandle = dir; await kvSet(ORDNER_KEY, dir); if (CFG('UEBUNG')) return kvSet(UEBUNG_KEY + PROFIL, true);
  const alt = await kvGet(ORDNER_GLOBAL).catch(function () { return null; });
  if (alt && !(await alt.isSameEntry(dir).catch(function () { return false; }))) await kvSet(ORDNER_GLOBAL + '_vorher', alt);
  await kvSet(ORDNER_GLOBAL, dir);
}
async function ordnerOeffnen(dir) {
  const p = await ordnerPruefen(dir); if (p !== 'ok') return p ? ordnerWaehlen() : undefined;
  startSchritt(2);
  await ordnerMerken(dir);
  // 1.4.1: zweiter Sicherungsort – Zugriff beim Start nur fragen, wenn heute noch keine Kopie dorthin ging (Edge merkt sich den Zugriff nicht)
  if (!sich2HeuteKopiert()) await sich2Zugriff(true);
  const dd = await unterordner('daten'); await unterordner('feedback');
  await esAusOrdner(); // 1.4.0: Einstellungen aus dem Programmordner (Benutzer, Update-Kanal, Sicherung)
  const fh = await datendateiImOrdner(dd);
  if (fh) return dateiLaden(fh);
  // Noch keine Datendatei im Ordner: vorhandene Daten anbieten
  const optionen = [];
  // alle bekannten Datendateien und Ordner auf diesem PC (auch aus anderen Programmordnern/Versionen)
  const alleKeys = await kvKeys().catch(function () { return []; }), ueb = alleKeys.filter(function (k) { return String(k).indexOf(UEBUNG_KEY) === 0; }).map(function (k) { return k.slice(UEBUNG_KEY.length); });
  const ausUebung = function (k) { return ueb.some(function (p) { return p && String(k).slice(-p.length) === p; }); }, keys = alleKeys.filter(function (k) { return !ausUebung(k); });
  const gesehen = [];
  const schonDa = async function (hd) { for (let i = 0; i < gesehen.length; i++) { if (await gesehen[i].isSameEntry(hd).catch(function () { return false; })) return true; } gesehen.push(hd); return false; };
  const handleKeys = [HANDLE_KEY].concat(keys.filter(function (k) { return /^handle/.test(k) && k !== HANDLE_KEY; }));
  for (const k of handleKeys) { const hd = await kvGet(k).catch(function () { return null; }); if (hd && !(await schonDa(hd))) optionen.push({ t: 'Datendatei „' + hd.name + '“' + (k === HANDLE_KEY ? ' (zuletzt hier verwendet)' : (/test/i.test(hd.name) ? ' (Testversion)' : '')), hd: hd }); }
  const ordnerKeys = [ORDNER_GLOBAL + '_vorher', ORDNER_GLOBAL].concat(keys.filter(function (k) { return /^ordner/.test(k); }));
  for (const k of ordnerKeys) { const od = await kvGet(k).catch(function () { return null; }); if (od && !(await od.isSameEntry(dir).catch(function () { return false; })) && !(await schonDa(od))) optionen.push({ t: 'Daten aus Programmordner „' + od.name + '“', ordner: od }); }
  { const t = await browserKopieLesen(); if (t) optionen.push({ t: 'Gespeicherter Stand im Browser', text: t }); }
  for (const k of keys.filter(function (k) { return /^daten/.test(k) && k !== IDB_DATEN; })) { const t = await kvGet(k).catch(function () { return null; }); if (typeof t === 'string' && t) optionen.push({ t: 'Gespeicherter Stand im Browser (andere Programmkopie)', text: t }); }
  Object.keys(localStorage).filter(function (k) { return /^mxflow-daten-sicherung/.test(k) && k !== LS_KEY && !ausUebung(k); }).forEach(function (k) { const t = localStorage.getItem(k); if (t) optionen.push({ t: 'Gespeicherter Stand im Browser (andere Programmkopie)', text: t }); });
  startFenster(); // 1.4.1: Startfenster weg, sonst liegt es über dem Auswahlfenster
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
    if (o.hd) { if (!(await zugriffErlaubt(o.hd, 'read'))) return toast('Kein Zugriff auf die alte Datei. Bitte erneut versuchen.', 'fehler'); text = await (await o.hd.getFile()).text(); }
    if (o.ordner) {
      if ((await o.ordner.requestPermission({ mode: 'read' })) !== 'granted') return toast('Kein Zugriff auf den alten Ordner.', 'fehler');
      const od = await o.ordner.getDirectoryHandle('daten'); let f = null;
      for await (const eintrag of od.values()) { if (eintrag.kind === 'file' && /\.json$/i.test(eintrag.name) && (!f || eintrag.name === DATEINAME)) f = eintrag; }
      if (!f) return toast('Im alten Ordner wurde keine Datendatei gefunden.', 'fehler'); text = await (await f.getFile()).text();
    }
    if (uebungsText(text)) return toast('Das sind Übungsdaten, die übernimmt MX Check hier nicht. Bitte noch einmal starten und etwas anderes wählen.', 'fehler');
    await neuAnlegen(text); toast('Daten übernommen. Das Original wurde nicht verändert.', 'ok');
  });
}
async function ordnerWaehlen() { return ordnerOeffnen(await window.showDirectoryPicker({ id: 'mxflow-programm', mode: 'readwrite' })); }
// 1.4.1: Startfenster – sofort sichtbar nach „Starten“, sperrt weitere Klicks (sonst lief der Start bei Doppelklick zweimal)
let startLaeuft = false;
// Startfenster zeigen (text), mit Balken (prozent) oder schließen (ohne Angaben)
function startFenster(text, prozent) {
  let el = document.getElementById('startFenster');
  if (text === undefined) { clearInterval(START.uhr); START.uhr = null; START.hilfe = null; if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'startFenster'; el.className = 'updfenster';
    el.innerHTML = '<div class="updbox startschritte"><h3>MX Check startet …</h3><div class="schritt"><span class="updtext" role="status"></span><span class="zeit"></span></div><div class="balken breit" hidden><i></i></div><div class="hinweisbox pruefen" role="alert" hidden></div></div>';
    document.body.appendChild(el);
  }
  el.querySelector('.updtext').textContent = text;
  el.querySelector('.balken').hidden = prozent == null; if (prozent != null) el.querySelector('.balken i').style.width = prozent + '%';
  if (!START.uhr) startHinweis(prozent == null ? null : ['Bitte den Browser nicht schließen, bis MX Check gestartet ist.']);
}
// 1.8.1: Das Startfenster nennt den laufenden Schritt. Dauert einer länger als 10 Sekunden, kommen die Sekunden und ein Rat dazu.
// So zeigt ein Bildschirmfoto, woran es hängt. „Neu laden“ nur, solange an der Datendatei noch nichts geschrieben wird (Schritt 1 bis 3).
const START = { seit: 0, uhr: null, hilfe: null, geduld: 10000 };
const START_LADEN = 'Liegt MX Check auf einem Stick oder Netzlaufwerk, prüfe, ob es erreichbar ist. Hilft „Neu laden“ nicht, schließe alle Fenster des Browsers und starte MX Check neu. An deinen Daten wurde noch nichts geändert.';
const START_WARTEN = 'Bitte lass den Browser offen und warte noch einen Moment. Beim Zugriff auf externe Speicherorte wie Stick oder Netzlaufwerk kann das vorkommen.';
const startErlaubnis = function (worauf) { return ['Der Browser wartet auf deine Erlaubnis', 'Schau nach, ob oben im Fenster oder hinter einem anderen Fenster nach dem Zugriff auf ' + worauf + ' gefragt wird, und erlaube ihn. Ist nichts zu sehen, hilft „Neu laden“.', true]; };
const START_SCHRITTE = { // Text, dann Überschrift und Text des Rats, zuletzt: mit „Neu laden“
  '1': ['Zugriff auf den Programmordner'].concat(startErlaubnis('den Programmordner')), '1datei': ['Zugriff auf die Datendatei'].concat(startErlaubnis('die Datendatei')),
  '1pruefen': ['Programmordner wird geprüft …', 'Der Programmordner antwortet nicht', START_LADEN, true],
  '2': ['Einstellungen und zweiter Sicherungsort …', 'Einstellungen oder zweiter Sicherungsort antworten nicht', 'Fragt der Browser nach dem Zugriff auf den zweiten Sicherungsort, erlaube ihn. ' + START_LADEN, true],
  '3': ['Datendatei wird gelesen …', 'Die Datendatei antwortet nicht', START_LADEN, true],
  '4': ['Sicherungen werden geprüft …', 'Das Prüfen der Sicherungen dauert länger als sonst', START_WARTEN], '5': ['Daten werden gespeichert …', 'Das Speichern dauert länger als sonst', START_WARTEN]
};
// ordner: Name des gewählten Programmordners, damit der Rat nicht „MX Check“ nennt, wenn der Ordner anders heißt (1.9.0)
function startSchritt(nr, art, ordner) {
  if (!startLaeuft) return; // Ordnerwechsel im laufenden Programm
  const s = START_SCHRITTE[nr + (art || '')].map(function (x) { return ordner && typeof x === 'string' ? x.replace('den Programmordner gefragt', 'den Ordner „' + ordner + '“ gefragt') : x; }); clearInterval(START.uhr); START.seit = Date.now(); START.hilfe = s.slice(1); START.uhr = setInterval(startUhr, 500);
  startFenster('Schritt ' + nr + ' von 5: ' + s[0]); startHinweis(null);
}
function startUhr() {
  const el = document.getElementById('startFenster'), ms = Date.now() - START.seit; if (!el || ms < START.geduld) return;
  el.querySelector('.zeit').textContent = 'seit ' + Math.floor(ms / 1000) + ' Sekunden'; if (START.hilfe) { startHinweis(START.hilfe); START.hilfe = null; }
}
function startHinweis(x) {
  const el = document.getElementById('startFenster'), box = el && el.querySelector('.hinweisbox'); if (!box) return;
  box.hidden = !x; if (!x) { el.querySelector('.zeit').textContent = ''; box.innerHTML = ''; return; }
  box.innerHTML = '<b>' + h(x[0]) + '</b>' + (x[1] ? '<p>' + h(x[1]) + '</p>' : '') + (x[2] ? '<div class="leiste"><button type="button" class="btn">Neu laden</button></div>' : '');
  if (x[2]) box.querySelector('button').onclick = function () { location.reload(); };
}
async function startDialog() {
  const box = $('#start'); box.hidden = false;
  const letzter = fsOk ? await kvGet(HANDLE_KEY).catch(function () { return null; }) : null;
  let ordner = fsOk && window.showDirectoryPicker ? await kvGet(ORDNER_KEY).catch(function () { return null; }) : null;
  let ordnerWeg = '';
  if (ordner && !(await ordnerVorhanden(ordner))) { ordnerWeg = ordner.name; ordner = null; } // umbenannt oder verschoben
  const lokal = await browserKopieLesen();
  box.innerHTML = '<div class="startbox"><h1><span class="logo">MX</span> Check' + (CFG('UEBUNG') ? ' <span class="uebmarke">ÜBUNG</span>' : '') + '</h1><p class="hinweis">' + VERSION_TEXT + '</p>' +
    (ordnerWeg ? '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Der bisherige Programmordner „' + h(ordnerWeg) + '“ wurde nicht mehr gefunden (umbenannt oder verschoben). Bitte den Ordner einmal neu wählen – die Daten darin werden automatisch übernommen.</div>' : '') +
    (fsOk && window.showDirectoryPicker ? (ordner ? '<button class="btn gross primaer" data-s="ordner">Starten<br><small>Programmordner „' + h(ordner.name) + '“</small></button>' :
      '<p>Wähle einmalig den <b>MX-Check-Programmordner</b> (der Ordner, in dem „MX Check starten.html“ liegt). Daten und Feedback werden dann automatisch in den Unterordnern „daten“ und „feedback“ gespeichert.</p>' +
      '<div class="mitfrage"><button class="btn gross primaer" data-s="ordnerNeu">Programmordner wählen …</button>' + frage('start') + '</div>') +
      '<details class="weitere"><summary>Weitere Möglichkeiten</summary>' +
      (ordner ? '<button class="btn gross" data-s="ordnerNeu">Anderen Programmordner wählen …</button>' : '') +
      (letzter ? '<button class="btn gross" data-s="letzte">Zuletzt verwendete Datendatei direkt öffnen<br><small>' + h(letzter.name) + '</small></button>' : '') +
      '<button class="btn gross" data-s="oeffnen">Andere Datendatei öffnen …</button>' :
      '<div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Dieser Browser kann nicht direkt auf Dateien schreiben. Bitte MX Check mit <b>Microsoft Edge</b> oder <b>Google Chrome</b> öffnen.</div><details class="weitere" open><summary>Weitere Möglichkeiten</summary>') +
    (CFG('UEBUNG') ? '' : '<button class="btn gross dezent" data-s="lokal">Ohne Datendatei arbeiten (nur dieser PC)' + (lokal ? '<br><small>letzter Stand im Browser vorhanden</small>' : '') + '</button>') + '</details></div>';
  box.onclick = async function (e) {
    const b = e.target.closest('[data-s]'); if (!b || startLaeuft) return;
    startLaeuft = true; if (b.dataset.s === 'ordner') startSchritt(1, '', ordner.name); else if (b.dataset.s === 'letzte') startSchritt(1, 'datei'); else if (b.dataset.s === 'lokal') startFenster('Daten werden geladen …');
    try {
      if (b.dataset.s === 'ordner') { await ordnerOeffnen(ordner); }
      else if (b.dataset.s === 'ordnerNeu') { await ordnerWaehlen(); }
      else if (b.dataset.s === 'letzte') { if (await letzter.requestPermission({ mode: 'readwrite' }) !== 'granted') return toast('Zugriff wurde nicht erlaubt.', 'fehler'); await dateiLaden(letzter); }
      else if (b.dataset.s === 'oeffnen') { const [hd] = await window.showOpenFilePicker({ types: JSON_TYP }); if (await hd.requestPermission({ mode: 'readwrite' }) !== 'granted') return; await dateiLaden(hd); }
      else if (b.dataset.s === 'lokal') { const roh = lokal ? JSON.parse(lokal) : null; D = normalisieren(roh || leer()); modus = 'lokal'; fileHandle = null; jetztSpeichern(); box.hidden = true; route(); nachDemStart(roh && (roh.meta || {}).appVersion); exportBandZeigen(); }
    } catch (err) { if (err.name !== 'AbortError') { console.error(err); toast('Fehler: ' + err.message, 'fehler'); } }
    finally { startLaeuft = false; startFenster(); }
  };
}
function statusAnzeigen() {
  const el = $('#status'); if (!el) return;
  // 1.6.0: Symbol + Text; in schmalen Fenstern nur das Symbol (Text dann als Tooltip)
  const zeigen = function (art, symbol, text, rest) {
    el.innerHTML = symbol.replace('class="sym"', 'class="sym ' + art + '"') + '<span class="sttext">' + text + rest + '</span>';
    el.className = art === 'schlecht' && modus === 'datei' ? 'verbweg' : ''; el.title = text + (modus === 'datei' ? ' · ' + fileHandle.name : '') + ' · ' + exportText();
  };
  if (modus === 'datei') {
    const rest = ' · ' + h(fileHandle.name);
    if (dateiWegSeit) zeigen('schlecht', ICONS.warnung, 'Datendatei nicht erreichbar – Änderungen im Browser gehalten', rest);
    else if (VERB.weg) zeigen('schlecht', ICONS.warnung, 'Keine Verbindung zur Datendatei', '');
    else if (dirty) zeigen('wartet', ICONS.uhr, 'speichert …', rest); else zeigen('gut', ICONS.haken, 'gespeichert', rest);
  } else if (modus === 'lokal') zeigen('schlecht', ICONS.warnung, 'nur in diesem Browser', ' · <a href="#/einstellungen/ordner">Datendatei verbinden</a>');
  if (D && modus) el.innerHTML += '<br><a href="#/daten" class="exportinfo" title="Daten exportieren (Abgleich/Sicherung)">' + exportText() + '</a>';
  lokalBandZeigen(); uebungZeigen(); kopfAnpassen();
}
// 1.4.3: Ohne Datendatei liegen die Daten nur im Browser → dauerhaftes Warnband mit „Datendatei anlegen“ / „Exportieren“
function lokalBandZeigen() {
  let band = document.getElementById('lokalBand');
  if (!(D && modus === 'lokal') || istUebung()) { if (band) band.remove(); return; }
  if (band) return;
  band = bandAnlegen('lokalBand');
  const anlegen = window.showDirectoryPicker || fsOk;
  band.innerHTML = '<b>Daten liegen nur in diesem Browser.</b><span>Leeren des Browsers (Verlauf/Websitedaten löschen) löscht sie.</span>' +
    (anlegen ? '<button type="button" class="btn klein primaer" id="lokalBandDatei">Datendatei anlegen …</button>' : '') +
    '<button type="button" class="btn klein" id="lokalBandExport">Exportieren</button>';
  const f = function (akt) { return function () { Promise.resolve(akt()).then(function () { statusAnzeigen(); }).catch(function (e) { toast('Fehler: ' + e.message, 'fehler'); }); }; };
  if (anlegen) band.querySelector('#lokalBandDatei').onclick = f(function () { return window.showDirectoryPicker ? AKT.ordnerVerbinden() : AKT.dateiSpeichernUnter(); });
  band.querySelector('#lokalBandExport').onclick = f(function () { return AKT.datenExport(); });
}
// Hinweisband direkt unter dem Kopf (Export-Erinnerung, Update)
function bandAnlegen(id) {
  const band = document.createElement('div'); band.id = id; const hd = document.querySelector('header');
  if (hd && hd.parentNode) hd.parentNode.insertBefore(band, hd.nextSibling); else document.body.prepend(band);
  return band;
}
// ---------- Export-Erinnerung (1.1.0) ----------
const EXPORT_HINWEIS = { woche: { t: 'Wöchentlich', stufen: [7, 14, 30] }, monat: { t: 'Monatlich', stufen: [30, 45, 60] }, aus: { t: 'Aus', stufen: null } };
const EXP_WEG_KEY = 'mxcheck-exporthinweis-weg' + PROFIL;
// 1.4.0: Sicherung gilt je Programmordner, Export-Erinnerung je Benutzer. Bis 1.3.3 stand beides in der Datendatei
// (D.meta.einstellungen) – das bleibt als Vorgabe, bis die Einstellung einmal neu gesetzt wird.
const EINST_ORDNER = { sicherungAn: true, sicherungAnzahl: true, updateKanal: true };
function einst(k) {
  const alt = (D && D.meta.einstellungen) || {}; const std = { importAbweichungen: true, sicherungAn: true, sicherungAnzahl: 10, exportHinweis: 'woche', updateKanal: CFG('TEST') ? 'vorab' : 'stabil' };
  const v = EINST_ORDNER[k] ? oEinst(k) : bEinst(k);
  return v !== undefined && v !== null ? v : alt[k] !== undefined ? alt[k] : std[k];
}
function einstSetzen(k, v) { if (EINST_ORDNER[k]) oEinstSetzen(k, v); else bEinstSetzen(k, v); }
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
  infoGlocke();
  let band = document.getElementById('exportBand');
  const stufe = D && modus && !istUebung() ? exportStufe() : 0;
  const weg = lsLesen(EXP_WEG_KEY);
  if (!stufe || (stufe === 1 && weg === heute())) { if (band) band.remove(); return; }
  if (!band) band = bandAnlegen('exportBand');
  band.className = 'stufe' + stufe;
  const t = exportTage();
  band.innerHTML = (stufe === 1 ? '<span>Tipp: ' : '<b>') + (D.meta.letzterExport ? 'Seit ' + t + ' Tagen keine Daten exportiert.' : 'Noch kein Export dieser Daten (seit ' + t + ' Tagen).') + (stufe === 1 ? '</span>' : '</b>') +
    '<span class="hinweis">' + (stufe === 3 ? 'Bitte jetzt exportieren – der Export ist die Kopie für den Abgleich und falls der Stick verloren geht.' : 'Ein Export sichert die Daten und dient zum Abgleich mit anderen PCs.') + '</span>' +
    '<button type="button" class="btn klein primaer" id="exportBandJetzt">Jetzt exportieren</button>' +
    (stufe === 1 ? '<button type="button" class="btn klein dezent" id="exportBandZu" title="Heute nicht mehr anzeigen">Heute ausblenden</button>' : '');
  band.querySelector('#exportBandJetzt').onclick = function () { Promise.resolve(AKT.datenExport()).catch(function (e) { toast('Fehler: ' + e.message, 'fehler'); }); };
  const zu = band.querySelector('#exportBandZu'); if (zu) zu.onclick = function () { lsSchreiben(EXP_WEG_KEY, heute()); band.remove(); };
}
// ---------- Sicherungen (1.1.0; ab 1.4.1 in Unterordnern, aufgeräumt, geprüft) ----------
// daten/sicherungen/<art>/<datei>. Der Dateiname bleibt wie bisher (<datendatei>_<grund>_<zeit>.json bzw.
// programm_v<version>_<zeit>.zip), Sortierung nach der Zeit im Namen. Ältere Dateien direkt in daten/sicherungen
// werden beim Start einsortiert. anzahl = wie viele bleiben (0 = alle).
const SICH_ARTEN = {
  taeglich: { t: 'Täglich', anzahl: function () { return Math.max(1, +einst('sicherungAnzahl') || 10); } },
  'vor-update': { t: 'Vor Update', anzahl: 5 },
  programm: { t: 'Programm vor Update', anzahl: 5, programm: true },
  'vor-import': { t: 'Vor Import', anzahl: 10 },
  'vor-wiederherstellen': { t: 'Vor Wiederherstellen', anzahl: 5 },
  'vor-zusammenfuehren': { t: 'Vor Zusammenführen', anzahl: 5 },
  manuell: { t: 'Jetzt sichern', anzahl: 0 }
};
function sichAnzahl(art) { const a = SICH_ARTEN[art]; return typeof a.anzahl === 'function' ? a.anzahl() : a.anzahl; }
function sichArtVonName(n) {
  if (/^programm_v.*\.zip$/i.test(n)) return 'programm';
  const m = String(n).match(/_(taeglich|vor-v[^_]*|vor-import|vor-wiederherstellen|vor-zusammenfuehren|manuell)_\d{4}-\d{2}-\d{2}_\d{4,6}\.json$/i);
  if (!m) return null;
  return /^vor-v/i.test(m[1]) ? 'vor-update' : m[1].toLowerCase();
}
function sichZeit(n) { const m = String(n).match(/_(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})?\.\w+$/); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime() : 0; }
// mit Sekunden, damit zwei Sicherungen in derselben Minute sich nicht überschreiben
function sichZeitstempel() { return zeitstempel() + zwei(new Date().getSeconds()); }
let sicherungGeprueft = 0;
const SICH_STATUS = { fehler: null, lsZuGross: false, lsGemeldet: false };
// Nur für den automatischen Test: simulierte Störung beim Schreiben ('fehler', 'abschneiden', 'einmal-abschneiden')
const SICH_TEST = { stoerung: null, dateiStoerung: false, idbStoerung: false };
async function sicherungsOrdner() { const dd = await unterordner('daten'); return dd.getDirectoryHandle('sicherungen', { create: true }); }
async function sichOrdner(art) { return (await sicherungsOrdner()).getDirectoryHandle(art, { create: true }); }
// Schreiben und zurücklesen: Größe, Inhalt (Text) bzw. Zip lesbar. Bei Fehler ein zweiter Versuch, danach wird die
// fehlerhafte Datei entfernt und der Fehler gemeldet – eine kaputte Sicherung soll nie wie eine gute aussehen.
async function sichSchreiben(dir, name, inhalt) {
  const text = typeof inhalt === 'string' ? inhalt : null;
  const soll = text != null ? new Blob([text]).size : inhalt.size;
  let fehler = null;
  for (let versuch = 1; versuch <= 2; versuch++) {
    try {
      let schreiben = inhalt; const st = SICH_TEST.stoerung;
      if (st === 'fehler') throw new Error('simulierter Schreibfehler');
      if (st === 'abschneiden' || (st === 'einmal-abschneiden' && versuch === 1)) schreiben = text != null ? text.slice(0, Math.floor(text.length / 2)) : inhalt.slice(0, Math.floor(inhalt.size / 2));
      await dateiSchreiben(dir, name, schreiben);
      const f = await (await dir.getFileHandle(name)).getFile();
      if (f.size !== soll) throw new Error('Datei unvollständig (' + f.size + ' von ' + soll + ' Bytes)');
      if (text != null) { const t = await f.text(); if (t !== text) throw new Error('Inhalt weicht ab'); JSON.parse(t); }
      else if (/\.zip$/i.test(name) && typeof JSZip !== 'undefined') await JSZip.loadAsync(f);
      return f.size;
    } catch (e) { fehler = e; try { await dir.removeEntry(name); } catch (x) { /* war nicht da */ } }
  }
  throw new Error('Sicherung „' + name + '“ ließ sich nicht fehlerfrei schreiben: ' + (fehler && fehler.message));
}
function sichFehler(e) {
  SICH_STATUS.fehler = { zeit: Date.now(), text: e && e.message ? e.message : String(e) };
  console.error(e); toast('Sicherung fehlgeschlagen: ' + SICH_STATUS.fehler.text, 'fehler');
}
// Legt eine Sicherung der Daten an; Rückgabe = Pfad unterhalb von daten/sicherungen (z. B. „taeglich/…json“) oder null
async function sicherungAnlegen(txt, grund) {
  if (!ordnerHandle || !txt || !txt.trim()) return null;
  const art = sichArtVonName('x_' + grund + '_2000-01-01_0000.json') || 'manuell';
  const n = DATEISTAMM + '_' + grund + '_' + sichZeitstempel() + '.json';
  try {
    const dir = await sichOrdner(art); await sichSchreiben(dir, n, txt); SICH_STATUS.fehler = null;
    await sichAufraeumen(art);
    return art + '/' + n;
  } catch (e) { sichFehler(e); return null; }
}
// Jetzigen Stand sichern, bevor viel auf einmal geändert wird (Mitarbeiter oder Kunden zusammenführen, Sicherung wiederherstellen): im
// Programmordner, ohne ihn als Download. Rückgabe: Dateiname oder null (Sicherung misslungen → nichts ändern)
async function standSichern(grund) {
  await jetztSpeichern();
  const vorher = JSON.stringify(D);
  if (ordnerHandle) {
    const n = await sicherungAnlegen(vorher, grund);
    if (!n) toast('Abgebrochen: Der jetzige Stand konnte nicht gesichert werden. Nichts wurde verändert.', 'fehler');
    return n;
  }
  const n = DATEISTAMM + '_' + grund + '_' + sichZeitstempel() + '.json'; download(new Blob([vorher], { type: 'application/json' }), n); return n;
}
// Aufräumen: je Art nur die neuesten N behalten (0 = alle)
async function sichAufraeumen(art, dir) {
  const anzahl = sichAnzahl(art); if (!anzahl) return 0;
  dir = dir || await sichOrdner(art);
  const l = [];
  for await (const e of dir.values()) { if (e.kind === 'file' && sichArtVonName(e.name) === art) l.push({ n: e.name, t: sichZeit(e.name) }); }
  l.sort(function (a, b) { return b.t - a.t || b.n.localeCompare(a.n); });
  let weg = 0;
  for (const x of l.slice(anzahl)) { try { await dir.removeEntry(x.n); weg++; } catch (e) { console.warn(e); } }
  return weg;
}
// Dateien, die ältere Versionen direkt in daten/sicherungen abgelegt haben, in die Unterordner verschieben und aufräumen
async function sicherungenEinsortieren(fortschritt) {
  if (!ordnerHandle) return { verschoben: 0, entfernt: 0 };
  const sd = await sicherungsOrdner(); const arten = {}; let verschoben = 0, entfernt = 0;
  const dateien = []; for await (const e of sd.values()) { if (e.kind === 'file' && sichArtVonName(e.name)) dateien.push(e); }
  for (let i = 0; i < dateien.length; i++) {
    const e = dateien[i]; const art = sichArtVonName(e.name);
    if (fortschritt) fortschritt(i + 1, dateien.length);
    try {
      const ziel = await sd.getDirectoryHandle(art, { create: true });
      let ok = false;
      if (typeof e.move === 'function') { try { await e.move(ziel); ok = true; } catch (x) { ok = false; } }
      if (!ok) { const f = await e.getFile(); await sichSchreiben(ziel, e.name, /\.json$/i.test(e.name) ? await f.text() : f); await sd.removeEntry(e.name); }
      verschoben++; arten[art] = true;
    } catch (x) { console.warn('Sicherung nicht einsortiert: ' + e.name, x); }
  }
  for (const art of Object.keys(SICH_ARTEN)) { try { entfernt += await sichAufraeumen(art); } catch (x) { console.warn(x); } }
  return { verschoben: verschoben, entfernt: entfernt };
}
// Alle Sicherungen (neueste zuerst): { art, name, pfad, zeit, groesse, handle }. Unbekannte .json direkt im Ordner = „Sonstige“.
async function sicherungenAlle() {
  if (!ordnerHandle) return [];
  const sd = await sicherungsOrdner(); const l = [];
  const rein = async function (e, art, pfad) { let f = null; try { f = await e.getFile(); } catch (x) { return; } l.push({ art: art, name: e.name, pfad: pfad + e.name, zeit: sichZeit(e.name) || f.lastModified, groesse: f.size, handle: e }); };
  for await (const e of sd.values()) {
    if (e.kind === 'file') { if (/\.json$/i.test(e.name)) await rein(e, sichArtVonName(e.name) || 'sonstige', ''); }
    else if (SICH_ARTEN[e.name]) { for await (const f of e.values()) { if (f.kind === 'file' && /\.(json|zip)$/i.test(f.name)) await rein(f, e.name, e.name + '/'); } }
  }
  // Unbekannte („Sonstige“) ans Ende, sonst neueste zuerst
  return l.sort(function (a, b) { return (a.art === 'sonstige') - (b.art === 'sonstige') || b.zeit - a.zeit || b.name.localeCompare(a.name); });
}
async function taeglicheSicherung(erzwingen) {
  if (!D || !ordnerHandle || modus !== 'datei' || dateiWegSeit) return null;
  if (!erzwingen && (!einst('sicherungAn') || Date.now() - sicherungGeprueft < 3600000)) return null;
  sicherungGeprueft = Date.now();
  try {
    const dir = await sichOrdner('taeglich'); const marke = '_taeglich_' + heute() + '_';
    let heuteDa = null; for await (const e of dir.values()) { if (e.kind === 'file' && e.name.indexOf(marke) >= 0 && e.name.indexOf(DATEISTAMM) === 0) heuteDa = e.name; }
    let neu = null;
    if (!heuteDa && einst('sicherungAn')) neu = await sicherungAnlegen(JSON.stringify(D), 'taeglich');
    else await sichAufraeumen('taeglich', dir);
    await sich2Nachziehen();
    return neu;
  } catch (e) { console.warn('Tägliche Sicherung nicht möglich', e); return null; }
}
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { taeglicheSicherung(false); exportBandZeigen(); } });

// ---------- Zweiter Sicherungsort (1.4.1) ----------
// Optional je PC (z. B. ein Ordner auf dem PC oder in OneDrive): die tägliche Sicherung und „Jetzt sichern“ werden
// zusätzlich dorthin kopiert, damit eine Kopie auch dann bleibt, wenn der Stick verloren geht. Der Ordner steht nur im
// Browser dieses PCs (der Zugriff auf einen Ordner lässt sich nicht mit dem Stick weitergeben).
const SICH2_KEY = 'sicherung2' + PROFIL;
const SICH2_LS = 'mxcheck-sicherung2' + PROFIL;
let sich2Handle = null, sich2Geladen = false, sich2Frei = false; // sich2Frei: Zugriff war bei der letzten Abfrage erlaubt
async function sich2Laden() { if (!sich2Geladen) { sich2Geladen = true; sich2Handle = fsOk ? await kvGet(SICH2_KEY).catch(function () { return null; }) : null; } return sich2Handle; }
function sich2Info() { try { return JSON.parse(lsLesen(SICH2_LS) || '{}') || {}; } catch (e) { return {}; } }
function sich2HeuteKopiert() { const z = sich2Info().zuletzt; return !!z && iso(new Date(z)) === heute(); }
function sich2InfoSetzen(o) { lsSchreiben(SICH2_LS, JSON.stringify(Object.assign(sich2Info(), o))); }
function sich2KeinZugriff() { sich2InfoSetzen({ fehler: 'Kein Zugriff auf den Ordner. „Jetzt sichern“ und der Knopf hier darunter fragen danach.', fehlerZeit: Date.now() }); }
async function sich2Zugriff(fragen) {
  await sich2Laden(); if (!sich2Handle) return false;
  try {
    let p = await sich2Handle.queryPermission({ mode: 'readwrite' });
    if (p !== 'granted' && fragen) p = await sich2Handle.requestPermission({ mode: 'readwrite' });
    return sich2Frei = p === 'granted';
  } catch (e) { return sich2Frei = false; }
}
// 1.4.3: Ist der Ordner erreichbar? (Stick nicht eingesteckt, Ordner verschoben/umbenannt → nein). Der Browser kann
// beides nicht unterscheiden, darum eine gemeinsame, milde Meldung; die Kopie wird beim nächsten Start nachgeholt.
async function sich2Erreichbar() { try { for await (const k of sich2Handle.keys()) { break; } return true; } catch (e) { return false; } }
let sich2Gemeldet = false, sich2Abgelehnt = false;
function sich2NichtDa() {
  const t = 'Zweiter Sicherungsort „' + sich2Handle.name + '“ nicht erreichbar – Stick nicht eingesteckt, oder Ordner verschoben bzw. umbenannt? Die Kopie wird nachgeholt, sobald er wieder da ist.';
  sich2InfoSetzen({ fehler: t, fehlerZeit: Date.now() });
  if (!sich2Gemeldet) { sich2Gemeldet = true; toast(t, 'hinweis', { aktionen: [{ t: 'Neu wählen', f: function () { return AKT.sich2Waehlen(); } }] }); }
}
// Kennungsdatei im zweiten Ort: Ist das noch derselbe Ort (z. B. derselbe Stick)? Sonst nachfragen.
const SICH2_KENNUNG = '.mxcheck-sicherungsort';
async function sich2KennungLesen() { try { return JSON.parse(await (await (await sich2Handle.getFileHandle(SICH2_KENNUNG)).getFile()).text()).id || null; } catch (e) { return null; } }
async function sich2KennungSchreiben(id) { await dateiSchreiben(sich2Handle, SICH2_KENNUNG, JSON.stringify({ id: id, hinweis: 'Kennung des zweiten MX-Check-Sicherungsorts – bitte nicht löschen.', angelegt: new Date().toISOString() })); sich2InfoSetzen({ id: id }); }
// beim Wählen: vorhandene Kennung übernehmen (z. B. derselbe Ordner von einem anderen PC), sonst neu anlegen
async function sich2KennungUebernehmen() { const da = await sich2KennungLesen(); if (da) sich2InfoSetzen({ id: da }); else await sich2KennungSchreiben(uid()); }
function sich2Frage(html) {
  let el = document.getElementById('sich2Dialog'); if (!el) { el = document.createElement('dialog'); el.id = 'sich2Dialog'; document.body.appendChild(el); }
  el.innerHTML = '<form method="dialog">' + html + '</form>'; el.returnValue = '';
  return new Promise(function (res) { el.onclose = function () { res(el.returnValue); }; el.showModal(); });
}
async function sich2KennungPruefen() {
  const soll = sich2Info().id; const ist = await sich2KennungLesen();
  if (!soll) { if (ist) sich2InfoSetzen({ id: ist }); else await sich2KennungSchreiben(uid()); return true; } // erster Lauf (aus 1.4.1/1.4.2)
  if (ist === soll) return true;
  if (sich2Abgelehnt) return false;
  const w = await sich2Frage('<h3>Anderer Sicherungsort?</h3><div class="hinweisbox pruefen"><b>Bitte prüfen:</b> Der Ordner „' + h(sich2Handle.name) + '“ ist nicht der bisherige zweite Sicherungsort' + (ist ? ' (er gehört zu einem anderen Sicherungsort)' : ' (die Kennung fehlt)') + '. Ist vielleicht ein anderer Stick eingesteckt?</div><p>Soll die Sicherung trotzdem hier abgelegt werden? Der Ordner gilt dann ab jetzt als zweiter Sicherungsort.</p>' +
    '<div class="leiste"><button class="btn primaer" value="hier">Hier sichern</button><button class="btn dezent" value="abbr">Abbrechen</button></div>');
  if (w !== 'hier') { sich2Abgelehnt = true; sich2InfoSetzen({ fehler: 'Anderer Ordner/Stick als bisher – Kopie abgebrochen. Mit dem Knopf hier darunter erneut versuchen.', fehlerZeit: Date.now() }); return false; }
  await sich2KennungSchreiben(soll); return true;
}
// Datei in den zweiten Ort kopieren (geprüft), danach dort die täglichen dieser Datendatei aufräumen
async function sich2Kopieren(name, inhalt) {
  if (!(await sich2Zugriff(false))) { if (sich2Handle) sich2KeinZugriff(); return false; }
  if (!(await sich2Erreichbar())) { sich2NichtDa(); return false; }
  try { if (!(await sich2KennungPruefen())) return false; } catch (e) { sich2NichtDa(); return false; }
  try {
    await sichSchreiben(sich2Handle, name, inhalt);
    const praefix = DATEISTAMM + '_taeglich_'; const l = [];
    for await (const e of sich2Handle.values()) { if (e.kind === 'file' && e.name.indexOf(praefix) === 0 && sichArtVonName(e.name) === 'taeglich') l.push(e.name); }
    l.sort(function (a, b) { return sichZeit(b) - sichZeit(a); });
    for (const n of l.slice(sichAnzahl('taeglich'))) { try { await sich2Handle.removeEntry(n); } catch (e) { console.warn(e); } }
    sich2InfoSetzen({ zuletzt: Date.now(), datei: name, fehler: null, fehlerZeit: null });
    return true;
  } catch (e) {
    console.warn(e);
    if (!(await sich2Erreichbar())) { sich2NichtDa(); return false; }
    const t = 'Kopie in den zweiten Sicherungsort „' + sich2Handle.name + '“ fehlgeschlagen (Ordner voll oder schreibgeschützt?). Wird beim nächsten Start erneut versucht.';
    sich2InfoSetzen({ fehler: t, fehlerZeit: Date.now() }); toast(t, 'hinweis'); return false;
  }
}
// Neueste tägliche Sicherung auch im zweiten Ort? (z. B. nachdem der Zugriff wieder erlaubt wurde)
async function sich2Nachziehen() {
  if (!ordnerHandle || !(await sich2Laden())) return false;
  const zugriff = await sich2Zugriff(false);
  if (!zugriff && sich2HeuteKopiert()) return true; // heutige Kopie ist schon dort
  if (!zugriff) { sich2KeinZugriff(); return false; }
  const dir = await sichOrdner('taeglich'); const praefix = DATEISTAMM + '_taeglich_';
  let neueste = null; for await (const e of dir.values()) { if (e.kind === 'file' && e.name.indexOf(praefix) === 0 && (!neueste || sichZeit(e.name) > sichZeit(neueste.name))) neueste = e; }
  if (!neueste) return false;
  try { await sich2Handle.getFileHandle(neueste.name); return true; } catch (e) { /* fehlt noch */ }
  return sich2Kopieren(neueste.name, await (await neueste.getFile()).text());
}
