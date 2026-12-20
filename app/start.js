// MX Check – lädt alle Programmteile in der richtigen Reihenfolge.
// Die Startdatei "MX Check starten.html" (oder die Startdatei älterer Ordner) lädt nur diese Datei. So kann ein Update
// (Daten -> Update einspielen) alle Programmdateien im Ordner "app" ersetzen,
// ohne dass die Startdatei geändert werden muss.
(function () {
  var dateien = [
    'app/lib/pdf.min.js', 'app/lib/pdf.worker.min.js', 'app/lib/jszip.min.js', 'app/lib/exceljs.min.js',
    'app/lib/jspdf.umd.min.js', 'app/lib/jspdf.plugin.autotable.min.js', 'app/lib/html2canvas.min.js',
    'app/js/vorlagen.js', 'app/js/reportparser.js', 'app/js/exporte.js', 'app/js/changelog.js',
    'mitarbeiter.js',
    // Hauptprogramm (bis 1.3.2 eine Datei app.js): Teile teilen sich einen Gültigkeitsbereich, Reihenfolge nicht ändern
    'app/js/app.js', 'app/js/daten.js', 'app/js/ansichten.js', 'app/js/stunden.js', 'app/js/uebersichten.js',
    'app/js/update.js', 'app/js/feedback.js', 'app/js/report.js', 'app/js/dialoge.js', 'app/js/aktionen.js', 'app/js/ereignisse.js'
  ];
  for (var i = 0; i < dateien.length; i++) document.write('<script src="' + dateien[i] + '"><\/script>');
})();
