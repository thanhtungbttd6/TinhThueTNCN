/* Đọc tháng và năm của bảng lương từ tên file và từ nội dung file. */
(function (App) {
  "use strict";

  const MONTH = "(0?[1-9]|1[0-2])";
  const GAP = "[\\s._/-]*";
  /* Thử lần lượt từ cách viết rõ nhất: "tháng 1", "T1"; "01-2026"; "2026-01"; "012026"; "202601". */
  const PATTERNS = [
    `(?:thang|thg|(?:^|[^a-z])t)${GAP}${MONTH}(?!\\d)`,
    `(?:^|\\D)${MONTH}[\\s._/-]+20\\d\\d(?!\\d)`,
    `(?:^|\\D)20\\d\\d[\\s._/-]+${MONTH}(?!\\d)`,
    "(?:^|\\D)(0[1-9]|1[0-2])20\\d\\d(?!\\d)",
    "(?:^|\\D)20\\d\\d(0[1-9]|1[0-2])(?!\\d)",
  ].map((source) => new RegExp(source));
  const YEAR = /(?:^|\D)(?:0[1-9]|1[0-2])?(20\d\d)(?:0[1-9]|1[0-2])?(?!\d)/;
  const INFO_SHEET = "DLieu"; // trang tính tham số, có ô "Tháng", "Năm" kèm giá trị ở ô bên phải
  const HEADING_ROWS = 4;

  const plain = (text) =>
    String(text)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  function guessPeriod(text) {
    const value = plain(text);
    const found = PATTERNS.map((pattern) => pattern.exec(value)).find(Boolean);
    const year = YEAR.exec(value);
    return { month: found ? Number(found[1]) : null, year: year ? Number(year[1]) : null };
  }

  /* Giá trị số ở ô có dữ liệu kế tiếp trong cùng dòng. */
  function valueAfter(row, col, min, max) {
    const next = row.slice(col + 1).find((v) => !App.isNil(v) && String(v).trim() !== "");
    const number = Number(next);
    return Number.isInteger(number) && number >= min && number <= max ? number : null;
  }

  /* Ô tiêu đề như "BẢNG LƯƠNG THÁNG 01 NĂM 2026"; bỏ qua tên cột như "Truy lĩnh tháng 6". */
  const isHeading = (text) => /^(thang|bang|danh sach|luong thang)/.test(text) && !text.includes("truy linh");

  /* Trả về { month, year, sheet }; month, year là null nếu file không ghi. */
  function readPeriod(sheets, payrollSheets) {
    for (const sheet of [...payrollSheets, INFO_SHEET]) {
      for (const row of (sheets[sheet] || []).slice(0, HEADING_ROWS)) {
        for (const [col, value] of [...(row || [])].entries()) {
          if (typeof value !== "string") continue;
          const text = plain(value).replace(/\s+/g, " ").trim();
          if (sheet !== INFO_SHEET && isHeading(text)) {
            const month = new RegExp(`thang ?${MONTH}(?!\\d)`).exec(text);
            if (month) return { month: Number(month[1]), year: guessPeriod(text).year, sheet };
          }
          if (/^thang ?:?$/.test(text)) {
            const month = valueAfter(row, col, 1, 12);
            const yearCol = [...row].findIndex((v) => typeof v === "string" && /^nam ?:?$/.test(plain(v).trim()));
            if (month) return { month, year: yearCol < 0 ? null : valueAfter(row, yearCol, 2000, 2099), sheet };
          }
        }
      }
    }
    return { month: null, year: null, sheet: "" };
  }

  App.excel = { ...App.excel, guessPeriod, readPeriod };
})((window.TNCN = window.TNCN || {}));
