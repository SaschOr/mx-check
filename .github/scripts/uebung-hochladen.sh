#!/usr/bin/env bash
# Tauscht den Übungsordner an seinem festen Download aus (Tag "uebung", bei Vorabversionen "uebung-vorab").
# Aufruf: uebung-hochladen.sh <Tag> <Version> <Zip>      braucht GH_TOKEN und GITHUB_REPOSITORY
# Erst wenn die neue Datei ganz oben ist, bekommt sie den richtigen Namen. Scheitert etwas, bleibt der bisherige Download stehen.
# Ein Versions-Release (v…) fasst das Skript nie an.
set -euo pipefail
TAG="$1"; V="$2"; ZIP="$3"; R="repos/$GITHUB_REPOSITORY"
NAME=MX-Check_Uebungsordner; TITEL="MX Check – Übungsordner"
case "$TAG" in uebung) ;; uebung-vorab) TITEL="$TITEL (Vorabversion)" ;; *) echo "Nur uebung und uebung-vorab, nicht: $TAG"; exit 1 ;; esac
[ -s "$ZIP" ] && unzip -tq "$ZIP" >/dev/null || { echo "Zip fehlt oder ist beschädigt: $ZIP"; exit 1; }

export TZ=Europe/Berlin; QUARTAL="$(( ($(date +%-m) - 1) / 3 + 1 )). Quartal $(date +%Y)"
TEXT="$(mktemp)"
printf 'MX Check %s mit frei erfundenen Kunden zum Üben, dazu kleine Aufgaben. Stand: %s.\n\n1. Zip-Datei herunterladen und entpacken.\n2. „MX Check starten.html“ mit Chrome oder Edge öffnen.\n3. Genau diesen Ordner als Programmordner wählen.\n\nDas normale MX Check bleibt davon unberührt.\n' "$V" "$QUARTAL" > "$TEXT"

# Immer als Vorabversion markiert, damit er nie als "neueste Version" gilt
if ! gh release view "$TAG" >/dev/null 2>&1; then
  cp "$ZIP" "/tmp/$NAME.zip"
  gh release create "$TAG" "/tmp/$NAME.zip" --target "$(git rev-parse HEAD)" --title "$TITEL" --notes-file "$TEXT" --prerelease --latest=false
  exit 0
fi

RID=$(gh api "$R/releases/tags/$TAG" --jq .id)
nummer() { gh api "$R/releases/$RID/assets?per_page=100" --jq ".[] | select(.name == \"$1\") | .id"; }
nenne() { gh api -X PATCH "$R/releases/assets/$1" -f name="$2" --silent; }
weg() { gh api -X DELETE "$R/releases/assets/$1" --silent; }

# Reste eines abgebrochenen Laufs
ALT=$(nummer "${NAME}_alt.zip"); IST=$(nummer "$NAME.zip")
if [ -n "$ALT" ]; then if [ -n "$IST" ]; then weg "$ALT"; else nenne "$ALT" "$NAME.zip"; IST=$ALT; fi; fi
REST=$(nummer "${NAME}_neu.zip"); if [ -n "$REST" ]; then weg "$REST"; fi

cp "$ZIP" "/tmp/${NAME}_neu.zip"; gh release upload "$TAG" "/tmp/${NAME}_neu.zip"
NEU=$(nummer "${NAME}_neu.zip"); SOLL=$(stat -c %s "$ZIP")
[ -n "$NEU" ] && [ "$(gh api "$R/releases/assets/$NEU" --jq .size)" = "$SOLL" ] || { echo "Upload unvollständig, der bisherige Download bleibt"; exit 1; }
if [ -n "$IST" ]; then nenne "$IST" "${NAME}_alt.zip"; fi
if ! nenne "$NEU" "$NAME.zip"; then
  if [ -n "$IST" ]; then nenne "$IST" "$NAME.zip"; fi
  echo "Umbenennen fehlgeschlagen, der bisherige Download bleibt"; exit 1
fi
if [ -n "$IST" ]; then weg "$IST"; fi
gh release edit "$TAG" --title "$TITEL" --notes-file "$TEXT" --prerelease --latest=false
echo "$TAG: Übungsordner von $V, $QUARTAL"
