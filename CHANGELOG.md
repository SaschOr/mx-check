# MX Check – Changelog

_Bis Version 2.7.0 hieß das Programm „MX FLOW“._

_Wird aus `Changelog.txt` erzeugt (die Datei, die mit dem Programm ausgeliefert wird)._

## Version 1.2.1 – 18.12.2026

**Geändert:**

- Kundenblatt: Abgeschlossene Prüfungen sind bei den Aufträgen immer zugeklappt, offene Prüfungen aufgeklappt. Von Hand auf- und zuklappen geht weiterhin.
- Neuer Auftrag vom Kundenblatt: "Gehört zu Prüfung" ist nur noch mit einer offenen Prüfung vorbelegt, sonst mit "keine (Extra-Auftrag)". Aus einer Prüfung heraus ist immer diese Prüfung vorbelegt.
- Auswahl "Gehört zu Prüfung" (neuer Auftrag und Auftragsseite): zeigt offene Prüfungen sowie die des laufenden und letzten Jahres, neueste oben. Ältere Prüfungen erscheinen über den Eintrag "Ältere Prüfungen …".
- Prüfung, "Weitere Aufträge": schlichte Liste wie die Zentralen darüber (Auftragsnummer, Beschreibung, Stunden, Zentrale, Art, Status). Richtzeit, Ist, Rest und Balken stehen nur noch in "Gesamt dieser Prüfung".

**Behoben:**

- Belastungsbalken hatten bei gleicher Auslastung verschiedene Farben (einmal gelb, einmal grün). Jetzt überall gleich: grün bis 85 %, gelb bis 100 %, rot darüber.

## Version 1.2.0 – 18.12.2026

**Neu:**

- Kundenblatt: Die Aufträge stehen jetzt nach Prüfung sortiert in aufklappbaren Blöcken (z. B. "Inspektion 2026 Q4"). In der Kopfzeile steht die Gesamtzeit der Prüfung (Richtzeit, Ist, Rest). Aufgeklappt sieht man alle Aufträge der Prüfung, auch Reparaturen und abgeschlossene. Die laufende Prüfung ist offen, ältere sind zugeklappt. Aufträge ohne Prüfung stehen im eigenen Block "Ohne Prüfung".
- Prüfung: neuer Bereich "Weitere Aufträge" unter den Zentralen mit Reparatur-, Erweiterungs- und sonstigen Aufträgen dieser Prüfung. Die Knöpfe dort legen neue Aufträge gleich passend zugeordnet an. Darunter die Gesamtsumme der ganzen Prüfung.
- Neuer Reparatur-/Erweiterungsauftrag: Feld "Gehört zu Prüfung", vorbelegt mit der laufenden Prüfung des Kunden. "keine" = Extra-Auftrag mit eigenem Stundenblatt.
- Ältere Aufträge ohne Prüfung: Im Block "Ohne Prüfung" fragt das Programm einmal nach, z. B. "1 Auftrag hat Zeiten in Q4 2026. Der Inspektion Q4 zuordnen?" [Zuordnen] / [So lassen]. Nach "So lassen" kommt die Frage nicht wieder (gilt auch nach Import auf anderen PCs).

**Behoben:**

- Aufträge ohne Prüfung (z. B. Reparaturen) tauchten im Stundenblatt jeder Prüfung des Kunden auf. Jetzt enthalten Stundenblatt und Stundenberechnung (Excel) einer Prüfung genau die Aufträge, die ihr zugeordnet sind, inklusive Reparaturen.

## Version 1.1.1 – 18.12.2026

**Neu:**

- "Prüfen nicht möglich": zusätzliche Schnellauswahl "auf Betreiberwunsch nicht möglich".

**Behoben:**

- Feedback ging nicht, solange ein Fenster offen war (z. B. "Prüfen nicht möglich"). Jetzt hat jedes Fenster oben rechts einen eigenen Feedback-Knopf. Das Feedback-Fenster öffnet sich darüber, das Fenster darunter bleibt offen und ist auf dem Bildschirmfoto mit drauf.

## Version 1.1.0 – 17.12.2026

**Neu:**

- Einstellungen: Zahnrad oben rechts. Darin Darstellung, Sicherung, Export-Erinnerung und Programm (Versionsverlauf, Update suchen, "Update einspielen" – bisher unter "Daten").
- Dark Mode: Symbol oben rechts schaltet um zwischen Hell (Sonne), Dunkel (Mond) und "Wie Windows" (Bildschirm, Standard). Gilt je PC. Exporte (Excel/PDF) und Ausdrucke bleiben immer hell.
- Tägliche Sicherung: Beim ersten Öffnen des Tages wird die Datendatei nach "daten/sicherungen" kopiert. Aufbewahrt werden die letzten 10 (Anzahl unter Einstellungen -> Sicherung änderbar, auch abschaltbar). Knopf "Jetzt sichern" für eine zusätzliche Sicherung von Hand.
- Export-Erinnerung: Oben rechts steht, wann zuletzt exportiert wurde. Standard "Wöchentlich": ab 7 Tagen ein dezenter Hinweis (für den Tag ausblendbar), ab 14 Tagen ein gelbes Band, ab 30 Tagen ein rotes Band, das erst nach einem Export verschwindet. Einstellbar: Wöchentlich, Monatlich (30/45/60 Tage) oder Aus. Das Datum des letzten Exports steht in der Datendatei und bleibt bei Updates erhalten.
- Feedback als Outlook-Mail: "Speichern & Outlook-Mail erstellen" legt eine fertige Mail (.eml) mit dem Bildschirmfoto als Anhang an. Im Download-Bereich des Browsers anklicken, Outlook öffnet sie, dann nur noch Senden. Der bisherige E-Mail-Link bleibt als zweiter Knopf (Bild dort mit Strg + V einfügen). In der Feedback-Liste gibt es je Meldung "Outlook" und "E-Mail".

**Geändert:**

- Export: Dateiname mit Datum und Uhrzeit (mxcheck-export_JJJJ-MM-TT_HHMM), Speicherort und Name sind frei wählbar.
- "Daten übernehmen?" (neuer Programmordner): Nur noch die empfohlene Quelle und "Leer beginnen" sichtbar, weitere Quellen eingeklappt.
- Seite "Daten" enthält nur noch Datendatei, Programmordner, Abgleich, Feedback und Statistik.

**Kompatibilität:**

- Bestehende Datendateien bleiben unverändert nutzbar. Bei Daten ohne Exportdatum zählt die Erinnerung ab dem ersten Start von 1.1.0.

## Version 1.0.4 – 17.12.2026

**Behoben:**

- Mitarbeiter doppelt: Jede neue Datendatei legt die Kollegen aus mitarbeiter.js mit eigenen internen Nummern an. Beim Import der Daten eines anderen PCs kamen dadurch alle Kollegen doppelt. Jetzt gilt: gleicher Name = gleiche Person. Doppelte werden automatisch zusammengeführt (auch in schon betroffenen Datendateien beim nächsten Öffnen), erfasste Zeiten, Teams und Planung bleiben erhalten und zeigen auf den verbleibenden Eintrag.

**Geändert:**

- Auftragsliste (Kundenblatt / Offene Aufträge): In der Spalte "Zentrale" steht wie im Auswahlmenü zuerst die Rolle, z. B. "Unterzentrale 3 · Meldebereiche / Schredder", der Technische Platz klein darunter.
- Kundenblatt: Aufträge sortiert nach Hauptzentrale, Unterzentrale 1, 2, 3 …; Extra-Aufträge (Reparatur, Erweiterung, Sonstiges) am Ende.

**Kompatibilität:**

- Bestehende Datendateien bleiben unverändert nutzbar.

## Version 1.0.3 – 17.12.2026

**Neu:**

- Hinweise / Besonderheiten: Je Kunde und je Zentrale ein freies Textfeld (wie im Betreiberbuch: worauf man achten muss). Es steht als gelber Kasten oben im Kundenblatt und bei der Zentrale und wird in der Inspektion/Wartung und in der Prüfliste angezeigt. Nicht im Export.
- Stundenblatt: Unter "Gesamt" steht jetzt zusätzlich "alle" = Stunden aller Mitarbeiter im Auftrag (oben weiter die Stunden des gewählten Mitarbeiters).
- Update einspielen: Ein Fenster zeigt den Fortschritt ("Bitte den Browser nicht schließen") und am Ende "Jetzt neu laden". Während des Updates warnt der Browser beim Schließen.
- Feedback: Browser und Betriebssystem werden automatisch mitgespeichert und mitgeschickt (z. B. "Edge 131 / Windows"). Die Feedback-Adresse steht gut sichtbar im Feedback-Fenster (mit Knopf "Adresse kopieren"); Feedback kann auch von jedem anderen Gerät, z. B. vom Handy, an diese Adresse geschickt werden.

**Geändert:**

- Inspektion: Eine Gruppe zählt als erledigt, wenn alle ihre Melder auf "n.m." (Prüfen nicht möglich) stehen. Gilt für den Fortschritt in der Prüfliste, den Prüfstand und den Filter "nur Gruppen ohne geprüften Melder". Der Export bleibt gleich.
- Auswahl der Zentrale (Auftrag anlegen / Auftragsseite): Die Rolle steht vorne, z. B. "Unterzentrale 3 · Meldebereiche / Schredder".

**Behoben:**

- Import/Abgleich: Haben zwei Kollegen auf verschiedenen PCs Zeiten im selben Auftrag erfasst, hat der Import die Zeiten des einen mit denen des anderen überschrieben. Jetzt werden die Zeiten einzeln abgeglichen, beide bleiben erhalten. Gelöschte Zeiten kommen nicht wieder. Wurde derselbe Tag für denselben Mitarbeiter auf zwei PCs erfasst, gilt der neuere Eintrag.

**Kompatibilität:**

- Bestehende Datendateien bleiben unverändert nutzbar.

## Version 1.0.2 – 17.12.2026

**Behoben:**

- Zeiterfassung: Ist, Rest und Belastung wurden nicht aktualisiert, wenn MX Check in zwei Tabs oder Fenstern gleichzeitig offen war. Schlimmer: Das Speichern im anderen Tab konnte frisch erfasste Zeiten wieder überschreiben. Jetzt übernimmt jedes Fenster die Änderungen der anderen sofort und zeigt den aktuellen Stand.
- Stundenblatt: Wurde nur "Von" oder nur "Bis" gelöscht, blieb die alte Zeit unsichtbar gespeichert und zählte weiter im Ist. Jetzt wird der Eintrag entfernt und das leere Feld gelb markiert.
- Stundenblatt: Die Spalte "Gesamt" zählte nur die gerade angezeigten Wochen. Jetzt zeigt sie alle Stunden des Mitarbeiters im Auftrag.
- Auftragsseite: Der Belastungsbalken (Farbbalken) war leer. Er wird jetzt wieder grün/gelb/rot angezeigt.

## Version 1.0.1 – 17.12.2026

**Geändert:**

- Der Ordner im Download-Zip heißt jetzt nur noch "MX Check" (ohne Versionsnummer). Nur der Name der Zip-Datei trägt die Version.

**Hinweis:**

- Kleines Test-Update: Damit wird geprüft, ob der Update-Hinweis "MX Check X ist da" beim Start richtig erscheint.

## Version 1.0.0 – 16.12.2026 – MX Check

**Neuer Name:**

- MX FLOW heißt jetzt "MX Check" und beginnt mit Version 1.0.0. Die bisherigen Versionen (bis 2.7.0) stehen weiter unten im Verlauf. Version 1.0.0 gilt als neuer als 2.7.0.
- Startdatei "MX Check starten.html", Datendatei "mxcheck-daten.json", Feedback-Dateien "MX-Check-Feedback_<Name>_v<Version>.txt".

**Neu:**

- Update-Hinweis: Beim Start mit Internet schaut MX Check nach, ob es eine neue Version gibt, und zeigt oben "MX Check X ist da" mit Knopf zum Herunterladen. Eingespielt wird wie bisher unter "Daten" -> "Update einspielen". Unter "Daten" -> Versionsverlauf gibt es "Jetzt prüfen".

**Geändert:**

- Feedback-E-Mails gehen jetzt an mxcheck.feedback@gmail.com, Betreff "[MX Check <Version>] <Art> – <Name>".
- Melderprüfliste (Excel und PDF) ohne Firmenlogo.

**Kompatibilität:**

- Alte MX-FLOW-Daten werden automatisch übernommen: Liegt im Ordner "daten" noch "mxflow-daten.json", speichert MX Check sie beim ersten Start als "mxcheck-daten.json". Das Original kommt nach "daten/sicherungen".
- Ordner mit der alten Startdatei "MX FLOW starten.html" funktionieren weiter (auch nach einem Update per Zip).
- Wurde der Programmordner umbenannt oder verschoben, bittet MX Check beim Start einmal darum, ihn neu zu wählen.

## Version 2.7.0 – 16.12.2026

**Neu:**

- "Was ist neu": Nach einem Update zeigt MX FLOW beim ersten Start einmal, was sich geändert hat.
- Unter "Daten": Versionsverlauf mit allen Änderungen und den nächsten geplanten Punkten.
- Update einspielen: Unter "Daten" die Zip-Datei einer neuen Version wählen. Ersetzt werden nur die Programmdateien; Daten, Feedback, mitarbeiter.js und die Startdatei bleiben. Das bisherige Programm wird vorher als Sicherung in "daten/sicherungen" abgelegt.

**Geändert:**

- Prüfliste: Nur das Quartal der Prüfung (z. B. 4Q) lässt sich abhaken und ausfüllen. Die anderen Quartale sind nur zum Ansehen.
- Inspektion/Wartung: Haupt- bzw. Unterzentrale steht fett neben dem Namen der Zentrale (z. B. "HZ 97 · Hauptzentrale").
- Mitarbeiter alphabetisch sortiert; "Im Betrieb" heißt jetzt "Aktiv".

**Behoben:**

- Bildschirmfoto im Feedback zeigte eingeklappte Bereiche (z. B. "Kundendaten anzeigen / bearbeiten") aufgeklappt und über der Tabelle.

**Kompatibilität:**

- Bestehende Datendateien bleiben unverändert nutzbar.

## Version 2.6.0 – 15.12.2026

**Neu:**

- Feedback per E-Mail: Knopf "Speichern & per E-Mail senden" öffnet eine fertige E-Mail an mxflow.feedback@gmail.com im Mailprogramm.
- Einheitlicher Betreff: "[MX FLOW <Version>] <Art> – <Name>" (Testversion mit "Test" hinter der Versionsnummer).
- Bildschirmfoto im Feedback: Bild der aktuellen Seite wird automatisch angehängt (abwählbar). Eigenes Bild per Strg+V einfügen (z. B. nach Windows+Umschalt+S) oder als Datei wählen. Das Bild wird als PNG im Ordner "feedback" gespeichert und beim E-Mail-Versand in die Zwischenablage gelegt (in der E-Mail mit Strg+V einfügen).
- Unter "Daten" -> Feedback: Knopf "E-Mail" je Meldung zum erneuten Senden.

**Kompatibilität:**

- Bestehende Datendateien bleiben unverändert nutzbar.

## Version 2.5.1 – 15.12.2026

**Geändert:**

- Die vorbelegten Kollegen stehen nicht mehr im Programm, sondern in der Datei "mitarbeiter.js" im Programmordner. Sie lässt sich mit dem Editor ändern und gilt für neu angelegte Datendateien. Fehlt die Datei, startet eine neue Datendatei ohne Mitarbeiter (im Menü "Mitarbeiter" anlegen).

**Kompatibilität:**

- Bestehende Datendateien ändern sich nicht, die Mitarbeiter darin bleiben.

## Version 2.5.0 – 15.12.2026

**Neu:**

- Programmordner: beim ersten Start einmal den MX-FLOW-Ordner wählen. Danach speichert MX FLOW automatisch in den Unterordnern "daten" und "feedback", ohne weitere Nachfrage. Beim nächsten Start genügt "Starten".
- Vorhandene Daten (letzte Datendatei, vorheriger Programmordner oder Stand im Browser) können beim Einrichten übernommen werden; das Original bleibt unverändert.
- Automatische Sicherungskopie in "daten/sicherungen", sobald eine Datendatei aus einer anderen Programmversion geöffnet wird.
- Feedback-Datei heißt jetzt MX-FLOW-Feedback_<Name>_v<Version>.txt (eine Datei je Person und Version, Meldungen werden angehängt).
- Feedback unter "Daten": erledigte Meldungen standardmäßig ausgeblendet, Schalter "Erledigte anzeigen".
- Jede Version liegt zusätzlich als leeres ZIP-Paket im Ordner "Versionen" (zum Weitergeben an Kollegen).

**Geändert:**

- Startbildschirm vereinfacht; die bisherigen Möglichkeiten (Datendatei direkt öffnen, ohne Datendatei arbeiten) unter "Weitere Möglichkeiten".

**Kompatibilität:**

- Alle bisherigen Datendateien (ab Version 1.0) lassen sich weiter öffnen.

## Version 2.4.0 – 15.12.2026

Umsetzung des Feedbacks aus dem ersten Test (7 Meldungen):

**Neu:**

- Kunde: PLZ und Ort sind getrennte Felder (bestehende Angaben wurden automatisch aufgeteilt).
- Kunde: beliebig viele Ansprechpartner mit Name, Funktion, Telefon, E-Mail (der bisherige Ansprechpartner wurde übernommen).
- Prüfliste: "Prüfen nicht möglich" – kleiner Knopf "n.m." neben dem Kästchen im aktuellen Quartal, mit Begründung (Vorschläge wie "nicht zugänglich"). Im Excel/PDF steht "n.m.", die Begründung kommt in die Bemerkung. Zählt als erledigt, bei Inspektionen aber nicht als geprüfter Melder der Gruppe.
- Suche mit mehreren Begriffen: "LB14 & LB16", "LB14, LB16" oder "LB14 oder LB16" zeigt alles zu einem der Begriffe. "LB14" findet auch "LB 14".
- Spalte "Tausch bis" (Einbau + 10 Jahre) in Zentrale und Prüfliste: rot = Austausch fällig, orange = in den nächsten 12 Monaten fällig. Übersicht über fällige Melder oberhalb der Tabelle.
- Kundenblatt/Offene Aufträge: Gesamtzeile unter den Aufträgen (Richtzeit, Ist, Rest, Belastung).

**Geändert:**

- Einbaudatum für mehrere Zeilen setzen ist jetzt immer sichtbar (nicht nur beim Filtern); das Einbaudatum kann weiterhin je Zeile eingetragen werden.

**Behoben:**

- Prüfliste sprang beim Abhaken an den Anfang der Liste. Die Position in Tabellen bleibt jetzt erhalten.

## Version 2.3.0 – 14.12.2026 – ERSTE TESTVERSION

Dieser Stand ist die erste offizielle Testversion. Ab hier wird jede Änderung mit neuer Versionsnummer hier eingetragen.

**Neu:**

- Feedback-Knopf oben rechts: Art (Fehler / Verbesserung / Frage), Text, Name für Rückfragen (Pflicht, wird gemerkt). Seite, Datum, Uhrzeit und Versionsnummer werden automatisch gespeichert.
- Alle Meldungen landen gesammelt in einer Datei "MX-FLOW-Feedback.txt" und in der Datendatei; Übersicht mit "erledigt"-Haken unter "Daten".
- Versionsnummer sichtbar im Kopf, auf dem Startbildschirm und unter "Daten".
- Diese Changelog-Datei.

## Version 2.2 – 14.12.2026

**Neu:**

- Stundenblatt wie die Excel-Stundenvorlage: pro Mitarbeiter, Zeilen = HZ, UZ1, UZ2 … plus Zusatzaufträge, Spalten = Tage nach Kalenderwoche mit Von / Bis / Pause / Std., Summen je Auftrag und Tag.
- Schnelle Uhrzeit-Eingabe (7 = 07:00, 730 = 07:30, 16.15 = 16:15), Tab springt weiter, Pause 30 min vorbelegt, Pfeil am Tag übernimmt die Zeiten vom Vortag.
- Aufträge ohne Wartung (z. B. Reparatur) haben ein eigenes Stundenblatt.
- Eigenes Feld "Haupt- / Unterzentrale" bei jeder Zentrale (vorher aus dem Technischen Platz abgeleitet).
- Eigener Testordner MX-FLOW-Test mit eigenen, getrennten Daten.

**Geändert:**

- Zeiten werden nur noch im Stundenblatt erfasst; der Auftrag zeigt Richtzeit, Verbrauch, Rest und eine Übersicht.
- Mitarbeiter-Seite ohne Spalte "Stunden gesamt".
- Hinweis "TP = Haupt-/Unterzentrale" entfernt.

## Version 2.1 – 14.12.2026

**Neu:**

- Aufträge können auch ohne Zentrale angelegt werden.
- Feld "Beschreibung" pro Auftrag (sichtbar in allen Auftragslisten).
- Team pro Wartung/Inspektion: wer dabei ist, wird in der Prüfung gewählt; neue Aufträge übernehmen das Team.

**Geändert:**

- Planung sitzt jetzt in der Wartung (bei Inspektionen eingeklappt), kein eigener Reiter mehr.
- Mitarbeiter-Seite ist nur noch der Gesamtstamm ("Im Betrieb").

## Version 2.0 – 14.12.2026

**Großer Umbau nach Saschas Vorgaben:**

- Hauptmenü: zuerst Kunde wählen oder neu anlegen (Suche auch nach TP).
- Kundenblatt: Brandmeldezentralen ansehen / bearbeiten / hinzufügen, eindeutig über den Technischen Platz; Aufbau aus dem Projektreport importierbar.
- Inspektion & Wartung je Quartal (3 Inspektionen + 1 Wartung pro Jahr), vergangene Jahre einsehbar. Inspektion: 1 Melder je Meldegruppe, Wartung: alle Melder.
- Aufträge mit Auftragsnummer und Richtzeit, dazu Reparatur-, Erweiterungs- und sonstige Aufträge; Anzeige verbraucht / Rest / Belastung.
- Prüfliste übernimmt Jahr, Quartal, Auftragsnummer und "Geprüft durch" aus dem Auftrag. Export aller Prüflisten (Excel + PDF) und der Stundenberechnung als Ordner oder ZIP.
- Daten aus Version 1 werden automatisch übernommen.

**Behoben:**

- Führende Nullen im Technischen Platz (z. B. 012345) gingen im Export verloren.

## Version 1.0 – 13.12.2026

**Erste Fassung:**

- Läuft offline im Browser (Edge/Chrome), auch vom USB-Stick.
- Daten in einer Datendatei; Abgleich zwischen PCs per Export/Import.
- Kunden, Anlagen, Aufträge, Zeiterfassung der Kollegen, Planung.
- Melderprüfliste aus dem Projektreport (FMZ 5000) erzeugen; Export exakt in die vorgegebene Excel-Vorlage und als PDF.
- Stundenberechnung als Excel nach Vorlage.
- 12 Mitarbeiter aus der Stundenvorlage vorbelegt.
