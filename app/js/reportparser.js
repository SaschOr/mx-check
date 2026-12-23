/* MX Check – Parser für Minimax-Projektdokumentation (FMZ 5000 und FMZ 6000, Typ wird automatisch erkannt) */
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

  // FMZ 6000: Artikel „Multisensor Detector OWMX SA-I“ → „OWMX SA-I“, Zusätze in Klammern/Anführungszeichen weg
  function kurzTyp6000(t) {
    t = String(t || '').trim().replace(/""/g, '"').replace(/^"(.*)"$/, '$1').replace(/"[^"]*"/g, '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    const m = t.match(/^(?:Multisensor|Optical Smoke|Heat|Ionisation Smoke) Detector\s+(.+)$/);
    return m ? m[1] : t;
  }
  function istReport6000(pages) {
    const p1 = (pages[0] || []).map(function (l) { return l.text.trim(); });
    if (p1.indexOf('Zentralentyp:') >= 0 && p1.indexOf('Zentralenname:') >= 0) return true;
    return pages.some(function (lines) { return lines[0] && lines[0].text.trim() === 'Loopaufbau'; });
  }

  // Gedruckter statt exportierter Report (1.7.3): PDF-Drucker wie PDFCreator speichern die Seiten oft gedreht und die Werte nur als Bilder.
  // Gedreht = der Text einer Seite läuft überwiegend von unten nach oben (oder umgekehrt).
  function seiteGedreht(items) {
    let quer = 0, alle = 0;
    items.forEach(function (it) { if (!it.str || !it.str.trim()) return; alle++; if (Math.abs(it.transform[1]) > Math.abs(it.transform[0])) quer++; });
    return alle > 0 && quer * 2 > alle;
  }
  // FMZ 6000, nicht gedreht: Unter „Zentralentyp:“ (steht in jedem Report) und unter jeder „Position:“ fehlt der Wert
  function werteFehlen(pages) {
    const ohneWert = function (l, i, lines) { const n = lines[i + 1] && lines[i + 1].text.trim(); return !n || /:$/.test(n); };
    const p1 = pages[0] || []; const typ = p1.findIndex(function (l) { return l.text.trim() === 'Zentralentyp:'; });
    if (typ < 0 || !ohneWert(p1[typ], typ, p1)) return false;
    return pages.every(function (lines) { return lines.every(function (l, i) { return !/^Position:/.test(l.text.trim()) || ohneWert(l, i, lines); }); });
  }
  function istGedruckt(pages) { return (pages.gedreht || 0) * 2 > pages.length || werteFehlen(pages); }

  // pages: Array von Arrays mit Zeilenobjekten (siehe itemsToLines)
  function parseReport(pages) {
    if (istReport6000(pages)) return parseReport6000(pages);
    const res = { typ: '5000', projekt: {}, loopMelder: [], grenzwertLinien: [], steuerLinien: [], relais: [], aktoren: [], gruppenTexte: {}, warnungen: [] };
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

  // ---------- FMZ 6000 (1.3.0) ----------
  // Aufbau: Seite 1 Kopf (Zentralenname/-nummer/-typ, Netzteil), „Module“ (je Modul eine Seite: Grenzwert-Linien,
  // Steuergruppen SG1–6, Relais 1–8), „Gruppen“, „Loopaufbau“ (je Loopteilnehmer: Position, Adresse, Artikel und
  // Komponenten Melder/Input/Aktor mit Gruppe). Hardwarezuordnung = Schiene, Modul (Steckplatz), Stich 1A/1B = Loop 1,
  // 2A/2B = Loop 2, Position, Adresse. In der Prüfliste steht als Modul „S1-M5“ (Schiene 1, Steckplatz 5).
  const SEKTIONEN_6000 = ['Zentralenname:', 'Netzwerkteilnehmer', 'Externe Geräte', 'Module', 'Bereichsbedienfeld', 'Gruppen', 'Loopaufbau', 'Schaltplan', 'Wochenschaltuhr', 'Gas-LB-Bausteine'];
  function modul6000(schiene, modul) { return 'S' + schiene + '-M' + modul; }
  function parseReport6000(pages) {
    const res = { typ: '6000', projekt: {}, loopMelder: [], grenzwertLinien: [], steuerLinien: [], relais: [], aktoren: [], gruppenTexte: {}, warnungen: [], teilnehmer: 0 };
    const p1 = (pages[0] || []).map(function (l) { return l.text.trim(); });
    const wert = function (k) { const i = p1.indexOf(k); return i >= 0 && p1[i + 1] != null && !/:$/.test(p1[i + 1]) ? p1[i + 1] : ''; };
    res.projekt = { kunde: '', anlage: wert('Zentralenname:'), strasse: '', ort: '', ersteller: '', zentralennummer: wert('Zentralennummer:'), zentralentyp: wert('Zentralentyp:'), netzteil: wert('Netzteil:') };
    res.projekt.projekttyp = res.projekt.zentralentyp ? 'FMZ 6000 – ' + res.projekt.zentralentyp : 'FMZ 6000';
    const all = [];
    pages.forEach(function (lines, pi) { lines.forEach(function (l, li) { all.push({ p: pi + 1, erste: li === 0, t: l.text.trim(), y: l.y, items: l.items || [] }); }); });
    const fuss = function (t) { return /^Projektdokumentation\s/.test(t); };
    const nurText = function (t) { return t.replace(/\s+/g, ' ').trim(); };

    // --- Module: Grenzwert, Steuergruppe, Relais
    let section = '', mod = null, puffer = [], eintrag = null;
    function abschluss() { if (eintrag && mod) { eintrag.text = nurText(puffer.join(' ')); mod.liste.push(eintrag); } eintrag = null; puffer = []; }
    // Loopaufbau-Zustand
    let schiene = null, modNr = null, loop = null, tn = null, erwartet = '', block = null;
    function blockAbschluss() {
      if (!block) return;
      const b = block; block = null; if (!tn) return;
      const spalte = function (x) { let k = null; b.kopf.forEach(function (c) { if (c.x <= x + 3) k = c.n; }); return k; };
      const zeilen = []; // Zeilen mit Gruppennummer = eine Zuordnung
      const rest = [];
      b.zeilen.forEach(function (l) {
        const z = { y: l.y, w: {} };
        l.items.forEach(function (it) { const k = spalte(it.x); if (!k) return; z.w[k] = ((z.w[k] || '') + ' ' + it.s).trim(); });
        if (z.w['Gruppe:'] && /^\d+$/.test(z.w['Gruppe:'])) zeilen.push(z); else rest.push(z);
      });
      if (!zeilen.length) return;
      rest.forEach(function (r) { // umbrochene Texte gehören zur nächstgelegenen Zeile
        let best = zeilen[0]; zeilen.forEach(function (z) { if (Math.abs(z.y - r.y) < Math.abs(best.y - r.y)) best = z; });
        Object.keys(r.w).forEach(function (k) { if (k === 'Gruppe:' || k === 'LB:') return; best.w[k] = best.w[k] ? (r.y > best.y ? r.w[k] + ' ' + best.w[k] : best.w[k] + ' ' + r.w[k]) : r.w[k]; });
      });
      zeilen.forEach(function (z) {
        const g = z.w['Gruppe:'], gt = nurText(z.w['Gruppentext:'] || '');
        if (gt && !res.gruppenTexte[g]) res.gruppenTexte[g] = gt;
        const basis = { gruppe: g, modul: modul6000(tn.schiene, tn.modul), schiene: tn.schiene, steckplatz: tn.modul, loop: tn.loop, position: tn.position, adresse: tn.adresse, artikel: tn.artikelnr, teilnehmer: tn.artikel };
        if (b.art === 'Aktor') res.aktoren.push(Object.assign(basis, { ausgang: z.w['Anschluss:'] || '', text: gt }));
        else {
          const nr = b.art === 'Input' ? z.w['Input:'] : z.w['Melder:'];
          const txt = nurText(b.art === 'Input' ? z.w['Inputtext:'] || '' : z.w['Meldertext:'] || '');
          res.loopMelder.push(Object.assign(basis, { melder: /^\d+$/.test(nr || '') ? nr : '', text: txt || gt, komponente: b.art }));
        }
      });
    }
    for (let i = 0; i < all.length; i++) {
      const l = all[i], t = l.t;
      if (fuss(t)) continue;
      if (l.erste && SEKTIONEN_6000.indexOf(t) >= 0) { abschluss(); blockAbschluss(); if (t !== section) { section = t; mod = null; } continue; }
      if (section === 'Module') {
        if (/^Technologie:?\s/.test(t)) {
          abschluss();
          const typ = (all[i + 1] && all[i + 1].t) || ''; const zahlen = [];
          for (let k = i + 2; k < Math.min(all.length, i + 6) && zahlen.length < 2; k++) { if (/^\d+$/.test(all[k].t)) zahlen.push(all[k].t); else break; }
          const art = /^Grenzwert/.test(typ) ? 'gw' : /^Steuergruppe/.test(typ) ? 'sg' : /^Relais/.test(typ) ? 'rel' : '';
          mod = art && zahlen.length === 2 ? { art: art, modul: modul6000(zahlen[1], zahlen[0]), liste: art === 'gw' ? res.grenzwertLinien : art === 'sg' ? res.steuerLinien : res.relais } : null;
          if (mod) i += 1 + zahlen.length;
          continue;
        }
        if (!mod) continue;
        if (/^Spannungsquelle:|^Netzteil-Ausgang$/.test(t)) continue;
        let r = t;
        const ende = mod.art === 'gw' ? /^Linie\d+-$/.test(r) : mod.art === 'sg' ? /^\+\s+SG\d+-$/.test(r) : /^Common \d+$/.test(r);
        if (ende) { abschluss(); continue; }
        r = r.replace(/^Linie\d+\+\s*/, '').replace(/^SG\d+$/, '').replace(/^N\.[CO]\.\s*\d+\s*/, '');
        const m = r.match(/(?:^|\s)(\d+)\s+Gruppe\s+(\d+)(?:\s+\/\s+LB\s+\d+)?\s*$/) || r.match(/^(\d+)\s+Gruppe\s+(\d+)(?:\s+\/\s+LB\s+\d+)?/);
        if (m) {
          const nr = m[1], g = m[2];
          eintrag = mod.art === 'gw' ? { modul: mod.modul, linie: nr, gruppe: g } : mod.art === 'sg' ? { modul: mod.modul, linie: nr, gruppe: g } : { modul: mod.modul, relais: nr, gruppe: g };
          r = r.replace(m[0], ' ');
        }
        r = r.trim().replace(/^\d+$/, ''); // nur die Nummer der Linie/SG/Relais
        if (r.trim()) puffer.push(r.trim());
        continue;
      }
      if (section === 'Gruppen') {
        const m = t.match(/^Gruppe\s+(\d+)$/);
        if (m && i > 0 && !all[i - 1].erste && !fuss(all[i - 1].t) && !/:/.test(all[i - 1].t) && !res.gruppenTexte[m[1]]) res.gruppenTexte[m[1]] = all[i - 1].t.replace(/\s+/g, ' ');
        continue;
      }
      if (section === 'Loopaufbau') {
        let m = t.match(/^Hardwarezuordnung:\s+(\d+)\s+(\d+)(?:\s+Kommentar.*)?$/);
        if (m) { blockAbschluss(); schiene = m[1]; modNr = m[2]; loop = null; tn = null; continue; }
        if (t === 'Loopaufbau' && l.erste) continue;
        m = t.match(/(?:^|\s)([12])A\/\1B(?:\s|$)/); // Stich 1A/1B = Loop 1, 2A/2B = Loop 2 (steht mal unter „Klemmen:“, mal hinter „Anfang:“)
        if (m && !block) { loop = m[1]; tn = null; continue; }
        if (/^Position:/.test(t)) { blockAbschluss(); tn = null; erwartet = 'pos'; continue; }
        if (/^Adresse:\s+Artikel:/.test(t)) { erwartet = 'adr'; continue; }
        if (erwartet === 'pos') { erwartet = ''; m = t.match(/^(\d+)\s+(\S+)/); if (m && schiene) tn = { schiene: schiene, modul: modNr, loop: loop || '', position: m[1], artikelnr: m[2] }; continue; }
        if (erwartet === 'adr') { erwartet = ''; m = t.match(/^(\d+)\s+(.*)$/); if (m && tn) { tn.adresse = m[1]; tn.artikel = m[2].trim(); res.teilnehmer++; } continue; }
        if (/^Komponenten eines Teilnehmers/.test(t)) continue;
        m = t.match(/^Komponente\s+(\S+):/);
        if (m) { blockAbschluss(); block = { art: m[1], kopf: null, zeilen: [] }; continue; }
        if (/^LB:\s/.test(t)) {
          if (block && block.kopf) { const art = block.art; blockAbschluss(); block = { art: art, kopf: null, zeilen: [] }; }
          if (block) block.kopf = l.items.map(function (it) { return { x: it.x, n: it.s.trim() }; });
          continue;
        }
        if (/^Klemmen:|^Anfang:|^Ende:|^Anschluss:/.test(t)) { blockAbschluss(); continue; }
        if (block && block.kopf) block.zeilen.push(l);
      }
    }
    abschluss(); blockAbschluss();
    res.loopMelder.forEach(function (x) { x.typ = kurzTyp6000(x.teilnehmer); });
    res.aktoren.forEach(function (x) { x.typ = kurzTyp6000(x.teilnehmer); });
    if (!res.loopMelder.length && res.teilnehmer) res.warnungen.push('Im Abschnitt „Loopaufbau“ stehen ' + res.teilnehmer + ' Teilnehmer, es konnte aber kein Melder einer Gruppe zugeordnet werden.');
    return res;
  }

  // Ergebnis -> Prüflistenzeilen
  function toRows(res, grenzwertAnzahl) {
    grenzwertAnzahl = grenzwertAnzahl || {};
    const rows = [];
    const num = function (v) { return v === '' || v == null ? '' : (/^-?\d+(?:\.\d+)?$/.test(String(v).trim()) ? Number(v) : String(v)); };
    res.loopMelder.forEach(function (m) {
      rows.push({ art: 'loop', relais: '', stgrp: '', gruppe: num(m.gruppe), melder: num(m.melder), typ: m.typ, einbau: '', ebene: '', ort: m.text || res.gruppenTexte[m.gruppe] || '', modul: num(m.modul), loop: num(m.loop), adresse: num(m.adresse), bemerkung: '' });
    });
    res.grenzwertLinien.forEach(function (g) {
      const n = grenzwertAnzahl[g.gruppe] != null ? grenzwertAnzahl[g.gruppe] : 1;
      for (let k = 1; k <= n; k++) rows.push({ art: 'grenzwert', relais: '', stgrp: '', gruppe: num(g.gruppe), melder: k, typ: '', einbau: '', ebene: '', ort: g.text || res.gruppenTexte[g.gruppe] || '', modul: num(g.modul), loop: num(g.linie), adresse: 'GW', bemerkung: '' });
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
    return res.typ === '6000' ? nachGruppe(rows) : rows;
  }
  // FMZ 6000: Der Report nennt die Melder in Loop-Reihenfolge. Prüfliste und Export stehen wie bei der FMZ 5000 nach Gruppe, dann Melder;
  // danach Steuergruppen, Aktoren, Relais und eigene Zeilen in ihrer bisherigen Reihenfolge.
  function nachGruppe(rows) {
    const vgl = new Intl.Collator('de', { numeric: true });
    const text = function (v) { return String(v == null ? '' : v).trim(); };
    const nach = function (a, b) { const x = text(a.gruppe), y = text(b.gruppe); if (!x !== !y) return x ? -1 : 1; return vgl.compare(x, y) || vgl.compare(text(a.melder), text(b.melder)); };
    const nur = function (art) { return rows.filter(function (r) { return r.art === art; }).sort(nach); };
    return nur('loop').concat(nur('grenzwert'), rows.filter(function (r) { return r.art !== 'loop' && r.art !== 'grenzwert'; }));
  }

  const api = { itemsToLines: itemsToLines, parseReport: parseReport, toRows: toRows, nachGruppe: nachGruppe, kurzTyp: kurzTyp, kurzTyp6000: kurzTyp6000, istReport6000: istReport6000, seiteGedreht: seiteGedreht, istGedruckt: istGedruckt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MXReport = api;
})(this);
