/* Nội dung các file Excel xuất ra: bảng thuế 18 cột (tháng, năm) và danh sách người hưởng lương trong năm.
   Mỗi trang tính trình bày như một văn bản: đơn vị, Quốc hiệu, địa danh và ngày, tên bảng, danh sách, chữ ký.
   report: { parent, unit, place, date, signers, title, period, filterText, yearly } */
(function (App) {
  "use strict";

  const TAX_HEADERS = [
    [
      "Số TT",
      "Họ và tên",
      "Thu nhập chịu thuế",
      "",
      "",
      "",
      "Các khoản giảm trừ",
      "",
      "",
      "",
      "",
      "Thu nhập tính thuế",
      "Thuế suất (%)",
      "Số tiền phải nộp",
      "",
      "",
      "Tiền thuế đã nộp",
      "Tiền thuế còn phải nộp",
    ],
    [
      "",
      "",
      "Tổng số",
      "Trong đó",
      "",
      "",
      "Tổng số",
      "Trong đó",
      "",
      "",
      "",
      "",
      "",
      "Tổng số",
      "Giảm thuế",
      "Thực tế nộp",
      "",
      "",
    ],
    [
      "",
      "",
      "",
      "Lương, phụ cấp",
      "Thưởng",
      "Khác",
      "",
      "Cho bản thân",
      "Cho người phụ thuộc",
      "BHXH, BHYT",
      "Khác",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ],
    [1, 2, "3=4+5+6", 4, 5, 6, "7=8+9+10+11", 8, 9, 10, 11, "12=3-7", 13, 14, 15, "16=14-15", 17, "18=16-17"],
  ];
  const TAX_HEADER_HEIGHTS = [30, 25, 42, 22];
  const TAX_MERGES = [
    "A1:A3",
    "B1:B3",
    "C1:F1",
    "G1:K1",
    "L1:L3",
    "M1:M3",
    "N1:P1",
    "Q1:Q3",
    "R1:R3",
    "C2:C3",
    "D2:F2",
    "G2:G3",
    "H2:K2",
    "N2:N3",
    "O2:O3",
    "P2:P3",
  ];
  const TAX_WIDTHS = [6, 27, 16, 16, 14, 12, 16, 16, 15, 14, 9, 16, 9, 13, 11, 13, 13, 13];
  const BEFORE_RATE = [
    "totalIncome",
    "salary",
    "bonus",
    "otherIncome",
    "deductions",
    "personal",
    "dependent",
    "insurance",
    "otherDeduction",
    "taxable",
  ];
  const AFTER_RATE = ["taxTotal", "reduction", "actual", "paid"];

  const ROW_STYLE = ["center", "text", ...Array(10).fill("number"), "percent", ...Array(5).fill("number")];
  const MISSING_STYLE = ["center", "text", ...Array(16).fill("text")];
  const SUM_STYLE = ["boldText", "boldText", ...Array(16).fill("boldNumber")];

  /* Cột 18 của bảng năm là số thuế được hoàn, thay cho số còn phải nộp của bảng tháng. */
  const YEAR_LAST_COLUMN = { "Tiền thuế còn phải nộp": "Hoàn thuế", "18=16-17": "18=17-16" };

  /* ---------- Phần đầu và phần ký, dùng chung cho mọi trang tính ---------- */
  const { columnName } = App.excel;

  /* Một dòng chữ không kẻ khung. parts: [[cột đầu, cột cuối, nội dung, kiểu]], cột tính từ 1. */
  function addTextRow(sheet, parts, height) {
    const cells = Array(sheet.widths.length).fill("");
    const style = Array(sheet.widths.length).fill("plain");
    sheet.rows.push({ cells, style, height });
    for (const [from, to, text, name] of parts) {
      cells[from - 1] = text;
      style.fill(name, from - 1, to);
      if (to > from) sheet.merges.push(`${columnName(from)}${sheet.rows.length}:${columnName(to)}${sheet.rows.length}`);
    }
  }

  /* Ngày nhỏ hơn 10 và tháng 1, 2 có số 0 ở trước; chưa có ngày thì chừa chỗ ghi tay. */
  function placeAndDate({ place, date }) {
    const found = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date || "");
    if (!found) return `${place}, ngày ..... tháng ..... năm .......`;
    const [, year, month, day] = found;
    return `${place}, ngày ${day} tháng ${Number(month) > 2 ? Number(month) : month} năm ${year}`;
  }

  /* split: cột cuối của phần bên trái đầu trang. */
  function addLetterhead(sheet, report, split, caption) {
    const last = sheet.widths.length;
    const upper = (text) => String(text || "").toLocaleUpperCase("vi");
    addTextRow(sheet, [
      [1, split, upper(report.parent), "letter"],
      [split + 1, last, "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", "letterBold"],
    ]);
    addTextRow(sheet, [
      [1, split, upper(report.unit), "letterLine"],
      [split + 1, last, "Độc lập - Tự do - Hạnh phúc", "letterLine"],
    ]);
    addTextRow(sheet, [[split + 1, last, placeAndDate(report), "letterItalic"]], 26);
    addTextRow(sheet, [[1, last, report.title, "title"]], 34);
    addTextRow(sheet, [[1, last, report.period + (caption ? ` - ${caption}` : ""), "letterBold"]]);
    if (report.filterText) addTextRow(sheet, [[1, last, `(Danh sách lọc theo: ${report.filterText})`, "letterItalic"]]);
  }

  /* blocks: ba khoảng cột [đầu, cuối] của ba chữ ký. */
  function addSignatures(sheet, signers, blocks) {
    const row = (pick, style, height) => addTextRow(sheet, blocks.map(([a, b], i) => [a, b, pick(signers[i]), style]), height);
    addTextRow(sheet, []);
    row((s) => s.title.toLocaleUpperCase("vi"), "letterBold", 24);
    for (let i = 0; i < 4; i++) addTextRow(sheet, []);
    row((s) => [s.rank, s.name].filter(Boolean).join(" "), "letterBold", 24);
  }

  /* ---------- Bảng thuế ---------- */
  /* groups: [[tên nhóm, danh sách, tên dòng cộng]]; người chưa tính được thuế có ghi lý do. */
  function taxSheet(name, groups, report, caption) {
    const { yearly } = report;
    const sheet = { name, rows: [], merges: [], widths: TAX_WIDTHS };
    const { rows, merges } = sheet;
    addLetterhead(sheet, report, 6, caption);
    addTextRow(sheet, [[14, 18, "Đơn vị tính: đồng", "noteRight"]]);

    const top = rows.length;
    TAX_HEADERS.forEach((cells, i) =>
      rows.push({
        cells: yearly ? cells.map((text) => YEAR_LAST_COLUMN[text] || text) : cells,
        style: "header",
        height: TAX_HEADER_HEIGHTS[i],
      }),
    );
    merges.push(...TAX_MERGES.map((ref) => ref.replace(/\d+/g, (n) => Number(n) + top)));
    sheet.repeat = [top + 1, rows.length];

    const afterRate = [...AFTER_RATE, yearly ? "refund" : "remaining"];
    const addTotal = (label, list) => {
      const total = App.tax.totals(list.map((e) => e.result));
      const pick = (keys) => keys.map((key) => total[key]);
      rows.push({
        cells: [`${label}: ${list.length} Đồng chí`, "", ...pick(BEFORE_RATE), null, ...pick(afterRate)],
        style: SUM_STYLE,
      });
      merges.push(`A${rows.length}:B${rows.length}`);
    };

    let order = 0;
    for (const [title, list, totalLabel] of groups) {
      if (title) {
        rows.push({ cells: [title, ...Array(17).fill("")], style: "boldText" });
        merges.push(`A${rows.length}:R${rows.length}`);
      }
      for (const { name: person, result: r } of list) {
        const pick = (keys) => keys.map((key) => r[key]);
        order++;
        if (!r.complete) {
          rows.push({ cells: [order, person, `Chưa tính thuế. ${App.missingText(r)}`, ...Array(15).fill("")], style: MISSING_STYLE });
          merges.push(`C${rows.length}:R${rows.length}`);
          continue;
        }
        const rate = r.rate === null ? null : r.rate / 100;
        rows.push({ cells: [order, person, ...pick(BEFORE_RATE), rate, ...pick(afterRate)], style: ROW_STYLE });
      }
      addTotal(totalLabel, list);
    }
    if (groups.length > 1) addTotal("TỔNG CỘNG", groups.flatMap(([, list]) => list));
    addSignatures(sheet, report.signers, [
      [1, 6],
      [7, 12],
      [13, 18],
    ]);
    return sheet;
  }

  /* entries: [{ name, type, result }]. Đủ hai thành phần thì có thêm trang tính tổng hợp. */
  function taxWorkbook(entries, report) {
    const lists = App.TYPES.map((type) => [type, entries.filter((e) => e.type === type)]).filter(([, list]) => list.length);
    const names = { SQ: "SĨ QUAN", CN: "QUÂN NHÂN CHUYÊN NGHIỆP" };
    const sheets = lists.map(([type, list]) => taxSheet(type, [["", list, "CỘNG"]], report, App.TYPE_NAMES[type]));
    if (lists.length > 1) {
      const groups = lists.map(([type, list], i) => [`${"I".repeat(i + 1)}. ${names[type]}`, list, `CỘNG ${type}`]);
      sheets.push(taxSheet("Tổng", groups, report, ""));
    }
    return App.excel.buildWorkbook(sheets);
  }

  /* ---------- Danh sách người hưởng lương trong năm ---------- */
  function peopleWorkbook(people, report) {
    const blank = (n) => Array(n).fill("");
    const months = App.MONTHS.map((_, i) => i + 1);
    const sheet = {
      name: "Danh sách",
      rows: [],
      merges: [],
      widths: [6, 30, 22, 13, ...Array(12).fill(5.2), 11],
    };
    const { rows, merges } = sheet;
    addLetterhead(sheet, report, 3, "");
    addTextRow(sheet, [[1, 17, "Dấu X là tháng có tên trong bảng lương", "noteRight"]]);
    const top = rows.length;
    rows.push(
      { cells: ["STT", "Họ và tên", "Đơn vị", "Thành phần", "Tháng", ...blank(11), "Số tháng"], style: "header", height: 24 },
      { cells: [...blank(4), ...months, ""], style: "header" },
    );
    merges.push(...["A1:A2", "B1:B2", "C1:C2", "D1:D2", "E1:P1", "Q1:Q2"].map((ref) => ref.replace(/\d+/g, (n) => Number(n) + top)));
    sheet.repeat = [top + 1, top + 2];
    const style = ["center", "text", "text", ...Array(14).fill("center")];
    people.forEach((p, i) => {
      const marks = months.map((m) => (p.months.includes(m) ? "X" : ""));
      rows.push({ cells: [i + 1, p.name, p.unit, p.type, ...marks, p.months.length], style });
    });
    const perMonth = months.map((m) => people.filter((p) => p.months.includes(m)).length);
    rows.push({
      cells: [`CỘNG: ${people.length} Đồng chí`, ...blank(3), ...perMonth, perMonth.reduce((a, b) => a + b, 0)],
      style: [...Array(4).fill("boldText"), ...Array(13).fill("boldCenter")],
    });
    merges.push(`A${rows.length}:D${rows.length}`);
    addSignatures(sheet, report.signers, [
      [1, 2],
      [3, 8],
      [9, 17],
    ]);
    return App.excel.buildWorkbook([sheet]);
  }

  App.excel = { ...App.excel, taxWorkbook, peopleWorkbook };
})((window.TNCN = window.TNCN || {}));
