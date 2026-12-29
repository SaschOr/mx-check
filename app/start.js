// MX Check – lädt alle Programmteile in der richtigen Reihenfolge.
// Die Startdatei "MX Check starten.html" (oder die Startdatei älterer Ordner) lädt nur diese Datei. So kann ein Update
// (Einstellungen -> Version & Update -> Update einspielen) alle Programmdateien im Ordner "app" ersetzen,
// ohne dass die Startdatei geändert werden muss.
(function () {
  var dateien = [
    'app/lib/pdf.min.js', 'app/lib/pdf.worker.min.js', 'app/lib/jszip.min.js', 'app/lib/exceljs.min.js',
    'app/lib/jspdf.umd.min.js', 'app/lib/jspdf.plugin.autotable.min.js', 'app/lib/html2canvas.min.js',
    'app/js/vorlagen.js', 'app/js/reportparser.js', 'app/js/exporte.js', 'app/js/changelog.js', 'app/js/hilfetexte.js',
    'mitarbeiter.js',
    // Hauptprogramm (bis 1.3.2 eine Datei app.js): Teile teilen sich einen Gültigkeitsbereich, Reihenfolge nicht ändern
    'app/js/app.js', 'app/js/daten.js', 'app/js/gemeinsam.js', 'app/js/ansichten.js', 'app/js/quartal.js', 'app/js/suche.js', 'app/js/planung.js', 'app/js/einstellungen.js', 'app/js/werkzeuge.js', 'app/js/akkus.js', 'app/js/fristen.js', 'app/js/amx.js', 'app/js/loeschanlagen.js', 'app/js/hilfe.js', 'app/js/uebung.js', 'app/js/aktionen.js'
  ];
  for (var i = 0; i < dateien.length; i++) document.write('<script src="' + dateien[i] + '"><\/script>');
})();
