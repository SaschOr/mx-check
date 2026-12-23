/* MX Check – Übungsordner (1.8.0): blaues Band, Zurücksetzen, keine Vermischung mit echten Daten */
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
  if (!an) { if (band) band.remove(); return; }
  ['exportBand', 'updateBand', 'lokalBand'].forEach(function (id) { const b = document.getElementById(id); if (b) b.remove(); });
  if (band) return;
  band = bandAnlegen('uebungBand'); band.className = 'noprint';
  band.innerHTML = '<b>ÜBUNG</b><span>Hier ist alles erfunden. Du kannst nichts kaputt machen.</span><button type="button" class="btn klein" data-a="hilfe" data-id="uebung">Übungsaufgaben</button><button type="button" class="btn klein" data-a="uebungZurueck">Auf Anfang zurücksetzen …</button>';
}
AKT.uebungZurueck = function () {
  if (!istUebung()) return;
  if (!ordnerHandle) return toast('Zum Zurücksetzen braucht MX Check den Übungsordner: bitte unter Einstellungen → Programmordner wählen.', 'fehler');
  dialog('<h3>Auf Anfang zurücksetzen?</h3><p>Alle Übungskunden stehen danach wieder so da wie am Anfang. Was du hier eingetragen hast, ist dann weg.</p>' + dlgLeiste('Zurücksetzen'), async function () {
    let neu; try { neu = JSON.parse(await (await (await (await unterordner('daten')).getFileHandle(UEBUNG_GRUND)).getFile()).text()); } catch (e) { return toast('Der Anfangsstand fehlt im Ordner („daten/' + UEBUNG_GRUND + '“). Bitte den Übungsordner neu herunterladen.', 'fehler'); }
    if (!(await standSichern('vor-wiederherstellen'))) return;
    neu = normalisieren(neu); neu.meta.uebung = true; neu.meta.appVersion = VERSION; D = neu;
    await jetztSpeichern({ ersetzen: true }); if (location.hash !== '#/menu') location.hash = '#/menu'; else neuZeichnen();
    toast('Alles wieder auf Anfang.', 'ok');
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
// Was in der Hilfe über den Übungsaufgaben steht
function uebungHilfeHtml() {
  if (istUebung()) return '';
  return '<div class="hinweisbox"><b>So kommst du zum Übungsordner</b><ol><li><a href="' + HILFE_LINKS.uebung + '" target="_blank" rel="noopener">Übungsordner herunterladen</a> (Zip-Datei) und entpacken, zum Beispiel unter Dokumente.</li><li>Darin „MX Check starten.html“ öffnen.</li><li><b>Programmordner wählen …</b> anklicken und genau diesen Ordner „MX Check Uebung“ wählen.</li></ol><p>Dein normales MX Check bleibt davon unberührt. Oben steht ein blaues Band „ÜBUNG“, damit du beide nicht verwechselst.</p></div>';
}
