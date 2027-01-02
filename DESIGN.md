# MX Check – Designregeln

Gilt ab 1.6.0 für alle Seiten und Fenster.

## Farben: je Farbe genau eine Bedeutung

| Farbe | Bedeutung | Nie für |
|---|---|---|
| Rot gefüllt `#e30613` | Marke, eine Hauptaktion je Bereich, aktiver Reiter | Status, Warnung |
| Rot umrandet | nur Löschen | normale Aktionen |
| Hellrot mit rotem Balken | Dringend: Fehler, Daten in Gefahr | Hinweise ohne Gefahr |
| Hellgelb mit orangem Balken | Info | Dinge, die man tun muss |
| Kräftiges Gelb mit orangem Balken | Bitte prüfen | Fehler |
| Grün | erledigt, in Ordnung | andere Knöpfe als „Prüfung abschließen …“ |
| Blau | Links, Eingabefokus, Inspektion, „geplant“ | Hinweis-Kästen |
| Dunkelgrau | Kopfzeile, Tabellenkopf, gewählter Umschalter | Aktionen |
| Grautöne | Nebensache, gesperrt, nur lesen | |

Streifen links auf der Kundenkarte (Stand im laufenden Quartal, gibt es dort keine Prüfung, zählt eine ältere offene; immer auch als Wort): grau nichts angelegt, blau angelegt, gelb begonnen, grün abgeschlossen.

Vorschlag in der Prüfliste (1.11.0): Wer dran ist, hat ein blau umrandetes Kästchen und die blaue Marke „dran“ neben der Meldernummer, nie nur die Farbe. Umschalter „Vorschlag“ / „Alle“ mit Anzahl, zuerst steht „Vorschlag“. Gedruckt wird die Umrandung ohne die Marke. Erinnerungen, die im Jahr nur einmal erledigt werden müssen (Akkumessung, AMX-Filter), stehen zusammen in einer gelben Zeile mit Knöpfen über den Tabs, bei 3 + 1 nur bei der Wartung, und verschwinden, sobald sie eingetragen sind.

Ausnahmen: roter Tabellenkopf der Prüfliste (wie die Excel-Vorlage), roter Streifen „Wartung“ und violetter Streifen „Quartalswartung“ auf der Quartalskarte (Inspektion blau, Violett sonst nirgends), blaues Band, blaue Marke „ÜBUNG“ und blaue Aufgabenleiste im Übungsordner (nirgends sonst, damit man ihn nicht verwechselt).

## Knöpfe

1. **Hauptaktion** `btn primaer`: rot gefüllt, höchstens eine Art je Bereich.
2. **Normal** `btn`: weiß mit grauem Rand. Gleichrangige Knöpfe sehen gleich aus.
3. **Dezent** `btn dezent`: ohne Rand, leicht unterstrichen (Abbrechen, Leeren, Zurücksetzen, Feedback im Fenster).
4. **Umschalter** `btn`, der gewählte zusätzlich `aktivbtn`.
5. **Löschen** `btn loeschen`: rot umrandet, unten und abgesetzt.
6. **Abschließen** `btn abschluss`: grün umrandet mit Haken, nur für „Prüfung abschließen …“.
7. **Hervorgehoben** `btn anlegen`: kräftigerer Rahmen und leicht getönte Fläche. Für alle Knöpfe mit „+“, die etwas Neues anlegen (direkt unter der Überschrift des Bereichs statt unter der Liste), und für Knöpfe, bei denen noch etwas zu tun ist, zum Beispiel „Prüfliste bearbeiten“ mit offenen Meldern. Rot (`primaer`) nur dort, wo das Anlegen selbst die Hauptaktion ist.
8. **Kurz erklärt** `frage('thema')`: kleines rundes „?“ neben einem Knopf, dessen Folgen nicht offensichtlich sind. Sparsam, höchstens eins je Bereich.

`klein` und `gross` ändern nur die Größe. In Fenstern steht die Hauptaktion links, „Abbrechen“ rechts daneben.

Mehrere Umschalter und Blätter-Knöpfe über einer Tabelle stehen in Gruppen mit leicht getönter Fläche (`.stdsteuer` im Stundenblatt).

## Tabs (ab 1.10.0)

Kundenblatt, Prüfung und Zentrale sind in Tabs aufgeteilt, ebenso die Einstellungen. Alle anderen Seiten bleiben, wie sie sind. Die Prüfliste bekommt keine Tabs, dort wird durchgescrollt.

- Tabs sehen überall gleich aus, wie Karteireiter (`.tabs` und `.tab`): Der offene ist weiß mit rotem Strich oben, die anderen sind leicht grau mit feinem Rand. Keine eigenen Tab-Klassen.
- Höchstens sieben Tabs, feste Reihenfolge, kurze Namen. Ein Tab ist höchstens etwa anderthalb Bildschirme lang.
- Zahlen am Tab zeigen den Stand („49/95“), rot steht dort nur Überfälliges.
- Rechts in der Leiste steht genau ein roter Knopf: „Stundenblatt“. Er wird täglich gebraucht und zählt nicht als Hauptaktion eines Bereichs. In einer abgeschlossenen Prüfung ist er nicht rot, in der Prüfliste ist er ein normaler Knopf.
- Die Leiste bleibt beim Scrollen stehen. Der offene Tab steht in der Adresse, Links öffnen den passenden Tab.
- Hinweise über den Tabs sind genau eine Zeile hoch (`hinweisbox einzeilig`), lange Texte klappen auf. Kästen mit mehreren Zeilen nur, wenn etwas zu entscheiden ist.
- Löschanlagen sind als Einzige kräftig gelb (`hinweisbox pruefen einzeilig labox`), eine Zeile für alle Zentralen, auf jeder Seite über den übrigen Hinweisen. Marken in Tabellen („LB 1“) haben dieselbe Farbe. Wiederholt sich eine Marke in den Zeilen darunter, steht sie dort blass ohne Rahmen (`.lbm.blass`).
- Tabs, die nur manche Kunden brauchen (AMX), erscheinen nur dort.
- Gedruckt wird nur der offene Tab, mit Kunde und Name des Tabs als Überschrift.

## Aufklappen (ab 1.10.1)

- Überall derselbe dünne Winkel: `WINKEL` (Klasse `winkel`), bei `details > summary` kommt er von selbst. Zu zeigt er nach rechts, offen nach unten. Keine Dreiecke und keine Zeichen wie ▾.
- Knöpfe, die etwas aufklappen, tragen `aria-expanded`, danach dreht sich der Winkel.
- Einzeilige Hinweise mit „mehr“ und „weniger“ haben keinen Winkel, das Wort reicht.
- Bemerkungen in der Prüfliste (`bemFeld`): Die Zeile bleibt flach, langer Text endet mit „…“ und steht ganz im Titel. Beim Schreiben liegt das Feld über der Tabelle, keine Zeile verrutscht. Im Ausdruck steht der ganze Text.

## Namensauswahl (ab 1.11.1)

Jede Auswahl, in der man einen Mitarbeiter aussucht, endet mit „Neuen Mitarbeiter anlegen …“ (`MA_NEU_OPT`). Das Fenster `maNeuDialog` liegt über der Seite oder einem offenen Fenster, danach ist der Neue dort eingetragen. Ähnliche Namen fragt es nach. Ein vergebenes Kürzel ist nur ein Hinweis unter den Feldern, „Anlegen“ bleibt möglich.

## Hilfe-Fenster (ab 1.10.1)

- „Hilfe“ öffnet die Startseite, kleine „?“ und „Mehr dazu“ führen direkt zum Thema. Links ist immer nur eine der acht Gruppen offen.
- Ein roter Knopf je Seite: auf der Startseite der Übungsordner. Die blaue Marke „ÜBUNG“ gibt es nur für den Übungsordner.
- „Passend zu dieser Seite“ steht als Kasten mit blauem Balken oben. Hat das Thema mehrere Abschnitte (`teile`), führen Links direkt dorthin, sonst steht dort der kurze Satz.
- Übungsaufgaben sind nummerierte Schritte, je Schritt ein Klick oder eine Eingabe. Das Ziel „Geschafft, wenn“ steht abgesetzt darunter.
- Ein neues Thema gehört in eine der acht Gruppen aus `MXCHECK_HILFEGRUPPEN` (`app/js/hilfetexte.js`).

## Hinweis-Kästen

Alle mit Balken links, fetter Überschrift und Text: `hinweisbox` (Info), `hinweisbox pruefen`, `hinweisbox dringend`, `hinweisbox ok` (erledigt, selten). Keine eigenen Kastenklassen.

Meldungen unten: Rote bleiben stehen, bis man sie bestätigt. Gelbe bleiben etwa 10 Sekunden. Alle, die von selbst verschwinden, warten, solange die Maus darauf liegt.

## Schrift, Ecken, Abstände

- Größen nur 12, 13, 14, 16 und 22 px. Drei Textfarben: `--text`, `--text2`, `--text3`.
- Ecken: 6 px Knöpfe und Felder, 8 px Karten und Kästen, 12 px Fenster, rund für Status-Marken.
- Abstände in 4-px-Schritten.

## Lesbarkeit und Tastatur

- Text hat mindestens den Kontrast 4,5 zu 1, hell und dunkel.
- Status nie nur über die Farbe, immer mit Text und schlichtem Linien-Symbol.
- Anklickbare Zeilen enthalten zusätzlich einen echten Link.
- Fenster öffnen mit Fokus auf dem ersten Eingabefeld, sonst auf der Hauptaktion, beim Löschen auf „Abbrechen“. Esc schließt.
- Nach einem Seitenwechsel steht der Fokus im Inhalt.
- Ab 933 px Fensterbreite ragt nichts aus der Seite.

`tests/design_test.js` und `tests/tabs_test.js` prüfen diese Punkte.

## Technik

- Farben mit fester Bedeutung sind CSS-Variablen in `app/style.css`, mit je einem Wert für hell und dunkel.
- Der Block ab `DUNKEL-START` wird von Hand gepflegt. `.github/scripts/darkgen.py` liefert nur einen ersten Vorschlag für neue Teile, nie den ganzen Block ersetzen.
- Dunkles Design: Seite `#121316`, Karten heller, darüberliegende Fenster und Listen `#23262d` mit Rand `#4a4f58`.
- Gedruckt wird immer im hellen Design.
- Alle Ausdrucke, Excel- und PDF-Dateien passen auf A4, hoch oder quer. Mehrere Seiten sind erlaubt. Rechts wird nichts abgeschnitten, die Schrift bleibt lesbar, der Tabellenkopf steht auf jeder Seite.
