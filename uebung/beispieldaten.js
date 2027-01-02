// Beispieldaten für MX Check, komplett frei erfunden (Firmen, Orte, PLZ 00…, Personen, Technische Plätze, Auftragsnummern, Meldertexte).
// Erzeugt zwei Importdateien rund um einen Stichtag, damit „laufend“, „fällig“ und die Planung immer passen:
//   mxcheck-beispiel_<Tag>.json     aufgeräumt, für Bilder, Hilfe und PDF-Anleitung
//   mxcheck-sonderfaelle_<Tag>.json Sonderfälle zum Testen
//   mxcheck-grundstand_<Tag>.json   beides zusammen, zum Zurücksetzen über „Sicherung aus Datei öffnen …“
// Hängt ein Fall vom Benutzer ab, im Hinweis „Benutzer: Vorname Nachname wählen“ dazuschreiben (pruefen.js prüft die Namen).
// Erweitern: Kunde in TEIL1/TEIL2 eintragen, Prüfungen und Zeiten in teil1()/teil2(), Erklärung in HINWEISE.
// BILDER=1 lässt die Erklärungen weg (für Bilder in Hilfe und PDF).
// Aufruf: node uebung/beispieldaten.js <Zielordner> [JJJJ-MM-TT]  (vorher „npm ci“ im Ordner tests)
// Der Aufbau der Zentralen läuft wie im Betrieb über den Report-Import (tests/daten/report_pdf.js baut die Reports).
const fs = require('fs'), path = require('path');
const REPO = process.env.MXCHECK_REPO || path.join(__dirname, '..'), H = require(path.join(REPO, 'tests/hilfe.js')), { reportPdf } = require(path.join(REPO, 'tests/daten/report_pdf.js'));
const KNIFF = require(path.join(REPO, 'tests/daten/zentralen.js'));
const ZIEL = process.argv[2], TAG = process.argv[3] || new Date().toLocaleDateString('sv');

// ---------- Datum ----------
const plus = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const wtag = d => new Date(d + 'T12:00:00Z').getUTCDay();
const MO = plus(TAG, -((wtag(TAG) + 6) % 7)); // Montag dieser Woche
const wo = (w, t) => plus(MO, w * 7 + (t || 0)); // w Wochen ab jetzt, t = Wochentag (0 = Mo)
const werktage = (a, b) => { const l = []; for (let d = a; d <= b; d = plus(d, 1)) if (![0, 6].includes(wtag(d))) l.push(d); return l; };
const Q0 = +TAG.slice(0, 4) * 4 + Math.floor((+TAG.slice(5, 7) - 1) / 3); // laufendes Quartal als Zahl
const qj = n => { const x = Q0 + n; return { jahr: Math.floor(x / 4), q: x % 4 + 1 }; };
const qTag = (n, woche) => { const { jahr, q } = qj(n); let d = jahr + '-' + String(q * 3 - 2).padStart(2, '0') + '-01'; while (wtag(d) !== 1) d = plus(d, 1); return plus(d, woche * 7); };
const vorJahren = (j, mon) => String(mon).padStart(2, '0') + '/' + (+TAG.slice(0, 4) - j);

// ---------- Bausteine für Reports ----------
const RM = 'Optical Smoke Detector TMX100', HM = 'MCP TDX200 red', WM = 'Heat Detector TMX110', FM = 'Flame Detector TFX300 IR', MM = 'Switch Monitor Module';
const ART = { [RM]: '900001', [HM]: '900002', [FM]: '900003', [WM]: '900004', [MM]: '900005' };
// gruppen: [Nr, Name, [Orte], Typ?]; Adressen laufen je Loop durch
function g5000(modul, gruppen) {
  let loop = 1, adr = 0;
  return gruppen.map(([nr, text, orte, typ]) => ({ nr, text, melder: orte.map((o, i) => { if (++adr > 100) { loop++; adr = 1; } if (loop > 2) { modul++; loop = 1; } return [modul, loop, adr, i + 1, 'XP95', typ || RM, ART[typ || RM], 'Kein', o]; }) }));
}
const felder = (text, n) => Array.from({ length: n }, (_, i) => text + ' ' + (i + 1));
const r5 = (kunde, datei, anlage, nummer, haupt, x) => Object.assign({ datei: 'beispiel_' + datei + '.pdf', typ: '5000', name: kunde.name, anlage, strasse: kunde.strasse, ort: kunde.plz + ' ' + kunde.ort, nummer, projekttyp: haupt ? 'Hauptzentrale - HZ TestNet' : 'Zentrale / Unterzentrale - Standard', gruppen: [], gw: [], sg: [], rel: [], akt: [] }, x);
const T6 = 'Multisensor Detector TMX SA-1', H6 = 'MCP TDX SA-2';
const g6000 = (loop, ab, gruppen) => gruppen.flatMap(([nr, text, n, hand]) => Array.from({ length: n }, (_, i) => [loop, ab++, hand ? '900104' : '900101', hand ? H6 : T6, [['Melder', nr, text, i + 1, '']]]));
const r6 = (kunde, datei, zusatz, nummer, art, x) => Object.assign({ datei: 'beispiel_' + datei + '.pdf', typ: '6000', name: kunde.name + zusatz, nummer, zentralentyp: art, netzteil: 'Testnetzteil 24 V', module: [], gruppen: [], loops: [] }, x);
const kd = (name, strasse, plz, ort, ...kontakt) => ({ name, strasse, plz, ort, kontakte: kontakt.map((k, i) => ({ id: 'k' + (i + 1), name: k[0], funktion: k[1], telefon: k[2] || '', email: k[3] || '' })) });

// ========== Teil 1: aufgeräumt ==========
const PAPIER = kd('Papierwerk Musterhafen GmbH', 'Kaiweg 1', '00101', 'Musterhafen', ['Paula Papier', 'Leitung Technik', '000 1010-11', 'technik@papierwerk.example'], ['Peter Pforte', 'Werkschutz', '000 1010-99']);
const KLINIK = kd('Klinikum Beispielfeld', 'Parkallee 2', '00202', 'Beispielfeld', ['Konrad Klinik', 'Haustechnik', '000 2020-50', 'haustechnik@klinikum.example']);
const KAUF = kd('Kaufhaus Testlingen', 'Marktgasse 3', '00303', 'Testlingen', ['Karin Kasse', 'Filialleitung', '000 3030-1']);
const HOLZ = kd('Holzhandel Erfundingen KG', 'Spanweg 4', '00404', 'Erfundingen', ['Hanna Holz', 'Geschäftsführung', '000 4040-7']);
const SCHULE = kd('Grundschule Probstadt', 'Schulstraße 5', '00505', 'Probstadt', ['Heiko Hausmeister', 'Hausmeister', '000 5050-3']);
const LAGER = kd('Logistikzentrum Ausdenk', 'Rampenring 6', '00606', 'Ausdenk', ['Lars Lager', 'Betriebsleitung', '000 6060-20']);
const AUTO = Object.assign(kd('Autohaus Vierteljahr GmbH', 'Reihumstraße 14', '00114', 'Quartalingen', ['Volker Viertel', 'Werkstattleitung', '000 1140-4']), { turnus: 'quartal' }); // Quartalswartung (1.11.0)
// Löschbereiche der Papiermaschine: [Nummer, Bezeichnung, Meldegruppe]; die ersten drei stehen nicht in den Meldertexten
const LOESCH = [[1, 'Trockenhaube', 302], [2, 'Schaltraum', 303], [3, 'Hydraulikkeller', 304], [4, 'Kabelkanal Nord', 311], [5, 'Kabelkanal Süd', 312], [6, 'Trafo 1', 313], [7, 'Trafo 2', 314], [8, 'Farbküche', 315], [9, 'Lackraum', 316], [10, 'Serverraum', 317], [11, 'Ölkeller', 318], [12, 'Batterieraum', 319]];
const TEIL1 = [
  { k: PAPIER, z: [
    { tp: '6-000101-000-01', name: 'Pforte', rolle: ['HZ', '1'], r: r5(PAPIER, 'papier_hz1', 'HZ1 Pforte', 1, true, { gruppen: g5000(3, [[1, 'Pforte', ['Empfang', 'Wachraum', 'Technikraum', 'Flur']], [2, 'Handmelder Pforte', ['Haupteingang', 'Werkstor'], HM]]), gw: [{ schiene: 1, modul: 5, linien: [[1, 901, 'Sprinkler Druckabfall'], [2, 902, 'Pumpe gestört']] }], sg: [{ schiene: 1, modul: 6, linien: [[1, 950, 'Blitzleuchte Werkstor'], [2, 951, 'Hupe Pforte']] }], rel: [{ schiene: 1, modul: 7, linien: [[1, 980, 'Weitermeldung Feuer'], [2, 981, 'Weitermeldung Störung']] }] }) },
    { tp: '6-000101-000-01-001', name: 'Rollenlager', rolle: ['UZ', '1'], r: r5(PAPIER, 'papier_uz1', 'UZ1 Rollenlager', 2, false, { gruppen: g5000(3, [[101, 'Rollenlager Nord', felder('Rollenlager Nord Feld', 12)], [102, 'Rollenlager Süd', felder('Rollenlager Süd Feld', 12)], [103, 'Verladung', felder('Verladung Tor', 6), WM], [104, 'Handmelder Rollenlager', ['Tor A', 'Tor B', 'Notausgang Süd'], HM], [105, 'Farblager', felder('LB 1 Farblager', 3)], [106, 'Batterieraum', felder('LB 2 Batterieraum', 2)]]), gw: [{ schiene: 1, modul: 5, linien: [[1, 150, 'Linearmelder Halle Nord'], [2, 151, 'Linearmelder Halle Süd']] }], sg: [{ schiene: 1, modul: 6, linien: [[1, 170, 'Rauchabzug Halle'], [2, 171, 'Abschaltung Förderband']] }] }) },
    { tp: '6-000101-000-01-002', name: 'Verwaltung', rolle: ['UZ', '2'], r: r5(PAPIER, 'papier_uz2', 'UZ2 Verwaltung', 3, false, { gruppen: g5000(3, [[201, 'Büros EG', ['Büro 001', 'Büro 002', 'Büro 003', 'Besprechung', 'Teeküche', 'Kopierraum']], [202, 'Büros OG', ['Büro 101', 'Büro 102', 'Büro 103', 'Büro 104', 'Archiv', 'Serverraum']], [203, 'Treppenhaus', ['EG', 'OG', 'DG']], [204, 'Handmelder Verwaltung', ['Eingang EG', 'Flur OG'], HM]]), rel: [{ schiene: 1, modul: 5, linien: [[1, 280, 'Aufzug Brandfallfahrt']] }] }) },
    { tp: '6-000101-000-01-003', name: 'Papiermaschine', rolle: ['UZ', '3'], r: r5(PAPIER, 'papier_uz3', 'UZ3 Papiermaschine', 4, false, { gruppen: g5000(3, [[301, 'Nasspartie', felder('Nasspartie Achse', 8), WM], [302, 'Trockenpartie', felder('Trockenpartie Haube', 8), FM], [303, 'Schaltraum', ['Schaltschrank 1', 'Schaltschrank 2', 'Doppelboden links', 'Doppelboden rechts']], [304, 'Hydraulikkeller', felder('Hydraulikkeller Pumpe', 4)], [305, 'Handmelder Maschine', ['Leitstand', 'Ausgang West'], HM]].concat(LOESCH.slice(3).map(([n, t, g]) => [g, t, felder('LB ' + n + ' ' + t, 2)]))), sg: [{ schiene: 1, modul: 5, linien: [[1, 370, 'Löschventil Trockenhaube'], [2, 371, 'Hupe Maschinenhalle']] }] }) } ] },
  { k: KLINIK, z: [
    { tp: '6-000202-000-02', name: 'Haupthaus', rolle: ['HZ', '1'], r: r6(KLINIK, 'klinik_hz1', ' HZ', 1, 'Hauptzentrale', { module: [{ schiene: 1, modul: 2, art: 'Steuergruppe', eintraege: [[1, 1070, 'Blitzleuchte Haupteingang'], [2, 1071, 'Hupe Haupthaus']] }], gruppen: [[1001, 'Empfang'], [1002, 'Notaufnahme'], [1003, 'Technik UG'], [1010, 'Handmelder EG']], loops: [{ schiene: 1, modul: 5, teilnehmer: g6000(1, 1, [[1001, 'Empfang', 6], [1002, 'Notaufnahme', 10], [1010, 'Handmelder EG', 3, true]]).concat(g6000(2, 1, [[1003, 'Technik UG', 8]])) }] }) },
    { tp: '6-000202-000-02-002', name: 'Bettenhaus', rolle: ['UZ', '2'], r: r6(KLINIK, 'klinik_uz2', ' Bettenhaus', 2, 'Unterzentrale', { module: [{ schiene: 1, modul: 1, art: 'Grenzwert', eintraege: [[1, 2105, 'Dach Lüftung']] }, { schiene: 2, modul: 1, art: 'Relais', eintraege: [[1, 2901, 'Aufzug Bettenhaus']] }], gruppen: [[2010, 'Station 1'], [2011, 'Station 2'], [2012, 'Station 3'], [2020, 'Handmelder Bettenhaus']], loops: [{ schiene: 1, modul: 5, teilnehmer: g6000(1, 1, [[2010, 'Station 1', 12], [2020, 'Handmelder Bettenhaus', 3, true]]).concat(g6000(2, 1, [[2011, 'Station 2', 12]])) }, { schiene: 2, modul: 3, teilnehmer: g6000(1, 1, [[2012, 'Station 3', 12]]) }] }) } ] },
  { k: KAUF, z: [{ tp: '6-000303-000-03', name: 'Kaufhaus', rolle: ['EZ', '1'], r: r6(KAUF, 'kaufhaus_ez1', '', 1, 'Einzelzentrale', { module: [{ schiene: 1, modul: 2, art: 'Grenzwert', eintraege: [[1, 40, 'Laderampe']] }], gruppen: [[10, 'Verkauf EG'], [20, 'Verkauf OG'], [30, 'Lager UG'], [31, 'Handmelder']], loops: [{ schiene: 1, modul: 4, teilnehmer: g6000(1, 1, [[10, 'Verkauf EG', 12], [20, 'Verkauf OG', 12], [30, 'Lager UG', 6], [31, 'Handmelder', 4, true]]) }] }) }] },
  { k: HOLZ, z: [{ tp: '6-000404-000-04', name: 'Sägehalle', rolle: ['EZ', '1'], r: r5(HOLZ, 'holz_ez1', 'Sägehalle', 1, false, { gruppen: g5000(3, [[11, 'Sägehalle', felder('Sägehalle Achse', 10), WM], [12, 'Spänebunker', felder('Spänebunker Ebene', 4), FM], [13, 'Ausstellung', felder('Ausstellung Feld', 6)], [14, 'Handmelder', ['Tor 1', 'Büro'], HM]]), gw: [{ schiene: 1, modul: 5, linien: [[1, 60, 'Trockenkammer']] }] }) }] },
  { k: SCHULE, z: [{ tp: '6-000505-000-05', name: 'Schulgebäude', rolle: ['EZ', '1'], r: r5(SCHULE, 'schule_ez1', 'Schulgebäude', 1, false, { gruppen: g5000(3, [[1, 'Klassenräume EG', felder('Klassenraum E', 6)], [2, 'Klassenräume OG', felder('Klassenraum O', 6)], [3, 'Aula', felder('Aula Decke', 4)], [4, 'Handmelder', ['Haupteingang', 'Pausenhof', 'Aula'], HM]]) }) }] },
  { k: LAGER, z: [{ tp: '6-000606-000-06', name: 'Halle 1', rolle: ['HZ', '1'], r: r5(LAGER, 'lager_hz1', 'Halle 1', 1, true, { gruppen: g5000(3, [[1, 'Hochregal Gang A', felder('Hochregal A', 14)], [2, 'Hochregal Gang B', felder('Hochregal B', 14)], [3, 'Handmelder Halle 1', ['Tor 1', 'Tor 4', 'Leitstand'], HM]]) }) }, { tp: '6-000606-000-06-001', name: 'Halle 2', rolle: ['UZ', '1'], r: r5(LAGER, 'lager_uz1', 'Halle 2', 2, false, { gruppen: g5000(3, [[21, 'Kommissionierung', felder('Kommissionierung Zone', 10)], [22, 'Ladestation', felder('Ladestation Platz', 5), WM], [23, 'Rolltore', felder('Rolltor Kontakt', 3), MM]]) }) }] },
  { k: AUTO, z: [{ tp: '6-000114-000-14', name: 'Autohaus', rolle: ['EZ', '1'], r: r5(AUTO, 'autohaus_ez1', 'Autohaus', 1, false, { gruppen: g5000(3, [[1, 'Ausstellung', felder('Ausstellung Feld', 12)], [2, 'Werkstatt', felder('Werkstatt Platz', 8), WM], [3, 'Teilelager', felder('Teilelager Regal', 8)], [4, 'Büros', felder('Büro', 4)], [5, 'Handmelder', ['Eingang', 'Werkstatttor', 'Hof', 'Teilelager'], HM]]), sg: [{ schiene: 1, modul: 5, linien: [[1, 70, 'Rauchabzug Werkstatt'], [2, 71, 'Rolltor Teilelager']] }] }) }] },
];
const LEUTE1 = [['Anna', 'Beispiel', 'AB'], ['Bernd', 'Muster', 'BM'], ['Carla', 'Probe', 'CP'], ['Dieter', 'Vorlage', 'DV'], ['Emil', 'Entwurf', 'EE'], ['Frieda', 'Fiktiv', 'FF']];

// ========== Teil 2: Sonderfälle ==========
const LANG = kd('Vereinigte Phantasiewerke für Sondermaschinenbau und Oberflächentechnik Langenwortingen GmbH & Co. KG', 'Straße der ausgedachten Ingenieurskunst 100–118, Hofeinfahrt Nord', '00711', 'Langenwortingen an der Beispielaue', ['Dr. Maximiliane von und zu Musterstein-Beispielhausen', 'Beauftragte für Brandschutz, Arbeitssicherheit und Umwelt', '000 7110-12345', 'brandschutzbeauftragte@phantasiewerke-langenwortingen.example']);
const STAHL = kd('Stahlbau Phantasia AG', 'Hammerweg 7', '00707', 'Phantasia', ['Stella Stahl', 'Instandhaltung', '000 7070-1']);
const KNIFFLIG = kd('Knifflig Reporttest GmbH', 'Umbruchweg 8', '00808', 'Sonderfeld'), GROSS = kd('Großanlage Sechshundert GmbH', 'Weitläufig 9', '00909', 'Vielmelden');
const ZW1 = kd('Möbelhaus Zwilling GmbH', 'Doppelgasse 10', '00110', 'Zwillingen', ['Zoe Zwilling', 'Leitung']), ZW2 = kd('Möbelhaus Zwiling', 'Doppelgasse 10', '00110', 'Zwillingen'), LEER = kd('Leerfall ohne alles', '', '', ''), WEG = kd('Gelöschter Kunde Papierkorb', 'Tonnenweg 11', '00111', 'Weghausen');
const DOPPEL = kd('Backstube Krümelreich GmbH', 'Teigweg 12', '00112', 'Krümelstadt', ['Berta Brösel', 'Backstubenleitung', '000 1120-1']), WIEDER = kd('Gärtnerei Immerwieder', 'Rückkehrweg 13', '00113', 'Nochmalingen');
const stahlUz = n => ({ tp: '6-000707-000-07-00' + n, name: ['', 'Schweißerei', 'Lackiererei'][n], rolle: ['UZ', String(n)], r: r5(STAHL, 'stahl_uz' + n, 'UZ' + n, n + 1, false, { gruppen: g5000(3, [[n * 100 + 1, 'Halle ' + n, felder('Halle ' + n + ' Achse', 10)], [n * 100 + 2, 'Nebenraum ' + n, felder('Nebenraum', 4)], [n * 100 + 3, 'Handmelder ' + n, ['Tor', 'Flur'], HM]]) }) });
const zwUz = (k, name) => ({ tp: '6-000110-000-10', name, tpDanach: true, rolle: ['EZ', '1'], r: r5(k, name === 'Möbelhaus' ? 'zwilling_a' : 'zwilling_b', 'EZ', 1, false, { gruppen: g5000(3, [[1, 'Ausstellung', felder('Ausstellung', 8)], [2, 'Handmelder', ['Eingang'], HM]]) }) });
const TEIL2 = [
  { k: STAHL, z: [{ tp: '6-000707-000-07', name: 'Werktor', rolle: ['HZ', '1'], r: r5(STAHL, 'stahl_hz', 'HZ', 1, true, { gruppen: g5000(3, [[1, 'Werktor', felder('Werktor', 5)]]), gw: [{ schiene: 1, modul: 5, linien: [[1, 90, 'Kranbahn (Linie mit mehreren Meldern)'], [2, 91, '']] }] }) }, stahlUz(1), stahlUz(2)] },
  { k: LANG, z: [{ tp: '6-000711-000-11', name: 'Verwaltungs- und Entwicklungsgebäude mit angeschlossener Versuchshalle und Hochregallager', rolle: ['EZ', '1'], r: r5(LANG, 'lang', 'EZ', 1, false, { gruppen: g5000(3, [[1, 'Versuchshalle Prüfstand 4 Zwischendecke', ['Zwischendecke über Prüfstand 4, Zugang nur mit Steiger', 'Doppelboden Messwarte, Platte 17 mit Saugheber öffnen', 'Kabelkanal hinter Schaltschrank 12']], [2, 'Flur', ['Flur', '']]]) }) }] },
  { k: KNIFFLIG, z: [{ tp: '6-000808-000-08', name: 'Knifflig 5000', rolle: ['UZ', '1'], r: Object.assign({}, KNIFF.KNIFFLIG_5000, { datei: 'sonderfall_5000_knifflig.pdf', name: KNIFFLIG.name, anlage: 'Knifflig 5000', strasse: KNIFFLIG.strasse, ort: '00808 Sonderfeld' }) }, { tp: '6-000808-000-08-003', name: 'Knifflig 6000', rolle: ['UZ', '3'], r: Object.assign({}, KNIFF.KNIFFLIG_6000, { datei: 'sonderfall_6000_knifflig.pdf', name: KNIFFLIG.name }) }, { tp: '', name: 'Löschbereich ohne TP', rolle: ['SO', '', 'LÖSCH'], r: r5(KNIFFLIG, 'loesch', 'Löschbereich', 9, false, { gruppen: g5000(3, [[51, 'Löschbereich', felder('Löschbereich', 6)]]), sg: [{ schiene: 1, modul: 5, linien: [[1, 80, 'Löschventil']] }] }) }] },
  { k: GROSS, z: [{ tp: '6-000909-000-09', name: 'Großhalle', rolle: ['HZ', '1'], r: r5(GROSS, 'gross', 'Großhalle', 1, true, { gruppen: g5000(3, Array.from({ length: 62 }, (_, i) => [i + 1, 'Bereich ' + (i + 1), felder('Bereich ' + (i + 1) + ' Platz', 10)])) }) }] },
  { k: ZW1, z: [zwUz(ZW1, 'Möbelhaus')] }, { k: ZW2, z: [zwUz(ZW2, 'Moebelhaus')] }, { k: LEER, z: [] }, { k: WEG, z: [] },
  { k: DOPPEL, z: [{ tp: '6-000112-000-12', name: 'Backstube', rolle: ['EZ', '1'], r: r5(DOPPEL, 'backstube', 'Backstube', 1, false, { gruppen: g5000(3, [[1, 'Backhalle', felder('Backhalle', 6)], [2, 'Mehllager', felder('Mehllager', 4)], [3, 'Handmelder', ['Verkauf', 'Hof'], HM]]) }) }] },
  { k: WIEDER, z: [{ tp: '6-000113-000-13', name: 'Gewächshaus', rolle: ['EZ', '1'], r: r5(WIEDER, 'gewaechshaus', 'Gewächshaus', 1, false, { gruppen: g5000(3, [[1, 'Gewächshaus', felder('Gewächshaus', 5)], [2, 'Handmelder', ['Eingang'], HM]]) }) }] },
];
// ---------- Was zeigt dieser Kunde / diese Zentrale? (gelber Kasten „Hinweise“, erscheint nicht im Export) ----------
const HINWEISE = {
  [PAPIER.name]: ['Beispiel: laufende Wartung über acht Wochen. Zu sehen sind Planung mit leeren Wochen und Besonderheiten (TÜV, VdS, Stillstand), Zeiten von vier Kollegen, zwei Reparaturen und die vergangenen Quartale. Benutzer: Anna Beispiel wählen. Das ist die Vorauswahl für alle Beispiele, wenn nichts anderes dabeisteht.', { Pforte: 'Zeigt: fertig geprüfte Zentrale, dazu Grenzwertlinien, Steuerlinien und Relais. Die Akkus sind in dieser Prüfung schon gemessen.', Rollenlager: 'Zeigt: fast fertige Prüfliste, zwei Melder „n.m.“ mit Grund, Bemerkungen, zwei Aufträge. Energieversorgung mit zwei USV, bei USV 1 ist der Akkutausch überfällig. AMX 1 ist schon eingetragen, AMX 2 noch offen, ihr Sensor ist bald fällig. In den Meldertexten stehen zwei Löschbereiche, die noch niemand geprüft hat: gut zum Ausprobieren von „Löschbereiche prüfen“.', Verwaltung: 'Zeigt: Meldertausch fällig (6 Melder) und bald fällig (6 Melder), Prüfliste angefangen. Die Akkus haben eine unzureichende Kapazität: Sie halten keine 30 Stunden.', Papiermaschine: 'Zeigt: noch nichts geprüft, Auftrag nur geplant. Akkus der Zentrale im letzten Quartal getauscht (steht im Verlauf), USV 1 mit Soll 72 Stunden, USV 2 noch nicht gemessen. Gaslöschanlage mit zwölf Löschbereichen und eigenem Hinweis, gelbe Marken „LB“ in der Prüfliste. AMX 3 ist offen, AMX 4 war nicht möglich, dort wurde im letzten Jahr der Sensor getauscht.' }],
  [KLINIK.name]: ['Beispiel: FMZ 6000 mit fast fertiger Wartung. Gut, um die Warnung beim Abschließen mit Ungeprüftem zu sehen.', { Haupthaus: 'Zeigt: FMZ 6000 als Hauptzentrale, vollständig geprüft. Melder und Akkus sind zum Tausch fällig, gut zum Ausprobieren von „Fälligkeiten“ und „Bestellliste“.', Bettenhaus: 'Zeigt: FMZ 6000 mit Loops auf zwei Schienen, wenige Melder offen, einer „n.m.“.' }],
  [KAUF.name]: ['Beispiel: Inspektion in diesem Quartal abgeschlossen (grüner Streifen), Stand eingefroren.', { Kaufhaus: 'Zeigt: Einzelzentrale FMZ 6000, Inspektion = ein Melder je Gruppe. Die Akkuwerte sind mit eingefroren.' }],
  [HOLZ.name]: ['Beispiel: Inspektion angelegt, aber noch nicht begonnen (blauer Streifen).', { Sägehalle: 'Zeigt: Einzelzentrale FMZ 5000 mit einer Grenzwertlinie. Akkus eingetragen, aber noch nie gemessen.' }],
  [SCHULE.name]: ['Beispiel: keine Prüfung in diesem Quartal (grauer Streifen), aber ein offener Erweiterungsauftrag ohne Prüfung.', { Schulgebäude: 'Zeigt: kleine Einzelzentrale. Es sind noch keine Akkus eingetragen.' }],
  [LAGER.name]: ['Beispiel: Hier arbeiten nur Dieter, Emil und Frieda. Benutzer: Frieda Fiktiv wählen. Mit „Nur meine Kunden“ im Hauptmenü bleibt nur dieser Kunde übrig; bei Anna Beispiel ist er ausgeblendet.', { 'Halle 1': 'Zeigt: begonnene Inspektion.', 'Halle 2': 'Zeigt: begonnene Inspektion, zweiter Auftrag. Bei der Ladestation fehlen die Einbaudaten. Die Module der Gruppe „Rolltore“ werden nie getauscht: In den Einstellungen unter „Meldertypen“ auf „kein Tausch“ stellen.' }],
  [AUTO.name]: ['Beispiel: Quartalswartung. Jeder Melder ist einmal im Jahr dran, verteilt auf vier Termine. Die Einstellung steht im Tab „Kundendaten“ bei „Prüfungen im Jahr“. „Nicht geprüft ansehen“ zeigt, wer im Jahr noch fehlt und warum.', { Autohaus: 'Zeigt: Die Prüfliste schlägt vor, wer in diesem Quartal dran ist. Mit „Alle“ siehst du die ganze Liste. Akkus sind noch nicht gemessen, daran erinnert die gelbe Zeile in der Prüfung.' }],
  [STAHL.name]: ['Sonderfall: viele Kollegen, gleicher Nachname und gleiches Kürzel (Karl und Klara Doppel, beide KD; Max und Mia, beide MT), überschneidende Zeiten, Pause nur beim ersten Auftrag des Tages, Planung mit leeren Wochen, eine abgeschlossene Inspektion im letzten Quartal. Benutzer: Eddi Eintag wählen. Eine einzige Buchung genügt, damit dieser Kunde unter „Nur meine Kunden“ im Hauptmenü steht, und zwar als einziger. Benutzer: Karl Doppel wählen, danach Klara Doppel. Beide haben KD im Dateinamen vom Datenexport.', { Werktor: 'Zeigt: Grenzwertlinie mit 4 Meldern, Linie ohne Text, Richtzeit überschritten. Im Stundenblatt hat Mia Traumann letzte Woche am Mittwoch „99:99“ stehen: Das Feld ist rot, und die Zeit zählt nicht mit.', Schweißerei: 'Zeigt: zehn Kollegen bei „Geprüft durch“ (Kürzel im Export), ganze Gruppe „n.m.“, „n.m.“ ohne Grund. Nach der letzten Inspektion kam ein Melder dazu; im abgeschlossenen Stand darf er nicht auftauchen.', Lackiererei: 'Zeigt: Eddi Eintag war nur einen Tag und nur an dieser Zentrale da. Reparatur mit Nachteinsatz ohne Prüfung.' }],
  [LANG.name]: ['Sonderfall: sehr lange Texte in Name, Ort, Ansprechpartner, Meldertext und Bemerkung. Benutzer: Lara-Sophie Langname-Beispielhausen wählen, um einen langen Namen oben im Kopf zu sehen. ' + 'Dieser Hinweis ist absichtlich lang, damit man sieht, wie der Kasten umbricht. '.repeat(5).trim(), { [TEIL2[1].z[0].name]: 'Zeigt: langer Zentralenname, lange Bemerkung im Export, Melder ohne Text. AMX mit eigenem Typ, langem Ort und langer Bemerkung.' }],
  [KNIFFLIG.name]: ['Sonderfall: schwierige Reports, dazu eine fertige und eine nicht begonnene Prüfliste.', { 'Knifflig 5000': 'Zeigt: mehrere Schienen, Artikelnummer mit Bindestrich, umbrochener Meldertext, Aktoren.', 'Knifflig 6000': 'Zeigt: Loops auf zwei Schienen, Ein- und Ausgang in einem Teilnehmer.', 'Löschbereich ohne TP': 'Zeigt: Rolle „Sonstige“ mit eigenem Kürzel, Technischer Platz fehlt. Löschbereiche in den Meldertexten ohne Bezeichnung.' }],
  [GROSS.name]: ['Sonderfall: große Anlage zum Prüfen von Tempo und Scrollen.', { Großhalle: 'Zeigt: 620 Melder in 62 Gruppen, die Hälfte geprüft.' }],
  [ZW1.name]: ['Sonderfall: doppelt angelegter Kunde, gehört mit „Möbelhaus Zwiling“ zusammen. Zum Ausprobieren von „Zusammenführen“.', { Möbelhaus: 'Zeigt: gleicher Technischer Platz wie beim zweiten Eintrag.' }],
  [ZW2.name]: ['Sonderfall: Tippfehler-Doppel von „Möbelhaus Zwilling GmbH“. Auch Stefan und Stephan Beispielmann sind dieselbe Person und lassen sich zusammenführen.', { Moebelhaus: 'Zeigt: andere Haken als beim ersten Eintrag; beide bleiben nach dem Zusammenführen erhalten.' }],
  [LEER.name]: ['Sonderfall: Kunde ohne Ort, Ansprechpartner und Zentrale.', {}],
  [WEG.name]: ['Sonderfall: liegt im Papierkorb und lässt sich wiederherstellen.', {}],
  [DOPPEL.name]: ['Sonderfall: Zwei Kollegen haben im selben Quartal dieselbe Inspektion angelegt. Beide stehen im Quartal untereinander, darunter fragt MX Check, ob sie zusammengehören. Zum Ausprobieren von „Zusammenführen“ bei Prüfungen.', { Backstube: 'Zeigt: Haken und Zeiten aus beiden Prüfungen; nach dem Zusammenführen ist alles in einer.' }],
  [WIEDER.name]: ['Sonderfall: Ein Kollege hat diesen Kunden gelöscht, ein anderer danach noch daran gearbeitet. Darum ist er wieder da, mit einem gelben Kasten zum Behalten oder Löschen.', { Gewächshaus: 'Zeigt: Inspektion begonnen, während ein Kollege den Kunden gelöscht hat.' }],
};
const LEUTE2 = [['Karl', 'Doppel', 'KD'], ['Klara', 'Doppel', 'KD'], ['Max', 'Testmann', 'MT'], ['Mia', 'Traumann', 'MT'], ['Stefan', 'Beispielmann', 'SB'], ['Stephan', 'Beispielmann', 'SBE'], ['Gustav', 'Grenzfall', 'GG'], ['Hilde', 'Hinweis', 'HH'], ['Ingo', 'Inaktiv', 'II', false], ['Jana', 'Jubel', 'JJ'], ['Lara-Sophie', 'Langname-Beispielhausen', 'LL'], ['Olaf', 'Ohnekürzel', ''], ['Eddi', 'Eintag', 'ET']];

// ---------- läuft auf den Rohdaten: Prüfungen, Aufträge, Zeiten ----------
const QW = 'Quartalswartung'; // gespeichert als Inspektion mit turnus 'quartal', siehe app/js/quartal.js
function bauer(D, vor, abNr) {
  let nr = abNr, lfd = 0; const T = Date.now(), id = p => vor + '-' + p + '-' + String(++lfd).padStart(4, '0');
  const zst = (von, bis, p) => { const m = x => +x.slice(0, 2) * 60 + +x.slice(3); return Math.round((m(bis) - m(von) - p) / 60 * 100) / 100; };
  const B = {
    k: name => D.kunden.find(x => x.name === name), zs: name => D.anlagen.filter(z => z.kundeId === B.k(name).id), ma: n => D.mitarbeiter[n].id,
    buche(a, m, d, von, bis, pause, notiz) { const p = pause == null ? 30 : pause; a.zeiten.push({ id: id('z'), datum: d, mitarbeiterId: B.ma(m), von, bis, pauseMin: p, std: zst(von, bis, p), notiz: notiz || '', geaendert: T }); if (!a.mitarbeiter.includes(B.ma(m))) a.mitarbeiter.push(B.ma(m)); },
    auftrag(kunde, z, p, art, text, richt, status, von, bis, ohneNr) { const a = { id: id('a'), kundeId: B.k(kunde).id, zentraleId: z ? z.id : '', pruefungId: p ? p.id : '', auftragsnummer: ohneNr ? '' : String(++nr), beschreibung: text, art, richtzeit: String(richt), beginn: von || (p && p.beginn) || '', ende: bis || (p && p.ende) || '', status, notiz: '', mitarbeiter: [], zeiten: [], geaendert: T }; D.auftraege.push(a); return a; },
    // anteil: 0..1 der Melder (Wartung) bzw. Gruppen (Inspektion), die abgehakt sind; Liste = je Zentrale verschieden
    pruefung(kunde, n, art, status, von, bis, team, richt, anteil) {
      const { jahr, q } = qj(n), p = { id: id('p'), kundeId: B.k(kunde).id, jahr, quartal: q, art: art === QW ? 'Inspektion' : art, turnus: art === QW ? 'quartal' : undefined, status: 'offen', beginn: von, ende: bis, notiz: '', mitarbeiter: team.map(B.ma), geaendert: T }; D.pruefungen.push(p); if (status === 'abgeschlossen') p.einfrieren = bis;
      p.auf = B.zs(kunde).map((z, zi) => {
        const pj = z.pruefjahre[jahr] = z.pruefjahre[jahr] || { quartale: {}, haken: {}, bem: {}, nmGrund: {} }, t = Array.isArray(anteil) ? anteil[zi] : anteil;
        let l = z.melder; if (art === 'Inspektion') { const g = {}; z.melder.forEach(r => { const s = r.gruppe !== '' ? 'g' + r.gruppe : r.id; (g[s] = g[s] || []).push(r); }); l = Object.values(g).map(x => x[(Q0 + n) % x.length]); }
        if (art === QW) { const g = {}; l = z.melder.filter(r => { const s = r.gruppe !== '' ? 'g' + r.gruppe : r.id; g[s] = (g[s] || 0) + 1; return r.gruppe === '' || g[s] % 4 === q % 4; }); } // je Gruppe ein Viertel, Steuergruppen jedes Mal
        l.slice(0, Math.round(l.length * t)).forEach(r => { (pj.haken[r.id] = pj.haken[r.id] || {})[q] = true; });
        return B.auftrag(kunde, z, p, p.art, art + ' Q' + q + ' ' + jahr, Array.isArray(richt) ? richt[zi] : richt, status === 'abgeschlossen' ? 'abgeschlossen' : (t ? 'in Arbeit' : 'geplant')); });
      return p; },
    nm(z, p, i, grund) { const pj = z.pruefjahre[p.jahr], r = z.melder[i]; (pj.haken[r.id] = pj.haken[r.id] || {})[p.quartal] = 'nm'; pj.nmGrund[r.id + '_' + p.quartal] = grund; },
    bem(z, p, i, text) { z.pruefjahre[p.jahr].bem[z.melder[i].id] = text; },
    plan(p, m, tage) { tage.forEach(d => D.planung.push({ id: 'pl-' + p.id + '-' + B.ma(m) + '-' + d, pruefungId: p.id, mitarbeiterId: B.ma(m), datum: d, kat: 'geplant', geaendert: T })); },
    bes(p, d, was, text, bis) { D.planung.push({ id: id('b'), pruefungId: p.id, kat: 'bes', was, datum: d, bis: bis || '', text: text || '', geaendert: T }); },
    einbau(z, f) { z.melder.forEach((r, i) => { if (r.art === 'loop') r.einbau = f(i, r); }); },
    // Energieversorgung (1.9.0). o = Felder wie in app/js/akkus.js; mess = [[Prüfung, Ruhestrom mA, Alarmstrom mA]]; einbau = Herstellungsdatum; tausch = [Datum, altes Herstellungsdatum, alte Ah], die neuen Akkus sind zwei Monate vorher hergestellt
    vers(z, name, o, mess, tausch) {
      const v = Object.assign({ id: name === 'Zentrale' ? 'zentrale' : id('v'), name, bestimmung: '', stoergruppe: '', ah: '', einbau: '', einbauT: T, netzteil: '', soll: 30, bemerkung: '', messungen: [], tausche: [], angelegt: T, geaendert: T }, o);
      (mess || []).forEach(([p, ir, ia]) => v.messungen.push({ id: 'p-' + p.id, pruefungId: p.id, datum: p.ende < TAG ? p.ende : plus(TAG, -1), ir, ia, ah: tausch && p.ende < tausch[0] ? tausch[2] : v.ah, geaendert: T }));
      if (tausch) { const h = plus(tausch[0], -61); v.einbau = h.slice(5, 7) + '/' + h.slice(0, 4); v.tausche.push({ id: id('t'), datum: tausch[0], altEinbau: tausch[1], altAh: tausch[2], neuEinbau: v.einbau, neuAh: v.ah, geaendert: T }); }
      (z.versorgungen = z.versorgungen || []).push(v); return v; },
    // AMX (1.10.0). o = Felder wie in app/js/amx.js; werte = [[Prüfung, Mitarbeiter, Felder]]; tausch = [Datum, altes Einbaudatum]
    amx(z, nr, o, werte, tausch) {
      const rohr = x => Object.assign({ ssd: '', empf: '', einbau: '', einbauT: T, gruppe: '' }, x);
      const a = Object.assign({ id: id('x'), nr: String(nr), ort: '', typ: '', version: '21.05.01', konfig: 'X01', luefter: 'III', stoergruppe: '', stoergruppe2: '', verzug: '300 s', messungen: [], tausche: [], angelegt: T, geaendert: T }, o, { r1: rohr(o.r1), r2: rohr(o.r2) });
      (werte || []).forEach(([p, m, f]) => a.messungen.push(Object.assign({ id: 'p-' + p.id, pruefungId: p.id, art: p.art, datum: p.ende < TAG ? p.ende : plus(TAG, -1), maId: B.ma(m), name: D.mitarbeiter[m].kuerzel, geaendert: T }, f)));
      if (tausch) { const neu = tausch[0].slice(5, 7) + '/' + tausch[0].slice(0, 4); a.r1.einbau = neu; a.tausche.push({ id: id('t'), datum: tausch[0], rohre: 'I', alt: tausch[1], neu, geaendert: T }); }
      (z.amx = z.amx || []).push(a); return a; },
    id, T };
  return B;
}

function teil1(D) {
  const B = bauer(D, 'bsp', 900000100); const [P, K, KA, HO, SC, LO, AU] = TEIL1.map(x => x.k.name);
  [P, K, KA, HO, SC, LO].forEach((n, i) => B.zs(n).forEach((z, zi) => B.einbau(z, () => vorJahren([6, 3, 5, 8, 4, 2][i] - (zi % 2), 3 + zi))));
  { const z = B.zs(P)[2]; B.einbau(z, i => i < 6 ? vorJahren(11, 5) : i < 12 ? vorJahren(10, 12) : vorJahren(4, 6)); } // Verwaltung: Tausch fällig / bald fällig
  // Vergangene Prüfungen: gleichmäßig abgeschlossen, damit Kundenblatt und „vergangene Jahre“ gefüllt sind
  const alt = (kunde, n, art, team, std) => { const von = qTag(n, 5), p = B.pruefung(kunde, n, art, 'abgeschlossen', von, plus(von, art === 'Wartung' ? 4 : 2), team, std, 1); p.auf.forEach((a, i) => werktage(p.beginn, p.ende).slice(0, 2 + (art === 'Wartung' ? 2 : 0)).forEach((d, di) => { const m = team[(i + di) % team.length]; if (i < 2) B.buche(a, m, d, i ? '12:00' : '07:00', i ? '15:30' : '12:00', i ? 30 : 0); else B.buche(a, team[(i + di + 1) % team.length], plus(d, 0), '07:30', '14:00'); })); return p; };
  for (const [k, w, team] of [[P, -3, [0, 1, 2]], [K, -4, [0, 3]], [KA, -2, [0, 1]], [HO, -3, [1, 2]], [LO, -2, [3, 4, 5]]]) [-4, -3, -2, -1].forEach(n => alt(k, n, n === w ? 'Wartung' : 'Inspektion', team, n === w ? 24 : 12));
  alt(SC, -2, 'Inspektion', [1, 2], 6);
  // Papierwerk: laufende Wartung über acht Wochen, mit Pause dazwischen und Besonderheiten
  const p = B.pruefung(P, 0, 'Wartung', 'offen', wo(-2), wo(5, 4), [0, 1, 2, 3], [16, 160, 64, 48], [1, 0.85, 0.35, 0]), a = p.auf;
  werktage(wo(-2), plus(TAG, -1)).forEach((d, i) => {
    if (i < 2) { B.buche(a[0], 0, d, '07:00', '12:00', 30); B.buche(a[1], 0, d, '12:00', '15:30', 0); } else B.buche(a[i % 3 ? 1 : 2], 0, d, '07:00', '15:30');
    if (i % 5 !== 4) B.buche(a[1], 1, d, '07:00', '15:30'); if (i % 5 < 2) B.buche(a[2], 2, d, '08:00', '14:30'); if (i === 3) B.buche(a[0], 3, d, '07:30', '13:30'); });
  B.plan(p, 0, werktage(TAG, wo(0, 2)).concat(werktage(wo(3), wo(5, 4)))); B.plan(p, 1, werktage(TAG, wo(0, 2)).concat(werktage(wo(3), wo(4, 4)))); B.plan(p, 2, werktage(wo(3, 1), wo(3, 3)).concat(werktage(wo(5), wo(5, 2)))); B.plan(p, 3, werktage(wo(4), wo(4, 2)));
  B.bes(p, wo(-1, 2), 'TÜV', 'Aufzüge, Treffpunkt Pforte'); B.bes(p, wo(0, 1), 'Ansteuerungen', 'Förderband und Rauchabzug'); B.bes(p, wo(3, 1), 'Stillstand', 'Papiermaschine steht', wo(3, 3)); B.bes(p, wo(4, 2), 'VdS', 'Begehung ab 10 Uhr'); B.bes(p, wo(5, 4), 'Alarmprobe', 'ab 9 Uhr');
  const [z0, z1, z2] = B.zs(P); B.nm(z1, p, 4, 'Bereich zugestellt'); B.nm(z1, p, 5, 'auf Betreiberwunsch nicht möglich'); B.bem(z1, p, 2, 'Sockel gereinigt'); B.bem(z1, p, 8, 'Melder getauscht'); B.bem(z2, p, 1, 'Meldertausch fällig'); B.bem(z0, p, 0, 'Deckenplatte locker, gemeldet');
  let r = B.auftrag(P, z1, p, 'Reparatur', 'Melder Rollenlager Nord Feld 9 ersetzt', 3, 'abgeschlossen', wo(-1, 3), wo(-1, 3)); B.buche(r, 3, wo(-1, 3), '08:00', '10:30', 0);
  r = B.auftrag(P, z2, p, 'Reparatur', '12 Melder nach Fristablauf tauschen', 8, 'geplant', wo(3), wo(3, 1));
  // Klinikum: Wartung fast fertig
  const q = B.pruefung(K, 0, 'Wartung', 'offen', wo(-3), wo(0, 3), [0, 3, 4], [16, 24], [1, 0.93]); werktage(wo(-3), wo(-3, 4)).forEach((d, i) => { B.buche(q.auf[i < 2 ? 0 : 1], 3, d, '07:00', '15:30'); if (i % 2) B.buche(q.auf[1], 4, d, '07:00', '14:00'); }); B.nm(B.zs(K)[1], q, 7, 'Patientenzimmer belegt');
  // Kaufhaus: abgeschlossen; Holzhandel: angelegt, noch nicht begonnen; Schule: nur Auftrag ohne Prüfung; Logistik: andere Kollegen
  const f = B.pruefung(KA, 0, 'Inspektion', 'abgeschlossen', wo(-5), wo(-5, 1), [0, 1], 6, 1); B.buche(f.auf[0], 0, wo(-5), '07:30', '12:30', 0); B.buche(f.auf[0], 1, wo(-5, 1), '07:30', '09:00', 0);
  B.pruefung(HO, 0, 'Inspektion', 'offen', wo(1), wo(1, 1), [1, 2], 6, 0);
  r = B.auftrag(SC, B.zs(SC)[0], null, 'Erweiterung', 'Drei Melder in der neuen Mensa ergänzen', 12, 'in Arbeit', wo(-1), wo(2)); B.buche(r, 1, wo(-1, 4), '08:00', '14:30');
  const l = B.pruefung(LO, 0, 'Inspektion', 'offen', wo(-1), wo(0, 1), [4, 5], 8, 0.6); B.buche(l.auf[0], 5, wo(-1), '07:00', '14:30'); B.buche(l.auf[1], 5, wo(-1, 1), '07:00', '11:00', 0);
  // Autohaus: Quartalswartung reihum, vier Termine abgeschlossen, der laufende halb fertig, ein Melder nicht möglich
  B.einbau(B.zs(AU)[0], () => vorJahren(3, 5)); [-4, -3, -2, -1].forEach(n => alt(AU, n, QW, [1, 2], 5));
  const au = B.pruefung(AU, 0, QW, 'offen', wo(-1), wo(0, 1), [0, 1], 5, 0.4); B.buche(au.auf[0], 1, wo(-1), '07:30', '09:30', 0); B.nm(B.zs(AU)[0], au, B.zs(AU)[0].melder.findIndex(r => String(r.gruppe) === '3' && +r.melder === qj(0).q + 4), 'Regal zugestellt');
  // Akkus: Pforte und Rollenlager wie im Betrieb, Verwaltung reicht nicht für 30 h, Papiermaschine frisch getauscht, dazu bewusst Lücken
  const vorher = (kunde, n) => { const { jahr, q } = qj(n); return D.pruefungen.find(x => x.kundeId === B.k(kunde).id && x.jahr === jahr && x.quartal === q); }, w = vorher(P, -3), [zp, zr, zv, zm] = B.zs(P), nt = 'Testnetzteil 24 V / ';
  B.vers(zp, 'Zentrale', { ah: 45, einbau: vorJahren(3, 1), netzteil: nt + '5 A' }, [[w, 745, 935], [p, 750, 940]]);
  B.vers(zr, 'Zentrale', { ah: 65, einbau: vorJahren(2, 4), netzteil: nt + '15 A' }, [[w, 1480, 2900]]);
  B.vers(zr, 'USV 1', { ah: 26, einbau: vorJahren(5, 11), bestimmung: 'Alarmmittel Nord', stoergruppe: '136/1', netzteil: nt + '3 A' }, [[w, 310, 900]]);
  B.vers(zr, 'USV 2', { ah: 18, einbau: vorJahren(3, 3), bestimmung: 'Rauchansaugsystem Hochregal', stoergruppe: '136/2', netzteil: nt + '3 A' }, [[w, 180, 420]]);
  B.vers(zv, 'Zentrale', { ah: 26, einbau: vorJahren(1, 2), netzteil: nt + '5 A', bemerkung: 'Kapazität reicht nicht, größere Akkus anbieten' }, [[w, 880, 1400]]);
  B.vers(zm, 'Zentrale', { ah: 45, netzteil: nt + '5 A' }, [[w, 690, 1210], [vorher(P, -1), 670, 1190]], [plus(vorher(P, -1).beginn, 1), vorJahren(5, 6), 45]);
  B.vers(zm, 'USV 1', { ah: 40, einbau: vorJahren(2, 10), bestimmung: 'Löschsteuerung', stoergruppe: '145/2', soll: 72, bemerkung: 'Löschanlage, darum 72 h' }, [[w, 420, 1600]]);
  B.vers(zm, 'USV 2', { ah: 12, einbau: vorJahren(2, 10), bestimmung: 'Alarmmittel Halle', stoergruppe: '482' }); // noch nicht gemessen
  // AMX: volle Reihe über fünf Quartale, bei der Wartung mit Filtertausch; in der laufenden Wartung eine geprüft, eine nicht möglich, zwei offen
  const amxWerte = (i, ein, w2) => { const x = { volt: [26.8, 26.9, 27.1, 26.7, 27][i], temp: [21, 24.5, 23, 19.5, 18][i], la1: [97, 102, 99, 98, 101][i], le1: [97, 101, 99, 98, 100][i], v1: [8, 0, 3, 6, 0][i], alarm1: true, stoer1: true, uhr: true, reset: false, filter1: !!w2, filter2: false, alarm2: false, stoer2: false, bem: '' }; return ein ? x : Object.assign(x, { la2: x.la1 - 2, le2: x.le1 - 1, v2: x.v1, alarm2: true, stoer2: true, filter2: !!w2 }); };
  const frueher = ein => [-4, -3, -2, -1].map((n, i) => [vorher(P, n), [0, 1, 2, 0][i], amxWerte(i, ein, n === -3)]), zwei = (e, g1, g2, ssd) => ({ r1: { ssd, empf: 0.5, einbau: e, gruppe: g1 }, r2: { ssd, empf: 0.5, einbau: e, gruppe: g2 } });
  // AMX 2 mit Einträgen seit neun Jahren (vor MX Check, darum ohne Prüfung): das Betriebsbuch geht über zwei Seiten
  const frueherLang = Array.from({ length: 32 }, (_, i) => { const { jahr, q } = qj(i - 36), w = q === 1; return Object.assign({ id: 'alt-' + i, pruefungId: '', art: w ? 'Wartung' : 'Inspektion', datum: jahr + '-' + ['02', '05', '08', '11'][q - 1] + '-12', maId: B.ma(i % 3), name: D.mitarbeiter[i % 3].kuerzel, geaendert: B.T }, amxWerte([1, 2, 3, 0][q - 1], true, w), i % 8 === 5 ? { bem: 'Ansaugöffnungen 2 und 5 waren verstaubt, gereinigt und Luftstrom noch einmal geprüft' } : {}); });
  B.amx(zr, 1, Object.assign({ ort: 'Hochregal Gasse 1 und 2', typ: '5002', stoergruppe: '112' }, zwei(vorJahren(5, 6), '110', '111', '5010')), frueher().concat([[p, 0, Object.assign(amxWerte(4, false, true), { reset: true, le1: 100, le2: 100, bem: 'Ansaugrohre ausgeblasen' })]]));
  B.amx(zr, 2, { ort: 'Schaltraum Rollenlager', typ: '5001', stoergruppe: '114', r1: { ssd: '5020', empf: 0.2, einbau: vorJahren(9, 3), gruppe: '113' } }, frueher(true)).messungen.unshift(...frueherLang);
  B.amx(zm, 3, Object.assign({ ort: 'Schaltschränke Antrieb', typ: '5102', stoergruppe: '308', stoergruppe2: '321' }, zwei(vorJahren(4, 9), '306', '307', '5010')), frueher());
  B.amx(zm, 4, { ort: 'Doppelboden Leitstand', typ: '5001', stoergruppe: '310', r1: { ssd: '5010', empf: 0.5, gruppe: '309' } }, frueher(true).concat([[p, 1, { nm: true, grund: 'Leitstand besetzt' }]]), [vorher(P, -3).ende, vorJahren(11, 4)]);
  zm.loeschanlage = { art: 'Gas', hinweis: 'Vor Arbeiten an der Trockenhaube die Löschanlage mit dem Werkschutz abschalten.', gesehen: LOESCH.slice(3).map(x => String(x[0])), bereiche: LOESCH.map(([nr, text, g], i) => ({ nr: String(nr), text, gruppen: String(g), her: i < 3 ? '' : 'text' })) }; zm.feldT = Object.assign({}, zm.feldT, { loeschanlage: B.T });
  const [k1, k2] = B.zs(K); B.vers(k1, 'Zentrale', { ah: 40, einbau: vorJahren(4, 6) }, [[vorher(K, -4), 610, 1050], [q, 620, 1080]]); B.vers(k2, 'Zentrale', { ah: 40, einbau: vorJahren(1, 9) }, [[vorher(K, -4), 580, 990]]);
  B.vers(B.zs(KA)[0], 'Zentrale', { ah: 26, einbau: vorJahren(3, 8) }, [[vorher(KA, -2), 520, 870], [f, 530, 880]]); B.vers(B.zs(HO)[0], 'Zentrale', { ah: 26, einbau: vorJahren(2, 5), netzteil: nt + '5 A' });
  const [l1, l2] = B.zs(LO); B.vers(l1, 'Zentrale', { ah: 45, einbau: vorJahren(1, 11), netzteil: nt + '5 A' }, [[vorher(LO, -2), 700, 1300]]);
  // ältere Melder im Klinikum, in Halle 2 fehlen Einbaudaten (auch bei den drei Modulen „Rolltore“, die nie getauscht werden)
  let n = 0; k1.melder.forEach(x => { if (x.art === 'loop' && x.gruppe !== 1010 && n < 14) { n++; x.einbau = n < 9 ? vorJahren(11, 11) : vorJahren(9, 7); } }); l2.melder.forEach(x => { if (x.gruppe === 22 || x.gruppe === 23) x.einbau = ''; });
}
function teil2(D) {
  const B = bauer(D, 'sonder', 900000700); const [S, L, KN, G, Z1, Z2, LE, W, DO, WI] = TEIL2.map(x => x.k.name);
  B.zs(S).forEach((z, zi) => B.einbau(z, i => [vorJahren(12, 4), vorJahren(10, 1), vorJahren(9, 12), '', vorJahren(1, 2), String(+TAG.slice(0, 4) - 11)][(i + zi) % 6]));
  // Stahlbau: viele Kollegen, gleiche Nachnamen und Kürzel; Eddi nur einen Tag an einer Zentrale; Karl doppelt gebucht; Richtzeit überschritten
  const p = B.pruefung(S, 0, 'Wartung', 'offen', wo(-3), wo(4, 4), [0, 1, 2, 3, 4, 6, 7, 9, 10, 11, 12], [10, 60, 60], [0.5, 0.8, 0.4]), a = p.auf;
  [0, 1, 2, 3, 4, 6, 7, 9, 10, 11].forEach((m, i) => B.buche(a[1], m, wo(-3, i % 5), '07:00', '15:30')); [0, 1, 4].forEach((m, i) => B.buche(a[2], m, wo(-2, i), '07:00', '15:30')); B.buche(a[2], 12, wo(-2, 1), '08:00', '12:00', 0); B.buche(a[0], 6, wo(-2, 2), '07:00', '19:00', 45); B.buche(a[0], 6, wo(-2, 2), '19:00', '20:30', 0);
  B.buche(a[1], 7, wo(-1, 0), '07:00', '12:00', 30); B.buche(a[2], 7, wo(-1, 0), '12:00', '15:30', 0, 'zweiter Auftrag am Tag, ohne Pause'); // Pause nur beim ersten Auftrag
  B.buche(a[1], 2, wo(-1, 1), '07:00', '12:00', 0); B.buche(a[2], 2, wo(-1, 1), '11:30', '15:30', 30); // Überschneidung in derselben Prüfung
  B.plan(p, 0, [wo(0, 3)].concat(werktage(wo(3), wo(3, 4)))); B.plan(p, 1, werktage(wo(3), wo(4, 4))); B.plan(p, 9, [wo(4)]);
  B.bes(p, wo(-3, 1), 'TÜV', ''); B.bes(p, wo(3), 'Stillstand', 'ganze Woche, Zutritt nur mit Begleitung', wo(3, 4)); B.bes(p, wo(3, 2), 'VdS', 'fällt mit dem Stillstand zusammen'); B.bes(p, wo(3, 2), 'Ansteuerungen', ''); B.bes(p, wo(4, 1), 'Sehr lange Besonderheit mit eigenem Namen', 'x '.repeat(50).trim());
  const [h, u1, u2] = B.zs(S); u1.melder.filter(r => r.gruppe === 103).forEach(r => B.nm(u1, p, u1.melder.indexOf(r), 'Prüfen nicht möglich, Gerüst steht davor')); B.nm(u1, p, 0, 'auf Betreiberwunsch nicht möglich'); B.nm(u1, p, 1, ''); h.gwAnzahl = { 90: 4 };
  let r = B.auftrag(S, u1, p, 'Reparatur', 'Reparatur mit Prüfung, ohne Auftragsnummer', 2, 'in Arbeit', wo(-1), wo(-1), true); B.buche(r, 3, wo(-1), '16:00', '18:00', 0);
  r = B.auftrag(S, u2, null, 'Reparatur', 'Reparatur ohne Prüfung', 0, 'abgeschlossen', wo(-6), wo(-6)); B.buche(r, 3, wo(-6), '22:00', '23:45', 0, 'Nachteinsatz'); B.auftrag(S, null, null, 'Sonstiges', 'Sonstiger Auftrag ohne Zentrale', 4, 'geplant', wo(2), wo(2));
  // abgeschlossen, danach wurde die Zentrale umgebaut: der eingefrorene Stand darf sich nicht ändern
  const alt = B.pruefung(S, -1, 'Inspektion', 'abgeschlossen', qTag(-1, 6), plus(qTag(-1, 6), 1), [0, 8], 8, 1); alt.auf.forEach(x => B.buche(x, 8, alt.beginn, '07:00', '09:00', 0)); u1.nachUmbau = true;
  const lp = B.pruefung(L, 0, 'Inspektion', 'offen', wo(-1), wo(0, 4), [10, 4], 6, 0.5), lz = B.zs(L)[0]; B.bem(lz, lp, 0, 'Melder nur mit Steiger erreichbar, Termin mit der Arbeitssicherheit abstimmen, Schlüssel liegt beim Werkschutz, Zugang über Tor 7 und Treppenhaus C'); B.amx(lz, '12-A', { ort: 'Zwischendecke über Prüfstand 4 bis 9, Zugang nur mit Steiger und Einweisung durch die Arbeitssicherheit', typ: '5004C', version: '', konfig: '', luefter: '', stoergruppe: '137/2', r1: { ssd: '5005', empf: 1, einbau: vorJahren(1, 2), gruppe: '1041' }, r2: { ssd: '5005', empf: 1, einbau: vorJahren(1, 2), gruppe: '1042' } }, [[lp, 4, { volt: 26.4, temp: -3.5, la1: 78, la2: 64, le1: 100, le2: 100, v1: 22, v2: 36, alarm1: true, alarm2: true, stoer1: true, stoer2: true, filter1: true, filter2: true, uhr: true, reset: true, bem: 'Ansaugrohr hinter dem Schaltschrank gelöst und neu befestigt, Bohrungen gereinigt, Leitstand informiert' }]]); lp.auf[0].beschreibung = 'Inspektion einschließlich Nacharbeiten aus dem Vorquartal, Abstimmung mit Versuchshalle und Hochregallager sowie Einweisung des neuen Haustechnikers';
  B.buche(lp.auf[0], 2, wo(-1, 1), '14:00', '17:00', 0); B.buche(lp.auf[0], 10, wo(-1, 2), '07:15', '12:00', 15); // Max: überschneidet sich mit Stahlbau
  B.pruefung(KN, 0, 'Wartung', 'offen', wo(-1), wo(1), [4], 12, [0.3, 0, 1]); const g = B.pruefung(G, 0, 'Wartung', 'offen', wo(-4), wo(4), [0, 1, 2], 120, 0.5); werktage(wo(-4), wo(-2, 4)).forEach(d => { [1, 9].forEach(m => { if (d < wo(-3) || d > wo(-2, 2)) B.buche(g.auf[0], m, d, '07:00', '15:30'); }); });
  // Zwillinge zum Zusammenführen: beide mit Prüfung, verschiedene Haken; Stefan und Stephan haben beide Zeiten
  const x = B.pruefung(Z1, -1, 'Inspektion', 'abgeschlossen', qTag(-1, 4), qTag(-1, 4), [4], 4, 1); B.buche(x.auf[0], 4, x.beginn, '08:00', '11:00', 0); const y = B.pruefung(Z2, 0, 'Inspektion', 'offen', wo(-1), wo(0), [5], 4, 0.5); B.buche(y.auf[0], 5, wo(-1, 3), '08:00', '10:00', 0);
  B.buche(a[0], 3, wo(-1, 2), '07:00', '99:99'); // Tippfehler aus einer Version vor 1.8.1: rot, zählt nicht mit
  // dieselbe Inspektion zweimal angelegt; gelöschter Kunde, an dem danach noch gearbeitet wurde (1.9.1)
  const d1 = B.pruefung(DO, 0, 'Inspektion', 'offen', wo(-1), wo(-1, 1), [0], 4, 0.7), d2 = B.pruefung(DO, 0, 'Inspektion', 'offen', wo(-1, 1), wo(-1, 2), [9], 4, 0); B.buche(d1.auf[0], 0, wo(-1), '08:00', '10:30', 0); B.buche(d2.auf[0], 9, wo(-1, 1), '13:00', '14:00', 0);
  const w1 = B.pruefung(WI, 0, 'Inspektion', 'offen', wo(-1, 3), wo(-1, 3), [6], 3, 0.5); B.buche(w1.auf[0], 6, wo(-1, 3), '09:00', '11:00', 0);
  B.k(WI).wiederDa = { am: wo(-1, 4) + 'T09:00:00.000Z', was: 'an der Zentrale EZ1 · Gewächshaus' };
  D.mitarbeiter[8].aktiv = false; Object.assign(B.k(W), { geloescht: true, geloeschtAm: new Date(plus(TAG, -3) + 'T10:00:00Z').toISOString() });
}

// Feedback in allen Ständen; „fb-5“ im alten Format (nur `erledigt`, bis 1.7.2)
function rueckmeldungen() {
  return [[1, 'Anna Beispiel', 'Fehler', 'Stundenblatt', 'Die Summe unten ist bei zwei Aufträgen am Tag falsch.', 'neu', '', '1.7.2', '08:41'], [2, 'Bernd Muster', 'Verbesserung', 'Prüfliste', 'Bitte die Meldergruppen deutlicher trennen.', 'erledigt', '1.6.0', '1.5.1', '14:10'],
    [3, 'Anna Beispiel', 'Verbesserung', 'Kundenblatt', 'Akkus der Zentrale mit erfassen.', 'geplant', '1.9.0', '1.7.0', '10:22'], [4, 'Carla Probe', 'Sonstiges', 'Hauptmenü', 'Gibt es das auch mit Musik?', 'abgelehnt', '', '1.7.0', '16:03'], [20, 'Anna Beispiel', 'Frage', 'Daten', 'Kann ich den Export auch auf den Stick legen?', null, '', '1.4.0', '09:15']].map(function (x, i) {
    const tag = plus(TAG, -x[0]), f = { id: 'bsp-fb-' + (i + 1), zeit: tag + 'T' + x[8] + ':00.000Z', zeitText: tag.split('-').reverse().join('.') + ' ' + x[8], art: x[2], name: x[1], version: 'Version ' + x[7], browser: 'Edge', text: x[4], seite: x[3], ansicht: '#/menu', erledigt: !x[5] || x[5] === 'erledigt' || x[5] === 'abgelehnt', geaendert: Date.parse(tag) };
    if (x[5]) { f.stand = x[5]; if (x[6]) f.standVersion = x[6]; } return f;
  });
}
(async () => {
  fs.mkdirSync(ZIEL, { recursive: true }); const srv = await H.server(REPO), br = await H.browserStarten(); let schlecht = 0; const beide = {};
  for (const [datei, vor, teil, leute, fuellen] of [['mxcheck-beispiel_' + TAG, 'bsp', TEIL1, LEUTE1, teil1], ['mxcheck-sonderfaelle_' + TAG, 'sonder', TEIL2, LEUTE2, teil2]]) {
    const ctx = await H.kontext(br), pg = await ctx.newPage(); pg.on('pageerror', e => { schlecht++; console.log('FEHLER', e.message); }); pg.on('dialog', d => d.accept()); await H.starten(pg, srv);
    await pg.evaluate(([leute, vor]) => { D.mitarbeiter = leute.map((n, i) => ({ id: vor + '-ma-' + (i + 1), vorname: n[0], nachname: n[1], name: n[0] + ' ' + n[1], kuerzel: n[2], aktiv: true, geaendert: Date.now() })); }, [leute, vor]);
    for (const { k, z } of teil) {
      const kid = await pg.evaluate(k => { const o = Object.assign({ id: uid(), geaendert: Date.now() }, k); D.kunden.push(o); return o.id; }, k);
      for (const x of z) { const e = await pg.evaluate(async ([kid, x, b64]) => { const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], x.r.datei, { type: 'application/pdf' }); const a = await zentraleAnlegen(kid, x.tpDanach ? x.tp + '-' + x.name : x.tp, x.name, f, null, { art: x.rolle[0], nr: x.rolle[1], kuerzel: x.rolle[2] || '' }); if (a) a.tp = x.tp; return a && [zKuerzel(a), a.zentrale, a.melder.length]; }, [kid, x, reportPdf(x.r).toString('base64')]); console.log(k.name.slice(0, 40), e); if (!e || !e[2]) schlecht++; }
    }
    const D0 = await pg.evaluate(() => JSON.parse(JSON.stringify(D))); D0.anlagen.forEach(z => { z.reportDatum = plus(TAG, -200); }); fuellen(D0); if (vor === 'bsp') D0.feedback = rueckmeldungen(); if (!process.env.BILDER) D0.kunden.forEach(k => { const t = HINWEISE[k.name]; if (!t) throw new Error('Hinweis fehlt: ' + k.name); k.hinweise = t[0]; D0.anlagen.filter(z => z.kundeId === k.id).forEach(z => { if (!t[1][z.name]) throw new Error('Hinweis fehlt: ' + z.name); z.hinweise = t[1][z.name]; }); }); D0.pruefungen.forEach(p => { delete p.auf; });
    // Einfrieren und GW-Zeilen rechnet das Programm selbst
    const fertig = await pg.evaluate(d => {
      D = d; D.anlagen.forEach(z => { if (Object.keys(z.gwAnzahl || {}).length) melderNeuAufbauen(z); });
      D.pruefungen.sort((a, b) => a.jahr - b.jahr || a.quartal - b.quartal).forEach(p => { if (!p.einfrieren) return; p.stand = standErzeugen(D, p); p.stand.am = p.einfrieren + 'T15:00:00.000Z';
        // Akkus und AMX so, wie sie am Ende der Prüfung waren: ohne spätere Messungen und Tausche
        p.stand.zentralen.forEach(z => { (z.kopf.amx || []).forEach(a => { a.messungen = a.messungen.filter(m => m.datum <= p.einfrieren); a.tausche = a.tausche.filter(t => { if (t.datum <= p.einfrieren) return true; a.r1.einbau = t.alt; return false; }); }); (z.kopf.versorgungen || []).forEach(v => { v.messungen = v.messungen.filter(m => m.datum <= p.einfrieren); v.tausche = v.tausche.filter(t => { if (t.datum <= p.einfrieren) return true; v.einbau = t.altEinbau; v.ah = t.altAh; return false; }); }); });
        p.status = 'abgeschlossen'; delete p.einfrieren; });
      D.anlagen.forEach(z => { if (!z.nachUmbau) return; delete z.nachUmbau; z.melder.push(Object.assign({}, z.melder[0], { id: z.melder[0].id + '-neu', melder: 99, ort: 'Nach dem Abschließen ergänzt' })); });
      D = normalisieren(D); D.meta = { version: 2, appVersion: VERSION, erstellt: new Date().toISOString(), gespeichert: new Date().toISOString() }; return JSON.stringify(D); }, D0);
    let txt = fertig; const o = JSON.parse(fertig); [['kunden', 'k'], ['anlagen', 'zt']].forEach(([l, b]) => o[l].forEach((x, i) => { txt = txt.split(x.id).join(vor + '-' + b + '-' + (i + 1)); })); // feste IDs: erneuter Import ersetzt statt zu verdoppeln
    fs.writeFileSync(path.join(ZIEL, datei + '.json'), txt); const e = JSON.parse(txt); Object.keys(e).forEach(k => { beide[k] = Array.isArray(e[k]) ? (beide[k] || []).concat(e[k]) : e[k]; });
    console.log('=>', datei, Math.round(txt.length / 1024) + ' KB', ['kunden', 'anlagen', 'pruefungen', 'auftraege', 'mitarbeiter', 'planung', 'feedback'].map(k => k + ' ' + e[k].length).join(', '), 'Zeiten', e.auftraege.reduce((s, a) => s + a.zeiten.length, 0)); await ctx.close();
  }
  fs.writeFileSync(path.join(ZIEL, 'mxcheck-grundstand_' + TAG + '.json'), JSON.stringify(beide));
  await br.close(); srv.close(); process.exit(schlecht ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
