# MX Check – Hinweise für Claude

MX Check ist ein Wartungsprogramm für Brandmeldeanlagen. Es läuft offline im Browser (Edge oder Chrome), direkt aus dem Ordner oder vom USB-Stick, ohne Server und ohne Installation. Oberfläche, Kommentare, Changelog und Commits sind auf Deutsch, das Programm duzt.

## Feste Regeln

- **Bauen und veröffentlichen nur auf ausdrückliches „Go“.** Das gilt für jede Version, auch für jede neue Vorabnummer. „Ja“ oder „passt“ zu einer Idee ist noch kein Go. Offiziell wird eine Version nur auf „freigeben“.
- **Alte Daten müssen immer funktionieren.** Datendateien, Exporte und Sicherungen aus jeder früheren Version lassen sich weiter öffnen. Ältere Versionen sollen neue Daten möglichst ohne Verlust öffnen können.
- **Dieses Repo ist öffentlich.** Keine echten Kunden, Kollegen, Reports, Exporte, internen Pfade oder Firmendetails, auch nicht in Tests, Bildern, Commits und Pull Requests. Beispiele sind frei erfunden.
- **Aussehen nach [DESIGN.md](DESIGN.md).** Vor jeder Änderung an der Oberfläche lesen. Größere sichtbare Änderungen vor dem Bau als Bild zeigen, hell und dunkel.

## Aufbau

Reines JavaScript ohne Framework und ohne Build-Schritt. `MX Check starten.html` lädt `app/start.js`, und das lädt alle Teile in fester Reihenfolge.

| Datei in `app/js/` | Inhalt |
|---|---|
| `app.js` | Grundlagen, `VERSION`, Laden, Speichern, Sichern, Programmordner |
| `daten.js` | Datenmodell, Umstellung alter Daten (`normalisieren`), Abgleich zweier Stände |
| `gemeinsam.js` | mehrere PCs auf derselben Datendatei |
| `ansichten.js` | Seiten: Hauptmenü, Kunde, Zentrale, Prüfung, Prüfliste, Auftrag, Stundenblatt |
| `quartal.js`, `planung.js`, `akkus.js`, `fristen.js`, `amx.js`, `loeschanlagen.js`, `suche.js` | je ein Fachbereich |
| `einstellungen.js`, `werkzeuge.js` | Einstellungen; Update, Feedback, Report einlesen, Fenster |
| `reportparser.js`, `exporte.js` | Reports der FMZ 5000 und 6000 lesen; Excel und PDF schreiben |
| `hilfe.js`, `hilfetexte.js`, `uebung.js` | Hilfe, ihre Texte, Übungsordner |
| `aktionen.js` | Knöpfe (`data-a="name"` ruft `AKT.name` auf), Ereignisse, Start |

- Die Teile des Hauptprogramms teilen sich einen Gültigkeitsbereich. Eine neue Datei gehört in die Liste in `app/start.js`, vor `aktionen.js`.
- Alles muss per `file://` laufen: keine ES-Module, nichts aus dem Internet nachladen. Bibliotheken liegen in `app/lib/`.
- Neue Felder in den Daten: fehlende Werte in `normalisieren()` abfangen. Das läuft bei jedem Laden und jedem Import, also darf ein zweiter Durchlauf nichts verändern. Auch den Abgleich in `daten.js` prüfen.
- Die Zeile `const VERSION = '…'` bleibt in `app.js`, Update und Release lesen sie dort.
- Browser-Schlüssel, die mit `mxflow` beginnen, nicht umbenennen, sonst fehlen gemerkte Ordner und Daten.

**Nicht von Hand ändern:** `CHANGELOG.md`, `app/js/changelog.js` und `app/js/hilfebilder.js` werden erzeugt. Der Dunkel-Block in `app/style.css` (ab `DUNKEL-START`) wird dagegen von Hand gepflegt.

## Tests

```
cd tests && npm ci
MXCHECK_BROWSER=chrome npm test              # alle
MXCHECK_BROWSER=chrome node start.js stand   # nur einzelne, Namen stehen in start.js
```

- Ohne `MXCHECK_BROWSER` läuft das Chromium von Playwright. Während der Arbeit nur die betroffenen Tests starten, am Ende einmal alle.
- Neue Funktion und jeder behobene Fehler: Test ergänzen. Was welcher Test prüft, steht in [tests/README.md](tests/README.md).
- Testdaten entstehen bei jedem Lauf neu. Ein neuer Report-Sonderfall kommt in `tests/daten/zentralen.js`.
- GitHub testet jeden Push in Chrome und auf Windows mit Edge.

## Neue Version

Nummern: `X.Y.Z`. Z sind Fehlerbehebungen, Y neue Funktionen, X ein großer Umbau. Zuerst kommen Vorabversionen wie `1.12.0-vorab.1`.

**Vorabversion, nach dem Go:**

1. Auf einem Branch arbeiten, `VERSION` in `app/js/app.js` setzen.
2. `Changelog.txt` ergänzen, in einfacher Sprache für Anwender. Der Abschnitt trägt die Nummer ohne `-vorab.N`. Bei Bedarf auch `Geplant.txt`.
3. Changelog-Dateien erzeugen:
   ```
   python3 .github/scripts/changelog.py md > CHANGELOG.md
   python3 .github/scripts/changelog.py js > app/js/changelog.js
   ```
4. Hilfe in `app/js/hilfetexte.js` und Übungsdaten in `uebung/beispieldaten.js` anpassen. Nach sichtbaren Änderungen `node anleitung/bauen.js bilder`.
5. Alle Tests, dann Pull Request. Nach dem Zusammenführen in `main` testet GitHub noch einmal und legt die Vorabversion samt Zip, PDFs und Übungsordner an. Ist ein Test rot, entsteht keine Version.
6. Eine Testliste mit genauen Klickwegen mitgeben. `node tests/testliste.js <Datei>` findet Knopfnamen, die es nicht gibt.

**Freigabe, nach „freigeben“:** `VERSION` ohne `-vorab.N` setzen und dieselbe Nummer in `.github/freigeben.txt` eintragen, beides im selben Pull Request. Erst dann zeigt das Programm allen das Update an.

Jeder Push auf `main` mit neuer `VERSION` veröffentlicht sofort. Deshalb nie direkt auf `main` arbeiten.
