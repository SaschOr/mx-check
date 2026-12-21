#!/usr/bin/env python3
"""Changelog.txt (fürs Programm) -> Markdown.

  changelog.py md                 -> ganzes CHANGELOG.md auf stdout
  changelog.py abschnitt 2.5.0    -> nur den Abschnitt dieser Version (für Release-Text)
  changelog.py name 1.5.0         -> Name der Version ("Prüfstand"), leer wenn keiner (für Release-Titel)
  changelog.py js [Changelog.txt] [Geplant.txt]
                                  -> app/js/changelog.js (Versionsverlauf + "Geplant" im Programm)
"""
import json
import re
import sys
from pathlib import Path

QUELLE = Path(__file__).resolve().parents[2] / "Changelog.txt"
KOPF = re.compile(r"^Version\s+(\d+\.\d+(?:\.\d+)?)\b(.*)$")


def abschnitte(text):
    zeilen = text.replace("\r\n", "\n").split("\n")
    teile, aktuell = [], None
    i = 0
    while i < len(zeilen):
        z = zeilen[i]
        m = KOPF.match(z)
        if m and i + 1 < len(zeilen) and set(zeilen[i + 1].strip()) == {"-"}:
            aktuell = {"version": m.group(1), "titel": z.strip(), "zeilen": []}
            teile.append(aktuell)
            i += 2
            continue
        if aktuell is not None:
            aktuell["zeilen"].append(z)
        i += 1
    return teile


def koerper(zeilen):
    aus, punkt, absatz = [], None, None

    def flush():
        nonlocal punkt, absatz
        if punkt is not None:
            aus.append("- " + punkt)
            punkt = None
        if absatz is not None:
            aus.extend([absatz, ""])
            absatz = None

    for z in zeilen:
        t = z.strip()
        if not t:
            flush()
        elif z.startswith("- "):
            if absatz is not None:
                flush()
            if punkt is not None:
                aus.append("- " + punkt)
            punkt = z[2:].strip()
        elif z.startswith("  ") and punkt is not None:
            punkt += " " + t
        elif t.endswith(":") and len(t) < 40:
            flush()
            if aus and aus[-1] != "":
                aus.append("")
            aus.extend(["**" + t + "**", ""])
        else:
            if punkt is not None:
                flush()
            absatz = t if absatz is None else absatz + " " + t
    flush()
    while aus and aus[-1] == "":
        aus.pop()
    return "\n".join(aus)


def bloecke(zeilen):
    """Wie koerper(), aber als Liste [{"t": "h"|"li"|"p", "x": text}] fürs Programm."""
    out = []
    for z in koerper(zeilen).split("\n"):
        if not z:
            continue
        if z.startswith("**") and z.endswith("**"):
            out.append({"t": "h", "x": z[2:-2]})
        elif z.startswith("- "):
            out.append({"t": "li", "x": z[2:]})
        else:
            out.append({"t": "p", "x": z})
    return out


def js(changelog, geplant):
    teile = abschnitte(changelog.read_text(encoding="utf-8-sig"))
    daten = [{"version": t["version"], "titel": t["titel"], "bloecke": bloecke(t["zeilen"])} for t in teile]
    plan = []
    if geplant and geplant.exists():
        for z in geplant.read_text(encoding="utf-8-sig").splitlines():
            if z.startswith("- "):
                plan.append(z[2:].strip())
    return ("// Automatisch erzeugt aus Changelog.txt und Geplant.txt - nicht von Hand bearbeiten.\n"
            "window.MXCHECK_CHANGELOG = [\n" + ",\n".join(json.dumps(d, ensure_ascii=False) for d in daten) + "\n];\n"
            "window.MXCHECK_GEPLANT = " + json.dumps(plan, ensure_ascii=False) + ";\n")


def main():
    if len(sys.argv) >= 2 and sys.argv[1] == "js":
        cl = Path(sys.argv[2]) if len(sys.argv) >= 3 else QUELLE
        gp = Path(sys.argv[3]) if len(sys.argv) >= 4 else QUELLE.parent / "Geplant.txt"
        sys.stdout.write(js(cl, gp))
        return
    teile = abschnitte(QUELLE.read_text(encoding="utf-8-sig"))
    if len(sys.argv) >= 3 and sys.argv[1] == "name":
        # ab 1.5.0: Y-Versionen haben einen Namen, Kopf "Version 1.5.0 – Prüfstand – 21.12.2026"
        gesucht = re.sub(r"-vorab\.\d+$", "", sys.argv[2])
        for t in teile:
            if t["version"] == gesucht:
                teil = t["titel"].split(" – ")
                print(teil[1].strip() if len(teil) >= 3 else "")
                return
        print("")
        return
    if len(sys.argv) >= 3 and sys.argv[1] == "abschnitt":
        gesucht = re.sub(r"-vorab\.\d+$", "", sys.argv[2])  # Vorabversion 1.4.0-vorab.1 -> Abschnitt 1.4.0
        for t in teile:
            if t["version"] == gesucht:
                print(koerper(t["zeilen"]))
                return
        sys.exit("Version %s nicht in Changelog.txt gefunden" % sys.argv[2])
    out = ["# MX Check – Changelog", "",
           "_Wird aus `Changelog.txt` erzeugt (die Datei, die mit dem Programm ausgeliefert wird)._", ""]
    for t in teile:
        out += ["## " + t["titel"], "", koerper(t["zeilen"]), ""]
    sys.stdout.write("\n".join(out))


if __name__ == "__main__":
    main()
