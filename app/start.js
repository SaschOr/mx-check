// MX Check – lädt alle Programmteile in der richtigen Reihenfolge.
// Die Startdatei "MX Check starten.html" (bei alten Ordnern "MX FLOW starten.html") lädt nur diese Datei. So kann ein Update
// (Daten -> Update einspielen) alle Programmdateien im Ordner "app" ersetzen,
// ohne dass die Startdatei geändert werden muss.
(function () {
  var dateien = [
    'app/lib/pdf.min.js', 'app/lib/pdf.worker.min.js', 'app/lib/jszip.min.js', 'app/lib/exceljs.min.js',
    'app/lib/jspdf.umd.min.js', 'app/lib/jspdf.plugin.autotable.min.js', 'app/lib/html2canvas.min.js',
    'app/js/vorlagen.js', 'app/js/reportparser.js', 'app/js/exporte.js', 'app/js/changelog.js',
    'mitarbeiter.js', 'app/js/app.js'
  ];
  for (var i = 0; i < dateien.length; i++) document.write('<script src="' + dateien[i] + '"><\/script>');
})();
