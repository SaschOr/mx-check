# Automatische Tests

Laufen bei jedem Push auf GitHub (`.github/workflows/tests.yml`), in Chrome und auf Windows mit Edge, und sind nicht Teil des Programm-Zips. Auf `main` startet sie der Release-Workflow: Erst wenn alles grün ist, entsteht eine Version.

Schlägt ein Test auf GitHub fehl, läuft er einmal allein nach. Klappt er dann, steht er mit ⚠️ als „wackelig“ in der Übersicht des Laufs. Er hält das Release nicht auf, die Ursache gehört aber behoben.

**Alle Testdaten sind frei erfunden:** Firmen, Personen, Orte, Postleitzahlen, Technische Plätze, Auftragsnummern, Geräte und Meldertexte. Echte Reports, Exporte oder Prüflisten gehören nie in dieses Repo. Es liegen deshalb auch keine fertigen Dateien hier: Reports und Testdaten werden bei jedem Lauf aus `daten/zentralen.js` neu gebaut.

| Test | Prüft |
|---|---|
| `daten/bauen.js` | legt 4 Kunden mit 8 Zentralen über den Report-Import an, dazu Prüfungen, Aufträge und Zeiten |
| `report_test.js` | Report-Import FMZ 5000 und FMZ 6000 Zeile für Zeile, mit Sonderfällen und unlesbaren Reports |
| `smoke_test.js` | alle Ansichten und Exporte, Zusammenführen, Migration aus dem Format von 1.0.4 |
| `export_test.js` | Prüfliste als Excel und PDF im Detail, Beschriftung der Planung, „Jetzt sichern“ ohne Zugriff auf den zweiten Ort |
| `stand_test.js` | Prüfung abschließen, wieder öffnen, Haken abgleichen |
| `quartal_test.js` | Quartalswartung: Verteilung auf vier Termine, ausgefallener Termin, „n.m.“, Einstieg mitten im Jahr, Vorschlag bei Inspektionen über die Jahre, Umstellen beim Kunden, Prüfliste, Ausdruck, „Nicht geprüft“, Erinnerung an Akkus, Abgleich |
| `geprueft_test.js` | „Geprüft durch“ aus den gebuchten Stunden, Handeingabe, Abschließen, Import, alte Daten, Kürzel in Excel und PDF |
| `kunden_test.js` | Kunden zusammenführen samt Import alter Daten, Warnung beim Abschließen |
| `mitarbeiter_test.js` | „Neuen Mitarbeiter anlegen …“ in Team, Auftrag, Stundenblatt und AMX, Rückfrage bei gleichen, ähnlichen, vertauschten und inaktiven Namen, Hinweis bei vergebenem Kürzel |
| `planung_test.js` | Planung einer Prüfung, Umstellung alter Planungseinträge samt Sicherung und Import, überschneidende Zeiten, Tempo mit 80.000 Zeiteinträgen |
| `sich_test.js` | Sicherungen, Wiederherstellen, Update einspielen |
| `update_test.js` | Update schreibt nur geänderte Dateien, mehrere gleichzeitig, vorbereitete Sicherung, Störungen |
| `stunden_test.js` | Stundenblatt öffnet bei heute, Wechsel des Mitarbeiters, Blättern |
| `stundenliste_test.js` | Uhrzeiten, die es nicht gibt, Steuerleiste im Stundenblatt, Stundenberechnung als Excel |
| `startfenster_test.js` | Schritte und Hinweise beim Start, Einstellungsdatei gesperrt, weg oder beschädigt, Ausdruck immer hell |
| `design_test.js` | Bedienung, Tastatur, Fensterbreiten, Kontrast und Schriftgrößen in Hell und Dunkel |
| `tabs_test.js` | Tabs im Kundenblatt und in der Prüfung: Adresse, Merken, Zurück, Drucken, Knopf „Stundenblatt“, Hinweise in einer Zeile, offene Prüfungen im neuen Jahr samt Glocke |
| `ordner_test.js` | Programmordner in den Einstellungen wechseln, derselbe Benutzer an zwei PCs, Willkommen-Fenster, Hinweis bei ausgeschalteter Sicherung |
| `gemeinsam_test.js` | zwei PCs auf derselben Datendatei, Hinweis „gerade auch geöffnet“, Suche, „Nur meine Kunden“, Stand beim Feedback |
| `hilfe_test.js` | Hilfe: genannte Knöpfe und Bilder gibt es, Suche, Fragezeichen, Hinweis im Hauptmenü. Übungsordner bauen, Startseite mit Kacheln, Hinweis bei altem Quartal, alle neun Aufgaben durchspielen (mit `MXCHECK_TAG=2027-04-01` auch an einem anderen Tag), Zurücksetzen, keine Vermischung mit echten Daten |
| `akkus_test.js` | Akkus und USV, Messwerte, Herstellungsdatum, Tausch und „Rückgängig“, Fälligkeiten, Bestellliste, Akku-Blatt, Meldertypen, Infocenter, Abgleich zweier PCs, Einfrieren |
| `amx_test.js` | AMX anlegen, prüfen, Betriebsbuch als Excel, Sensortausch, Einfrieren, Abgleich; Löschanlagen: Vorschlag aus dem Report, gelbe Zeile, Marken |
| `abgleich_test.js` | Abgleich zweier PCs: Haken gegen neuen Report, abgeschlossene Prüfung, Kundendaten, gelöschter Kunde mit neuer Arbeit, doppelte Prüfung, Papierkorb, offenes Fenster, dazu zufällige Abläufe |
| `ausfall_test.js` | Meldungen, Datendatei oder Sicherungsort nicht erreichbar |

Von Hand (mit installiertem Google Chrome): `cd tests && npm ci`, dann `MXCHECK_BROWSER=chrome npm test`. Einzeln: `node start.js report stand`. Dauer etwa eine Minute.

Vor dem Verschicken einer Testliste: `node tests/testliste.js <Testliste.md>` nennt alle Beschriftungen in „…“, die es im Programm nicht gibt. Ob ein Knopf im richtigen Fenster steht, zeigt nur das Durchklicken.
