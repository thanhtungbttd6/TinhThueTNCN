/* Đoán tháng và năm của bảng lương từ tên file, tên thư mục hoặc dòng tiêu đề. */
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
  /* Tên file chỉ có một số đứng riêng, ví dụ "1.xlsx", "Lương 5.xls". Không dùng cho thư mục hay tiêu đề. */
  const LONE_NUMBER = new RegExp(`^(?:\\D*[^a-z\\d])?${MONTH}(?:[^a-z\\d]\\D*)?$`);

  const plain = (text) =>
    String(text)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  function guessMonth(text, index) {
    for (const pattern of index === 0 ? [...PATTERNS, LONE_NUMBER] : PATTERNS) {
      const found = pattern.exec(plain(text));
      if (found) return Number(found[1]);
    }
    return null;
  }

  function guessYear(text) {
    const found = /(?:^|\D)(?:0[1-9]|1[0-2])?(20\d\d)(?:0[1-9]|1[0-2])?(?!\d)/.exec(plain(text));
    return found ? Number(found[1]) : null;
  }

  /* sources: các chuỗi theo thứ tự tin cậy, tên file đứng đầu. */
  function guessPeriod(sources) {
    const first = (guess) => sources.map(guess).find((value) => value !== null) ?? null;
    return { month: first(guessMonth), year: first(guessYear) };
  }

  App.excel = { ...App.excel, guessPeriod };
})((window.TNCN = window.TNCN || {}));
