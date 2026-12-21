// Startet alle Tests nacheinander:  node tests/start.js [Name …]   (z. B. „node tests/start.js report stand“)
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const H = require('./hilfe.js');
const TESTS = [
  ['bauen', 'Testdaten bauen (Kunden, Report-Import)', 'daten/bauen.js'],
  ['report', 'Report-Import FMZ 5000 / FMZ 6000', 'report_test.js'],
  ['smoke', 'Ansichten, Exporte, Zusammenführen', 'smoke_test.js'],
  ['stand', 'Prüfstand einfrieren und abgleichen', 'stand_test.js'],
  ['sich', 'Sicherungen und Update einspielen', 'sich_test.js'],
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
for (const [kurz, titel, skript] of TESTS) {
  if (wahl.length && !wahl.includes(kurz) && !(kurz === 'bauen' && !fs.existsSync(H.datei('testdaten.json')))) continue;
  console.log((process.env.GITHUB_ACTIONS ? '::group::' : '\n=== ') + titel); const t = Date.now();
  const r = spawnSync(process.execPath, [path.join(__dirname, skript)], { stdio: 'inherit', timeout: 5 * 60000 });
  if (process.env.GITHUB_ACTIONS) console.log('::endgroup::');
  ergebnis.push([titel, r.status === 0, Math.round((Date.now() - t) / 1000)]);
  if (kurz === 'bauen' && r.status !== 0) break; // ohne Testdaten laufen die übrigen Tests nicht
}
const zeilen = ergebnis.map(([t, ok, s]) => [ok ? '✅' : '❌', t, s + ' s']);
console.log('\n' + zeilen.map(z => z.join('  ')).join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '| | Test | Dauer |\n|---|---|---|\n' + zeilen.map(z => '| ' + z.join(' | ') + ' |').join('\n') + '\n');
process.exit(ergebnis.every(e => e[1]) ? 0 : 1);
