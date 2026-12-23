// Baut aus den Beschreibungen in zentralen.js Projektreports (PDF), deren Seitenaufbau dem der FMZ 5000 / FMZ 6000 entspricht
// (Überschriften, Spaltenpositionen, Umbrüche). Positionen in Punkt, y von der Unterkante wie im PDF.
const path = require('path');
const { APP } = require('../hilfe.js');
const { jsPDF } = require(path.join(APP, 'app/lib/jspdf.umd.min.js'));
const HOEHE = 595;

function blatt() {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape', compress: true }); doc.setFontSize(8);
  let seiten = 1, leer = true;
  return {
    // Zeile: Paare [x, Text]; leere Texte werden ausgelassen
    zeile(y, ...teile) { teile.forEach(([x, t]) => { if (t !== '' && t != null) doc.text(String(t), x, HOEHE - y); }); leer = false; },
    neu() { if (!leer) { doc.addPage(); seiten++; leer = true; } },
    get seiten() { return seiten; },
    fertig(fuss) { for (let i = 1; i <= seiten; i++) { doc.setPage(i); fuss(this, i, seiten); } return Buffer.from(doc.output('arraybuffer')); },
  };
}

function report5000(r) {
  const b = blatt(); let y = 0;
  const platz = n => { if (y - n < 40) { b.neu(); y = 530; } };
  const abschnitt = titel => { b.neu(); b.zeile(561, [330, titel]); y = 533; };
  const z = (abstand, ...teile) => { platz(abstand); b.zeile(y, ...teile); y -= abstand; };

  b.zeile(532, [100, 'Zentralennummer'], [188, r.nummer]); b.zeile(508, [131, 'Projekttyp'], [186, r.projekttyp]); b.zeile(484, [127, 'Redundanz'], [186, 'Ja']);
  b.neu(); b.zeile(561, [375, 'Projektdaten']); [r.name, r.anlage, r.strasse, r.ort, 'Test Ersteller'].forEach((t, i) => b.zeile(536 - i * 11, [14, t]));

  if (r.gruppen.length || r.rohzeilen) abschnitt('Konfiguration von Loopteilnehmern (Gruppenaufbau)'); // fehlt im Report, wenn es keine Loop-Melder gibt
  r.gruppen.forEach(g => {
    platz(60); z(17, [14, 'Gruppennummer'], [122, g.nr]);
    z(18, [23, 'ModulNr'], [73, 'LoopNr'], [114, 'Adresse'], [157, 'MelderNr'], [200, 'Protokoll'], [266, 'Teilnehmer'], [433, 'ArtikelNr'], [478, 'Ausgang'], [524, 'Meldertext'], [690, 'Empf.Tag'], [746, 'Empf.Nacht']);
    g.melder.forEach(m => {
      // „Abgesetzte LED“ ist breiter als die Spalte und klebt deshalb an Artikelnummer und Meldertext
      z(11.5, [57, m[0]], [99, m[1]], [136, m[2]], [189, m[3]], [200, m[4]], [266, m[5]], [440, m[6]], [m[7] === 'Kein' ? 488 : 466, m[7]], [524, m[8]], [724, 10], [789, 7]);
      if (m[9]) z(11.5, [524, m[9]]);
    });
    y -= 12;
  });
  (r.rohzeilen || []).forEach(t => z(11.5, [23, t]));

  abschnitt(r.gruppen.length ? 'Konfiguration von Loopteilnehmern (Gruppenmeldungen)' : 'Grenzwertgruppen (Meldungen)');
  z(13, [25, 'Gruppen-Nr.'], [86, 'Gruppentext'], [409, 'Lb.Nr.'], [452, 'Meldungscode Voralarm'], [638, 'Feuer Voralarm']);
  r.gruppen.forEach(g => z(11.5, [69, g.nr], [86, g.text], [435, 0], [452, 'Feuer Voralarm'], [638, 'Feuer Voralarm']));

  if (r.akt.length) {
    abschnitt('Aktoren (Loopübersicht)');
    z(13, [17, 'ModulNr'], [61, 'LoopNr'], [105, 'Position'], [150, 'Adresse'], [194, 'AusgangsNr.'], [258, 'Gruppen-Nr.'], [342, 'Teilnehmer'], [436, 'ArtikelNr'], [494, 'Kommentar Teilnehmer']);
    r.akt.forEach(a => {
      z(11.5, [40, a[0]], [87, a[1]], [125, a[2]], [172, a[3]], [237, a[4]], [283, a[5]], [314, a[6]], [458, a[7]], [494, a[8]]);
      z(11.5, [40, a[0]], [87, a[1]], [125, a[2]], [172, a[3]], [237, 2], [314, a[6]], [458, a[7]]); // zweiter Ausgang ohne Gruppe zählt nicht
    });
  }
  const modul = (m, kopf) => { platz(80); z(16, [14, 'Schiene'], [70, m.schiene], [104, 'ModulNr'], [158, m.modul], [194, 'Position'], [247, m.modul + 1], [380, 'Kommentar']); z(13, ...kopf); };
  if (r.gw.length) {
    abschnitt('Grenzwert-Modul');
    r.gw.forEach(m => { modul(m, [[24, 'GrenzwertLinie'], [98, 'Gruppen-Nr.'], [164, 'Klemmen'], [326, 'Kommentar']]); m.linien.forEach(l => z(11.5, [81, l[0]], [137, l[1]], [164, '+ Anfang X' + l[0] + ':1 / - Anfang X' + l[0] + ':3'], [326, l[2]])); y -= 8; });
  }
  if (r.rel.length) {
    abschnitt('Relais-Modul');
    r.rel.forEach(m => { modul(m, [[54, 'Relais'], [94, 'Gruppen-Nr.'], [157, 'Invertiert'], [206, 'Klemme'], [416, 'Kommentar']]); m.linien.forEach(l => { const k = 'X' + l[0]; z(11.5, [69, l[0]], [125, l[1]], [167, 'Nein'], [206, k + ':1 Öffner ' + k + ':2 Umschalter ' + k + ':3 Schließer'], [416, l[2]]); }); y -= 8; });
  }
  if (r.sg.length) {
    abschnitt('Steuer-Modul');
    r.sg.forEach(m => { modul(m, [[23, 'SteuerLinie'], [87, 'Gruppen-Nr.'], [160, 'Invertiert'], [212, 'Klemmen'], [356, 'Kommentar']]); m.linien.forEach(l => z(11.5, [69, l[0]], [125, l[1]], [170, 'Nein'], [212, '+ Anfang X' + l[0] + ':1 / - Anfang X' + l[0] + ':2'], [356, l[2]])); y -= 8; });
  }
  return b.fertig((b, i, n) => {
    const oben = r.kopfOben; b.zeile(oben ? 585 : 18, [12, 'Projektdokumentation'], [474, '01.12.2026'], [763, i], [782, '/'], [792, n]);
    if (oben) b.zeile(574, [18, r.name]);
  });
}

function report6000(r) {
  const b = blatt(); let y = 0;
  const seite = titel => { b.neu(); b.zeile(540, [400, titel]); };
  [['Zentralenname:', r.name], ['Zentralennummer:', r.nummer], ['Zentralentyp:', r.zentralentyp], ['Netzteil:', r.netzteil]].forEach(([k, v], i) => { b.zeile(500 - i * 40, [59, k]); b.zeile(484 - i * 40, [59, v]); });

  r.module.forEach(m => {
    seite('Module'); b.zeile(510, [283, 'Technologie:'], [373, 'Modulkommentar:']); b.zeile(493, [283, m.art]); b.zeile(383, [133, m.modul]); b.zeile(375, [85, m.schiene]);
    if (m.art === 'Steuergruppe') { b.zeile(347, [283, 'Spannungsquelle:']); b.zeile(330, [283, 'Netzteil-Ausgang']); }
    for (let n = m.art === 'Relais' ? 8 : 6; n >= 1; n--) { // im Report steht die höchste Nummer oben
      const e = m.eintraege.find(x => x[0] === n), yy = 107 + (n - 1) * (m.art === 'Relais' ? 27 : 34); const text = e ? e[2] : '', gr = e ? [[297, 'Gruppe'], [347, e[1]]] : [];
      if (m.art === 'Grenzwert') { b.zeile(yy + 6, [30, 'Linie' + n + '+'], [447, text]); b.zeile(yy, [283, n], ...gr); b.zeile(yy - 6, [203, 'Linie' + n + '-']); }
      else if (m.art === 'Steuergruppe') { b.zeile(yy + 7, [447, text]); b.zeile(yy + 3.8, [30, 'SG' + n]); b.zeile(yy, [283, n], ...gr); b.zeile(yy - 6, [30, '+'], [198, 'SG' + n + '-']); }
      else { b.zeile(yy + 7, [200, 'N.C.'], [223, n], [464, text]); b.zeile(yy, [30, 'N.O.'], [54, n], [283, n], ...gr); b.zeile(yy - 8, [200, 'Common ' + n]); }
    }
  });
  r.gruppen.forEach(([nr, text]) => { seite('Gruppen'); b.zeile(521, [294, text]); b.zeile(510, [71, 'Gruppe'], [129, nr]); b.zeile(484, [39, 'Ereignis'], [74, 'Meldungscode:'], [203, 'Technologie:']); b.zeile(467, [46, '134'], [67, 'Hinweis'], [203, 'BBF'], [317, 'Nein']); });

  r.loops.forEach(l => {
    seite('Loopaufbau'); b.zeile(516, [30, 'Hardwarezuordnung:'], [147, l.schiene], [187, l.modul], [200, 'Kommentar:']); y = 495;
    let loop = 0;
    l.teilnehmer.forEach(t => {
      const hoehe = 90 + t[4].length * 70; if (y - hoehe - (loop === t[0] ? 0 : 90) < 40) { seite('Loopaufbau'); y = 519; }
      if (loop !== t[0]) {
        loop = t[0];
        b.zeile(y, [172, 'Anschluss:'], [257, 'Kommentar:'], [484, 'Anschlussart:']); b.zeile(y - 8, [59, 'Klemmen:']); b.zeile(y - 21, [195, loop + 'A/' + loop + 'B'], [507, 'Loop']); b.zeile(y - 25, [59, 'Anfang:']);
        b.zeile(y - 42, [59, loop + 'A'], [74, '+ 1/2 / - 3/4']); b.zeile(y - 58, [59, 'Ende:']); b.zeile(y - 72, [59, loop + 'B'], [74, '+ 1/2 / - 3/4']); y -= 90;
      }
      b.zeile(y, [87, 'Position:'], [150, 'Artikelnummer:'], [288, 'Kommentar:']); b.zeile(y - 20, [113, t[1]], [150, t[2]]); b.zeile(y - 39, [87, 'Adresse:'], [150, 'Artikel:']); b.zeile(y - 58, [113, t[1]], [150, t[3]]);
      b.zeile(y - 74, [115, 'Komponenten eines Teilnehmers:']); y -= 90;
      t[4].forEach(([art, gruppe, gt, nr, text]) => {
        b.zeile(y, [144, 'Komponente'], [191, art + ':']); const yk = y - 17, yw = y - 38; const teile = gt.split('|');
        if (art === 'Aktor') {
          b.zeile(yk, [144, 'LB:'], [172, 'Gruppe:'], [215, 'Gruppentext:'], [765, 'Anschluss:']);
          if (teile.length > 1) { b.zeile(yw + 5, [215, teile[0]]); b.zeile(yw - 6, [215, teile[1]]); b.zeile(yw, [144, 0], [172, gruppe], [794, nr]); } // Text über zwei Zeilen
          else b.zeile(yw, [144, 0], [172, gruppe], [215, gt], [794, nr]);
        } else {
          b.zeile(yk, [144, 'LB:'], [172, 'Gruppe:'], [215, 'Gruppentext:'], [396, art + ':'], [444, art + 'text:'], [611, 'Kommentar:']); b.zeile(yw, [144, 0], [172, gruppe], [215, gt], [396, nr], [444, text]);
        }
        y -= 70;
      });
    });
  });
  return b.fertig((b, i, n) => b.zeile(33, [30, 'Projektdokumentation'], [356, 'Dienstag, 1. Dezember 2026 08:00:00'], [747, 'Seite ' + i + ' von ' + n]));
}

// Gedruckter Report (PDFCreator & Co.): nur die Beschriftungen sind Text, die Werte sind Bilder (hier graue Balken); wahlweise Seiten gedreht gespeichert
function gedruckterReport(gedreht) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: gedreht ? 'portrait' : 'landscape', compress: true }); doc.setFontSize(8); doc.setFillColor(120);
  const zeile = (y, ...teile) => teile.forEach(([x, t, wert]) => {
    if (gedreht) { doc.text(t, HOEHE - y, 842 - x, { angle: 90 }); if (wert) doc.rect(HOEHE - y + 8, 802 - x, 8, 40, 'F'); }
    else { doc.text(t, x, HOEHE - y); if (wert) doc.rect(x, HOEHE - y + 8, 40, 8, 'F'); }
  });
  ['Zentralenname:', 'Zentralennummer:', 'Zentralentyp:', 'Netzteil:'].forEach((k, i) => zeile(500 - i * 40, [59, k, true]));
  for (let s = 0; s < 3; s++) {
    doc.addPage(); zeile(540, [400, 'Loopaufbau']);
    [500, 280].forEach(y => { zeile(y, [87, 'Position:', true], [150, 'Artikelnummer:', true], [288, 'Kommentar:']); zeile(y - 39, [87, 'Adresse:', true], [150, 'Artikel:', true]); zeile(y - 74, [115, 'Komponenten eines Teilnehmers:']); zeile(y - 90, [144, 'Komponente Melder:']); zeile(y - 107, [144, 'LB:', true], [172, 'Gruppe:', true], [215, 'Gruppentext:', true], [396, 'Melder:', true]); });
  }
  return Buffer.from(doc.output('arraybuffer'));
}

// Was der Import aus der Beschreibung lesen muss (unabhängig vom Parser aus denselben Angaben abgeleitet)
function erwartet(r) {
  const s = String;
  if (r.typ === '5000') return {
    loop: r.gruppen.flatMap(g => g.melder.map(m => [g.nr, m[0], m[1], m[2], m[3], [m[8], m[9]].filter(Boolean).join(' '), m[6]].map(s).join('|'))),
    gw: r.gw.flatMap(m => m.linien.map(l => [m.modul, ...l].join('|'))), sg: r.sg.flatMap(m => m.linien.map(l => [m.modul, ...l].join('|'))),
    rel: r.rel.flatMap(m => m.linien.map(l => [m.modul, ...l].join('|'))), akt: r.akt.map(a => [a[0], a[1], a[3], a[5], a[8]].join('|')),
  };
  const mod = (art) => r.module.filter(m => m.art === art).flatMap(m => m.eintraege.map(e => ['S' + m.schiene + '-M' + m.modul, ...e].join('|')));
  const komp = f => r.loops.flatMap(l => l.teilnehmer.flatMap(t => t[4].map(k => f('S' + l.schiene + '-M' + l.modul, t, k)).filter(Boolean)));
  return {
    loop: komp((m, t, k) => k[0] !== 'Aktor' && [k[1], m, t[0], t[1], k[3], k[4] || k[2], t[2]].join('|')),
    gw: mod('Grenzwert'), sg: mod('Steuergruppe'), rel: mod('Relais'),
    akt: komp((m, t, k) => k[0] === 'Aktor' && [m, t[0], t[1], k[1], k[2].replace('|', ' ')].join('|')),
  };
}
module.exports = { reportPdf: r => (r.typ === '6000' ? report6000(r) : report5000(r)), erwartet, gedruckterReport };
