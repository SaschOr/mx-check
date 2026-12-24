// Vergleicht die Beschriftungen in einer Testliste mit dem Programm:  node tests/testliste.js <Testliste.md>
// Gemeldet wird alles in „…“, das weder im Programm noch in den Beispieldaten vorkommt (z. B. ein Knopf, der inzwischen anders heißt).
// Grenze: Ein Knopf, den es gibt, der aber in einem anderen Fenster steht, fällt nur beim Durchklicken der Liste auf.
const fs = require('fs'), path = require('path'), APP = path.join(__dirname, '..');
const dateien = o => fs.readdirSync(path.join(APP, o)).filter(f => f.endsWith('.js')).map(f => path.join(APP, o, f));
// Texte über das Programm (Hilfe, Änderungsliste) zählen nicht als Beleg, dass es einen Knopf gibt
const quellen = [...dateien('app/js').filter(f => !/(hilfetexte|hilfebilder|changelog|vorlagen)\.js$/.test(f)), ...dateien('uebung'), path.join(APP, 'MX Check starten.html')];
const window = {}; new Function('window', fs.readFileSync(path.join(APP, 'app/js/hilfetexte.js'), 'utf8'))(window);
const themen = window.MXCHECK_HILFE.map(t => t.titel);
const zusammengesetzt = ['Prüfliste bearbeiten', 'Prüfliste ansehen']; // baut das Programm aus zwei Teilen
const glatt = t => t.replace(/&amp;/g, '&').replace(/&nbsp;|\u00a0/g, ' ').replace(/\s+/g, ' ');
const quelle = glatt(quellen.map(f => fs.readFileSync(f, 'utf8')).concat(themen, zusammengesetzt).join('\n'));

function pruefen(text) {
  const namen = [...new Set([...text.matchAll(/„([^“]+)“/g)].map(m => glatt(m[1]).trim()))].filter(n => !/^\d/.test(n)); // Zahlen und Versionsnummern sind keine Knöpfe
  // „+ Wartung“ baut das Programm aus zwei Teilen, deshalb zählt auch der Text ohne das Plus
  const fehlt = namen.filter(n => !quelle.includes(n) && !quelle.includes(n.replace(/^\+ /, '')) && !quelle.includes(n.replace(/ ?…$/, '')));
  return { namen, fehlt };
}
module.exports = { pruefen };

if (require.main === module) {
  if (!process.argv[2]) { console.error('Aufruf: node tests/testliste.js <Testliste.md>'); process.exit(2); }
  const { namen, fehlt } = pruefen(fs.readFileSync(process.argv[2], 'utf8'));
  console.log(namen.length + ' Beschriftungen geprüft, ' + (fehlt.length ? fehlt.length + ' nicht im Programm gefunden:' : 'alle gefunden'));
  fehlt.forEach(n => console.log('  „' + n + '“'));
  process.exit(fehlt.length ? 1 : 0);
}
