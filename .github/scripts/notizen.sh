#!/bin/bash
# Release-Beschreibung für Version $1: Changelog-Abschnitt + Hinweise zu Installation und Update.
set -e
V="$1"
python3 .github/scripts/changelog.py abschnitt "$V"
echo
echo "---"
echo "**Installation:** \`MX-Check_v$V.zip\` herunterladen, entpacken (z. B. nach \`D:\Meine Tools\MX Check\`, nicht im Ordner Downloads lassen) und \`MX Check starten.html\` in Edge oder Chrome öffnen. Das Zip enthält keine Kunden- oder Feedbackdaten."
echo
echo "**Update:** In MX Check unter *Einstellungen (Zahnrad) → Version & Update → Update einspielen* das Zip wählen."
