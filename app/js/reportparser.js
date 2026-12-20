/* MX Check – Parser für Minimax-Projektdokumentation (FMZ 5000) */
(function (root) {
  // pdf.js-Textelemente einer Seite -> Zeilen (Strings, Spalten durch 2+ Leerzeichen getrennt)
  function itemsToLines(items) {
    const rows = [];
    items.forEach(function (it) {
      if (!it.str || !it.str.trim()) return;
      const x = it.transform[4], y = it.transform[5];
      let row = rows.find(function (r) { return Math.abs(r.y - y) < 2.5; });
      if (!row) { row = { y: y, items: [] }; rows.push(row); }
      row.items.push({ x: x, w: it.width || 0, s: it.str });
    });
    rows.sort(function (a, b) { return b.y - a.y; });
    return rows.map(function (r) {
      r.items.sort(function (a, b) { return a.x - b.x; });
      let out = '', lastEnd = null;
      r.items.forEach(function (i) {
        if (lastEnd !== null) out += (i.x - lastEnd > 3 ? '  ' : (i.x - lastEnd > 0.8 ? ' ' : ''));
        out += i.s; lastEnd = i.x + i.w;
      });
      return { y: r.y, x0: r.items[0].x, items: r.items, text: out.replace(/\s+$/, '') };
    });
  }

  function kurzTyp(t) {
    t = (t || '').replace(/"[^"]*"/g, '').replace(/\s+/g, ' ').trim();
    const toks = t.split(' ');
    const i = toks.findIndex(function (w) { return /^[A-Z]{2,}[A-Za-z]*[\-\/]?\d/.test(w); });
    if (i < 0) return t;
    let r = toks[i];
    if (toks[i + 1] && /^(IR|UV|IR3|UV\/IR)$/.test(toks[i + 1])) r += ' ' + toks[i + 1];
    return r;
  }

  // pages: Array von Arrays mit Zeilenobjekten (siehe itemsToLines)
  function parseReport(pages) {
    const res = { projekt: {}, loopMelder: [], grenzwertLinien: [], steuerLinien: [], relais: [], aktoren: [], gruppenTexte: {}, warnungen: [] };
    const all = [];
    pages.forEach(function (lines, pi) { lines.forEach(function (l) { all.push({ p: pi + 1, t: l.text.trim(), raw: l.text, x0: l.x0, items: l.items || [] }); }); });

    // Projektdaten (Seite mit "Projektdaten")
    for (let i = 0; i < all.length; i++) {
      if (all[i].t === 'Projektdaten') {
        const nxt = all.slice(i + 1, i + 8).filter(function (l) { return l.p === all[i].p && !/^Projektdokumentation/.test(l.t); }).map(function (l) { return l.t; });
        res.projekt = { kunde: nxt[0] || '', anlage: nxt[1] || '', strasse: nxt[2] || '', ort: nxt[3] || '', ersteller: nxt[4] || '' };
        break;
      }
    }
    all.forEach(function (l) {
      let m = l.t.match(/^Zentralennummer\s+(\d+)/); if (m) res.projekt.zentralennummer = m[1];
      m = l.t.match(/^Projekttyp\s+(.*)/); if (m) res.projekt.projekttyp = m[1];
    });

    let section = '', gruppe = null, modul = null, last = null, textX = null;
    const nichtErkannt = []; let gaGefunden = false;
    // Seitenkopf: „Projektdokumentation <Datum> n / m“ und darunter der Projektname – beides nie an einen Melder anhängen
    const kopfIdx = all.findIndex(function (l) { return /^Projektdokumentation\s+\d/.test(l.t); });
    const kopfName = kopfIdx >= 0 && all[kopfIdx + 1] && all[kopfIdx + 1].p === all[kopfIdx].p ? all[kopfIdx + 1].t : null;
    for (let i = 0; i < all.length; i++) {
      const t = all[i].t;
      if (/^Projektdokumentation\s+\d/.test(t)) continue;
      if (kopfName && t === kopfName && i > 0 && /^Projektdokumentation\s+\d/.test(all[i - 1].t)) continue;
      // Abschnittswechsel
      if (/^Konfiguration von Loopteilnehmern \(Gruppenaufbau\)/.test(t)) { section = 'gruppenaufbau'; gaGefunden = true; continue; }
      if (/^Konfiguration von Loopteilnehmern \(Gruppenmeldungen\)/.test(t)) { section = 'gruppenmeldungen'; continue; }
      if (/^Grenzwertgruppen \(Meldungen\)/.test(t)) { section = 'gruppenmeldungen'; continue; }
      if (/^Konfiguration von Loopteilnehmern|^Grenzwertgruppen|^Eingänge auf dem Loop|^Aktoren \((?!Loopübersicht)|^Relais \(|^Primärsteuerausgang \((?!Allgemeine)|^SIO-Modul|^Spannungsver|^MxNet|^Impulsventil|^Notes|^Loop-Modul|^ÜE-Modul|^Module$/.test(t)) { section = 'skip'; continue; }
      if (/^Aktoren \(Loopübersicht\)/.test(t)) { section = 'aktoren'; continue; }
      if (/^Grenzwert-Modul$/.test(t)) { section = 'grenzwert'; continue; }
      if (/^Relais-Modul$/.test(t)) { section = 'relaismodul'; continue; }
      if (/^Steuer-Modul$/.test(t)) { section = 'steuermodul'; continue; }
      if (/^Primärsteuerausgang \(Allgemeine/.test(t)) { section = 'primaer'; continue; }

      if (section === 'gruppenaufbau') {
        let m = t.match(/^Gruppennummer\s+(\d+)/);
        if (m) { gruppe = m[1]; last = null; continue; }
        if (/^ModulNr/.test(t)) { const h = all[i].items.find(function (it) { return /Meldertext/.test(it.s); }); if (h) textX = h.x; continue; }
        // Artikelnummer 6-stellig (907541), mit Bindestrich (58000-600, 905847-906) oder Buchstabencode (DBMH-XP9); Ausgang „Abgesetzte LED“
        // klebt im PDF manchmal direkt an Artikelnummer und Meldertext (…907541Abgesetzte LEDRauchmelder …).
        m = t.match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.+?)\s+(\d{6}(?:-\d{3})?|\d{5}-\d{3})(?:\s*(Kein|Abgesetzte LED)|\s+(\S+))(?:\s*(.*?))?(?:\s+(\d+)\s+(\d+))?$/) ||
          // Buchstabencode nur direkt vor dem Ausgang, sonst würde z. B. „DMX95-I“ aus dem Teilnehmertext greifen
          t.match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.+?)\s+([A-Z]{2,}[A-Z0-9]*-[A-Z0-9]+)\s+(Kein|Abgesetzte LED)()(?:\s*(.*?))?(?:\s+(\d+)\s+(\d+))?$/);
        if (m && gruppe) {
          // die zwei Zahlenspalten am Zeilenende gehören nicht zum Meldertext (früher landete z. B. „4  3“ als Ort in der Liste)
          let txt = (m[10] || '').trim(); if (m[11] == null) txt = txt.replace(/(^|\s+)\d+\s+\d+$/, '').trim();
          last = { gruppe: gruppe, modul: m[1], loop: m[2], adresse: m[3], melder: m[4], protokoll: m[5], teilnehmer: m[6], artikel: m[7], ausgang: m[8] || m[9], text: txt };
          res.loopMelder.push(last); continue;
        }
        // Zeile sieht wie ein Loopteilnehmer aus (Modul Loop Adresse Melder …), passt aber nicht ins Muster → merken
        if (/^\d+\s+\d+\s+\d+\s+\d+\s+[A-Za-z]/.test(t)) { nichtErkannt.push({ seite: all[i].p, gruppe: gruppe, text: t }); last = null; continue; }
        if (last && t.length < 60 && !/^\d+\s+\d+/.test(t)) {
          all[i].items.forEach(function (it) {
            if (textX != null && it.x >= textX - 5) last.text = (last.text + ' ' + it.s.trim()).trim();
            else last.teilnehmer = (last.teilnehmer + ' ' + it.s.trim()).trim();
          });
          continue;
        }
      }
      if (section === 'gruppenmeldungen') {
        const m = t.match(/^(\d+)\s{2,}(.+?)\s{2,}(\d+)\s{2,}/);
        if (m) res.gruppenTexte[m[1]] = m[2].trim();
      }
      if (section === 'grenzwert') {
        let m = t.match(/^Schiene\s+(\d+)\s+ModulNr\s+(\d+)/);
        if (m) { modul = m[2]; continue; }
        m = t.match(/^(\d+)\s+(\d+)\s+(\+ Anfang \S+ \/ - Anfang \S+)(?:\s+(.*))?$/);
        if (m && modul) res.grenzwertLinien.push({ modul: modul, linie: m[1], gruppe: m[2], text: (m[4] || '').trim() });
      }
      if (section === 'relaismodul') {
        let m = t.match(/^Schiene\s+(\d+)\s+ModulNr\s+(\d+)/);
        if (m) { modul = m[2]; continue; }
        m = t.match(/^(\d+)\s+(?:(\d+)\s+)?(Ja|Nein)\s+X\d+:1 Öffner X\d+:2 Umschalter X\d+:3 Schließer(?:\s+(.*))?$/);
        if (m && modul) res.relais.push({ modul: modul, relais: m[1], gruppe: m[2] || '', text: (m[4] || '').trim() });
      }
      if (section === 'steuermodul') {
        let m = t.match(/^Schiene\s+(\d+)\s+ModulNr\s+(\d+)/);
        if (m) { modul = m[2]; continue; }
        m = t.match(/^(\d+)\s+(\d+)\s+(Ja|Nein)\s+(\+ Anfang \S+ \/ - Anfang \S+)(?:\s+(.*))?$/);
        if (m && modul) res.steuerLinien.push({ modul: modul, linie: m[1], gruppe: m[2], text: (m[5] || '').trim() });
      }
      if (section === 'aktoren') {
        const m = t.match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(.+?)\s+(\d{6}(?:-\d{3})?|\d{5}-\d{3})(?:\s+(.*))?$/);
        if (m) res.aktoren.push({ modul: m[1], loop: m[2], position: m[3], adresse: m[4], ausgang: m[5], gruppe: m[6], teilnehmer: m[7], artikel: m[8], text: (m[9] || '').trim() });
      }
    }
    // Typ-Kurzform
    res.loopMelder.forEach(function (x) { x.typ = kurzTyp(x.teilnehmer); });
    res.aktoren.forEach(function (x) { x.typ = kurzTyp(x.teilnehmer); });
    res.nichtErkannt = nichtErkannt;
    if (nichtErkannt.length) res.warnungen.push(nichtErkannt.length + ' Zeile(n) im Gruppenaufbau wurden nicht erkannt und fehlen in der Prüfliste (z. B. Seite ' + nichtErkannt[0].seite + ': „' + nichtErkannt[0].text.replace(/\s+/g, ' ').slice(0, 90) + '“).');
    if (!res.loopMelder.length && gaGefunden) res.warnungen.push('Der Abschnitt „Gruppenaufbau“ ist im Report vorhanden, es konnten aber keine Loop-Melder gelesen werden (älteres Report-Layout?).');
    return res;
  }

  // Ergebnis -> Prüflistenzeilen
  function toRows(res, grenzwertAnzahl) {
    grenzwertAnzahl = grenzwertAnzahl || {};
    const rows = [];
    const num = function (v) { return v === '' || v == null ? '' : Number(v); };
    res.loopMelder.forEach(function (m) {
      rows.push({ art: 'loop', relais: '', stgrp: '', gruppe: num(m.gruppe), melder: num(m.melder), typ: m.typ, einbau: '', ebene: '', ort: m.text || res.gruppenTexte[m.gruppe] || '', modul: num(m.modul), loop: num(m.loop), adresse: num(m.adresse), bemerkung: '' });
    });
    res.grenzwertLinien.forEach(function (g) {
      const n = grenzwertAnzahl[g.gruppe] != null ? grenzwertAnzahl[g.gruppe] : 1;
      for (let k = 1; k <= n; k++) rows.push({ art: 'grenzwert', relais: '', stgrp: '', gruppe: num(g.gruppe), melder: k, typ: '', einbau: '', ebene: '', ort: g.text || res.gruppenTexte[g.gruppe] || '', modul: num(g.modul), loop: '', adresse: '', bemerkung: '' });
    });
    res.steuerLinien.forEach(function (s) {
      rows.push({ art: 'steuer', relais: '', stgrp: num(s.gruppe), gruppe: '', melder: '', typ: 'StLi ' + s.linie, einbau: '', ebene: '', ort: s.text, modul: num(s.modul), loop: '', adresse: '', bemerkung: '' });
    });
    res.aktoren.forEach(function (a) {
      rows.push({ art: 'aktor', relais: '', stgrp: num(a.gruppe), gruppe: '', melder: '', typ: a.typ, einbau: '', ebene: '', ort: a.text, modul: num(a.modul), loop: num(a.loop), adresse: num(a.adresse), bemerkung: '' });
    });
    res.relais.filter(function (r) { return r.text || r.gruppe; }).forEach(function (r) {
      rows.push({ art: 'relais', relais: num(r.relais), stgrp: num(r.gruppe), gruppe: '', melder: '', typ: 'Relais', einbau: '', ebene: '', ort: r.text, modul: num(r.modul), loop: '', adresse: '', bemerkung: '' });
    });
    return rows;
  }

  const api = { itemsToLines: itemsToLines, parseReport: parseReport, toRows: toRows, kurzTyp: kurzTyp };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MXReport = api;
})(this);
