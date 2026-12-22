/* MX Check – Exporte: Melderprüfliste (Original-Excel + PDF), Stundenberechnung (Excel) */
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
  // Zellformat nr kopieren, dazu „An Zellgröße anpassen“ (shrinkToFit); Rückgabe: neue styles.xml und Nummer der Kopie
  function stilKlein(stile, nr) {
    const block = (stile.match(/<cellXfs[^>]*>[\s\S]*?<\/cellXfs>/) || [''])[0]; const xfs = block.match(/<xf\b[^>]*\/>|<xf\b[^>]*>[\s\S]*?<\/xf>/g) || [];
    let xf = xfs[nr]; if (!xf) return null;
    if (/<alignment\b/.test(xf)) xf = xf.replace('<alignment', '<alignment shrinkToFit="1"');
    else if (/^<xf[^>]*\/>$/.test(xf)) xf = xf.replace('/>', '><alignment shrinkToFit="1"/></xf>');
    else xf = xf.replace('>', '><alignment shrinkToFit="1"/>');
    if (!/applyAlignment=/.test(xf)) xf = xf.replace('<xf', '<xf applyAlignment="1"');
    return { nr: xfs.length, xml: stile.replace(block, function () { return block.replace(/count="\d+"/, 'count="' + (xfs.length + 1) + '"').replace('</cellXfs>', xf + '</cellXfs>'); }) };
  }
  function numOrStr(v) {
    if (v === '' || v == null) return '';
    if (typeof v === 'number') return v;
    const s = String(v).trim();
    if (/^0\d/.test(s)) return s; // führende Nullen behalten (z. B. 012345)
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : s;
  }

  // „Geprüft durch“: Namen, solange sie im PDF in einer Zeile mit mindestens 4,5 pt Platz haben, sonst Kürzel (wenn bekannt).
  // Excel nimmt denselben Text, damit beide Dateien gleich sind; dort ist das Feld etwas breiter.
  const GEPRUEFT_MM = 18.6, GEPRUEFT_PT = 4.5;
  function geprueftText(d, doc) {
    const t = String(d.geprueft || ''); if (!t || !d.geprueftKurz) return t;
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
  async function prueflisteXlsx(info, quartale, zeilen) {
    const zip = await JSZip.loadAsync(b64ToBytes(window.MX_VORLAGEN.pruefliste));
    const path = 'xl/worksheets/sheet1.xml';
    let xml = await zip.file(path).async('string');

    // Kopf
    xml = setCell(xml, 'D5', info.objekt || '');
    xml = setCell(xml, 'D8', '6-');
    xml = setCell(xml, 'E8', numOrStr(info.tp && info.tp.nr));
    xml = setCell(xml, 'G8', numOrStr(info.tp && info.tp.bereich));
    xml = setCell(xml, 'H8', numOrStr(info.tp && info.tp.suffix));
    xml = setCell(xml, 'I8', info.tp && info.tp.extra || '');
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

    // Zeitraum und „Geprüft durch“: „An Zellgröße anpassen“, sonst schneidet das Nachbarfeld langen Text ab (Maße bleiben wie in der Vorlage)
    let stile = await zip.file('xl/styles.xml').async('string');
    const passend = {};
    ['L', 'N', 'O', 'P'].forEach(function (c) { [qRows.zeitraum, qRows.geprueft].forEach(function (z) {
      xml = xml.replace(new RegExp('(<c r="' + c + z + '"[^>]*? s=")(\\d+)"'), function (all, vor, alt) {
        if (passend[alt] == null) { const neu = stilKlein(stile, +alt); if (!neu) return all; stile = neu.xml; passend[alt] = neu.nr; }
        return vor + passend[alt] + '"';
      });
    }); });
    zip.file('xl/styles.xml', stile);

    // Tabellenzeilen ab 21
    const styles = { B: 9, C: 9, D: 10, E: 10, F: 52, G: 53, H: 52, I: 54, J: 11, K: 12, L: 13, M: 14, N: 10, O: 10, P: 10, Q: 15 };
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
      Object.keys(styles).forEach(function (c) { cells += cellXml(c + rn, styles[c], vals[c]); });
      rowsXml.push('<row r="' + rn + '" spans="1:19">' + cells + '</row>');
    });
    const last = 20 + list.length;
    // alte Zeilen >= 21 entfernen
    xml = xml.replace(/<row r="(\d+)"[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g, function (all, n) { return +n >= 21 ? '' : all; });
    xml = xml.replace('</sheetData>', rowsXml.join('') + '</sheetData>');
    xml = xml.replace(/<dimension ref="[^"]*"\/>/, '<dimension ref="A1:S' + last + '"/>');
    xml = xml.replace(/<selection [^>]*\/>/, '<selection pane="bottomLeft" activeCell="B21" sqref="B21"/>');
    zip.file(path, xml);

    // Tabelle + Druckbereich anpassen
    const tPath = 'xl/tables/table1.xml';
    let t = await zip.file(tPath).async('string');
    t = t.replace(/ref="B20:Q\d+"/g, 'ref="B20:Q' + last + '"');
    zip.file(tPath, t);
    let wb = await zip.file('xl/workbook.xml').async('string');
    wb = wb.replace(/Tabelle1!\$A\$1:\$R\$\d+/, 'Tabelle1!$A$1:$R$' + (last + 1));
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
        doc.setFontSize(7); doc.setTextColor(120, 120, 120);
        doc.text('Seite ' + d.pageNumber, W - M, 205, { align: 'right' });
      }
    });
    return doc.output('blob');
  }

  /* Stundenberechnung als Excel (Aufbau wie die bisherige Vorlage) */
  function hhmmToFrac(s) { const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/); return m ? (+m[1] * 60 + +m[2]) / 1440 : null; }
  async function stundenXlsx(a) {
    // a: {objekt, art, beginn, ende, positionen:[{zentrale, anlage, anlagennummer, auftragsnummer, vorgabe, id}], mitarbeiter:[{id,name}], zeiten:[{datum,mitarbeiterId,positionId,von,bis,pauseMin,std}], tage:[ISO-Daten]}
    const wb = new ExcelJS.Workbook();
    wb.creator = 'MX Check';
    const bold = { bold: true };
    const thin = { style: 'thin', color: { argb: 'FFBFBFBF' } };
    const border = { top: thin, left: thin, bottom: thin, right: thin };
    const headFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2D2D2D' } };
    const toDate = function (iso) { const p = iso.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); };

    const sum = {}; // sum[posId][maId]
    a.zeiten.forEach(function (z) { sum[z.positionId] = sum[z.positionId] || {}; sum[z.positionId][z.mitarbeiterId] = (sum[z.positionId][z.mitarbeiterId] || 0) + (z.std || 0); });

    const g = wb.addWorksheet('Gesamtübersicht', { views: [{ state: 'frozen', ySplit: 5 }] });
    g.getCell('A1').value = 'Objekt:'; g.getCell('A1').font = bold; g.getCell('B1').value = a.objekt;
    g.getCell('A2').value = 'Insp. / Wartung:'; g.getCell('A2').font = bold; g.getCell('B2').value = a.art;
    g.getCell('D1').value = 'Beginn'; g.getCell('E1').value = 'Ende'; g.getCell('D1').font = bold; g.getCell('E1').font = bold;
    if (a.beginn) { g.getCell('D2').value = toDate(a.beginn); g.getCell('D2').numFmt = 'dd.mm.yyyy'; }
    if (a.ende) { g.getCell('E2').value = toDate(a.ende); g.getCell('E2').numFmt = 'dd.mm.yyyy'; }
    const hdr = ['Zentrale', 'Anlage', 'Techn. Platz', 'Auftragsnummer', 'Stundenvorgabe', 'Reststunden', 'Gesamtstunden', ''].concat(a.mitarbeiter.map(function (m) { return m.name; }));
    const hr = g.getRow(5); hdr.forEach(function (h, i) { const c = hr.getCell(i + 1); c.value = h; if (h) { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = headFill; c.alignment = { wrapText: true, vertical: 'middle' }; } });
    hr.height = 30;
    let r = 7;
    const first = r;
    a.positionen.forEach(function (p) {
      const row = g.getRow(r);
      row.getCell(1).value = p.zentrale; row.getCell(2).value = p.anlage; row.getCell(3).value = p.anlagennummer; row.getCell(4).value = p.auftragsnummer;
      row.getCell(5).value = p.vorgabe === '' || p.vorgabe == null ? null : Number(p.vorgabe);
      const L = function (c) { return g.getColumn(c).letter; };
      row.getCell(6).value = { formula: L(5) + r + '-' + L(7) + r };
      row.getCell(7).value = a.mitarbeiter.length ? { formula: 'SUM(' + L(9) + r + ':' + L(8 + a.mitarbeiter.length) + r + ')' } : 0;
      a.mitarbeiter.forEach(function (m, i) { const v = (sum[p.id] || {})[m.id]; row.getCell(9 + i).value = v ? Math.round(v * 100) / 100 : null; });
      for (let c = 1; c <= 8 + a.mitarbeiter.length; c++) { if (c !== 8) { row.getCell(c).border = border; if (c >= 5) row.getCell(c).numFmt = '0.00'; } }
      r++;
    });
    const tot = g.getRow(r + 1);
    tot.getCell(1).value = 'Gesamt:'; tot.getCell(1).font = bold;
    [5, 6, 7].concat(a.mitarbeiter.map(function (m, i) { return 9 + i; })).forEach(function (c) {
      const L = g.getColumn(c).letter; tot.getCell(c).value = { formula: 'SUM(' + L + first + ':' + L + (r - 1) + ')' }; tot.getCell(c).font = bold; tot.getCell(c).numFmt = '0.00';
    });
    g.getColumn(1).width = 16; g.getColumn(2).width = 30; [3, 4].forEach(function (c) { g.getColumn(c).width = 16; }); [5, 6, 7].forEach(function (c) { g.getColumn(c).width = 13; });
    g.getColumn(8).width = 2; a.mitarbeiter.forEach(function (m, i) { g.getColumn(9 + i).width = 13; });

    // Blatt je Mitarbeiter
    a.mitarbeiter.forEach(function (m) {
      const zs = a.zeiten.filter(function (z) { return z.mitarbeiterId === m.id; });
      const ws = wb.addWorksheet(m.name.substring(0, 31).replace(/[\\\/\?\*\[\]:]/g, ' '), { views: [{ state: 'frozen', xSplit: 3, ySplit: 5 }] });
      ws.getCell('A1').value = 'Mitarbeiter:'; ws.getCell('A1').font = bold; ws.getCell('B1').value = m.name; ws.getCell('B1').font = bold;
      ws.getCell('A3').value = 'Zentrale'; ws.getCell('B3').value = 'Anlage'; ws.getCell('C3').value = 'Gesamtstunden';
      ['A3', 'B3', 'C3'].forEach(function (k) { ws.getCell(k).font = { bold: true, color: { argb: 'FFFFFFFF' } }; ws.getCell(k).fill = headFill; });
      const tage = a.tage;
      tage.forEach(function (d, i) {
        const c0 = 4 + i * 4;
        if (i % 5 === 0) { ws.getRow(3).getCell(c0).value = 'Woche ' + (Math.floor(i / 5) + 1); ws.getRow(3).getCell(c0).font = bold; }
        ws.mergeCells(4, c0, 4, c0 + 3);
        const dc = ws.getRow(4).getCell(c0); dc.value = toDate(d); dc.numFmt = 'ddd dd.mm.yyyy'; dc.alignment = { horizontal: 'center' }; dc.font = bold;
        ['Von', 'Bis', 'Pause', 'Std.'].forEach(function (t, k) { const c = ws.getRow(5).getCell(c0 + k); c.value = t; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFF0000' } }; c.alignment = { horizontal: 'center' }; });
        for (let k = 0; k < 4; k++) ws.getColumn(c0 + k).width = 7;
      });
      a.positionen.forEach(function (p, pi) {
        const rn = 6 + pi; const row = ws.getRow(rn);
        row.getCell(1).value = p.zentrale; row.getCell(2).value = p.anlage;
        const stdCells = [];
        tage.forEach(function (d, i) {
          const c0 = 4 + i * 4;
          const e = zs.filter(function (z) { return z.datum === d && z.positionId === p.id; });
          if (!e.length) return;
          const von = e.map(function (z) { return z.von; }).sort()[0];
          const bis = e.map(function (z) { return z.bis; }).sort().slice(-1)[0];
          const pause = e.reduce(function (s, z) { return s + (Number(z.pauseMin) || 0); }, 0);
          const std = e.reduce(function (s, z) { return s + (z.std || 0); }, 0);
          const cv = row.getCell(c0), cb = row.getCell(c0 + 1), cp = row.getCell(c0 + 2), cs = row.getCell(c0 + 3);
          cv.value = hhmmToFrac(von); cv.numFmt = 'hh:mm';
          cb.value = hhmmToFrac(bis); cb.numFmt = 'hh:mm';
          cp.value = pause / 1440; cp.numFmt = 'hh:mm';
          cs.value = Math.round(std * 100) / 100; cs.numFmt = '0.00';
        });
        tage.forEach(function (d, i) { stdCells.push(ws.getColumn(4 + i * 4 + 3).letter + rn); });
        row.getCell(3).value = stdCells.length ? { formula: 'SUM(' + stdCells.join(',') + ')' } : 0; row.getCell(3).numFmt = '0.00'; row.getCell(3).font = bold;
      });
      ws.getColumn(1).width = 14; ws.getColumn(2).width = 28; ws.getColumn(3).width = 14;
    });
    const buf = await wb.xlsx.writeBuffer();
    return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  window.MXExport = { prueflisteXlsx: prueflisteXlsx, prueflistePdf: prueflistePdf, stundenXlsx: stundenXlsx, einbauSerial: einbauSerial };
})();
