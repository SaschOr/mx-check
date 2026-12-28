// Baut den Übungsordner: das aktuelle Programm mit erfundenen Daten, fertig zum Loslegen.
// Aufruf: node uebung/bauen.js <Zielordner> [JJJJ-MM-TT]   (vorher „npm ci“ im Ordner tests)
// Ergebnis: <Zielordner>/MX Check Uebung/ und <Zielordner>/MX-Check_Uebungsordner.zip
// Das Zip kommt nie in ein Versions-Release: Die Update-Prüfung im Programm nimmt dort das erste Zip.
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const REPO = path.join(__dirname, '..'), ZIEL = path.resolve(process.argv[2] || 'uebung-fertig'), TAG = process.argv[3] || new Date().toLocaleDateString('sv', { timeZone: 'Europe/Berlin' });
const NAME = 'MX Check Uebung', DIR = path.join(ZIEL, NAME), ZIP = path.join(ZIEL, 'MX-Check_Uebungsordner.zip');
const lauf = (p, a, o) => { const r = spawnSync(p, a, Object.assign({ stdio: 'inherit' }, o)); if (r.status !== 0) { console.error('Abgebrochen: ' + p + ' ' + a.join(' ')); process.exit(1); } };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mxcheck-uebung-'));
lauf(process.execPath, [path.join(__dirname, 'beispieldaten.js'), tmp, TAG]);
const daten = JSON.parse(fs.readFileSync(path.join(tmp, 'mxcheck-grundstand_' + TAG + '.json'), 'utf8')); daten.meta.uebung = true; daten.meta.uebungStand = TAG; // Stand: sagt im nächsten Quartal, dass es einen neueren Ordner gibt
const anna = daten.mitarbeiter.find(m => m.name === 'Anna Beispiel');
for (const k of ['Grundschule Probstadt', 'Holzhandel Erfundingen KG', 'Kaufhaus Testlingen', 'Papierwerk Musterhafen GmbH']) if (!daten.kunden.some(x => x.name === k)) throw new Error('Kunde für die Übungsaufgaben fehlt: ' + k);
const lager = daten.anlagen.find(z => z.name === 'Rollenlager'); if (!lager || lager.loeschanlage || !lager.amx.some(a => a.nr === '2')) throw new Error('Aufgaben 7 und 9 brauchen im Rollenlager die AMX 2 und ungeprüfte Löschbereiche');

fs.rmSync(DIR, { recursive: true, force: true }); fs.rmSync(ZIP, { force: true }); fs.mkdirSync(path.join(DIR, 'daten'), { recursive: true }); fs.mkdirSync(path.join(DIR, 'feedback'));
for (const f of ['MX Check starten.html', 'Anleitung.txt', 'Changelog.txt', 'app', 'daten/LIESMICH.txt', 'feedback/LIESMICH.txt']) fs.cpSync(path.join(REPO, f), path.join(DIR, f), { recursive: true });
const text = JSON.stringify(daten);
// Aufgabe 5: Bernds Export = derselbe Anfangsstand und ein Kunde, den nur er hat (id und Dateiname stehen auch in app/js/uebung.js)
const bernd = JSON.parse(text), NEU = 'Brauerei Musterbach'; if (daten.kunden.some(x => x.name === NEU)) throw new Error('Bernds Kunde steht schon im Anfangsstand: ' + NEU);
bernd.kunden.push({ id: 'uebung-bernd-kunde', name: NEU, strasse: 'Hopfenweg 5', plz: '00606', ort: 'Musterbach', notiz: 'Von Bernd angelegt', kontakte: [{ id: 'uebung-bernd-kontakt', name: 'Heinz Hopfen', funktion: 'Braumeister', telefon: '000 6060-1', email: '' }], geaendert: Date.parse(TAG + 'T08:00:00Z') });
fs.writeFileSync(path.join(DIR, 'Export von Bernd Muster.json'), JSON.stringify(bernd));
fs.writeFileSync(path.join(DIR, 'daten/mxcheck-daten.json'), text); fs.writeFileSync(path.join(DIR, 'daten/uebung-grundstand.json'), text);
// Anna Beispiel ist schon gewählt, der Hinweis zur Datensicherung bestätigt
fs.writeFileSync(path.join(DIR, 'daten/einstellungen.json'), JSON.stringify({ version: 1, aktuell: 'uebung-anna', benutzer: [{ id: 'uebung-anna', maId: anna.id, vorname: anna.vorname, nachname: anna.nachname, kuerzel: anna.kuerzel, hinweisVerstanden: TAG + 'T00:00:00.000Z', geaendert: 1 }], ordner: {}, geaendert: 1 }, null, 1));
fs.writeFileSync(path.join(DIR, 'mitarbeiter.js'), '// Kennzeichen für den Übungsordner. Bitte nicht in ein normales MX Check kopieren.\nwindow.MXCHECK_UEBUNG = true;\n');
fs.writeFileSync(path.join(DIR, 'ZUERST LESEN.txt'), ['MX Check – Übungsordner', '=======================', '', 'Hier ist alles erfunden: Kunden, Orte, Namen und Nummern. Du kannst nichts kaputt machen.', '',
  '1. Diesen Ordner ganz entpacken, zum Beispiel nach D:\\Meine Tools. Nicht im Ordner Downloads', '   lassen, dort wird schnell mal aufgeräumt.', '2. "MX Check starten.html" mit Chrome oder Edge öffnen.', '3. "Programmordner wählen ..." anklicken und genau diesen Ordner "' + NAME + '" wählen.', '   Fragt der Browser nach dem Zugriff: erlauben.', '4. Rechts am Rand stehen neun kleine Aufgaben, in schmalen Fenstern unten. "Überprüfen" sagt dir,', '   ob eine Aufgabe geschafft ist oder was noch fehlt. Das Ergebnis siehst nur du.', '',
  'Du arbeitest als Anna Beispiel. "Auf Anfang zurücksetzen ..." im blauen Band stellt alles wieder', 'so her, wie es am Anfang war.', '', 'Dein normales MX Check mit deinen echten Kunden bleibt davon unberührt. Übungsdaten lassen sich', 'dort nicht importieren und echte Daten nicht hier.', ''].join('\r\n'));
// Windows kennt „zip“ nicht, das eingebaute tar schreibt dort ebenfalls Zip-Dateien (nicht das tar von Git, das kann es nicht)
if (process.platform === 'win32') lauf(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-c', '-f', ZIP, NAME], { cwd: ZIEL });
else lauf('zip', ['-r', '-q', ZIP, NAME], { cwd: ZIEL });
fs.rmSync(tmp, { recursive: true, force: true });
console.log('Übungsordner fertig: ' + ZIP + ' (' + Math.round(fs.statSync(ZIP).size / 1024) + ' KB, ' + daten.kunden.length + ' Kunden, Stichtag ' + TAG + ')');
