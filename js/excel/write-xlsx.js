/* Tạo file .xlsx ngay trên máy: đóng gói ZIP (không nén) và các phần XML tối thiểu của Excel. */
(function (App) {
  "use strict";

  const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const NS_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const NS_PKG = "http://schemas.openxmlformats.org/package/2006";
  const MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml";

  /* ---------- ZIP ---------- */
  function crc32(bytes) {
    let crc = -1;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return (crc ^ -1) >>> 0;
  }

  /* fields: danh sách [số byte, giá trị] ghi theo thứ tự little-endian. */
  function record(fields) {
    const bytes = new Uint8Array(fields.reduce((n, [size]) => n + size, 0));
    const view = new DataView(bytes.buffer);
    let offset = 0;
    for (const [size, value] of fields) {
      if (size === 4) view.setUint32(offset, value, true);
      else view.setUint16(offset, value, true);
      offset += size;
    }
    return bytes;
  }

  function zip(files) {
    const encoder = new TextEncoder();
    const now = new Date();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const local = [];
    const central = [];
    let offset = 0;
    for (const [path, content] of Object.entries(files)) {
      const name = encoder.encode(path);
      const data = encoder.encode(content);
      // Phần chung của đầu mục cục bộ và thư mục trung tâm: phiên bản, cờ UTF-8, không nén, giờ, ngày, CRC, cỡ, độ dài tên.
      const common = [
        [2, 20],
        [2, 0x0800],
        [2, 0],
        [2, time],
        [2, date],
        [4, crc32(data)],
        [4, data.length],
        [4, data.length],
        [2, name.length],
        [2, 0],
      ];
      const header = record([[4, 0x04034b50], ...common]);
      local.push(header, name, data);
      central.push(record([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), name);
      offset += header.length + name.length + data.length;
    }
    const centralSize = central.reduce((n, part) => n + part.length, 0);
    const count = Object.keys(files).length;
    const end = record([
      [4, 0x06054b50],
      [2, 0],
      [2, 0],
      [2, count],
      [2, count],
      [4, centralSize],
      [4, offset],
      [2, 0],
    ]);
    return new Blob([...local, ...central, end], { type: `${MIME}.sheet` });
  }

  /* ---------- Kiểu ô ---------- */
  const font = (size, extra = "") =>
    `<font>${extra}<sz val="${size}"/><name val="Times New Roman"/><family val="1"/></font>`;
  const FONTS = {
    normal: font(12),
    bold: font(12, "<b/>"),
    title: font(15, "<b/>"),
    note: font(11, "<i/>"),
    letter: font(13),
    letterBold: font(13, "<b/>"),
    letterLine: font(13, "<b/><u/>"),
    letterItalic: font(13, "<i/>"),
  };
  const FONT_NAMES = Object.keys(FONTS);
  const NUMBER_FORMAT = { general: 0, integer: 3, percent: 10 };

  const STYLES = {
    text: { font: "normal", align: "left" },
    center: { font: "normal", align: "center" },
    number: { font: "normal", align: "right", format: "integer" },
    percent: { font: "normal", align: "center", format: "percent" },
    header: { font: "bold", align: "center", wrap: true },
    boldText: { font: "bold", align: "left" },
    boldCenter: { font: "bold", align: "center" },
    boldNumber: { font: "bold", align: "right", format: "integer" },
    title: { font: "title", align: "center", plain: true },
    note: { font: "note", align: "left", plain: true },
    noteRight: { font: "note", align: "right", plain: true },
    plain: { font: "normal", align: "left", plain: true },
    letter: { font: "letter", align: "center", plain: true },
    letterBold: { font: "letterBold", align: "center", plain: true },
    letterLine: { font: "letterLine", align: "center", plain: true },
    letterItalic: { font: "letterItalic", align: "center", plain: true },
  };
  const STYLE_NAMES = Object.keys(STYLES);

  function stylesXml() {
    const side = (name) => `<${name} style="thin"><color rgb="FFBFBFBF"/></${name}>`;
    const xfs = STYLE_NAMES.map((name) => {
      const s = STYLES[name];
      return (
        `<xf numFmtId="${NUMBER_FORMAT[s.format || "general"]}" fontId="${FONT_NAMES.indexOf(s.font)}" fillId="0" ` +
        `borderId="${s.plain ? 0 : 1}" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1">` +
        `<alignment horizontal="${s.align}" vertical="center"${s.wrap ? ' wrapText="1"' : ""}/></xf>`
      );
    }).join("");
    return (
      `${XML_HEAD}<styleSheet xmlns="${NS_MAIN}">` +
      `<fonts count="${FONT_NAMES.length}">${Object.values(FONTS).join("")}</fonts>` +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' +
      `<border>${["left", "right", "top", "bottom"].map(side).join("")}<diagonal/></border></borders>` +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      `<cellXfs count="${STYLE_NAMES.length}">${xfs}</cellXfs>` +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
    );
  }

  /* ---------- Trang tính ---------- */
  function columnName(number) {
    let name = "";
    for (let n = number; n; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    return name;
  }

  function cellXml(ref, value, style) {
    const s = STYLE_NAMES.indexOf(style);
    if (App.isNil(value) || value === "") return `<c r="${ref}" s="${s}"/>`;
    if (typeof value === "number") return `<c r="${ref}" s="${s}"><v>${value}</v></c>`;
    return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${App.esc(value)}</t></is></c>`;
  }

  /* sheet: { name, widths, rows: [{ cells, style, height }], merges, freeze: "C5" (không bắt buộc),
     repeat: [dòng đầu, dòng cuối] của tiêu đề bảng, in lại ở mọi trang (không bắt buộc) }
     style là tên kiểu dùng cho cả dòng, hoặc mảng tên kiểu theo từng cột. */
  function sheetXml(sheet) {
    const rows = sheet.rows.map((row, r) => {
      const cells = row.cells.map((value, c) =>
        cellXml(columnName(c + 1) + (r + 1), value, Array.isArray(row.style) ? row.style[c] : row.style),
      );
      const height = row.height ? ` ht="${row.height}" customHeight="1"` : "";
      return `<row r="${r + 1}"${height}>${cells.join("")}</row>`;
    });
    const cols = sheet.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`);
    const [, freezeCol, freezeRow] = /^([A-Z]+)(\d+)$/.exec(sheet.freeze || "") || [];
    const pane = !freezeCol
      ? ""
      : `<pane xSplit="${freezeCol.charCodeAt(0) - 65}" ySplit="${freezeRow - 1}" topLeftCell="${sheet.freeze}" ` +
        'activePane="bottomRight" state="frozen"/>' +
        `<selection pane="bottomRight" activeCell="${sheet.freeze}" sqref="${sheet.freeze}"/>`;
    return (
      `${XML_HEAD}<worksheet xmlns="${NS_MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
      `<dimension ref="A1:${columnName(sheet.widths.length)}${rows.length}"/>` +
      `<sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews>` +
      `<sheetFormatPr defaultRowHeight="21"/><cols>${cols.join("")}</cols><sheetData>${rows.join("")}</sheetData>` +
      `<mergeCells count="${sheet.merges.length}">${sheet.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` +
      '<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>' +
      '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
      '<headerFooter differentFirst="1"><oddHeader>&amp;C&amp;P</oddHeader></headerFooter></worksheet>'
    );
  }

  /* Tiêu đề bảng được in lại ở đầu mỗi trang giấy. */
  function printTitles(sheets) {
    const names = sheets.map(({ name, repeat }, i) =>
      repeat
        ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${App.esc(`'${name}'!$${repeat[0]}:$${repeat[1]}`)}</definedName>`
        : "",
    );
    return names.some(Boolean) ? `<definedNames>${names.join("")}</definedNames>` : "";
  }

  function buildWorkbook(sheets) {
    const override = (part, type) => `<Override PartName="/xl/${part}.xml" ContentType="${MIME}.${type}+xml"/>`;
    const relation = (id, type, target) =>
      `<Relationship Id="rId${id}" Type="${NS_REL}/${type}" Target="${target}"/>`;
    const relations = (items) =>
      `${XML_HEAD}<Relationships xmlns="${NS_PKG}/relationships">${items.join("")}</Relationships>`;

    const files = {
      "[Content_Types].xml":
        `${XML_HEAD}<Types xmlns="${NS_PKG}/content-types">` +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        override("workbook", "sheet.main") +
        override("styles", "styles") +
        sheets.map((_, i) => override(`worksheets/sheet${i + 1}`, "worksheet")).join("") +
        "</Types>",
      "_rels/.rels": relations([relation(1, "officeDocument", "xl/workbook.xml")]),
      "xl/workbook.xml":
        `${XML_HEAD}<workbook xmlns="${NS_MAIN}" xmlns:r="${NS_REL}"><sheets>` +
        sheets.map((s, i) => `<sheet name="${App.esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") +
        "</sheets>" +
        printTitles(sheets) +
        "</workbook>",
      "xl/_rels/workbook.xml.rels": relations([
        ...sheets.map((_, i) => relation(i + 1, "worksheet", `worksheets/sheet${i + 1}.xml`)),
        relation(sheets.length + 1, "styles", "styles.xml"),
      ]),
      "xl/styles.xml": stylesXml(),
    };
    sheets.forEach((sheet, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(sheet)));
    return zip(files);
  }

  App.excel = { ...App.excel, columnName, buildWorkbook };
})((window.TNCN = window.TNCN || {}));
