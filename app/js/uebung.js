/* MX Check – Übungsordner (1.8.0): blaues Band, Aufgabenleiste, Zurücksetzen, keine Vermischung mit echten Daten */
// Teil des Hauptprogramms. Alle Teile teilen sich einen gemeinsamen Gültigkeitsbereich
// und werden von app/start.js in fester Reihenfolge geladen. Die Reihenfolge dort nicht ändern.
'use strict';

// Der Übungsordner ist ein eigener Download mit erfundenen Daten (gebaut in uebung/bauen.js). Erkennungszeichen ist `meta.uebung`
// in der Datendatei; es reist mit Export und Sicherung mit. In `mitarbeiter.js` des Ordners steht zusätzlich MXCHECK_UEBUNG,
// damit schon das Startfenster Bescheid weiß.
const UEBUNG_GRUND = 'uebung-grundstand.json'; // unveränderter Anfangsstand in „daten“
function istUebung() { return !!(D && D.meta && D.meta.uebung); }
function uebungsDaten(d) { return !!(d && d.meta && d.meta.uebung); }
function uebungsText(t) { try { return uebungsDaten(JSON.parse(t)); } catch (e) { return false; } }

function uebungZeigen() {
  const an = istUebung(); let band = document.getElementById('uebungBand');
  document.documentElement.classList.toggle('uebung', an);
  const m = document.querySelector('.marke'), z = m && m.querySelector('.uebmarke');
  if (m && an && !z) { m.insertAdjacentHTML('beforeend', '<span class="uebmarke">ÜBUNG</span>'); kopfAnpassen(); } else if (z && !an) { z.remove(); kopfAnpassen(); }
  if (!an) { if (band) { band.remove(); uebLeisteZeigen(); } return; }
  ['exportBand', 'updateBand', 'lokalBand'].forEach(function (id) { const b = document.getElementById(id); if (b) b.remove(); });
  if (band) return;
  uebWarSchmal = uebSchmal(); uebLeisteZeigen();
  band = bandAnlegen('uebungBand'); band.className = 'noprint';
  band.innerHTML = '<b>ÜBUNG</b><span>Hier ist alles erfunden. Du kannst nichts kaputt machen.</span><button type="button" class="btn klein" data-a="hilfe" data-id="uebung">Übungsaufgaben</button><button type="button" class="btn klein" data-a="uebungZurueck">Auf Anfang zurücksetzen …</button>';
}
AKT.uebungZurueck = function () {
  if (!istUebung()) return;
  if (!ordnerHandle) return toast('Zum Zurücksetzen braucht MX Check den Übungsordner: bitte unter Einstellungen → Programmordner wählen.', 'fehler');
  dialog('<h3>Auf Anfang zurücksetzen?</h3><p>Alle Übungskunden stehen danach wieder so da wie am Anfang. Was du hier eingetragen hast, ist dann weg.</p>' + dlgLeiste('Zurücksetzen'), async function () {
    let neu; try { neu = await uebGrundstand(); } catch (e) { return toast('Der Anfangsstand fehlt im Ordner („daten/' + UEBUNG_GRUND + '“). Bitte den Übungsordner neu herunterladen.', 'fehler'); }
    if (!(await standSichern('vor-wiederherstellen'))) return;
    neu = normalisieren(neu); neu.meta.uebung = true; neu.meta.appVersion = VERSION; D = neu;
    await jetztSpeichern({ ersetzen: true }); if (location.hash !== '#/menu') location.hash = '#/menu'; else neuZeichnen();
    toast('Alles wieder auf Anfang.', 'ok'); uebZurueckgesetzt();
  });
};
// Erfundene und echte Kunden dürfen sich nie mischen: weder beim Importieren noch beim Wiederherstellen. true = abgelehnt, mit Fenster
function uebungMischt(fremd) {
  if (uebungsDaten(fremd) === istUebung()) return false;
  const hier = istUebung();
  dialog('<h3>' + (hier ? 'Das sind keine Übungsdaten' : 'Das sind Übungsdaten') + '</h3><div class="hinweisbox dringend"><b>Nicht übernommen</b><p>' + (hier ? 'Im Übungsordner gibt es nur erfundene Kunden. Echte Daten importierst du in deinem normalen MX Check.' : 'Die Datei stammt aus einem Übungsordner. Damit sich erfundene und echte Kunden nicht mischen, nimmt MX Check sie hier nicht an.') + '</p></div><div class="leiste"><button class="btn primaer" value="ok">Verstanden</button></div>', function () {});
  return true;
}
// Startet jemand den Übungsordner und wählt dann einen anderen Ordner, würde er dort mit echten Daten „üben“
async function uebungsordnerPruefen(dir) {
  if (!CFG('UEBUNG')) return true; let t = '';
  try { t = await (await (await (await dir.getDirectoryHandle('daten')).getFileHandle(DATEINAME)).getFile()).text(); } catch (e) { /* keine Datendatei */ }
  return uebungsText(t);
}
// ---------- Aufgabenleiste ----------
// Die fünf Aufgaben (Texte aus hilfetexte.js) stehen beim Arbeiten am rechten Rand, in schmalen Fenstern als Zeile unten. „Überprüfen“ nennt
// immer nur den ersten Punkt, der noch fehlt. Aufgabe, Haken und auf/zu merkt sich nur der Browser, in den Daten steht davon nichts.
const UEB_KEY = 'mxcheck-uebleiste' + PROFIL, UEB_NR = '123456789';
const UEB_AUFGABEN = (hilfeThema('uebung') || {}).aufgaben || [];
let uebMeldung = null; // Ergebnis von „Überprüfen“: { ok, text }
function uebStand() { let s = null; try { s = JSON.parse(lsLesen(UEB_KEY) || 'null'); } catch (e) { /* neu beginnen */ } s = s || {}; return { i: Math.min(UEB_AUFGABEN.length, Math.max(0, +s.i || 0)), ok: s.ok || {}, zu: s.zu, export: s.export || '', zurueck: !!s.zurueck }; }
function uebMerken(neu) { lsSchreiben(UEB_KEY, JSON.stringify(Object.assign(uebStand(), neu))); }
function uebOffen(s) { return UEB_AUFGABEN.map(function (a, i) { return i; }).filter(function (i) { return !s.ok[i]; }); }
function uebSchmal() { const z = +getComputedStyle(document.documentElement).getPropertyValue('--zoom') || 1; return window.innerWidth / z < 1300; }
function uebLeisteZeigen() {
  let el = document.getElementById('uebLeiste'); const w = document.documentElement.classList, an = istUebung();
  if (!an) { if (el) el.remove(); ['uebrechts', 'uebzu', 'uebunten'].forEach(function (k) { w.remove(k); }); return; }
  if (!el) { el = document.createElement('aside'); el.id = 'uebLeiste'; el.className = 'noprint'; el.setAttribute('aria-label', 'Übungsaufgaben'); document.body.appendChild(el); }
  const s = uebStand(), unten = uebSchmal(), zu = s.zu === undefined ? unten : s.zu, n = UEB_AUFGABEN.length, a = UEB_AUFGABEN[s.i], offen = uebOffen(s);
  w.toggle('uebunten', unten); w.toggle('uebzu', zu); w.toggle('uebrechts', !unten);
  const da = document.activeElement, fokus = da && el.contains(da) ? [da.dataset.a, da.dataset.i] : null;
  const titel = a ? 'Aufgabe ' + (s.i + 1) + ' von ' + n : 'Geschafft';
  const kopf = '<div class="uebkopf"><b>' + (zu && !unten ? '' : 'Übungsaufgaben') + '</b>' + (zu && unten ? '<span>' + titel + (a ? ': ' + h(a[0]) : '') + '</span>' : '') +
    '<button type="button" class="btn klein" data-a="uebKlappen" aria-expanded="' + !zu + '">' + (zu ? (unten ? 'Aufklappen' : 'Übungsaufgaben') : 'Einklappen') + '</button></div>';
  const knopf = function (akt, t, cls, aus) { return '<button type="button" class="btn ' + (cls || '') + '" data-a="' + akt + '"' + (aus ? ' disabled' : '') + '>' + t + '</button>'; };
  const punkte = '<div class="uebpunkte">' + UEB_AUFGABEN.map(function (x, i) { return '<button type="button" class="anr' + (s.ok[i] ? ' fertig' : '') + (i === s.i ? ' jetzt' : '') + '" data-a="uebGehe" data-i="' + i + '" title="' + h(x[0]) + '" aria-label="Aufgabe ' + (i + 1) + ': ' + h(x[0]) + (s.ok[i] ? ', geschafft' : '') + '"' + (i === s.i ? ' aria-current="step"' : '') + '>' + (s.ok[i] ? ICONS.haken : i + 1) + '</button>'; }).join('') + '</div>';
  const text = a ? '<h4>' + (s.i + 1) + '. ' + h(a[0]) + '</h4><p>' + hilfeText(a[1]) + '</p><p class="ziel"><b>Geschafft, wenn:</b> ' + hilfeText(a[2]) + '</p>' +
      '<div class="leiste">' + knopf('uebPruefen', 'Überprüfen', 'primaer') + '<button type="button" class="btn" data-a="hilfe" data-id="' + a[3] + '">Zeig mir, wie</button></div>' :
    offen.length ? '<h4>Fast fertig</h4><p>Noch nicht überprüft: ' + offen.map(function (i) { return 'Aufgabe ' + (i + 1); }).join(', ') + '.</p>' :
      '<h4>Alle Aufgaben geschafft</h4><p>Du kennst jetzt die wichtigsten Abläufe. Probiere gern weiter alles aus, hier kann nichts kaputtgehen.</p>';
  const m = uebMeldung && a ? '<div class="hinweisbox ' + (uebMeldung.ok ? 'ok' : 'pruefen') + '"><b>' + (uebMeldung.ok ? 'Geschafft' : 'Noch nicht ganz') + '</b><p>' + h(uebMeldung.text) + '</p></div>' : '';
  el.innerHTML = kopf + (zu ? '' : '<div class="uebinhalt">' + punkte + text + '<div role="status">' + m + '</div></div><div class="uebfuss">' + knopf('uebZurueck', 'Zurück', '', s.i === 0) + (a ? knopf('uebWeiter', 'Weiter', uebMeldung && uebMeldung.ok ? 'aktivbtn' : '') : '') +
    (Object.keys(s.ok).length ? knopf('uebNeu', 'Noch einmal von vorn', 'klein dezent') : '') + '</div>');
  if (fokus) { const f = $$('[data-a]', el).find(function (b) { return b.dataset.a === fokus[0] && b.dataset.i === fokus[1] && !b.disabled; }) || $('[data-a]', el); if (f) f.focus({ preventScroll: true }); }
}
function uebGehe(i) { uebMeldung = null; uebMerken({ i: i }); uebLeisteZeigen(); }
AKT.uebGehe = function (b) { uebGehe(+b.dataset.i); };
AKT.uebWeiter = function () { uebGehe(uebStand().i + 1); };
AKT.uebZurueck = function () { uebGehe(uebStand().i - 1); };
AKT.uebKlappen = function (b) { uebMerken({ zu: b.getAttribute('aria-expanded') === 'true' }); uebLeisteZeigen(); window.dispatchEvent(new Event('resize')); };
AKT.uebNeu = function () { uebMeldung = null; uebMerken({ i: 0, ok: {}, export: '', zurueck: false }); uebLeisteZeigen(); };
AKT.uebPruefen = async function () {
  const i = uebStand().i, r = await UEB_PRUEFUNG[i](); if (uebStand().i !== i) return;
  if (r.ok) { const ok = uebStand().ok; ok[i] = true; uebMerken({ ok: ok }); }
  uebMeldung = r; uebLeisteZeigen(); const m = $('#uebLeiste .hinweisbox'); if (m) m.scrollIntoView({ block: 'nearest' }); // unten ist wenig Platz
};
let uebWarSchmal = null;
window.addEventListener('resize', function () { if (!istUebung() || uebSchmal() === uebWarSchmal) return; uebWarSchmal = uebSchmal(); uebLeisteZeigen(); });

const uebFehlt = function (text) { return { ok: false, text: text }; }, uebGut = function (text) { return { ok: true, text: text }; };
function uebKunde(name) { return alle('kunden').find(function (k) { return k.name.indexOf(name) === 0; }); }
function uebKundeWeg(name) { return uebFehlt('Den Kunden „' + name + '“ gibt es gerade nicht. Mit „Auf Anfang zurücksetzen …“ holst du ihn zurück.'); }
// Kundennamen und Nummer stehen auch in hilfetexte.js, tests/hilfe_test.js spielt alles durch
const UEB_PRUEFUNG = [
  function () {
    const name = 'Grundschule Probstadt', k = uebKunde(name); if (!k) return uebKundeWeg(name);
    const pr = vonKunde('pruefungen', k.id).filter(function (p) { return p.jahr === aktJahr() && p.quartal === aktQuartal(); }), insp = pr.filter(function (p) { return p.art === 'Inspektion'; });
    if (!insp.length) return uebFehlt(pr.length ? 'Du hast eine Wartung angelegt, gefragt ist eine Inspektion.' : 'Bei der Grundschule Probstadt gibt es im laufenden Quartal noch keine Inspektion.');
    const a = uebAuftrag(); if (!a) return uebFehlt('Der Auftrag ' + UEB_NR + ' fehlt noch.');
    const p = insp.find(function (x) { return x.id === a.pruefungId; }); if (!p) return uebFehlt('Der Auftrag ' + UEB_NR + ' gehört noch nicht zur Inspektion der Grundschule in diesem Quartal.');
    const n = pruefungZentralen(p).reduce(function (t, z) { const g = gruppenStand(z, pruefjahr(z, String(p.jahr)), p.quartal); return t + Object.keys(g).filter(function (x) { return g[x].ok; }).length; }, 0);
    return n < 3 ? uebFehlt((n ? 'Erst ' + n + ' von 3 Gruppen ' + (n === 1 ? 'hat' : 'haben') : 'Noch keine Gruppe hat') + ' einen Haken. Nimm Melder aus verschiedenen Gruppen.') : uebGut('Die Inspektion ist angelegt, der Auftrag eingetragen, und drei Gruppen haben einen Haken.');
  },
  function () {
    const a = uebAuftrag(); if (!a) return uebFehlt('Der Auftrag ' + UEB_NR + ' aus Aufgabe 1 fehlt noch.');
    const p = finde('pruefungen', a.pruefungId), anna = alle('mitarbeiter').find(function (m) { return m.name === 'Anna Beispiel'; }), au = p ? auftraegeDerPruefung(p).alle : [a];
    if (!anna) return uebFehlt('Anna Beispiel gibt es gerade nicht. Mit „Auf Anfang zurücksetzen …“ holst du sie zurück.');
    const zeiten = au.reduce(function (l, x) { return l.concat(x.zeiten.filter(function (z) { return z.mitarbeiterId === anna.id; })); }, []), heut = zeiten.filter(function (z) { return z.datum === heute(); });
    if (!zeiten.length && ((p || a).mitarbeiter || []).indexOf(anna.id) < 0) return uebFehlt('Anna Beispiel ist im Stundenblatt noch nicht dabei.');
    if (!heut.length) return uebFehlt(au.some(function (x) { return stdHalb()[halbSchluessel(x.id, anna.id, heute())]; }) ? 'Bei der Zeit für heute fehlt noch „Von“ oder „Bis“.' : 'Für heute sind noch keine Stunden gebucht.');
    const std = heut.reduce(function (t, z) { return t + (Number(z.std) || 0); }, 0);
    return Math.abs(std - 2) > 0.001 ? uebFehlt('Gebucht sind ' + String(Math.round(std * 100) / 100).replace('.', ',') + ' Stunden, gefragt sind 2.' + (heut.some(function (z) { return z.pauseMin; }) ? ' Steht die Pause auf 0?' : '')) : uebGut('Anna Beispiel hat heute zwei Stunden gebucht.');
  },
  async function () {
    const name = 'Holzhandel Erfundingen', k = uebKunde(name); if (!k) return uebKundeWeg(name);
    let grund; try { grund = await uebGrundstand(); } catch (e) { return uebFehlt('Zum Überprüfen fehlt der Anfangsstand im Ordner („daten/' + UEBUNG_GRUND + '“). Bitte den Übungsordner neu herunterladen.'); }
    const nm = function (zentralen) { const l = {}; zentralen.forEach(function (z) { Object.keys(z.pruefjahre || {}).forEach(function (j) { const pj = z.pruefjahre[j], hk = pj.haken || {}; Object.keys(hk).forEach(function (r) { Object.keys(hk[r]).forEach(function (q) { if (hk[r][q] === 'nm') l[[z.id, j, r, q].join('|')] = (pj.nmGrund || {})[r + '_' + q] || ''; }); }); }); }); return l; };
    const vorher = nm(grund.anlagen || []), jetzt = nm(zentralenVon(k.id)), neu = Object.keys(jetzt).filter(function (x) { return !(x in vorher); });
    if (!neu.length) return uebFehlt('Beim Holzhandel Erfundingen ist noch kein weiterer Melder auf „n.m.“.');
    return neu.some(function (x) { return jetzt[x].trim(); }) ? uebGut('Der Melder steht auf „n.m.“, und der Grund ist eingetragen.') : uebFehlt('Der Grund fehlt noch. Entferne „n.m.“ mit einem Klick und setze es noch einmal mit Grund.');
  },
  function () {
    const e = uebStand().export;
    if (e === 'ordner' || e === 'zip') return uebGut('Der Export hat geklappt. Schau jetzt noch in ' + (e === 'zip' ? 'die ZIP-Datei' : 'den Ordner') + ' und öffne das PDF.');
    return uebFehlt(e ? 'Du hast nur eine einzelne Prüfliste heruntergeladen. Gefragt ist der Bereich „Prüflisten exportieren“ auf der Seite der Inspektion.' : 'Für das Kaufhaus Testlingen wurde noch nichts exportiert.');
  },
  function () {
    if (!uebStand().zurueck) return uebFehlt('Die Übung wurde noch nicht auf den Anfang zurückgesetzt. Der Knopf „Auf Anfang zurücksetzen …“ steht oben im blauen Band.');
    return uebAuftrag() ? uebFehlt('Deine Inspektion bei der Grundschule ist noch da. Setze die Übung noch einmal zurück.') : uebGut('Alles steht wieder wie am Anfang.');
  }
];
function uebAuftrag() { return alle('auftraege').find(function (a) { return String(a.auftragsnummer || '').trim() === UEB_NR; }); }
async function uebGrundstand() { return JSON.parse(await (await (await (await unterordner('daten')).getFileHandle(UEBUNG_GRUND)).getFile()).text()); }
// Ein Export steht nicht in den Daten, darum merkt sich die Leiste, dass er geklappt hat. art: ordner, zip oder einzeln
function uebExportMerken(kundeId, art) {
  const k = istUebung() && finde('kunden', kundeId); if (!k || k.name.indexOf('Kaufhaus Testlingen') !== 0) return;
  if (art !== 'einzeln' || !uebStand().export) uebMerken({ export: art });
}
function uebZurueckgesetzt() {
  const s = uebStand(); uebMeldung = null; uebMerken({ zurueck: true });
  if (s.i === 4) { s.ok[4] = true; uebMerken({ ok: s.ok, i: uebOffen(s).length ? 4 : 5 }); uebMeldung = uebGut('Alles steht wieder wie am Anfang.'); }
  uebLeisteZeigen();
}

// Was in der Hilfe über den Übungsaufgaben steht
function uebungHilfeHtml() {
  if (istUebung() || CFG('UEBUNG')) return '';
  return '<div class="hinweisbox"><b>So kommst du zum Übungsordner</b><ol><li><a href="' + HILFE_LINKS.uebung + '" target="_blank" rel="noopener">Übungsordner herunterladen</a> (Zip-Datei) und entpacken, zum Beispiel nach D:\\Meine Tools. Nicht im Ordner „Downloads“ lassen, dort wird schnell mal aufgeräumt.</li><li>Darin „MX Check starten.html“ öffnen.</li><li><b>Programmordner wählen …</b> anklicken und genau diesen Ordner „MX Check Uebung“ wählen.</li></ol><p>Dein normales MX Check bleibt davon unberührt. Oben steht ein blaues Band „ÜBUNG“, rechts stehen die Aufgaben, damit du beide nicht verwechselst.</p></div>';
}
