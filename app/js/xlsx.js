/* ============ Excel ============
   The phone carries no Excel library, so the app writes and reads .xlsx itself.
   A template is a real workbook he opens in Excel, and the import reads back
   what Excel saved: numbers stay numbers, text stays text, and a date Excel
   turned into a serial number comes back as a date. */
const Xlsx = (() => {
  const zip = () => (typeof fflate !== 'undefined' ? fflate : null);

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const unesc = (s) => String(s == null ? '' : s)
    .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

  const colName = (i) => { let s = ''; let n = i + 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const colIndex = (letters) => { let n = 0; for (const ch of String(letters)) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };

  /* ---- writing ---- */
  const cellXml = (cell, ref, header) => {
    const s = header ? ' s="1"' : '';
    if (cell == null) return '';
    if (typeof cell === 'object') {
      if (cell.n != null && cell.n !== '' && isFinite(Number(cell.n))) return `<c r="${ref}"${s}><v>${Number(cell.n)}</v></c>`;
      const v = cell.v;
      if (v == null || v === '') return '';
      return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    }
    if (typeof cell === 'number' && isFinite(cell)) return `<c r="${ref}"${s}><v>${cell}</v></c>`;
    if (cell === '') return '';
    return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(cell)}</t></is></c>`;
  };

  const sheetXml = (rows) => {
    const body = rows.map((row, r) => {
      const cells = (row || []).map((cell, c) => cellXml(cell, colName(c) + (r + 1), r === 0)).join('');
      return `<row r="${r + 1}">${cells}</row>`;
    }).join('');
    const widths = (rows[0] || []).map((_, c) => `<col min="${c + 1}" max="${c + 1}" width="${c === 0 ? 14 : 18}" customWidth="1"/>`).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><outlinePr/></sheetPr><dimension ref="A1"/><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/>${widths ? '<cols>' + widths + '</cols>' : ''}<sheetData>${body}</sheetData></worksheet>`;
  };

  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  const safeName = (name) => String(name || 'ورقة').replace(/[\[\]\*\/\\\?:]/g, ' ').slice(0, 31) || 'ورقة';

  /* rows: array of arrays. A cell is a string, a number, or {n: number} / {v: text}. */
  const write = (rows, sheetName) => {
    const f = zip();
    if (!f) throw new Error('zip');
    const name = safeName(sheetName);
    const files = {
      '[Content_Types].xml': f.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`),
      '_rels/.rels': f.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
      'xl/workbook.xml': f.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${esc(name)}" sheetId="1" r:id="rId1"/></sheets></workbook>`),
      'xl/_rels/workbook.xml.rels': f.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
      'xl/styles.xml': f.strToU8(STYLES),
      'xl/worksheets/sheet1.xml': f.strToU8(sheetXml(rows || []))
    };
    return f.zipSync(files, { level: 0 });
  };

  /* ---- reading ---- */
  const bytesOf = (data) => {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (typeof data === 'string') return base64ToBytes(data);
    return new Uint8Array(data || []);
  };

  const base64ToBytes = (b64) => {
    const clean = String(b64 || '').replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
    const bin = (typeof atob === 'function') ? atob(clean) : '';
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };

  const bytesToBase64 = (bytes) => {
    let s = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    return btoa(s);
  };

  /* every sheet in the book, by name and in workbook order. Excel puts the sheets
     in workbook.xml and points at the file through the rels, so both are read. */
  const readBook = (data) => {
    const f = zip();
    if (!f) throw new Error('zip');
    const files = f.unzipSync(bytesOf(data));
    const names = Object.keys(files);
    const pick = (re) => names.filter((n) => re.test(n)).sort()[0];

    const shared = [];
    const ssName = pick(/^xl\/sharedStrings\.xml$/i);
    if (ssName) {
      const xml = f.strFromU8(files[ssName]);
      (xml.match(/<si\b[\s\S]*?<\/si>|<si\/>/g) || []).forEach((si) => {
        const ts = si.match(/<t\b[^>]*>[\s\S]*?<\/t>/g) || [];
        shared.push(ts.map((t) => unesc(t.replace(/<[^>]*>/g, ''))).join(''));
      });
    }

    const parseSheet = (xml) => {
      const rows = [];
      const rowBlocks = xml.match(/<row\b[\s\S]*?(?:<\/row>|\/>)/g) || [];
      rowBlocks.forEach((rowXml, seq) => {
        const rAttr = Number((rowXml.match(/<row\b[^>]*\br="(\d+)"/) || [])[1]);
        const rowNo = rAttr || (seq + 1);
        const cells = [];
        let auto = 0;
        const cellBlocks = rowXml.match(/<c\b[\s\S]*?(?:<\/c>|\/>)/g) || [];
        cellBlocks.forEach((cx) => {
          const ref = (cx.match(/<c\b[^>]*\br="([A-Z]+)\d+"/) || [])[1];
          const at = ref ? colIndex(ref) : auto;
          auto = at + 1;
          const t = (cx.match(/<c\b[^>]*\bt="([^"]+)"/) || [])[1] || '';
          let val = '';
          if (t === 'inlineStr') {
            const ts = cx.match(/<t\b[^>]*>[\s\S]*?<\/t>/g) || [];
            val = ts.map((x) => unesc(x.replace(/<[^>]*>/g, ''))).join('');
          } else if (t === 's') {
            const v = (cx.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
            val = shared[Number(v)] != null ? shared[Number(v)] : '';
          } else {
            val = unesc((cx.match(/<v>([\s\S]*?)<\/v>/) || [])[1] || '');
          }
          cells[at] = val;
        });
        for (let i = 0; i < cells.length; i++) if (cells[i] == null) cells[i] = '';
        rows[rowNo - 1] = cells;
      });
      for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
      return rows;
    };

    /* workbook order: name -> rId -> target file */
    const wbName = pick(/^xl\/workbook\.xml$/i);
    const relName = pick(/^xl\/_rels\/workbook\.xml\.rels$/i);
    const rels = {};
    if (relName) {
      const rx = f.strFromU8(files[relName]);
      (rx.match(/<Relationship\b[^>]*>/g) || []).forEach((tag) => {
        const id = (tag.match(/\bId="([^"]+)"/) || [])[1];
        const target = (tag.match(/\bTarget="([^"]+)"/) || [])[1];
        if (id && target) rels[id] = 'xl/' + String(target).replace(/^\.?\//, '');
      });
    }
    const out = [];
    if (wbName) {
      const wb = f.strFromU8(files[wbName]);
      (wb.match(/<sheet\b[^>]*>/g) || []).forEach((tag) => {
        const name = unesc((tag.match(/\bname="([^"]*)"/) || [])[1] || '');
        const rid = (tag.match(/\br:id="([^"]+)"/) || [])[1];
        const file = rels[rid];
        if (file && files[file]) out.push({ name: name || ('ورقة ' + (out.length + 1)), rows: parseSheet(f.strFromU8(files[file])) });
      });
    }
    if (!out.length) {
      const shName = pick(/^xl\/worksheets\/sheet\d+\.xml$/i);
      if (!shName) throw new Error('sheet');
      out.push({ name: 'ورقة 1', rows: parseSheet(f.strFromU8(files[shName])) });
    }
    return out;
  };

  /* rows come back with their sheet row number kept: rows[0] is row 1. */
  const read = (data) => {
    const book = readBook(data);
    return book[0].rows;
  };
  return { write, read, readBook, bytesToBase64, base64ToBytes };
})();
