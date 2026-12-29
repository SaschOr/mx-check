/* MX Check – Gemeinsam arbeiten (1.8.0): vor dem Speichern nachsehen und zusammenführen, Hinweis „gerade auch geöffnet“ */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// ---------- Datendatei: Hat jemand anders gespeichert? ----------
// Zwei PCs auf derselben Datendatei (Netzlaufwerk): Bis 1.7.2 überschrieb jeder den Stand des anderen. Jetzt liest MX Check
// vor jedem Speichern nach, ob sich die Datei geändert hat, und führt beide Stände zusammen (je Datensatz der neuere, wie
// beim Import). Speichern zwei im selben Moment, merkt es die Nachkontrolle kurz danach und speichert noch einmal.
// Zeit und Größe der Datei reichen allein nicht: Manche Laufwerke zählen nur in 2-Sekunden-Schritten. Darum gilt ein Stand erst
// als sicher, wenn er 3 Sekunden nach der letzten Änderung noch einmal ganz gelesen wurde.
const DATEI_STAND = { hd: null, lm: 0, size: -1, seit: 0, sicher: false, text: '' };
const warten = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function mitFrist(arbeit, ms, text) {
  let t; const zeit = new Promise(function (res, rej) { t = setTimeout(function () { const e = new Error(text); e.name = 'TimeoutError'; rej(e); }, ms); });
  return Promise.race([arbeit, zeit]).finally(function () { clearTimeout(t); });
}
// Je MB eine Sekunde mehr (1.11.0): Eine große Datei auf einem langsamen Stick galt sonst nach 15 s als „nicht erreichbar“
function dateiFrist(groesse) { return 15000 + Math.round(groesse / 1e6) * 1000; }
function dateiStandSetzen(hd, f, text) { Object.assign(DATEI_STAND, { hd: hd, lm: f ? f.lastModified : 0, size: f ? f.size : -1, seit: Date.now(), sicher: false, text: text }); }
// Liefert null, wenn die Datei unverändert ist, sonst { hd, f, text }. Wird die Datei gerade geschrieben, mehrere Versuche
// (beimWarten: einmal vor der ersten Pause, z. B. Kopie im Browser).
async function dateiNachsehen(ganz, beimWarten) {
  const hd = fileHandle, S = DATEI_STAND, pausen = [150, 300, 600, 1200, 2500, 4000];
  for (let i = 0; ; i++) {
    try {
      const f = await mitFrist(hd.getFile(), 15000, 'Zeitüberschreitung beim Lesen'), gleich = S.hd === hd && f.lastModified === S.lm && f.size === S.size;
      if (gleich && S.sicher && !ganz) return null;
      const text = await mitFrist(f.text(), dateiFrist(f.size), 'Zeitüberschreitung beim Lesen');
      if (S.hd !== hd || text !== S.text) return { hd: hd, f: f, text: text };
      if (gleich) S.sicher = Date.now() - S.seit > 3000; else dateiStandSetzen(hd, f, text);
      return null;
    } catch (e) {
      // NotReadableError: Datei änderte sich beim Lesen; NotFoundError: wird gerade ausgetauscht (oder das Laufwerk ist weg)
      if (i >= (e.name === 'NotReadableError' ? pausen.length : e.name === 'NotFoundError' ? 2 : 0)) throw e;
      if (!i && beimWarten) await beimWarten();
      await warten(pausen[i]);
    }
  }
}
// Fremden Stand dazunehmen. true = in der Datei fehlt etwas, das hier schon da ist (dann muss noch einmal gespeichert werden)
function dateiStandDazu(neu) {
  dateiStandSetzen(neu.hd, neu.f, neu.text); zuletztGesehen = neu.text;
  let f; try { f = normalisieren(JSON.parse(neu.text)); } catch (e) { return true; } // leer oder beschädigt: gibt nichts zu übernehmen
  const drin = {}; KOLLEKTIONEN.forEach(function (k) { f[k].forEach(function (r) { drin[k + r.id] = JSON.stringify(r); }); });
  fremdenStandDazu(f);
  return metaFehlt(f.meta) || KOLLEKTIONEN.some(function (k) { return D[k].some(function (r) { return drin[k + r.id] !== JSON.stringify(r); }); });
}
function fremdenStandDazu(f) {
  const st = zusammenfuehren(f), e = (f.meta || {}).letzterExport;
  if (e && (!D.meta.letzterExport || e > D.meta.letzterExport)) D.meta.letzterExport = e;
  if (st.neu || st.aktualisiert) ansichtAuffrischen();
}
// Nachkontrolle nach dem Speichern: kurz danach (zufällig, damit nicht beide PCs im Gleichtakt schreiben) und noch einmal nach
// ein paar Sekunden für langsame Laufwerke. Höchstens dreimal nachspeichern, damit sich zwei PCs nie endlos abwechseln.
let nachUhren = [], nachZahl = 0;
function nachkontrollePlanen() {
  nachUhren.forEach(clearTimeout);
  nachUhren = [setTimeout(nachkontrolle, 300 + Math.random() * 700), setTimeout(nachkontrolle, 4000 + Math.random() * 1500)];
}
async function nachkontrolle() {
  if (!D || saving || modus !== 'datei' || !fileHandle || dateiWegSeit) return; // das laufende Speichern sieht selbst nach
  const hd = fileHandle, d0 = D; let neu; try { neu = await dateiNachsehen(true); } catch (e) { return; }
  if (!neu || saving || D !== d0 || fileHandle !== hd) return;
  if (dateiStandDazu(neu) && nachZahl < 3) { nachZahl++; dirty = true; await jetztSpeichern({ nach: true }); }
}

// ---------- „… hat diese Daten gerade auch geöffnet“ ----------
// Jedes Fenster legt in daten/offen/ einen kleinen Vermerk ab: Name und ein Zähler, der jede Minute weiterläuft. Beim Schließen
// wird er gelöscht. Wer den Zähler eines anderen laufen sieht, zeigt den Hinweis; bleibt er stehen (Absturz, Stick abgezogen,
// Standby), verschwindet der Hinweis nach etwa 3 Minuten. Kein PC-Name, keine Uhrzeit, kein Verlauf.
const OFFEN = { id: uid(), z: 0, dir: null, ordner: null, geschrieben: 0, name: '', lm: 0, gesehen: {}, andere: [], weg: '', uhr: null, laeuft: false };
const OFFEN_ZEIT = { blick: 20000, schreiben: 55000, frist: 150000 }; // Millisekunden; verborgene Fenster kommen nur einmal je Minute dran
const GERAET_KEY = 'mxcheck-geraet' + PROFIL; // zufällige Kennung dieses Browsers: eigene weitere Fenster zählen nicht als „jemand anders“
const geraet = function () { let g = lsLesen(GERAET_KEY); if (!g) { g = uid(); lsSchreiben(GERAET_KEY, g); } return g; };
async function offenDatei(n, neu) { return OFFEN.dir.getFileHandle(n, { create: !!neu }); }
async function offenAbmelden() {
  const dir = OFFEN.dir; OFFEN.dir = OFFEN.ordner = null; OFFEN.andere = []; OFFEN.gesehen = {}; OFFEN.geschrieben = 0;
  if (dir) try { await dir.removeEntry(OFFEN.id + '.json'); } catch (e) { /* schon weg */ }
}
// Vermerk schreiben. Seine Dateizeit dient als Vergleich: Sie kommt vom selben Laufwerk wie die der anderen, die Uhr des PCs ist egal.
async function offenSchreiben() {
  const b = benutzer(), jetzt = Date.now(); OFFEN.name = b ? benutzerName(b) : '';
  const fh = await dateiSchreiben(OFFEN.dir, OFFEN.id + '.json', JSON.stringify({ name: OFFEN.name, geraet: geraet(), benutzer: b ? b.id : '', z: ++OFFEN.z }));
  OFFEN.lm = (await fh.getFile()).lastModified; OFFEN.geschrieben = jetzt;
}
async function offenLesen(dir) {
  const l = []; for await (const e of dir.values()) {
    if (e.kind !== 'file' || !/\.json$/.test(e.name) || e.name === OFFEN.id + '.json') continue;
    try { const f = await e.getFile(); l.push(Object.assign(JSON.parse(await f.text()), { datei: e.name, lm: f.lastModified })); } catch (x) { l.push({ datei: e.name, unlesbar: true }); } // wird gerade geschrieben
  }
  return l;
}
async function offenBlick() {
  if (OFFEN.laeuft) return; OFFEN.laeuft = true;
  try {
    const passt = D && modus === 'datei' && ordnerHandle && fileHandle;
    if (OFFEN.dir && (!passt || OFFEN.ordner !== ordnerHandle)) await offenAbmelden();
    if (passt && !dateiWegSeit) {
      if (!OFFEN.dir) {
        const dd = await unterordner('daten'); if (!(await dd.resolve(fileHandle))) { offenBandZeigen(); return; } // Datendatei liegt woanders
        const od = await dd.getDirectoryHandle('offen', { create: true }); OFFEN.ordner = ordnerHandle; OFFEN.dir = od;
      }
      const b = benutzer();
      if (Date.now() - OFFEN.geschrieben >= OFFEN_ZEIT.schreiben || (b ? benutzerName(b) : '') !== OFFEN.name) await offenSchreiben();
      const jetzt = Date.now(), liste = await offenLesen(OFFEN.dir), gesehen = {};
      liste.forEach(function (v) {
        const alt = OFFEN.gesehen[v.datei];
        if (v.unlesbar) { if (alt) gesehen[v.datei] = alt; return; }
        const alter = OFFEN.lm + (jetzt - OFFEN.geschrieben) - v.lm;
        const bis = alt ? (alt.z !== v.z ? jetzt + OFFEN_ZEIT.frist : alt.bis) : Math.abs(alter) < OFFEN_ZEIT.frist ? jetzt + OFFEN_ZEIT.frist - Math.max(0, alter) : 0;
        gesehen[v.datei] = { z: v.z, bis: bis, name: v.name || '', geraet: v.geraet };
        if (!alt && !bis && alter > 864e5) OFFEN.dir.removeEntry(v.datei).catch(function () {}); // liegen geblieben, älter als ein Tag
      });
      OFFEN.gesehen = gesehen;
      OFFEN.andere = Object.keys(gesehen).filter(function (n) { return gesehen[n].bis > jetzt && gesehen[n].geraet !== geraet(); }).sort().map(function (n) { return { datei: n, name: gesehen[n].name }; });
    } else OFFEN.andere = [];
  } catch (e) { console.warn('Hinweis auf andere Fenster nicht möglich', e); } finally { OFFEN.laeuft = false; }
  offenBandZeigen();
  if (OFFEN.andere.length && !dirty) nachkontrolle(); // Änderungen der anderen auch ohne eigenes Speichern holen
}
async function umschau() { if (await verbindungPruefen()) await offenBlick(); }
function offenStarten() { if (!OFFEN.uhr) OFFEN.uhr = setInterval(umschau, OFFEN_ZEIT.blick); return umschau(); }
// Wer hat die Daten gerade noch offen? „Bernd Muster“, „Bernd Muster und Carla Probe“, ohne Namen „Jemand an einem anderen PC“.
// Der eigene Name an einem anderen PC zählt hier nicht mit, dafür gibt es einen eigenen Satz (offenText).
const OFFEN_TEXT = 'Eure Änderungen werden zusammengeführt. Ändert ihr denselben Eintrag, gilt der neuere.';
function offenWer() {
  const l = OFFEN.andere.map(function (a) { return a.name; }).filter(function (n, i, x) { return n && !offenIch(n) && x.indexOf(n) === i; });
  if (OFFEN.andere.some(function (a) { return !a.name; })) l.push(l.length ? 'jemand an einem anderen PC' : 'Jemand an einem anderen PC');
  return l.length > 1 ? l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1] : l[0] || '';
}
function offenIch(name) { const b = benutzer(); return !!b && !!name && normText(name) === normText(benutzerName(b)); }
function offenText() {
  const wer = offenWer(), ich = OFFEN.andere.some(function (a) { return offenIch(a.name); }), t = wer ? wer + (/ und /.test(wer) ? ' haben' : ' hat') + ' diese Daten gerade auch geöffnet' : '';
  return ich ? (t ? t + '. ' : '') + 'Unter deinem Namen ist noch ein anderer PC angemeldet' : t;
}
function offenBandZeigen() {
  let band = document.getElementById('offenBand'); const text = offenText(), wen = OFFEN.andere.map(function (a) { return a.datei; }).join('|');
  if (!text) OFFEN.weg = '';
  // ausgeblendet bleibt es, bis noch jemand dazukommt
  const zu = !!text && !!OFFEN.weg && OFFEN.andere.every(function (a) { return OFFEN.weg.indexOf(a.datei) >= 0; });
  offenZeichen(zu ? text : '');
  if (!text || zu) { if (band) { band.remove(); bandMessen(); } return; }
  if (!band) { band = bandAnlegen('offenBand'); band.className = 'noprint'; band.setAttribute('role', 'status'); }
  if (band.dataset.text === text) { band.dataset.wen = wen; return; }
  band.dataset.text = text; band.dataset.wen = wen;
  band.innerHTML = '<b>' + ICONS.warnung + ' ' + h(text) + '</b><span>' + OFFEN_TEXT + '</span><button type="button" class="btn klein" id="offenBandZu">Ausblenden</button>';
  band.querySelector('span').title = OFFEN_TEXT;
  band.querySelector('#offenBandZu').onclick = function () { OFFEN.weg = band.dataset.wen; offenBandZeigen(); const z = document.getElementById('offenZeichen'); if (z) z.focus(); };
  bandMessen();
}
// 1.8.0: Das Band bleibt beim Scrollen unter dem Kopf stehen; Leiste und Tabellenkopf der Prüfliste rücken um seine Höhe nach unten
function bandMessen() {
  const b = document.getElementById('offenBand'); document.documentElement.style.setProperty('--band', (b ? b.offsetHeight : 0) + 'px'); if (D) plMessen();
}
window.addEventListener('resize', function () { bandMessen(); });
// Ausgeblendet: kleines gelbes Symbol neben dem Namen, ein Klick zeigt das Band wieder
function offenZeichen(text) {
  let z = document.getElementById('offenZeichen'); const bk = document.getElementById('benutzerKnopf');
  if (!text || !bk) { if (z) { z.remove(); kopfAnpassen(); } return; }
  if (!z) { z = document.createElement('button'); z.type = 'button'; z.id = 'offenZeichen'; z.className = 'kopficon'; z.innerHTML = ICONS.warnung; z.onclick = function () { OFFEN.weg = ''; offenBandZeigen(); }; bk.parentNode.insertBefore(z, bk.nextSibling); kopfAnpassen(); }
  z.title = text + '. ' + OFFEN_TEXT; z.setAttribute('aria-label', text);
}

// ---------- Verbindung zur Datendatei (1.8.0) ----------
// Beim Speichern meldet sich ein fehlendes Laufwerk von selbst. Wer nur liest, merkte bisher nichts und sah alte Daten. Darum bei jedem
// Blick kurz nachsehen: Nach zwei Fehlversuchen steht es im Kopf, sobald die Datei wieder da ist, verschwindet es.
const VERB = { fehler: 0, weg: false, laeuft: false, frist: 10000 };
function verbindungSetzen(weg) { if (VERB.weg === weg) return; VERB.weg = weg; if (D) statusAnzeigen(); }
// true = Datei erreichbar (oder nichts zu prüfen)
async function verbindungPruefen() {
  if (!D || modus !== 'datei' || !fileHandle) { VERB.fehler = 0; verbindungSetzen(false); return true; }
  if (saving || dateiWegSeit) return true; // darum kümmert sich das Speichern
  if (VERB.laeuft) return false; VERB.laeuft = true; const hd = fileHandle;
  try {
    if (SICH_TEST.dateiStoerung) throw new Error('simuliert: Datei nicht gefunden');
    await mitFrist(hd.getFile(), VERB.frist, 'Zeitüberschreitung beim Lesen');
    const war = VERB.weg; VERB.fehler = 0; verbindungSetzen(false); if (war && !dirty) nachkontrolle(); return true;
  } catch (e) {
    if (hd === fileHandle && ++VERB.fehler >= 2) { verbindungSetzen(true); OFFEN.andere = []; offenBandZeigen(); }
    return false;
  } finally { VERB.laeuft = false; }
}
window.addEventListener('pagehide', function () { clearInterval(OFFEN.uhr); OFFEN.uhr = null; offenAbmelden(); });
window.addEventListener('pageshow', function (e) { if (e.persisted && D) offenStarten(); });
// Arbeitet der in den Einstellungen zuletzt eingetragene Benutzer gerade an einem anderen PC?
async function offenArbeitet(b) {
  const name = normText(benutzerName(b)); // die id kann je PC noch verschieden sein
  try { const l = await offenLesen(await (await unterordner('daten')).getDirectoryHandle('offen')); return l.some(function (v) { return (v.benutzer === b.id || !!name && normText(v.name) === name) && v.geraet !== geraet(); }); } catch (e) { return false; }
}
