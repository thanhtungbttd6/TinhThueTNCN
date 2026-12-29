/* Nội dung các file Excel xuất ra: bảng thuế 18 cột (tháng, năm) và danh sách người có quyết toán. */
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
  const TAX_WIDTHS = [7, 31, 17, 16, 14, 12, 18, 17, 20, 16, 12, 17, 13, 16, 14, 16, 17, 19];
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
  const SUM_STYLE = ["boldText", "boldText", ...Array(16).fill("boldNumber")];

  /* Cột 18 của bảng năm là số thuế được hoàn, thay cho số còn phải nộp của bảng tháng. */
  const YEAR_LAST_COLUMN = { "Tiền thuế còn phải nộp": "Hoàn thuế", "18=16-17": "18=17-16" };

  /* entries: [{ name, type, result }] ; người thiếu số liệu có tên nhưng để trống các ô số. */
  function taxSheet(name, entries, groups, yearly) {
    const afterRate = [...AFTER_RATE, yearly ? "refund" : "remaining"];
    const rows = TAX_HEADERS.map((cells, i) => ({
      cells: yearly ? cells.map((text) => YEAR_LAST_COLUMN[text] || text) : cells,
      style: "header",
      height: TAX_HEADER_HEIGHTS[i],
    }));
    entries.forEach(({ name: person, result: r }, i) => {
      const pick = (keys) => keys.map((key) => (r.complete ? r[key] : null));
      const rate = r.complete && r.rate !== null ? r.rate / 100 : null;
      rows.push({ cells: [i + 1, person, ...pick(BEFORE_RATE), rate, ...pick(afterRate)], style: ROW_STYLE });
    });
    const merges = [...TAX_MERGES];
    for (const [label, list] of groups) {
      const total = App.tax.totals(list.map((e) => e.result));
      const pick = (keys) => keys.map((key) => total[key]);
      rows.push({
        cells: [`${label} · ${list.length} Đồng chí`, "", ...pick(BEFORE_RATE), null, ...pick(afterRate)],
        style: SUM_STYLE,
      });
      merges.push(`A${rows.length}:B${rows.length}`);
    }
    return { name, rows, merges, widths: TAX_WIDTHS, freeze: "C5" };
  }

  function taxWorkbook(entries, yearly = false) {
    const [sq, cn] = App.TYPES.map((type) => entries.filter((e) => e.type === type));
    return App.excel.buildWorkbook([
      taxSheet("SQ", sq, [["CỘNG SQ", sq]], yearly),
      taxSheet("CN", cn, [["CỘNG CN", cn]], yearly),
      taxSheet(
        "Tổng",
        entries,
        [
          ["CỘNG SQ", sq],
          ["CỘNG CN", cn],
          ["TỔNG CỘNG", entries],
        ],
        yearly,
      ),
    ]);
  }

  /* Mỗi người một dòng, ô có X là tháng có dữ liệu lương. */
  function peopleWorkbook(people, year, filterText) {
    const blank = (n) => Array(n).fill("");
    const months = App.MONTHS.map((_, i) => i + 1);
    const rows = [
      { cells: [`DANH SÁCH NGƯỜI HƯỞNG LƯƠNG QUYẾT TOÁN NĂM ${year}`, ...blank(16)], style: "title", height: 30 },
      {
        cells: [`X: có dữ liệu lương tháng đó.${filterText ? ` Đang lọc theo ${filterText}.` : ""}`, ...blank(16)],
        style: "note",
        height: 25,
      },
      { cells: ["STT", "Họ và tên", "Đơn vị", "Thành phần", "Tháng", ...blank(11), "Số tháng"], style: "header" },
      { cells: [...blank(4), ...months, ""], style: "header" },
    ];
    const style = ["center", "text", "text", ...Array(14).fill("center")];
    people.forEach((p, i) => {
      const marks = months.map((m) => (p.months.includes(m) ? "X" : ""));
      rows.push({ cells: [i + 1, p.name, p.unit, p.type, ...marks, p.months.length], style });
    });
    const perMonth = months.map((m) => people.filter((p) => p.months.includes(m)).length);
    const total = perMonth.reduce((a, b) => a + b, 0);
    rows.push({
      cells: [`CỘNG · ${people.length} Đồng chí`, ...blank(3), ...perMonth, total],
      style: ["boldText", "boldText", "boldText", "boldText", ...Array(13).fill("boldCenter")],
    });
    const last = rows.length;
    const merges = ["A1:Q1", "A2:Q2", "A3:A4", "B3:B4", "C3:C4", "D3:D4", "E3:P3", "Q3:Q4", `A${last}:D${last}`];
    const widths = [6, 30, 22, 13, ...Array(12).fill(5.2), 11];
    return App.excel.buildWorkbook([{ name: `Năm ${year}`, rows, merges, widths, freeze: "D5" }]);
  }

  App.excel = { ...App.excel, taxWorkbook, peopleWorkbook };
})((window.TNCN = window.TNCN || {}));
