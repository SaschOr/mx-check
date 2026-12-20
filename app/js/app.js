/* MX Check – Grundlagen: Hilfsfunktionen, Version, Darstellung (hell/dunkel), Daten laden/speichern, mehrere Fenster */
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

// „FMZ 6000“ / „FMZ 5000“ ohne Modell: Vorbelegung aus dem Report-Import (1.3.0), genaues Modell bleibt Handauswahl
const ZENTRALEN = ['FMZ 6000', 'Clunid FMZ6000 D04', 'Clunid FMZ6000 D14', 'Clunid FMZ6000 D21', 'Clunid FMZ6000 D40', 'FMZ 5000', 'FMZ 5000 / Mod S', 'FMZ 5000 / Mod 4', 'FMZ 5000 / Mod 12', 'FMZ 5000 / Mod XL 21HE', 'FMZ 5000 / Mod XL 31HE', 'FMZ 5000 / Mod XL 96', 'FMZ 5000 / Mod XL 128', 'FMZ 4100 / Gab 6', 'FMZ 4100 / Gab 24', 'FMZ 4100 / Gab 24 sub', 'FMZ 4100 / Gab 32', 'FMZ 4100 / Gab 36', 'FMZ 4100 / Gab 96', 'FMZ 4100 / Gab 128', 'FMZ 3000', 'FMZ 2001'];
const AUFTRAGSARTEN = ['Wartung', 'Inspektion', 'Reparatur', 'Erweiterung', 'Sonstiges'];
const STATUS = ['geplant', 'in Arbeit', 'abgeschlossen'];
const KATEGORIEN = { auftrag: 'Auftrag', tuev: 'TÜV', urlaub: 'Urlaub', krank: 'Krank', schulung: 'Schulung', buero: 'Büro', sonst: 'Sonstiges' };
// Einstellungen aus Startdatei / mitarbeiter.js (window.MXCHECK_*)
function CFG(n) { return window['MXCHECK_' + n]; }
const START_MA = Array.isArray(CFG('MITARBEITER')) ? CFG('MITARBEITER').map(function (n) { return String(n).trim(); }).filter(Boolean) : []; // Vorbelegung neuer Datendateien aus mitarbeiter.js im Programmordner (fehlt sie: leer)
const PROFIL = CFG('PROFIL') ? '|' + CFG('PROFIL') : '';
// Interne Speicher-Schlüssel im Browser behalten bewusst den alten Namen (mxflow-…), damit vorhandene Stände weiter gefunden werden.
const LS_KEY = 'mxflow-daten-sicherung' + PROFIL;
const HANDLE_KEY = 'handle' + PROFIL;
const DATEINAME = CFG('DATEINAME') || 'mxcheck-daten.json';
const STARTDATEI = 'MX Check starten.html';
// Aktionen der Knöpfe (data-a="…"); früh angelegt, damit jeder Programmteil seine Aktionen direkt eintragen kann
const AKT = {};
const VERSION = '1.3.3';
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
let D = null, fileHandle = null, modus = null, saveTimer = null, saving = false, dirty = false, lsFehlerGemeldet = false;

const alle = function (k) { return (D[k] || []).filter(function (x) { return !x.geloescht; }); };
const finde = function (k, id) { return (D[k] || []).find(function (x) { return x.id === id; }); };
function touch(rec) { if (rec) rec.geaendert = Date.now(); speichern(); }
function speichern() { dirty = true; statusAnzeigen(); clearTimeout(saveTimer); saveTimer = setTimeout(jetztSpeichern, 500); }
async function jetztSpeichern() {
  if (saving) { saveTimer = setTimeout(jetztSpeichern, 300); return; }
  saving = true; D.meta.gespeichert = new Date().toISOString();
  const json = JSON.stringify(D); zuletztGesehen = json;
  // Kopie im Browser: mit Datendatei nur Zweitkopie. Ohne Datendatei ist sie der einzige Speicherort – scheitert sie
  // (Browser-Speicher voll, etwa 5–10 MB), muss das sichtbar sein (1.3.2).
  let lsOk = true; try { localStorage.setItem(LS_KEY, json); } catch (e) { lsOk = false; console.warn('Kopie im Browser nicht gespeichert', e); }
  if (modus === 'datei' && fileHandle) {
    try { const w = await fileHandle.createWritable(); await w.write(json); await w.close(); dirty = false; }
    catch (e) { console.error(e); toast('Speichern in die Datendatei fehlgeschlagen: ' + e.message, 'fehler'); }
  } else if (lsOk) dirty = false;
  else if (!lsFehlerGemeldet) { lsFehlerGemeldet = true; toast('Speichern im Browser nicht möglich (Speicher voll). Bitte jetzt unter „Daten“ eine Datendatei verbinden oder die Daten exportieren – sonst gehen Änderungen verloren.', 'fehler'); }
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
