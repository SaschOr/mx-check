/* MX Check – Exporte: Melderprüfliste (Original-Excel + PDF), Betriebsbuch je AMX, Stundenberechnung (Excel) */
(function () {
  'use strict';

  const QV = function (v) { return v === 'nm' ? 'n.m.' : v ? 'x' : ''; };
  function b64ToBytes(b64) {
    const bin = atob(b64); const a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  // "05/2019" oder "2019-05" -> Excel-Seriennummer (1. des Monats)
  function einbauSerial(v) {
    if (!v) return null;
    let m = String(v).match(/^(\d{1,2})[\/.](\d{4})$/); let mon, yr;
    if (m) { mon = +m[1]; yr = +m[2]; } else { m = String(v).match(/^(\d{4})-(\d{1,2})/); if (!m) return null; yr = +m[1]; mon = +m[2]; }
    const d = Date.UTC(yr, mon - 1, 1); return Math.round(d / 86400000) + 25569;
  }

  function cellXml(ref, style, value) {
    const s = style != null ? ' s="' + style + '"' : '';
    if (value === '' || value == null) return '<c r="' + ref + '"' + s + '/>';
    if (typeof value === 'number' && isFinite(value)) return '<c r="' + ref + '"' + s + '><v>' + value + '</v></c>';
    return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(value) + '</t></is></c>';
  }
  // vorhandene Zelle im Blatt setzen (Stil bleibt erhalten)
  function setCell(xml, ref, value) {
    const re = new RegExp('<c r="' + ref + '"([^>]*?)(?:/>|>[\\s\\S]*?</c>)');
    const m = xml.match(re);
    if (!m) return xml; // Zelle existiert nicht -> ignorieren
    const sm = m[1].match(/ s="(\d+)"/);
    return xml.replace(re, cellXml(ref, sm ? sm[1] : null, value));
  }
  // Zellformat nr kopieren und dabei ändern, die Formate der Vorlage bleiben unberührt. Rückgabe: neue styles.xml und Nummer der Kopie.
  // o: { klein: „An Zellgröße anpassen“, mitte: waagerecht zentriert, farbe: Schriftfarbe (RRGGBB), grund: Farbe der Fläche }
  function stilKopie(stile, nr, o) {
    const teile = function (name, el) { const block = (stile.match(new RegExp('<' + name + '\\b[^>]*>[\\s\\S]*?</' + name + '>')) || [''])[0]; return { block: block, liste: block.match(new RegExp('<' + el + '\\b[^>]*/>|<' + el + '\\b[^>]*>[\\s\\S]*?</' + el + '>', 'g')) || [] }; };
    const dazu = function (name, el, neu) { const t = teile(name, el); stile = stile.replace(t.block, function () { return t.block.replace(/count="\d+"/, 'count="' + (t.liste.length + 1) + '"').replace('</' + name + '>', neu + '</' + name + '>'); }); return t.liste.length; };
    const setze = function (s, attr, wert) { const re = new RegExp('( ' + attr + '=")[^"]*"'), kopf = s.match(/^<[^>]*>/)[0]; return (re.test(kopf) ? kopf.replace(re, '$1' + wert + '"') : kopf.replace(/^<\w+/, '$& ' + attr + '="' + wert + '"')) + s.slice(kopf.length); };
    let xf = teile('cellXfs', 'xf').liste[nr]; if (!xf) return null;
    if (o.klein || o.mitte || o.hoch || o.umbruch) {
      if (!/<alignment\b/.test(xf)) xf = /^<xf[^>]*\/>$/.test(xf) ? xf.replace('/>', '><alignment/></xf>') : xf.replace('>', '><alignment/>');
      xf = xf.replace(/<alignment\b[^>]*>/, function (a) { if (o.klein) a = setze(a, 'shrinkToFit', '1'); if (o.hoch) a = setze(a, 'vertical', 'center'); if (o.umbruch) a = setze(a, 'wrapText', '1'); return o.mitte ? setze(a, 'horizontal', 'center') : a; });
      xf = setze(xf, 'applyAlignment', '1');
    }
    if (o.farbe) {
      const f = teile('fonts', 'font').liste[+xf.match(/ fontId="(\d+)"/)[1]].replace(/<color\b[^>]*\/>/, ''), farbe = '<color rgb="FF' + o.farbe + '"/>';
      xf = setze(setze(xf, 'fontId', dazu('fonts', 'font', /<sz\b/.test(f) ? f.replace(/<sz\b[^>]*\/>/, '$&' + farbe) : f.replace('</font>', farbe + '</font>'))), 'applyFont', '1');
    }
    if (o.grund) xf = setze(setze(xf, 'fillId', dazu('fills', 'fill', '<fill><patternFill patternType="solid"><fgColor rgb="FF' + o.grund + '"/><bgColor indexed="64"/></patternFill></fill>')), 'applyFill', '1');
    return { nr: dazu('cellXfs', 'xf', xf), xml: stile };
  }
  function numOrStr(v) {
    if (v === '' || v == null) return '';
    if (typeof v === 'number') return v;
    const s = String(v).trim();
    if (/^0\d/.test(s)) return s; // führende Nullen behalten (z. B. 012345)
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : s;
  }

  // „Geprüft durch“: Namen, solange sie im PDF in einer Zeile mit mindestens 4,5 pt Platz haben, sonst Kürzel (wenn bekannt).
  // Ab drei Namen immer Kürzel: Excel verkleinert den Text auf die Feldbreite, gedruckt wäre er nicht mehr lesbar.
  // Excel nimmt denselben Text, damit beide Dateien gleich sind.
  const GEPRUEFT_MM = 18.6, GEPRUEFT_PT = 4.5, GEPRUEFT_NAMEN = 3;
  function geprueftText(d, doc) {
    const t = String(d.geprueft || ''); if (!t || !d.geprueftKurz) return t;
    if (d.geprueftKurz.split(', ').length >= GEPRUEFT_NAMEN) return d.geprueftKurz;
    if (!doc) doc = new window.jspdf.jsPDF();
    doc.setFont('helvetica', 'normal'); doc.setFontSize(GEPRUEFT_PT);
    return doc.getTextWidth(t) <= GEPRUEFT_MM ? t : d.geprueftKurz;
  }

  /*
   * Melderprüfliste in die Original-Vorlage schreiben.
   * info: {objekt, tp:{nr,bereich,suffix,extra}, installationsort, zentrale}
   * quartale: {1:{jahr,quartal,zeitraum,arbeitsauftrag,geprueft,geprueftKurz},...}
   * zeilen: [{relais,stgrp,gruppe,melder,typ,einbau,ebene,ort,q:{1:true..},modul,loop,adresse,bemerkung}]
   */
  // Wie viele Zeilen auf ein Blatt passen, hängt etwas von der Anzeige-Skalierung des PCs ab (Excel rundet danach die Spaltenbreiten):
  // auf Seite 1 40 bis 42, auf jeder weiteren 50 bis 53. Ragen höchstens drei Zeilen über, Rückgabe = Zahl der Seiten, auf die alles soll, sonst 0
  const SEITE1 = [40, 42], SEITE_WEITER = [50, 53], UEBERSTAND = 3, BEM_PT = 316;
  function seitenVorgabe(liste) {
    const doc = new window.jspdf.jsPDF({ unit: 'pt' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    const n = liste.reduce(function (s, r) { return s + Math.max(1, r.bemerkung ? doc.splitTextToSize(String(r.bemerkung), BEM_PT).length : 1); }, 0);
    for (let s = 1; SEITE1[0] + SEITE_WEITER[0] * (s - 1) < n; s++) if (n <= SEITE1[1] + SEITE_WEITER[1] * (s - 1) + UEBERSTAND) return s;
    return 0;
  }
  const Q_FARBEN = { J: '003A8C', K: '6A1B7A', L: '0B4F1A', M: '9C0000' }, Q_STILE = { J: 11, K: 12, L: 13, M: 14 }; // Spalten 1Q bis 4Q
  async function prueflisteXlsx(info, quartale, zeilen) {
    const zip = await JSZip.loadAsync(b64ToBytes(window.MX_VORLAGEN.pruefliste));
    const path = 'xl/worksheets/sheet1.xml';
    let xml = await zip.file(path).async('string');

    // Kopf
    xml = setCell(xml, 'D5', info.objekt || '');
    xml = setCell(xml, 'D8', '6-');
    // Technischer Platz immer als Text: Als Zahl würde aus „-000“ eine 0 und aus „-01“ eine -1
    const tp = info.tp || {}; [['E8', tp.nr], ['G8', tp.bereich], ['H8', tp.suffix], ['I8', tp.extra]].forEach(function (f) { xml = setCell(xml, f[0], String(f[1] || '')); });
    xml = setCell(xml, 'D11', info.installationsort || '');
    const z = info.zentrale || '';
    if (/^FMZ (4100|3000|2001)/.test(z)) { xml = setCell(xml, 'D14', ''); xml = setCell(xml, 'D17', z); }
    else { xml = setCell(xml, 'D14', z); xml = setCell(xml, 'D17', ''); }
    const qCols = { 1: 'L', 2: 'N', 3: 'O', 4: 'P' };
    const qRows = { jahr: 5, quartal: 8, zeitraum: 11, arbeitsauftrag: 14, geprueft: 17 };
    [1, 2, 3, 4].forEach(function (q) {
      const d = quartale[q] || {};
      Object.keys(qRows).forEach(function (k) {
        let v = k === 'geprueft' ? geprueftText(d) : d[k] || '';
        if (k === 'jahr' || k === 'quartal') v = numOrStr(v);
        xml = setCell(xml, qCols[q] + qRows[k], v);
      });
    });

    // Kopf je Quartal überall mittig (in der Vorlage nur das I. Quartal). Zeitraum und „Geprüft durch“ dazu „An Zellgröße anpassen“,
    // sonst schneidet das Nachbarfeld langen Text ab (Maße bleiben wie in der Vorlage)
    let stile = await zip.file('xl/styles.xml').async('string');
    const kopien = {}, stilNeu = function (alt, o) { const k = alt + JSON.stringify(o); if (kopien[k] == null) { const neu = stilKopie(stile, +alt, o); if (!neu) return alt; stile = neu.xml; kopien[k] = neu.nr; } return kopien[k]; };
    const umstellen = function (ref, o) { xml = xml.replace(new RegExp('(<c r="' + ref + '"[^>]*? s=")(\\d+)"'), function (all, vor, alt) { return vor + stilNeu(alt, o) + '"'; }); };
    ['L', 'N', 'O', 'P'].forEach(function (c) { Object.keys(qRows).forEach(function (k) { umstellen(c + qRows[k], k === 'zeitraum' || k === 'geprueft' ? { klein: true, mitte: true } : { mitte: true }); }); });
    // Jedes Quartal hat seine Farbe, Überschrift und Kreuz gleich. Dunkle Töne, damit man sie auch in Schwarzweiß lesen kann (Vorlage: Blau, Weiß, Grün, Rot)
    const kreuz = {}; Object.keys(Q_FARBEN).forEach(function (c) { umstellen(c + 20, { farbe: Q_FARBEN[c], grund: 'FFFFFF' }); kreuz[c] = stilNeu(Q_STILE[c], { farbe: Q_FARBEN[c], hoch: true }); });
    // Tabellenzeilen: Eine lange Bemerkung bricht um. Die Zeilen haben keine feste Höhe, Excel macht darum beim Öffnen nur diese höher; die übrigen Zellen stehen dann mittig daneben
    const styles = { B: 9, C: 9, D: 10, E: 10, F: 52, G: 53, H: 52, I: 54, N: 10, O: 10, P: 10, Q: 15 };
    Object.keys(styles).forEach(function (c) { styles[c] = +stilNeu(styles[c], c === 'Q' ? { hoch: true, umbruch: true } : { hoch: true }); }); Object.assign(styles, kreuz);
    zip.file('xl/styles.xml', stile);

    // Überschrift „I.“: Die Vorlage verbindet L3:L4 und M3:M4 getrennt, darunter gehören L und M zusammen. Erst über beide Spalten steht sie mittig wie II. bis IV.
    xml = xml.replace('<mergeCell ref="L3:L4"/>', '<mergeCell ref="L3:M4"/>').replace('<mergeCell ref="M3:M4"/>', '').replace(/<mergeCells count="\d+">/, '<mergeCells>');

    // Tabellenzeilen ab 21
    const rowsXml = [];
    const list = zeilen.length ? zeilen : [{}];
    list.forEach(function (r, i) {
      const rn = 21 + i; const q = r.q || {};
      const vals = {
        B: numOrStr(r.relais), C: numOrStr(r.stgrp), D: numOrStr(r.gruppe), E: numOrStr(r.melder), F: r.typ || '',
        G: einbauSerial(r.einbau) || (r.einbau || ''), H: r.ebene || '', I: r.ort || '',
        J: QV(q[1]), K: QV(q[2]), L: QV(q[3]), M: QV(q[4]),
        N: numOrStr(r.modul), O: numOrStr(r.loop), P: numOrStr(r.adresse), Q: r.bemerkung || ''
      };
      let cells = '';
      'BCDEFGHIJKLMNOPQ'.split('').forEach(function (c) { cells += cellXml(c + rn, styles[c], vals[c]); });
      rowsXml.push('<row r="' + rn + '" spans="1:19">' + cells + '</row>');
    });
    const last = 20 + list.length;
    // alte Zeilen >= 21 entfernen
    xml = xml.replace(/<row r="(\d+)"[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g, function (all, n) { return +n >= 21 ? '' : all; });
    xml = xml.replace('</sheetData>', rowsXml.join('') + '</sheetData>');
    xml = xml.replace(/<dimension ref="[^"]*"\/>/, '<dimension ref="A1:S' + last + '"/>');
    xml = xml.replace(/<selection [^>]*\/>/, '<selection pane="bottomLeft" activeCell="B21" sqref="B21"/>');
    // Druck auf A4 quer: schmale Ränder, damit die Schrift größer wird, dazu die Fußzeile (in ihrer echten Größe, nicht mit der Liste verkleinert)
    const fuss = '&L&8' + (/^\d/.test(info.fuss || '') ? ' ' : '') + String(info.fuss || '').replace(/&/g, '&&') + '&R&8Seite &P von &N';
    xml = xml.replace(/<pageMargins [^>]*\/>/, '<pageMargins left="0.3" right="0.3" top="0.4" bottom="0.55" header="0.2" footer="0.25"/>').replace(/<headerFooter[\s\S]*?<\/headerFooter>|<headerFooter\/>/, '').replace(/(<pageSetup [^>]*\/>)/, function (all) { return all + '<headerFooter scaleWithDoc="0"><oddFooter>' + esc(fuss) + '</oddFooter></headerFooter><ignoredErrors><ignoredError sqref="E8:I8" numberStoredAsText="1"/></ignoredErrors>'; });
    // Ragen nur wenige Zeilen auf eine neue Seite, verkleinert Excel den Ausdruck ein wenig und sie passen noch auf die Seite davor
    const seiten = seitenVorgabe(list); if (seiten) xml = xml.replace(/(<pageSetup [^>]*?)fitToHeight="0"/, '$1fitToHeight="' + seiten + '"');
    zip.file(path, xml);

    // Tabelle + Druckbereich anpassen
    const tPath = 'xl/tables/table1.xml';
    let t = await zip.file(tPath).async('string');
    t = t.replace(/ref="B20:Q\d+"/g, 'ref="B20:Q' + last + '"');
    zip.file(tPath, t);
    let wb = await zip.file('xl/workbook.xml').async('string');
    wb = wb.replace(/Tabelle1!\$A\$1:\$R\$\d+/, 'Tabelle1!$A$1:$R$' + last);
    wb = wb.replace('</definedNames>', '<definedName name="_xlnm.Print_Titles" localSheetId="0">Tabelle1!$$20:$$20</definedName></definedNames>'); // Tabellenkopf auf jeder gedruckten Seite
    zip.file('xl/workbook.xml', wb);

    return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' });
  }

  /* Melderprüfliste als PDF im Layout der Vorlage */
  function prueflistePdf(info, quartale, zeilen) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const W = 297, M = 8;
    const dark = [45, 45, 45], red = [255, 0, 0];
    function kopf() {
      doc.setFillColor.apply(doc, dark); doc.rect(M, M, W - 2 * M, 44, 'F');
      doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
      doc.text('Melder-/Signalgeberprüfliste', M + 3, M + 6);
      // Firmenlogo bewusst entfernt (MX Check 1.0.0): Liste ist keine offizielle Firmenvorlage
      doc.setFontSize(8);
      const lbl = function (t, x, y) { doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.text(t, x, y, { align: 'right' }); };
      const box = function (t, x, y, w) { doc.setFillColor(255, 255, 255); doc.rect(x, y - 4, w, 5.5, 'F'); doc.setTextColor(0, 0, 0); doc.setFont('helvetica', 'normal'); doc.text(String(t == null ? '' : t), x + 1.2, y); };
      const tp = info.tp || {};
      lbl('Objekt:', M + 28, M + 15); box(info.objekt || '', M + 30, M + 15, 80);
      lbl('TP:', M + 28, M + 22); box(info.tpText || ['6-' + (tp.nr || ''), tp.bereich || '', tp.suffix || '', tp.extra || ''].filter(Boolean).join(''), M + 30, M + 22, 80);
      lbl('Installationsort:', M + 28, M + 29); box(info.installationsort || '', M + 30, M + 29, 80);
      lbl('Typ Zentrale:', M + 28, M + 36); box(info.zentrale || '', M + 30, M + 36, 80);
      // Quartalsblock
      const qx = { 1: 150, 2: 171, 3: 192, 4: 213 };
      doc.setFont('helvetica', 'normal'); doc.setTextColor(255, 255, 255);
      ['I.', 'II.', 'III.', 'IV.'].forEach(function (t, i) { doc.text(t, qx[i + 1] + 10, M + 9, { align: 'center' }); });
      // „Geprüft durch“: langer Text wird kleiner, ab 4,5 pt in zwei Zeilen, statt abgeschnitten
      const klein = function (t, x, y) {
        const einzeilig = 6.5 * Math.min(1, GEPRUEFT_MM / (doc.getTextWidth(t) || 1));
        if (einzeilig >= GEPRUEFT_PT) { doc.setFontSize(einzeilig); return doc.text(t, x, y); }
        let g = 5.5, z; do { g -= 0.25; doc.setFontSize(g); z = doc.splitTextToSize(t, GEPRUEFT_MM); } while (z.length > 2 && g > 2);
        doc.text(z.slice(0, 2), x, y - 1.2, { lineHeightFactor: 1.1 });
      };
      const rows = [['Jahr:', 'jahr'], ['Quartal:', 'quartal'], ['Zeitraum', 'zeitraum'], ['Arbeitsauftrag', 'arbeitsauftrag'], ['Geprüft durch', 'geprueft']];
      rows.forEach(function (r, i) {
        const y = M + 15 + i * 6.3;
        doc.setFontSize(6.5); lbl(r[0], 148, y);
        [1, 2, 3, 4].forEach(function (q) {
          const d = quartale[q] || {};
          doc.setFillColor(255, 255, 255); doc.rect(qx[q], y - 4, 20, 5.3, 'F');
          doc.setTextColor(0, 0, 0); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5);
          if (r[1] === 'geprueft') { const g = geprueftText(d, doc); doc.setFontSize(6.5); return klein(g, qx[q] + 0.8, y - 0.2); }
          const txt = String(d[r[1]] || '');
          doc.text(doc.splitTextToSize(txt, 19)[0] || '', qx[q] + 0.8, y - 0.2);
        });
      });
    }
    const head = [['Relais', 'Stgrp', 'Gruppe', 'Melder', 'Typ', 'Einbau', 'Ebene', 'Ort', '1Q', '2Q', '3Q', '4Q', 'Modul', 'Loop', 'Adresse', 'Bemerkung']];
    const body = zeilen.map(function (r) {
      const q = r.q || {};
      return [r.relais, r.stgrp, r.gruppe, r.melder, r.typ, r.einbau, r.ebene, r.ort, QV(q[1]), QV(q[2]), QV(q[3]), QV(q[4]), r.modul, r.loop, r.adresse, r.bemerkung].map(function (v) { return v == null ? '' : String(v); });
    });
    // Typ 28 mm (lange Typen in zwei Zeilen), schmale Spalten so breit wie ihr längster Eintrag, der Rest geht an die Bemerkung
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
    const breite = { 4: 28, 7: 62, 8: 7, 9: 7, 10: 7, 11: 7 }, schmal = { 0: 10, 1: 10, 2: 11.5, 3: 11, 5: 11, 6: 10.5, 12: 11, 13: 9, 14: 12.5 };
    const mehr = {}; let summe = 0; // was über die Mindestbreite hinausgeht, zusammen höchstens so viel, dass der Bemerkung 40 mm bleiben
    Object.keys(schmal).forEach(function (i) { summe += mehr[i] = Math.min(24, body.reduce(function (b, z) { return Math.max(b, doc.getTextWidth(z[i]) + 2.2); }, schmal[i])) - schmal[i]; });
    Object.keys(schmal).forEach(function (i) { breite[i] = schmal[i] + mehr[i] * Math.min(1, 26 / (summe || 1)); });
    const links = [4, 7, 15], spalten = { 15: { halign: 'left' } };
    Object.keys(breite).forEach(function (i) { spalten[i] = { cellWidth: breite[i] }; if (links.indexOf(+i) >= 0) spalten[i].halign = 'left'; });
    spalten[15].cellWidth = W - 2 * M - Object.keys(breite).reduce(function (b, i) { return b + breite[i]; }, 0);
    kopf();
    doc.autoTable({
      head: head, body: body, startY: M + 46, margin: { left: M, right: M, top: M + 46 },
      styles: { fontSize: 7, cellPadding: 0.9, halign: 'center', lineWidth: 0 },
      headStyles: { fillColor: red, textColor: [255, 255, 255], fontStyle: 'bold', halign: 'left' },
      alternateRowStyles: { fillColor: [242, 242, 242] },
      columnStyles: spalten,
      didParseCell: function (d) { if (d.section === 'head') d.cell.styles.halign = links.indexOf(d.column.index) >= 0 ? 'left' : 'center'; },
      didDrawPage: function (d) {
        if (d.pageNumber > 1) kopf();
      }
    });
    // Wie viele Seiten es sind, steht erst am Ende fest
    const seiten = doc.internal.getNumberOfPages(); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(120, 120, 120);
    for (let i = 1; i <= seiten; i++) { doc.setPage(i); doc.text('Seite ' + i + ' von ' + seiten, W - M, 205, { align: 'right' }); }
    return doc.output('blob');
  }

  /* Stundenberechnung als Excel (1.8.1): Blätter „Übersicht“, „Tage“ und „Einzelzeiten“ statt eines Blatts je Mitarbeiter */
  const SF = { dunkel: 'FF2D2D2D', rot: 'FFE30613', linie: 'FFD4D7DD', zebra: 'FFF6F7F9', summe: 'FFE9EBEF', grau: 'FF6B7280', gelb: 'FFFFE9A8', hellrot: 'FFFEE2E2', dunkelrot: 'FFB91C1C', text: 'FF1F2328' };
  const STD = '#,##0.00;[Red]-#,##0.00;"–"', TAG = '[$-407]ddd dd.mm.yyyy';
  const voll = function (c) { return { type: 'pattern', pattern: 'solid', fgColor: { argb: c } }; };
  const schrift = function (o) { return Object.assign({ name: 'Segoe UI', size: 10, color: { argb: SF.text } }, o); };
  const datum = function (iso) { const p = iso.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); };
  const rund = function (v) { return Math.round(v * 100) / 100; };
  const formel = function (f, v) { return { formula: f, result: rund(v) }; };
  // Uhrzeit als Anteil des Tages; unmögliche Uhrzeiten (99:99) bleiben Text
  function uhr(s) { const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/); return m && +m[2] < 60 && +m[1] * 60 + +m[2] <= 1440 ? (+m[1] * 60 + +m[2]) / 1440 : null; }
  // Kalenderwoche mit dem Jahr, zu dem sie gehört
  function woche(iso) { const d = datum(iso); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); return { kw: Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7), jahr: d.getUTCFullYear() }; }

  async function stundenXlsx(a) {
    // a: {objekt, art, beginn, ende, positionen:[{zentrale, anlage, anlagennummer, auftragsnummer, vorgabe, id}], mitarbeiter:[{id,name}], zeiten:[{datum,mitarbeiterId,positionId,von,bis,pauseMin,std}], tage:[ISO-Daten]}
    const wb = new ExcelJS.Workbook(); wb.creator = 'MX Check';
    const summeVon = function (f) { return a.zeiten.filter(f).reduce(function (t, z) { return t + (Number(z.std) || 0); }, 0); };
    const zeitraum = [a.beginn, a.ende].filter(Boolean).map(function (x) { return x.split('-').reverse().join('.'); }).join(' bis ');

    function blatt(name, breiten, hoch) {
      const ws = wb.addWorksheet(name, { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: hoch ? 'portrait' : 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 } } });
      breiten.forEach(function (b, i) { ws.getColumn(i + 1).width = b; });
      ws.headerFooter.oddFooter = '&L&8 ' + (a.objekt + ' · ' + a.art).replace(/&/g, '&&') + '&C&8&A&R&8Seite &P von &N'; // Leerzeichen nach &8: beginnt der Name mit einer Ziffer, würde sie zur Schriftgröße
      return ws;
    }
    function titel(ws, text, sp) {
      ws.mergeCells(1, 1, 1, sp); ws.mergeCells(2, 1, 2, sp);
      const c = ws.getCell(1, 1), d = ws.getCell(2, 1);
      c.value = text; c.font = schrift({ size: 18, bold: true }); c.alignment = { vertical: 'middle' }; ws.getRow(1).height = 30;
      d.value = [a.objekt, a.art, zeitraum].filter(Boolean).join('  ·  '); d.font = schrift({ size: 11, color: { argb: SF.grau } }); ws.getRow(2).height = 20;
      for (let i = 1; i <= sp; i++) ws.getCell(2, i).border = { bottom: { style: 'medium', color: { argb: SF.rot } } };
    }
    function abschnitt(ws, r, t) { const c = ws.getCell(r, 1); c.value = t; c.font = schrift({ size: 12, bold: true }); c.alignment = { vertical: 'middle' }; ws.getRow(r).height = 22; }
    function kopf(ws, r, texte, links) {
      texte.forEach(function (t, i) { const c = ws.getCell(r, i + 1); c.value = t; c.font = schrift({ bold: true, color: { argb: 'FFFFFFFF' } }); c.fill = voll(SF.dunkel); c.alignment = { vertical: 'middle', wrapText: true, horizontal: i < links ? 'left' : 'right', indent: 1 }; });
      ws.getRow(r).height = texte.some(function (t) { return t.length > 24; }) ? 46 : 32; // sehr lange Namen brauchen drei Zeilen
    }
    // Eine Zeile gestalten: die ersten Spalten links, Zahlen rechts. o: fett, fuell, oben (kräftige Linien), hoehe
    function zeile(ws, r, sp, links, o) {
      const linie = { style: 'thin', color: { argb: o.oben ? SF.dunkel : SF.linie } };
      for (let i = 1; i <= sp; i++) {
        const c = ws.getCell(r, i); c.font = schrift(o.fett ? { bold: true } : {}); if (o.fuell) c.fill = voll(o.fuell);
        c.border = o.oben ? { top: linie, bottom: linie } : { bottom: linie };
        c.alignment = { vertical: 'middle', wrapText: i <= links, horizontal: i <= links ? 'left' : 'right', indent: 1 };
      }
      ws.getRow(r).height = o.hoehe || 20;
    }
    const zebra = function (i) { return i % 2 ? SF.zebra : null; };

    // ---------- 1 Übersicht
    (function () {
      const ws = blatt('Übersicht', [36, 24, 15, 13, 13, 13, 22]); titel(ws, 'Stundenliste', 7);
      const vor = a.positionen.reduce(function (t, p) { return t + (Number(p.vorgabe) || 0); }, 0), ist = summeVon(function () { return true; });
      const z0 = 9, z1 = z0 + a.positionen.length - 1, zs = z1 + 1;
      [[1, 1, 'Richtzeit', formel('D' + zs, vor), STD], [2, 3, 'Gebucht', formel('E' + zs, ist), STD], [4, 5, 'Rest', formel('F' + zs, vor - ist), STD], [6, 7, 'Auslastung', { formula: 'G' + zs, result: vor ? ist / vor : 0 }, '0 %']].forEach(function (x) {
        const s = x[0], e = x[1]; if (e > s) { ws.mergeCells(4, s, 4, e); ws.mergeCells(5, s, 5, e); }
        const k = ws.getCell(4, s), w = ws.getCell(5, s);
        k.value = x[2]; k.font = schrift({ size: 9, color: { argb: SF.grau } }); k.alignment = { indent: 1, horizontal: 'left', vertical: 'bottom' };
        w.value = x[3]; w.numFmt = x[4]; w.font = schrift({ size: 18, bold: true }); w.alignment = { indent: 1, horizontal: 'left', vertical: 'middle' };
        for (let c = s; c <= e; c++) [4, 5].forEach(function (r) { ws.getCell(r, c).fill = voll(SF.zebra); });
        k.border = w.border = { left: { style: 'thick', color: { argb: SF.dunkel } } };
      });
      ws.getRow(4).height = 20; ws.getRow(5).height = 30;
      abschnitt(ws, 7, 'Aufträge'); kopf(ws, 8, ['Zentrale / Auftrag', 'Technischer Platz', 'Auftragsnr.', 'Richtzeit', 'Gebucht', 'Rest', 'Auslastung'], 3);
      const formate = function (r) { [4, 5, 6].forEach(function (c) { ws.getCell(r, c).numFmt = STD; }); ws.getCell(r, 7).numFmt = '0 %'; };
      a.positionen.forEach(function (p, i) {
        const r = z0 + i, v = Number(p.vorgabe) || 0, s = summeVon(function (z) { return z.positionId === p.id; });
        [p.zentrale, p.anlagennummer, p.auftragsnummer, v || null, rund(s), v ? formel('D' + r + '-E' + r, v - s) : null, v ? { formula: 'E' + r + '/D' + r, result: s / v } : null].forEach(function (w, k) { ws.getCell(r, k + 1).value = w; });
        zeile(ws, r, 7, 3, { fuell: zebra(i), hoehe: p.zentrale.length > 34 ? 32 : 24 }); ws.getCell(r, 1).font = schrift({ bold: true }); formate(r);
      });
      // Rest = Richtzeit minus Gebucht über alles, auch über Aufträge ohne Richtzeit
      ws.getCell(zs, 1).value = 'Gesamt'; ws.getCell(zs, 4).value = formel('SUM(D' + z0 + ':D' + z1 + ')', vor); ws.getCell(zs, 5).value = formel('SUM(E' + z0 + ':E' + z1 + ')', ist);
      ws.getCell(zs, 6).value = formel('D' + zs + '-E' + zs, vor - ist); ws.getCell(zs, 7).value = { formula: 'IF(D' + zs + '=0,0,E' + zs + '/D' + zs + ')', result: vor ? ist / vor : 0 };
      zeile(ws, zs, 7, 3, { fett: true, fuell: SF.summe, oben: true, hoehe: 24 }); formate(zs);
      // Farben wie im Programm: grün bis 85 %, gelb bis 100 %, rot darüber
      const regel = function (grenze, bg, fg, pr) { return { type: 'expression', priority: pr, formulae: ['AND(ISNUMBER(G' + z0 + '),G' + z0 + '>' + grenze + ')'], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: bg } }, font: { bold: true, color: { argb: fg } } } }; };
      ws.addConditionalFormatting({ ref: 'G' + z0 + ':G' + zs, rules: [regel(1, SF.hellrot, SF.dunkelrot, 1), regel(0.85, SF.gelb, 'FF7A4B00', 2), regel(0, 'FFDCFCE7', 'FF166534', 3)] });
      let r = zs + 2; abschnitt(ws, r, 'Mitarbeiter'); r++;
      if (!a.mitarbeiter.length) { ws.getCell(r, 1).value = 'Noch keine Zeiten gebucht.'; ws.getCell(r, 1).font = schrift({ color: { argb: SF.grau } }); return; }
      kopf(ws, r, ['Name', 'Arbeitstage', 'Stunden'], 1); const m0 = r + 1; let tageAlle = 0;
      a.mitarbeiter.forEach(function (m, i) {
        const tage = new Set(a.zeiten.filter(function (z) { return z.mitarbeiterId === m.id; }).map(function (z) { return z.datum; })).size; tageAlle += tage; r++;
        ws.getCell(r, 1).value = m.name; ws.getCell(r, 2).value = tage; ws.getCell(r, 3).value = rund(summeVon(function (z) { return z.mitarbeiterId === m.id; })); zeile(ws, r, 3, 1, { fuell: zebra(i) }); ws.getCell(r, 3).numFmt = STD;
      });
      r++; ws.getCell(r, 1).value = 'Gesamt'; ws.getCell(r, 2).value = formel('SUM(B' + m0 + ':B' + (r - 1) + ')', tageAlle); ws.getCell(r, 3).value = formel('SUM(C' + m0 + ':C' + (r - 1) + ')', ist);
      zeile(ws, r, 3, 1, { fett: true, fuell: SF.summe, oben: true }); ws.getCell(r, 3).numFmt = STD;
    })();

    // ---------- 2 Je Tag und je Auftrag, je Mitarbeiter eine Spalte
    if (a.mitarbeiter.length) (function () {
      const sp = a.mitarbeiter.length + 2, ws = blatt('Tage', [34].concat(a.mitarbeiter.map(function () { return 15; }), [13])); titel(ws, 'Stunden je Tag und Auftrag', sp);
      const L = function (c) { return ws.getColumn(c).letter; }, namen = a.mitarbeiter.map(function (m) { return m.name; });
      const vonSpalte = function (z, c) { return c === sp || z.mitarbeiterId === a.mitarbeiter[c - 2].id; };
      // Zeile mit einem Wert je Mitarbeiter und der Summe am Ende
      const werte = function (r, erste, passt, i) {
        ws.getCell(r, 1).value = erste; for (let c = 2; c < sp; c++) ws.getCell(r, c).value = rund(summeVon(function (z) { return passt(z) && vonSpalte(z, c); })) || null;
        ws.getCell(r, sp).value = formel('SUM(B' + r + ':' + L(sp - 1) + r + ')', summeVon(passt)); zeile(ws, r, sp, 1, { fuell: zebra(i) });
        for (let c = 2; c <= sp; c++) ws.getCell(r, c).numFmt = STD; ws.getCell(r, sp).font = schrift({ bold: true });
      };
      const summenzeile = function (r, text, f, passt, o) { ws.getCell(r, 1).value = text; for (let c = 2; c <= sp; c++) ws.getCell(r, c).value = formel(f(L(c)), summeVon(function (z) { return passt(z) && vonSpalte(z, c); })); zeile(ws, r, sp, 1, Object.assign({ fett: true, fuell: SF.summe }, o)); for (let c = 2; c <= sp; c++) ws.getCell(r, c).numFmt = STD; };
      const alles = function () { return true; }, gesamt = { oben: true, hoehe: 24 };
      let r = 4; abschnitt(ws, r, 'Je Tag'); r++; kopf(ws, r, ['Tag'].concat(namen, ['Summe']), 1);
      const wochen = [], summen = [];
      Array.from(new Set(a.zeiten.map(function (z) { return z.datum; }))).sort().forEach(function (d) { const w = woche(d), k = w.jahr + '-' + w.kw; let x = wochen[wochen.length - 1]; if (!x || x.k !== k) wochen.push(x = { k: k, kw: w.kw, tage: [] }); x.tage.push(d); });
      wochen.forEach(function (w) {
        const von = r + 1;
        w.tage.forEach(function (d, i) { r++; werte(r, datum(d), function (z) { return z.datum === d; }, i); ws.getCell(r, 1).numFmt = TAG; });
        r++; summen.push(r); summenzeile(r, 'Summe KW ' + w.kw, function (l) { return 'SUM(' + l + von + ':' + l + (r - 1) + ')'; }, function (z) { return w.tage.indexOf(z.datum) >= 0; });
      });
      r++; summenzeile(r, 'Gesamt', function (l) { return summen.map(function (x) { return l + x; }).join('+'); }, alles, gesamt);
      r += 2; abschnitt(ws, r, 'Je Auftrag'); r++; kopf(ws, r, ['Zentrale / Auftrag'].concat(namen, ['Summe']), 1); const p0 = r + 1;
      a.positionen.forEach(function (p, i) { r++; werte(r, p.zentrale, function (z) { return z.positionId === p.id; }, i); if (p.zentrale.length > 32) ws.getRow(r).height = 32; });
      const p1 = r; r++; summenzeile(r, 'Gesamt', function (l) { return 'SUM(' + l + p0 + ':' + l + p1 + ')'; }, alles, gesamt);
    })();

    // ---------- 3 Einzelzeiten, je Mitarbeiter ein Block
    if (a.mitarbeiter.length) (function () {
      const ws = blatt('Einzelzeiten', [18, 36, 15, 10, 10, 10, 12], true); titel(ws, 'Einzelzeiten', 7);
      kopf(ws, 4, ['Datum', 'Zentrale / Auftrag', 'Auftragsnr.', 'Von', 'Bis', 'Pause', 'Stunden'], 3); ws.views = [{ state: 'frozen', ySplit: 4, showGridLines: false }]; ws.pageSetup.printTitlesRow = '1:4';
      let r = 4;
      a.mitarbeiter.forEach(function (m) {
        const zz = a.zeiten.filter(function (z) { return z.mitarbeiterId === m.id; }).sort(function (x, y) { return (x.datum + (x.von || '')).localeCompare(y.datum + (y.von || '')); }); r++; const kr = r;
        zz.forEach(function (z, i) {
          r++; const p = a.positionen.find(function (x) { return x.id === z.positionId; }) || {}, u = [uhr(z.von), uhr(z.bis)];
          [datum(z.datum), p.zentrale, p.auftragsnummer, u[0] == null ? z.von || null : u[0], u[1] == null ? z.bis || null : u[1], (z.pauseMin || 0) / 1440, rund(Number(z.std) || 0)].forEach(function (w, k) { ws.getCell(r, k + 1).value = w; });
          zeile(ws, r, 7, 3, { hoehe: (p.zentrale || '').length > 34 ? 32 : 20 }); ws.getCell(r, 1).numFmt = TAG; if (i && zz[i - 1].datum === z.datum) ws.getCell(r, 1).font = schrift({ color: { argb: 'FFB4B9C2' } });
          [4, 5, 6].forEach(function (c) { ws.getCell(r, c).numFmt = 'hh:mm'; }); ws.getCell(r, 7).numFmt = STD;
          u.forEach(function (w, k) { if (w == null && [z.von, z.bis][k]) { const c = ws.getCell(r, 4 + k); c.font = schrift({ bold: true, color: { argb: SF.dunkelrot } }); c.fill = voll(SF.hellrot); } }); // unmögliche Uhrzeit
        });
        ws.getCell(kr, 1).value = m.name; ws.mergeCells(kr, 1, kr, 3); zeile(ws, kr, 7, 6, { fett: true, fuell: SF.summe, oben: true, hoehe: 24 });
        const s = ws.getCell(kr, 7); s.value = formel('SUM(G' + (kr + 1) + ':G' + r + ')', summeVon(function (z) { return z.mitarbeiterId === m.id; })); s.numFmt = STD;
      });
    })();
    // Übersicht und Tage auf eine Seite, solange es lesbar bleibt
    ['Übersicht', 'Tage'].forEach(function (t) { const ws = wb.getWorksheet(t); if (ws && ws.rowCount <= 45) ws.pageSetup.fitToHeight = 1; });
    const buf = await wb.xlsx.writeBuffer();
    return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  // ---------- Akku-Blatt und Bestellliste (1.9.0) ----------
  // Tabelle mit Linien; Textspalten stehen links mit Einzug, damit nichts an der Linie klebt. sp: [{ t, b (Breite), l (linksbündig) }]
  const LINIE = { style: 'thin', color: { argb: 'FFBFC4CC' } }, RAHMEN = { top: LINIE, bottom: LINIE, left: LINIE, right: LINIE };
  const HINWEIS_ROT = { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: SF.hellrot } }, font: { bold: true, color: { argb: 'FF991B1B' } } };
  const HINWEIS_ORANGE = { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFFEDD5' } }, font: { bold: true, color: { argb: 'FF9A3412' } } };
  const bedingung = function (f, stil, pr) { return { type: 'expression', priority: pr, formulae: [f], style: stil }; };
  function tabelle(blatt, titel, unter, stand, sp, fuss, kopfHoehe) {
    const wb = new ExcelJS.Workbook(); wb.creator = 'MX Check';
    const ws = wb.addWorksheet(blatt, { views: [{ showGridLines: false, state: 'frozen', ySplit: 5 }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '5:5', margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 } } });
    ws.headerFooter.oddFooter = '&L&8 ' + fuss.replace(/&/g, '&&') + '&R&8Seite &P von &N';
    const oben = function (r, t, o) { const c = ws.getCell(r, 1); c.value = t; c.font = schrift(o || {}); c.alignment = { vertical: 'middle' }; };
    oben(1, titel, { size: 18, bold: true }); ws.getRow(1).height = 30; oben(2, unter, { size: 11, color: { argb: SF.grau } }); oben(3, 'Stand');
    const s = ws.getCell(3, 2); s.value = datum(stand); s.numFmt = 'dd.mm.yyyy'; s.font = schrift(); s.alignment = { horizontal: 'left', vertical: 'middle' };
    sp.forEach(function (x, i) { const c = ws.getCell(5, i + 1); ws.getColumn(i + 1).width = x.b; c.value = x.t; c.font = schrift({ bold: true, color: { argb: 'FFFFFFFF' } }); c.fill = voll(SF.dunkel); c.border = RAHMEN; c.alignment = { wrapText: true, vertical: 'middle', horizontal: x.l ? 'left' : 'center', indent: x.l ? 1 : 0 }; });
    ws.getRow(5).height = kopfHoehe || 34;
    return { wb: wb, ws: ws, zeile: function (r, werte) {
      let hoch = 1; werte.forEach(function (w, i) {
        const c = ws.getCell(r, i + 1); c.value = w == null || w === '' ? null : w; c.font = schrift(); c.border = RAHMEN; c.alignment = { wrapText: !!sp[i].l, vertical: 'middle', horizontal: sp[i].l ? 'left' : 'center', indent: sp[i].l ? 1 : 0 };
        if (sp[i].l && typeof w === 'string') hoch = Math.max(hoch, Math.ceil(w.length * 1.1 / (sp[i].b - 3)));
      }); ws.getRow(r).height = 6 + 14 * hoch;
    }, text: function (r, t, o) { oben(r, t, Object.assign({ size: 9, color: { argb: SF.grau } }, o)); }, fertig: async function () { return new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }); } };
  }
  const AKKU_FUSS = ['Überbrückung = (Größe – I Alarm × 0,5 h) ÷ I Ruhe', 'Rot: Tausch überfällig oder Überbrückung unter Soll. Orange: Tausch in den nächsten 12 Monaten.'];
  // d: siehe akkuBlattDaten (akkus.js)
  async function akkuBlattXlsx(d) {
    const t = tabelle('Akkus', 'Akku-Übersicht', [d.kunde, d.adresse].filter(Boolean).join(', '), d.stand, [{ t: 'Einsatz', b: 13, l: 1 }, { t: 'Ort / Bestimmung', b: 32, l: 1 }, { t: 'Größe Ah\n(2 × 12 V)', b: 13 }, { t: 'Herstellung', b: 15 }, { t: 'Tausch bis', b: 13 }, { t: 'Störgruppe', b: 14 }, { t: 'Netzteil', b: 18, l: 1 }, { t: 'I Ruhe\nmA', b: 10 }, { t: 'I Alarm\nmA', b: 10 }, { t: 'gemessen am', b: 16 }, { t: 'Überbrückung\nh', b: 18 }, { t: 'Soll\nh', b: 8 }, { t: 'Bemerkung', b: 28, l: 1 }], d.kunde + ' · Akku-Übersicht');
    const ws = t.ws; let r = 5;
    d.zentralen.forEach(function (z) {
      r++; ws.getCell(r, 1).value = z.titel + (z.tp ? '   ' + z.tp : ''); ws.getRow(r).height = 20;
      for (let i = 1; i <= 13; i++) { const c = ws.getCell(r, i); c.fill = voll('FFECEEF1'); c.font = schrift({ bold: true }); c.border = { top: LINIE, bottom: LINIE, left: i === 1 ? LINIE : undefined, right: i === 13 ? LINIE : undefined }; c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }; }
      z.zeilen.forEach(function (v) {
        r++; const bis = v.einbau ? new Date(Date.UTC(+v.einbau.slice(0, 4) + 4, +v.einbau.slice(5, 7) - 1, 1)) : null;
        t.zeile(r, [v.einsatz, v.ort, v.ah, v.einbau ? datum(v.einbau) : null, bis ? { formula: 'EDATE(D' + r + ',48)', result: bis } : null, v.stoergruppe, v.netzteil, v.ir, v.ia, v.am ? datum(v.am) : null, v.std != null ? { formula: '(C' + r + '-I' + r + '/1000*0.5)/(H' + r + '/1000)', result: v.std } : v.stdText.replace('noch ', ''), v.soll, v.bemerkung]);
        ws.getCell(r, 4).numFmt = ws.getCell(r, 5).numFmt = 'mm"/"yyyy'; ws.getCell(r, 6).numFmt = '@'; ws.getCell(r, 10).numFmt = 'dd.mm.yyyy'; ws.getCell(r, 11).numFmt = '0.00';
      });
    });
    ws.addConditionalFormatting({ ref: 'E6:E' + r, rules: [bedingung('AND(ISNUMBER(E6),E6<=$B$3)', HINWEIS_ROT, 1), bedingung('AND(ISNUMBER(E6),E6>$B$3,E6<=EDATE($B$3,12))', HINWEIS_ORANGE, 2)] });
    ws.addConditionalFormatting({ ref: 'K6:K' + r, rules: [bedingung('AND(ISNUMBER(K6),K6<L6)', HINWEIS_ROT, 3)] });
    AKKU_FUSS.forEach(function (x, i) { t.text(r + 2 + i, x); }); return t.fertig();
  }
  function akkuBlattPdf(d) {
    const { jsPDF } = window.jspdf, doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }), M = 10, W = 297;
    const tag = function (x) { return x ? x.split('-').reverse().join('.') : ''; }, komma = function (x, n) { return x == null ? '' : (n ? x.toFixed(n) : String(x)).replace('.', ','); }, body = [];
    d.zentralen.forEach(function (z) {
      body.push([{ content: z.titel + (z.tp ? '   ' + z.tp : ''), colSpan: 13, styles: { fillColor: [236, 238, 241], fontStyle: 'bold', halign: 'left' } }]);
      z.zeilen.forEach(function (v) {
        const farbe = function (s) { return s === 'ueber' ? { fillColor: [254, 226, 226], textColor: [153, 27, 27], fontStyle: 'bold' } : s === 'bald' ? { fillColor: [255, 237, 213], textColor: [154, 52, 18], fontStyle: 'bold' } : {}; };
        body.push([v.einsatz, v.ort, komma(v.ah), v.einbauText, { content: v.bis, styles: farbe(v.bisStatus) }, v.stoergruppe, v.netzteil, komma(v.ir), komma(v.ia), tag(v.am), { content: v.std != null ? komma(v.std, 2) : v.stdText.replace('noch ', ''), styles: farbe(v.reicht === false ? 'ueber' : '') }, String(v.soll), v.bemerkung]);
      });
    });
    const breit = [18, 37, 18, 21, 19, 20, 25, 16, 16, 21, 24, 11, 31], links = [0, 1, 6, 12], spalten = {}; breit.forEach(function (b, i) { spalten[i] = { cellWidth: b, halign: links.indexOf(i) >= 0 ? 'left' : 'center' }; });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text('Akku-Übersicht', M, 15); doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text(doc.splitTextToSize([d.kunde, d.adresse].filter(Boolean).join(', '), 220)[0], M, 21.5); doc.text('Stand ' + tag(d.stand), W - M, 21.5, { align: 'right' });
    doc.autoTable({
      head: [['Einsatz', 'Ort / Bestimmung', 'Größe Ah\n(2 × 12 V)', 'Herstellung', 'Tausch bis', 'Störgruppe', 'Netzteil', 'I Ruhe\nmA', 'I Alarm\nmA', 'gemessen\nam', 'Überbrückung\nh', 'Soll\nh', 'Bemerkung']], body: body, startY: 26, margin: { left: M, right: M, top: 12, bottom: 14 }, theme: 'grid', rowPageBreak: 'avoid',
      styles: { fontSize: 8, cellPadding: { top: 1.4, bottom: 1.4, left: 2, right: 1.5 }, valign: 'middle', lineWidth: 0.15, lineColor: [191, 196, 204], textColor: [31, 35, 40] }, headStyles: { fillColor: [45, 45, 45], textColor: [255, 255, 255], fontStyle: 'bold' }, columnStyles: spalten,
      didParseCell: function (x) { if (x.section === 'head') x.cell.styles.halign = links.indexOf(x.column.index) >= 0 ? 'left' : 'center'; },
      didDrawPage: function (x) { doc.setFontSize(7); doc.setTextColor(120, 120, 120); doc.text('Seite ' + x.pageNumber, W - M, 203, { align: 'right' }); }
    });
    let y = doc.lastAutoTable.finalY + 6; if (y > 192) { doc.addPage(); y = 16; } doc.setFontSize(8); doc.setTextColor(95, 101, 110); AKKU_FUSS.forEach(function (x, i) { doc.text(x, M, y + i * 4.5); });
    return doc.output('blob');
  }
  // d: siehe bestellDaten (fristen.js), dazu je Zeile nr, faellig, ueber
  async function bestelllisteXlsx(d) {
    const t = tabelle('Bestellliste', 'Bestellliste', d.kunde + ' · ' + d.text, d.stand, [{ t: 'Anzahl', b: 11 }, { t: 'Artikel', b: 44, l: 1 }, { t: 'Art.-Nr.', b: 20, l: 1 }, { t: 'Für', b: 44, l: 1 }, { t: 'Fällig ab', b: 14 }], d.kunde + ' · Bestellliste', 26); let r = 5;
    d.zeilen.forEach(function (x) { r++; t.zeile(r, [x.n, x.name + (x.art ? ' (' + x.art + ')' : ''), x.nr, x.fuer, x.faellig]); t.ws.getCell(r, 3).numFmt = '@'; if (x.ueber) { const c = t.ws.getCell(r, 5); c.font = schrift({ bold: true, color: { argb: 'FF991B1B' } }); c.fill = voll(SF.hellrot); } });
    r++; if (!d.zeilen.length) t.text(r++, 'In diesem Zeitraum ist nichts fällig.');
    if (d.schwach.length) { t.text(++r, 'Akkus mit unzureichender Kapazität (oben nicht mitgezählt)', { size: 11, bold: true, color: { argb: SF.text } }); d.schwach.forEach(function (x) { t.text(++r, x.text, { size: 10, color: { argb: SF.text } }); }); r++; }
    if (d.ohne) t.text(++r, d.ohne + (d.ohne === 1 ? ' Melder hat kein Einbaudatum und fehlt' : ' Melder haben kein Einbaudatum und fehlen') + ' hier deshalb.');
    return t.fertig();
  }

  /*
   * Betriebsbuch einer AMX in die Vorlage AMX 5000 schreiben (1.10.0): ein Kopf, darunter fortlaufend eine Zeile je Prüfung.
   * Nur diese Funktion kennt das Layout. Ändert sich die Vorlage, bleiben die eingetragenen Werte (amx.js), wie sie sind.
   * d: { kunde, kuerzel, zentrale, ort, nr, typ, version, konfig, luefter, stoerung ('114' oder '114 / 115'), verzug, rohr: [{ ssd, empf, einbau, gruppe }, …],
   *      zeilen: [{ datum, volt, temp, anfang: [I, II], ende: [I, II], schmutz: [I, II], reset, uhr, alarm: [I, II], stoerung: [I, II], art, bem, name }] }
   */
  const AMX_TYP_ZEILE = { 5001: 7, 5002: 8, 5101: 9, 5102: 10 }, SSD_ZEILE = { 5005: 7, 5010: 8, 5020: 9 }, AMX_ZEILE1 = 22, AMX_ZEILEN = 31, AMX_HOEHE = 16.5;
  // Bemerkung (Arial 8) selbst umbrechen: Excel lässt den Text sonst bis an die rechte Linie laufen, einen Abstand rechts kennt es bei
  // linksbündigem Text nicht. Helvetica in jsPDF hat dieselben Zeichenbreiten wie Arial, das Feld ist innen etwa 88 pt breit.
  const AMX_BEM_PT = 80;
  function bemZeilen(t, doc) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8); return doc.splitTextToSize(String(t || '').replace(/\s+/g, ' ').trim(), AMX_BEM_PT); }
  async function amxBuchXlsx(d) {
    const zip = await JSZip.loadAsync(b64ToBytes(window.MX_VORLAGEN.amx)), path = 'xl/worksheets/sheet1.xml'; let xml = await zip.file(path).async('string');
    const setze = function (ref, v) { xml = setCell(xml, ref, numOrStr(v)); }, r1 = d.rohr[0] || {}, r2 = d.rohr[1] || {};
    setze('M2', d.kunde); setze('M3', d.zentrale); setze('T3', d.ort); setze('A14', d.nr);
    // Ein Typ, den die Vorlage nicht zum Ankreuzen hat, steht über der System-Nummer
    if (AMX_TYP_ZEILE[d.typ]) setze('P' + AMX_TYP_ZEILE[d.typ], 'x'); else if (d.typ) setze('A12', /^AMX/i.test(d.typ) ? d.typ : 'AMX ' + d.typ);
    if (SSD_ZEILE[r1.ssd]) setze('U' + SSD_ZEILE[r1.ssd], 'x'); if (SSD_ZEILE[r2.ssd]) setze('Z' + SSD_ZEILE[r2.ssd], 'x');
    setze('T10', r1.einbau); setze('Y10', r2.einbau); setze('F12', r1.gruppe); setze('F13', r2.gruppe); setze('F14', d.stoerung); setze('F15', d.verzug);
    setze('Y13', r1.empf); setze('Y14', r2.empf); setze('Y15', d.luefter); setze('R16', d.version); setze('Y16', d.konfig);
    // Liste: mindestens so viele Zeilen, wie auf die erste Seite passen, darunter geht sie einfach weiter
    // Hohe Zeilen mit langen Bemerkungen verdrängen leere, so bleibt es bei einer Seite, solange die Einträge darauf passen
    const x = function (v) { return v ? 'x' : ''; }, rows = [], merges = [], seite = AMX_ZEILEN * AMX_HOEHE, mass = new window.jspdf.jsPDF({ unit: 'pt' }); let hoehe = 0, n = 0;
    for (; n < d.zeilen.length || hoehe + AMX_HOEHE <= seite; n++) {
      const i = n;
      const r = AMX_ZEILE1 + i, z = d.zeilen[i], v = !z ? {} : { A: datumSerial(z.datum), B: z.volt, D: z.temp, E: z.anfang[0], F: z.anfang[1], G: z.ende[0], H: z.ende[1], I: x(z.reset), J: z.schmutz[0], K: z.schmutz[1], L: x(z.uhr), M: x(z.alarm[0]), N: x(z.alarm[1]), O: x(z.stoerung[0]), P: x(z.stoerung[1]), Q: z.art, S: z.bem, Y: z.name };
      const bem = bemZeilen(v.S, mass), ht = bem.length > 1 ? bem.length * 11 : AMX_HOEHE; hoehe += ht; if (v.S) v.S = bem.join('\n');
      rows.push('<row r="' + r + '" spans="1:26" ht="' + ht + '" customHeight="1">' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(function (c) { return cellXml(c + r, c === 'A' ? 225 : c >= 'S' && c <= 'X' ? 227 : 226, numOrStr(v[c])); }).join('') + '</row>');
      ['B' + r + ':C' + r, 'Q' + r + ':R' + r, 'S' + r + ':X' + r, 'Y' + r + ':Z' + r].forEach(function (m) { merges.push('<mergeCell ref="' + m + '"/>'); });
    }
    xml = xml.replace('</sheetData>', rows.join('') + '</sheetData>').replace(/<mergeCells count="\d+">/, '<mergeCells>').replace('</mergeCells>', merges.join('') + '</mergeCells>').replace(/<dimension ref="[^"]*"\/>/, '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:Z' + (AMX_ZEILE1 + n - 1) + '"/>').replace('<pageSetup ', '<pageSetup fitToHeight="0" ');
    if (hoehe > seite) xml = xml.replace(/(<pageSetup [^>]*\/>)/, '$1<headerFooter><oddFooter>&amp;R&amp;8 ' + esc([String(d.kunde || '').slice(0, 90), d.kuerzel, 'AMX ' + (d.nr || '')].filter(Boolean).join(' · ').replace(/&/g, '&&')) + ' · Seite &amp;P von &amp;N</oddFooter></headerFooter>');
    zip.file(path, xml);
    // Druck: eine Seite breit. Geht die Liste über eine Seite hinaus, steht der Tabellenkopf auch auf den nächsten
    const w = 'xl/workbook.xml', name = function (t, b) { return '<definedName name="_xlnm.' + t + '" localSheetId="0">Betriebsbuch!' + b + '</definedName>'; };
    zip.file(w, (await zip.file(w).async('string')).replace('</sheets>', '</sheets><definedNames>' + name('Print_Area', '$A$1:$Z$' + (AMX_ZEILE1 + n - 1)) + (hoehe > seite ? name('Print_Titles', '$18:$21') : '') + '</definedNames>'));
    return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' });
  }
  function datumSerial(v) { const m = String(v || '').match(/^(\d{4})-(\d\d)-(\d\d)$/); return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) + 25569 : ''; }

  window.MXExport = { geprueftText: geprueftText, prueflisteXlsx: prueflisteXlsx, amxBuchXlsx: amxBuchXlsx, prueflistePdf: prueflistePdf, stundenXlsx: stundenXlsx, akkuBlattXlsx: akkuBlattXlsx, akkuBlattPdf: akkuBlattPdf, bestelllisteXlsx: bestelllisteXlsx, einbauSerial: einbauSerial };
})();
