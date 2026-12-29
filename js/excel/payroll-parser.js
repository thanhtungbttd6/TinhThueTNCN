/* Lấy danh sách người và số liệu từ lưới ô của bảng lương. Cột được tìm theo tên tiêu đề, không theo vị trí. */
(function (App) {
  "use strict";

  const { UserError, fold, normalizeText, parseNumber, textKey } = App;
  const HEADER_ROWS = 4;
  const EXCEL_ERROR = /^#(VALUE!|N\/A|REF!|DIV\/0!|NAME\?|NUM!|NULL!)/i;
  const NOT_A_NAME = ["cộng", "cộng:", "sl", "stt", "chênh lệch so với bảng lương"];

  const isBlank = (value) => value === null || value === undefined || String(value).trim() === "";
  const quoteList = (labels) => labels.map((label) => `“${label}”`).join(", ");

  /* ---------- Tìm cột ---------- */
  function readHeaders(grid) {
    const headers = [];
    for (let row = 0; row < HEADER_ROWS; row++) {
      (grid[row] || []).forEach((value, col) => {
        if (!isBlank(value)) headers.push({ col, row, text: normalizeText(value), key: fold(value) });
      });
    }
    return headers.sort((a, b) => a.col - b.col || a.row - b.row);
  }

  /* Ưu tiên tên khớp hoàn toàn, rồi tới bắt đầu bằng, rồi tới có chứa. */
  function findHeader(headers, aliases, excludedCols = []) {
    const usable = headers.filter((h) => !excludedCols.includes(h.col));
    const keys = aliases.map(fold);
    const matchers = [(h, key) => h.key === key, (h, key) => h.key.startsWith(key), (h, key) => h.key.includes(key)];
    for (const matches of matchers) {
      for (const key of keys) {
        const found = usable.find((h) => matches(h, key));
        if (found) return found;
      }
    }
    return null;
  }

  function firstPerColumn(headers) {
    const seen = new Set();
    return headers.filter((h) => !seen.has(h.col) && seen.add(h.col));
  }

  /* Cột thưởng nằm ở đâu cũng được: "Thưởng TT95", "Tiền thưởng", "TT95"... Không nhầm với "thường xuyên",
     "thương tật", "thượng tá", kể cả khi viết không dấu. "Khen thưởng" không tính vì có thể là khoản miễn thuế. */
  const BONUS = /^(so|muc|cac|khoan)*(tien)?thuong(?!xuyen|truc|vu|tru|binh|tat|ta$|uy$)|^(theo)?(tt|thongtu)(so)?95/;
  const BONUS_TOTAL = /^(tong|cong)(so|cong|cac|khoan)*(tien)?thuong/;
  const OTHER_WORD = /thường|thương|thượng/;

  function findBonus(headers) {
    const match = (pattern) =>
      firstPerColumn(headers.filter((h) => pattern.test(h.key) && !OTHER_WORD.test(h.text.toLowerCase())));
    const parts = match(BONUS);
    // Có cột chi tiết thì bỏ cột tổng để không cộng hai lần.
    return parts.length ? parts : match(BONUS_TOTAL);
  }

  function detectColumns(grid, config) {
    const headers = readHeaders(grid);
    const where = `ở trang tính ${config.sheet}`;

    const salary = config.salary.map(({ label, key }) => ({ label, header: findHeader(headers, [key]) }));
    const missingSalary = salary.filter((item) => !item.header).map((item) => item.label);
    if (missingSalary.length) {
      throw new UserError(
        `Không tìm thấy cột ${quoteList(missingSalary)} ${where}. Vui lòng kiểm tra tên cột trong ${HEADER_ROWS} dòng tiêu đề đầu của bảng lương.`,
      );
    }

    const stt = findHeader(headers, ["STT", "Số thứ tự", "Số TT"]);
    const name = findHeader(headers, ["Họ và tên", "Họ tên", "Họ & Tên", "Họ tên quân nhân"]);
    if (!stt || !name || stt.col === name.col) {
      throw new UserError(
        `Không nhận diện được cột STT và Họ tên ${where}. Vui lòng kiểm tra lại dòng tiêu đề của bảng lương.`,
      );
    }

    const bhxh = findHeader(headers, ["BHXH", "Bảo hiểm xã hội"]);
    const bhyt = findHeader(headers, ["BHYT", "Bảo hiểm y tế"], bhxh ? [bhxh.col] : []);
    const dependents = findHeader(headers, [
      "Số người giảm trừ",
      "Số người phụ thuộc",
      "Người phụ thuộc",
      "Số NPT",
      "NPT",
    ]);
    const missing = [];
    if (!bhxh) missing.push("BHXH");
    if (!bhyt) missing.push("BHYT");
    if (!dependents) missing.push("Số người giảm trừ");
    if (missing.length) {
      throw new UserError(
        `Không tìm thấy cột ${quoteList(missing)} ${where}. Phần mềm dừng nhập để tránh lấy nhầm số liệu. Vui lòng kiểm tra tên cột trong bảng lương.`,
      );
    }

    const unit = findHeader(
      headers.filter((h) => !h.key.startsWith("donvitinh")),
      ["Đơn vị", "ĐV"],
    );
    const bonus = findBonus(headers);
    const salaryHeaders = salary.map((item) => item.header);
    const used = new Set([...salaryHeaders, ...bonus].map((h) => h.col));
    // Các khoản nằm trong phần "được hưởng" (từ cột lương tới cột Cộng), truy lĩnh và cột thưởng khác
    // mà phần mềm không cộng.
    const firstCol = Math.min(...salaryHeaders.map((h) => h.col));
    const totalCol = headers.find((h) => h.key === "cong" && h.col > firstCol)?.col ?? firstCol;
    const otherAllowances = firstPerColumn(
      [...headers]
        .reverse()
        .filter(
          (h) =>
            !used.has(h.col) &&
            ((h.col > firstCol && h.col < totalCol) ||
              h.key.startsWith("truylinh") ||
              h.text.toLowerCase().includes("thưởng")),
        ),
    ).reverse();
    return { stt, name, unit, salary: salaryHeaders, bonus, bhxh, bhyt, dependents, otherAllowances };
  }

  /* ---------- Đọc từng dòng ---------- */
  /* Ô trống là 0; ô không đọc được là null (thiếu số liệu). */
  const readAmount = (value) => (isBlank(value) ? 0 : parseNumber(value));

  function readSum(row, headers) {
    const values = headers.map((h) => readAmount(row[h.col]));
    return values.includes(null) ? null : App.round2(values.reduce((a, b) => a + b, 0));
  }

  /* Cột Đơn vị hay được gộp ô nhiều dòng: chỉ ô đầu có giá trị nên phải tra ngược. */
  function readUnit(grid, rowIndex, header) {
    if (!header) return "";
    let value = (grid[rowIndex] || [])[header.col];
    if (isBlank(value)) {
      const area = (grid.merges || []).find(
        (m) => m.c1 <= header.col && header.col <= m.c2 && m.r1 <= rowIndex && rowIndex <= m.r2,
      );
      if (area) value = (grid[area.r1] || [])[area.c1];
    }
    return normalizeText(value);
  }

  function readName(value) {
    if (typeof value !== "string") return "";
    const name = normalizeText(value);
    return EXCEL_ERROR.test(name) || NOT_A_NAME.includes(textKey(name)) ? "" : name;
  }

  function parsePeople(grid, type) {
    const config = App.PAYROLL_SHEETS[type];
    if (!grid) throw new UserError(`Không tìm thấy trang tính “${config.sheet}” trong file.`);
    const cols = detectColumns(grid, config);
    const people = [];
    let unnamed = 0;
    let ended = false; // đã gặp dòng "Cộng", phía dưới là bảng thống kê
    const usedAllowances = new Set();

    for (let i = HEADER_ROWS; i < grid.length; i++) {
      const row = grid[i] || [];
      const stt = Number(row[cols.stt.col]);
      if (people.length && [cols.stt.col, cols.name.col].some((c) => fold(row[c]).startsWith("cong"))) ended = true;
      if (!Number.isInteger(stt) || stt <= 0) continue;

      const salary = readSum(row, cols.salary);
      let name = readName(row[cols.name.col]);
      if (!name) {
        // Dòng có lương nhưng bỏ trống họ tên (ví dụ file mẫu đã xóa tên): đặt tên tạm theo STT để không bỏ sót.
        if (ended || !isBlank(row[cols.name.col]) || !salary) continue;
        name = `${type} số ${String(stt).padStart(3, "0")}`;
        unnamed++;
      }

      const dependents = readAmount(row[cols.dependents.col]);
      for (const h of cols.otherAllowances) if (readAmount(row[h.col]) > 0) usedAllowances.add(h);
      people.push({
        stt,
        name,
        type,
        unit: readUnit(grid, i, cols.unit),
        salary,
        bonus: readSum(row, cols.bonus),
        otherIncome: 0,
        bhxh: readAmount(row[cols.bhxh.col]),
        bhyt: readAmount(row[cols.bhyt.col]),
        dependents: dependents === null ? null : Math.max(0, Math.floor(dependents)),
        otherDeduction: null,
        taxReduction: 0,
      });
    }

    const text = (header) => (header ? header.text : null);
    return {
      people,
      unnamed,
      columns: {
        name: text(cols.name),
        unit: text(cols.unit),
        salary: cols.salary.map(text),
        bonus: cols.bonus.map(text),
        bhxh: text(cols.bhxh),
        bhyt: text(cols.bhyt),
        dependents: text(cols.dependents),
        // Phụ cấp có tiền trong file nhưng không cộng vào thu nhập chịu thuế, để người dùng đối chiếu.
        excluded: cols.otherAllowances.filter((h) => usedAllowances.has(h)).map(text),
      },
    };
  }

  /* Đọc cả file: trả về hai danh sách SQ và CN cùng tên các cột đã nhận diện. */
  async function readPayroll(file) {
    const sheets = await App.excel.readWorkbook(file);
    const names = App.TYPES.map((type) => App.PAYROLL_SHEETS[type].sheet);
    if (names.some((name) => !sheets[name])) {
      throw new UserError(
        `Bảng lương chưa đúng mẫu: file cần có đủ hai trang tính tên ${quoteList(names)}. Vui lòng kiểm tra lại file đã chọn.`,
      );
    }
    // Chữ ở các dòng đầu, thường có "BẢNG LƯƠNG THÁNG ... NĂM ...", để đoán tháng khi tên file không ghi.
    const heading = sheets[names[0]].slice(0, HEADER_ROWS).flat();
    const title = heading.filter((value) => typeof value === "string" && /\d/.test(value)).join(" ");
    const result = { columns: {}, unnamed: 0, title };
    for (const type of App.TYPES) {
      const parsed = parsePeople(sheets[App.PAYROLL_SHEETS[type].sheet], type);
      result[type] = parsed.people;
      result.columns[type] = parsed.columns;
      result.unnamed += parsed.unnamed;
    }
    if (App.TYPES.every((type) => !result[type].length)) {
      throw new UserError(
        "Không tìm thấy danh sách Đồng chí trong bảng lương. Vui lòng kiểm tra đã chọn đúng file và đúng tháng chưa.",
      );
    }
    return result;
  }

  /* Họ tên xuất hiện nhiều hơn một lần trong cùng danh sách. */
  function duplicateNames(people) {
    const seen = new Set();
    return people.filter((p) => seen.has(textKey(p.name)) || !seen.add(textKey(p.name))).map((p) => p.name);
  }

  App.excel = { ...App.excel, parsePeople, readPayroll, duplicateNames };
})((window.TNCN = window.TNCN || {}));
