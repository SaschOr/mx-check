# MX Check

Wartungsprogramm für Brandmeldeanlagen: Kunden und Zentralen verwalten, Inspektionen und Wartungen pro Quartal, Melderprüflisten ausfüllen und als Excel/PDF exportieren, Stunden pro Auftrag erfassen.

Aktuelle Version: siehe [Releases](https://github.com/SaschOr/mx-check/releases) und [CHANGELOG.md](CHANGELOG.md)

## Starten

1. Unter [Releases](https://github.com/SaschOr/mx-check/releases/latest) das Zip `MX-Check_vX.Y.Z.zip` herunterladen.
2. Entpacken, z. B. nach `D:\Meine Tools\MX Check` oder auf einen USB-Stick. Nicht im Ordner „Downloads“ lassen, dort liegen dann auch die Daten.
3. **MX Check starten.html** in Edge oder Chrome öffnen. Läuft komplett offline.

Bedienung: [Anleitung.txt](Anleitung.txt)

## Anleitung

Im Programm unter **Hilfe**. Ab 1.8.0 liegen an jedem [Release](https://github.com/SaschOr/mx-check/releases) auch die ausführliche Anleitung und ein Spickzettel als PDF. Der Übungsordner mit frei erfundenen Kunden hat dort einen eigenen Eintrag.

## Update

Mit Internet prüft MX Check beim Start, ob es eine neuere Version gibt, und zeigt dann oben einen Hinweis mit Download. Eingespielt wird die Zip-Datei unter **Einstellungen (Zahnrad) → Version & Update → Update einspielen**. Daten, Feedback, `mitarbeiter.js` und die Startdatei bleiben dabei unverändert; das alte Programm wird vorher gesichert.

## Ordner

| Ordner / Datei | Inhalt |
|---|---|
| `MX Check starten.html` | Startdatei |
| `app/` | Programm (`js/`), Aussehen (`style.css`), mitgelieferte Bibliotheken (`lib/`) |
| `mitarbeiter.js` | Vorbelegte Kollegen für neue Datendateien. **Wird nicht hochgeladen**, liegt nur lokal. Vorlage: `mitarbeiter.beispiel.js` |
| `daten/` | Hier legt MX Check die Datendatei ab. **Wird nicht hochgeladen.** |
| `feedback/` | Hier landen die Feedback-Dateien. **Wird nicht hochgeladen.** |
| `Varianten/` | Andere Startdateien: Testversion (eigene Testdaten) und Variante ohne Profil (alte Speicherschlüssel). Zum Benutzen in den Programmordner kopieren und in „MX Check starten.html“ umbenennen. |
| `anleitung/` | Baut die Bilder der Hilfe, die ausführliche Anleitung und den Spickzettel (PDF) aus `app/js/hilfetexte.js`. Nach sichtbaren Änderungen am Programm: `node anleitung/bauen.js bilder` |
| `uebung/` | Baut den Übungsordner mit frei erfundenen Kunden. Zu jedem Quartal macht das `.github/workflows/uebung.yml` von selbst |
| `Changelog.txt` | Alle Änderungen pro Version (wird mit dem Programm ausgeliefert) |
| [`CHANGELOG.md`](CHANGELOG.md) | Dasselbe lesbar für GitHub (wird automatisch erzeugt) |
| [`DESIGN.md`](DESIGN.md) | Designregeln: Farben, Knöpfe, Hinweis-Kästen, Schrift, Bedienung |
| `Geplant.txt` | Die nächsten 2–3 Schritte, die im Programm unter „Einstellungen“ → Version & Update erscheinen |

## Datenschutz

Kundendaten, Namen der Kollegen (`mitarbeiter.js`), Datendateien (`*.json`), Feedback, Sicherungen und ausgefüllte Prüflisten/Reports gehören **nicht** ins Repository. Die Datei `.gitignore` sorgt dafür, dass sie nicht versehentlich hochgeladen werden.

## Versionen

Sobald eine neue Versionsnummer (`VERSION` in `app/js/app.js`) hochgeladen wird, legt GitHub automatisch ein Release an (`.github/workflows/release.yml`): Tag `vX.Y.Z`, das leere Zip und der passende Changelog-Abschnitt als Beschreibung. Die Online-Update-Prüfung im Programm fragt genau dieses neueste Release ab.

Neue Versionen erscheinen zuerst als **Vorabversion** (Pre-release), ab 1.4.0 durchnummeriert (z. B. `1.4.0-vorab.1`). Die Update-Prüfung sieht Vorabversionen nur mit dem Update-Kanal „Vorabversionen“ (Einstellungen → Version & Update); bei „Stabil“ wird noch niemandem ein Update angezeigt. Freigegeben wird dann die Version ohne Zusatz (z. B. `1.4.0`). Freigegeben wird eine Version, indem ihre Nummer in `.github/freigeben.txt` eingetragen wird; beim nächsten Lauf wird daraus ein normales Release. Steht die Nummer schon beim ersten Hochladen der Version dort, wird sie direkt freigegeben.
