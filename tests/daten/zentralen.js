// Frei erfundene Zentralen für die Tests. Firmen, Orte, Postleitzahlen, Technische Plätze, Gerätenamen,
// Artikelnummern und Texte gibt es nicht. NIE echte Reports oder Kundendaten hier eintragen.
// Aus diesen Beschreibungen baut report_pdf.js die Projektreports (PDF) im Aufbau der FMZ 5000 / FMZ 6000.

// ---------- FMZ 5000 ----------
// Melder: [Modul, Loop, Adresse, MelderNr, Protokoll, Teilnehmer, ArtikelNr, Ausgang, Meldertext, Zusatz?]
const RM = 'Optical Smoke Detector TMX100', HM = 'MCP TDX200 red', FM = 'Flame Detector TFX300 IR';
function reihe(modul, loop, ab, anzahl, text, teilnehmer, artikel) {
  return Array.from({ length: anzahl }, (_, i) => [modul, loop, ab + i, i + 1, 'XP95', teilnehmer || RM, artikel || '900001', 'Kein', text]);
}

// Hauptzentrale nur mit Grenzwert-Linien und Steuerlinien (0 Loop-Melder ist hier richtig)
const HZ_PAPIER = {
  datei: 'erfunden_5000_hz.pdf', typ: '5000', name: 'Papierwerk Musterhafen GmbH', anlage: 'HZ Pforte', strasse: 'Kaiweg 1', ort: '00101 Musterhafen',
  nummer: 7, projekttyp: 'Hauptzentrale - HZ TestNet', gruppen: [],
  gw: [{ schiene: 1, modul: 3, linien: [[1, 901, 'Netzwerk gestört'], [2, 902, 'Pumpe gestört']] }],
  sg: [{ schiene: 1, modul: 4, linien: [[1, 950, 'Blitzleuchte Pforte'], [2, 951, 'Hupe Pforte']] }], rel: [], akt: [],
};

// Knifflig: mehrere Schienen, Discovery-Artikel mit Bindestrich, Artikel als Buchstabencode, „Abgesetzte LED“ klebt am Text,
// umbrochener Meldertext, Melder ohne Text, Gruppe über den Seitenwechsel mit Seitenkopf oben
const UZ_PAPIER_KNIFFLIG = {
  datei: 'erfunden_5000_knifflig.pdf', typ: '5000', kopfOben: true, name: 'Papierwerk Musterhafen GmbH', anlage: 'UZ1 Rollenlager', strasse: 'Kaiweg 1', ort: '00101 Musterhafen',
  nummer: 1, projekttyp: 'Zentrale / Unterzentrale - Standard',
  gruppen: [
    { nr: 1, text: 'Rollenlager Nord', melder: [
      [7, 1, 1, 1, 'Discovery', 'Optical Smoke Detector', '90001-600', 'Kein', 'Rollenlager Nord Feld 1'],
      [7, 1, 2, 2, 'Discovery', 'Multisensor Detector', '90001-700', 'Kein', 'Rollenlager Nord Feld 2'],
      [7, 1, 3, 3, 'XP95', RM, '900001', 'Abgesetzte LED', 'Zwischendecke Achse 3'],
      [7, 1, 4, 4, 'XP95', RM, '900001-906', 'Kein', 'Sehr langer erfundener Meldertext', 'am Kran 4'] ] },
    { nr: 2, text: 'Rollenlager Süd', melder: reihe(7, 1, 10, 30, 'Rollenlager Süd') },
    { nr: 3, text: 'Handmelder Tor A', melder: [[7, 2, 1, 1, 'XP95', HM, '900002', 'Kein', '']] },
    { nr: 4, text: 'Sondermelder Trockner', melder: [[7, 2, 2, 1, 'XP95', 'Smoke Detector TMX95-I', 'TBCD-XP9', 'Kein', 'Trockner TMX95-I oben']] },
    { nr: 25, text: 'Halle 5 Westseite', melder: reihe(12, 1, 1, 24, 'Halle 5 Westseite', FM, '900003') },
    { nr: 26, text: 'Halle 5 Ostseite', melder: reihe(12, 2, 101, 20, 'Halle 5 Ostseite') } ],
  gw: [
    { schiene: 1, modul: 9, linien: [[1, 301, 'Linie Verladung 1'], [2, 302, 'Linie Verladung 2'], [3, 303, ''], [4, 304, 'Linie Keller']] },
    { schiene: 3, modul: 41, linien: [[1, 311, 'Linie Außenlager'], [2, 312, 'Linie Kesselhaus']] } ],
  sg: [{ schiene: 2, modul: 29, linien: [[1, 373, 'Ventil Rollenlager'], [2, 374, 'Hupe Rollenlager'], [3, 375, 'Abschaltung Förderband']] }],
  rel: [{ schiene: 4, modul: 54, linien: [[1, 801, 'Weitermeldung Feuer'], [2, '', 'Weitermeldung Störung'], [3, '', ''], [4, '', '']] }],
  akt: [[12, 1, 25, 60, 1, 62001, 'TSX 182 R', '900010', 'Hupe Halle 5'], [12, 1, 26, 61, 1, 62002, 'TLX 009 WP', '900011', 'Blitz Halle 5']],
};
const UZ_PAPIER_2 = {
  datei: 'erfunden_5000_uz2.pdf', typ: '5000', name: 'Papierwerk Musterhafen GmbH', anlage: 'UZ2 Verwaltung', strasse: 'Kaiweg 1', ort: '00101 Musterhafen', nummer: 2, projekttyp: 'Zentrale / Unterzentrale - Standard',
  gruppen: [{ nr: 101, text: 'Büros EG', melder: reihe(5, 1, 1, 12, 'Büros EG') }, { nr: 102, text: 'Büros OG', melder: reihe(5, 1, 20, 14, 'Büros OG') }, { nr: 103, text: 'Handmelder EG', melder: reihe(5, 2, 1, 3, 'Handmelder Flur EG', HM, '900002') }],
  gw: [{ schiene: 1, modul: 6, linien: [[1, 150, 'Archivraum']] }], sg: [], rel: [{ schiene: 1, modul: 8, linien: [[1, 180, 'Aufzug']] }], akt: [],
};
const HOLZ_1 = {
  datei: 'erfunden_5000_holz.pdf', typ: '5000', name: 'Holzhandel Erfundingen KG', anlage: 'Sägehalle', strasse: 'Spanweg 4', ort: '00404 Erfundingen', nummer: 1, projekttyp: 'Zentrale / Unterzentrale - Standard',
  gruppen: [{ nr: 11, text: 'Sägehalle', melder: reihe(4, 1, 1, 16, 'Sägehalle') }, { nr: 12, text: 'Spänebunker', melder: reihe(4, 1, 30, 6, 'Spänebunker', FM, '900003') }],
  gw: [{ schiene: 1, modul: 6, linien: [[1, 60, 'Trockenkammer']] }], sg: [{ schiene: 1, modul: 7, linien: [[1, 70, 'Ventil Spänebunker']] }], rel: [], akt: [],
};
const HOLZ_2 = {
  datei: 'erfunden_5000_holz_loeschung.pdf', typ: '5000', name: 'Holzhandel Erfundingen KG', anlage: 'Löschbereich Lackraum', strasse: 'Spanweg 4', ort: '00404 Erfundingen', nummer: 2, projekttyp: 'Zentrale / Unterzentrale - Standard',
  gruppen: [{ nr: 21, text: 'Lackraum', melder: reihe(4, 1, 1, 15, 'Lackraum') }], gw: [], sg: [{ schiene: 1, modul: 6, linien: [[1, 80, 'Löschventil Lackraum']] }], rel: [], akt: [],
};
// Älteres Layout, das der Import nicht lesen kann → muss eine Meldung geben, keinen stillen Leer-Import
const ALTES_LAYOUT = {
  datei: 'erfunden_5000_altes_layout.pdf', typ: '5000', name: 'Altbau Musterhafen', anlage: 'Altbau', strasse: 'Kaiweg 9', ort: '00101 Musterhafen', nummer: 1, projekttyp: 'Zentrale / Unterzentrale - Standard',
  gruppen: [], rohzeilen: ['Gruppennummer 1', '1/1/001  RM  Altbau Flur', '1/1/002  RM  Altbau Treppe'], gw: [], sg: [], rel: [], akt: [],
};
// Eine einzelne Zeile passt nicht ins Muster → Warnung nennt die Zeile, der Rest wird gelesen
const EINE_ZEILE_UNLESBAR = {
  datei: 'erfunden_5000_zeile_unlesbar.pdf', typ: '5000', name: 'Holzhandel Erfundingen KG', anlage: 'Schuppen', strasse: 'Spanweg 4', ort: '00404 Erfundingen', nummer: 3, projekttyp: 'Zentrale / Unterzentrale - Standard',
  gruppen: [{ nr: 1, text: 'Schuppen', melder: reihe(4, 1, 1, 5, 'Schuppen') }], rohzeilen: ['4  1  99  6  Unbekanntes Protokoll ohne Artikel'], gw: [], sg: [], rel: [], akt: [],
};

// ---------- FMZ 6000 ----------
// Teilnehmer: [Loop, Position, ArtikelNr, Artikel, Komponenten]; Komponente: [Art, Gruppe, Gruppentext, Nr, Text, Anschluss]
const T6 = 'Multisensor Detector TMX SA-1';
function reihe6(loop, ab, anzahl, gruppe, gruppentext) {
  return Array.from({ length: anzahl }, (_, i) => [loop, ab + i, '900101', T6, [['Melder', gruppe, gruppentext, i + 1, '']]]);
}
const KLINIK_HZ = {
  datei: 'erfunden_6000_hz.pdf', typ: '6000', name: 'Klinikum Beispielfeld HZ', nummer: 5, zentralentyp: 'Hauptzentrale', netzteil: 'Testnetzteil 24 V',
  module: [{ schiene: 1, modul: 2, art: 'Steuergruppe', eintraege: [[1, 5070, 'Blitzleuchte Haupteingang']] }],
  gruppen: [[5001, 'Empfang'], [5002, 'Technik UG']],
  loops: [{ schiene: 1, modul: 5, teilnehmer: reihe6(1, 1, 10, 5001, 'Empfang').concat(reihe6(2, 1, 8, 5002, 'Technik UG')) }],
};
// Knifflig: Loop-Module auf zwei Schienen, beide Loops, Input und Aktor in einem Teilnehmer, umbrochener Gruppentext,
// Grenzwert-Linien, Steuergruppen und Relais mit und ohne Gruppe
const KLINIK_UZ_KNIFFLIG = {
  datei: 'erfunden_6000_knifflig.pdf', typ: '6000', name: 'Klinikum Beispielfeld Bettenhaus', nummer: 3, zentralentyp: 'Unterzentrale', netzteil: 'Testnetzteil 24 V',
  module: [
    { schiene: 1, modul: 1, art: 'Grenzwert', eintraege: [[1, 3105, '1.OG Sonderlager'], [2, 3106, '1.OG Labor'], [4, 3117, 'Dach Lüftung']] },
    { schiene: 1, modul: 3, art: 'Steuergruppe', eintraege: [[1, 3082, 'Blitzleuchte Zufahrt'], [2, 3070, 'Hupe Bettenhaus']] },
    { schiene: 2, modul: 1, art: 'Relais', eintraege: [[1, 9001, 'WM Feuer'], [2, 9002, 'WM Sammelstörung'], [5, 9005, 'WM Aufzug']] } ],
  gruppen: [[3010, 'Station 1 Flur'], [3011, 'Station 2 Flur'], [3012, 'Station 3 Flur'], [3050, 'Schacht Technik']],
  loops: [
    { schiene: 1, modul: 5, teilnehmer: reihe6(1, 1, 7, 3010, 'Station 1 Flur').concat([
      [1, 8, '900102', 'TIOX SA 102', [['Input', 3050, 'Schacht Technik', 1, 'Rückmeldung Klappe'], ['Aktor', 3072, 'Klappe Schacht / Technikraum Bettenhaus|hinten', 1, '']]],
      [1, 9, '900103', 'TSX 300', [['Aktor', 3057, 'Loophupe Station 1', 1, '']]] ], reihe6(2, 1, 9, 3011, 'Station 2 Flur')) },
    { schiene: 2, modul: 3, teilnehmer: reihe6(1, 1, 6, 3012, 'Station 3 Flur') } ],
};
const KAUFHAUS = {
  datei: 'erfunden_6000_ez.pdf', typ: '6000', name: 'Kaufhaus Testlingen', nummer: 1, zentralentyp: 'Einzelzentrale', netzteil: 'Testnetzteil 24 V',
  module: [{ schiene: 1, modul: 2, art: 'Grenzwert', eintraege: [[1, 40, 'Rampe']] }], gruppen: [[10, 'Verkauf EG'], [20, 'Verkauf OG']],
  loops: [{ schiene: 1, modul: 4, teilnehmer: reihe6(1, 1, 12, 10, 'Verkauf EG').concat(reihe6(1, 20, 9, 20, 'Verkauf OG')) }],
};

// ---------- Kunden mit ihren Zentralen ----------
const KUNDEN = [
  { name: 'Papierwerk Musterhafen GmbH', strasse: 'Kaiweg 1', plz: '00101', ort: 'Musterhafen', kontakt: 'Paula Papier', zentralen: [
    { tp: '6-000101-000-01', name: 'Pforte', rolle: ['HZ', '7'], report: HZ_PAPIER },
    { tp: '6-000101-000-01-001', name: 'Rollenlager', rolle: ['UZ', '1'], report: UZ_PAPIER_KNIFFLIG },
    { tp: '6-000101-000-01-002', name: 'Verwaltung', rolle: ['UZ', '2'], report: UZ_PAPIER_2 } ] },
  { name: 'Klinikum Beispielfeld', strasse: 'Parkallee 2', plz: '00202', ort: 'Beispielfeld', kontakt: 'Konrad Klinik', zentralen: [
    { tp: '6-000202-000-02', name: 'Haupthaus', rolle: ['HZ', '5'], report: KLINIK_HZ },
    { tp: '6-000202-000-02-003', name: 'Bettenhaus', rolle: ['UZ', '3'], report: KLINIK_UZ_KNIFFLIG } ] },
  { name: 'Kaufhaus Testlingen', strasse: 'Marktgasse 3', plz: '00303', ort: 'Testlingen', kontakt: '', zentralen: [
    { tp: '6-000303-000-03', name: 'Kaufhaus', rolle: ['EZ', '1'], report: KAUFHAUS } ] },
  { name: 'Holzhandel Erfundingen KG', strasse: 'Spanweg 4', plz: '00404', ort: 'Erfundingen', kontakt: 'Hanna Holz', zentralen: [
    { tp: '6-000404-000-04', name: 'Sägehalle', rolle: ['UZ', '1'], report: HOLZ_1 },
    { tp: '6-000404-000-04-002', name: 'Löschbereich Lackraum', rolle: ['SO', '', 'LACK'], report: HOLZ_2 } ] },
];
const MITARBEITER = ['Anna Beispiel', 'Bernd Muster', 'Carla Probe', 'Dieter Vorlage'];

module.exports = { KUNDEN, MITARBEITER, KNIFFLIG_5000: UZ_PAPIER_KNIFFLIG, KNIFFLIG_6000: KLINIK_UZ_KNIFFLIG, NUR_GW_5000: HZ_PAPIER, ALTES_LAYOUT, EINE_ZEILE_UNLESBAR };
