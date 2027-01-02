// Baut die Testdaten und startet dann alle Tests gleichzeitig:  node tests/start.js [Name …]   (z. B. „node tests/start.js report stand“)
const fs = require('fs'), path = require('path'), { spawn, spawnSync } = require('child_process');
const H = require('./hilfe.js');
const TESTS = [
  ['bauen', 'Testdaten bauen (Kunden, Report-Import)', 'daten/bauen.js'],
  ['report', 'Report-Import FMZ 5000 / FMZ 6000', 'report_test.js'],
  ['smoke', 'Ansichten, Exporte, Zusammenführen', 'smoke_test.js'],
  ['export', 'Prüfliste Excel und PDF, Planung, zweiter Sicherungsort', 'export_test.js'],
  ['stand', 'Prüfstand einfrieren und abgleichen', 'stand_test.js'],
  ['quartal', 'Quartalswartung: Verteilung, Vorschlag, Umstellung, Abgleich', 'quartal_test.js'],
  ['geprueft', '„Geprüft durch“ aus den gebuchten Stunden, Kürzel im Export', 'geprueft_test.js'],
  ['kunden', 'Kunden zusammenführen, Warnung beim Abschließen', 'kunden_test.js'],
  ['mitarbeiter', '„Neuen Mitarbeiter anlegen …“ in jeder Namensauswahl', 'mitarbeiter_test.js'],
  ['planung', 'Planung, alte Einträge umstellen, überschneidende Zeiten', 'planung_test.js'],
  ['stunden', 'Stundenblatt: öffnet bei heute, Wechsel des Mitarbeiters', 'stunden_test.js'],
  ['stundenliste', 'Unmögliche Uhrzeiten, Steuerleiste, Stundenliste als Excel', 'stundenliste_test.js'],
  ['startfenster', 'Startfenster mit Schritten, Schutz der Einstellungsdatei', 'startfenster_test.js'],
  ['sich', 'Sicherungen und Update einspielen', 'sich_test.js'],
  ['update', 'Update: nur Geändertes, gleichzeitig, vorbereitete Sicherung', 'update_test.js'],
  ['design', 'Bedienung: Tastatur, Sortieren, Breiten, Kontrast', 'design_test.js'],
  ['tabs', 'Tabs im Kundenblatt und in der Prüfung, offene Prüfungen im neuen Jahr', 'tabs_test.js'],
  ['gemeinsam', 'Gemeinsam arbeiten, Suche, meine Kunden, Feedback', 'gemeinsam_test.js'],
  ['ordner', 'Programmordner wechseln, doppelte Benutzer, Hinweise', 'ordner_test.js'],
  ['hilfe', 'Hilfe, Übungsordner mit neun Aufgaben', 'hilfe_test.js'],
  ['akkus', 'Akkus, Fälligkeiten, Meldertausch, Bestellliste', 'akkus_test.js'],
  ['amx', 'AMX mit Betriebsbuch, Löschanlagen', 'amx_test.js'],
  ['abgleich', 'Abgleich zweier PCs, gelöschte Kunden, doppelte Prüfungen', 'abgleich_test.js'],
  ['ausfall', 'Datensicherheit bei Ausfällen', 'ausfall_test.js'],
];
const wahl = process.argv.slice(2), ergebnis = [];

// Schutz: Im Repo dürfen keine Daten-, Excel- oder PDF-Dateien liegen (könnten Kundendaten sein). Testdaten entstehen erst beim Lauf.
const git = spawnSync('git', ['ls-files', '-z'], { cwd: H.APP, encoding: 'utf8' });
if (git.status === 0) {
  const verboten = git.stdout.split('\0').filter(f => /\.(json|pdf|xlsx?|xlsm|csv|zip|bak)$/i.test(f) && !/^tests\/package(-lock)?\.json$/.test(f) || path.basename(f) === 'mitarbeiter.js');
  if (verboten.length) console.log('FEHLER Diese Dateien gehören nicht ins Repo: ' + verboten.join(', '));
  ergebnis.push(['Keine Daten- oder Report-Dateien im Repo', !verboten.length, 0]);
}
// Ausgabe je Test sammeln und am Stück zeigen, weil die Tests gleichzeitig laufen
const lauf = ([, titel, skript]) => new Promise(res => {
  const t = Date.now(); let text = ''; const p = spawn(process.execPath, [path.join(__dirname, skript)], { timeout: 5 * 60000 });
  p.stdout.on('data', d => { text += d; }); p.stderr.on('data', d => { text += d; });
  p.on('close', code => {
    console.log((process.env.GITHUB_ACTIONS ? '::group::' : '\n=== ') + titel + '\n' + text + (process.env.GITHUB_ACTIONS ? '::endgroup::' : ''));
    res([titel, code === 0, Math.round((Date.now() - t) / 1000)]);
  });
});
// Auf GitHub läuft ein fehlgeschlagener Test einmal allein nach. Klappt er dann, hält er nichts auf, wird aber als „wackelig“ gemeldet:
// Die Ursache gehört behoben, denn sie kann im Test oder im Programm liegen.
const nachlauf = async tests => {
  if (!process.env.GITHUB_ACTIONS) return;
  for (const t of tests) {
    const e = ergebnis.find(e => e[0] === t[1]); if (!e || e[1]) continue;
    console.log('\nNoch einmal allein: ' + t[1]);
    const neu = await lauf(t); if (!neu[1]) continue;
    e[1] = true; e[2] += neu[2]; e[3] = 'wackelig';
    console.log('::warning title=Wackeliger Test::„' + t[1] + '“ schlug zuerst fehl und lief beim zweiten Mal durch. Bitte die Ursache beheben.');
  }
};
(async () => {
  const [bauen, ...rest] = TESTS;
  if (!wahl.length || wahl.includes('bauen') || !fs.existsSync(H.datei('testdaten.json'))) { ergebnis.push(await lauf(bauen)); await nachlauf([bauen]); }
  // ohne Testdaten laufen die übrigen Tests nicht
  if (ergebnis.every(e => e[1])) { ergebnis.push(...await Promise.all(rest.filter(t => !wahl.length || wahl.includes(t[0])).map(lauf))); await nachlauf(rest); }
  const zeilen = ergebnis.map(([t, ok, s, w]) => [w ? '⚠️' : ok ? '✅' : '❌', t + (w ? ' (wackelig, erst beim zweiten Mal grün)' : ''), s + ' s']);
  console.log('\n' + zeilen.map(z => z.join('  ')).join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '| | Test | Dauer |\n|---|---|---|\n' + zeilen.map(z => '| ' + z.join(' | ') + ' |').join('\n') + '\n');
  process.exit(ergebnis.every(e => e[1]) ? 0 : 1);
})();
