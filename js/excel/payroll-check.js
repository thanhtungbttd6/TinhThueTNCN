/* Kiểm tra bảng lương vừa đọc. errors: phải sửa file mới được nhập; warnings: cán bộ xem rồi quyết định. */
(function (App) {
  "use strict";

  const { money, tax } = App;
  const MAX_ROWS = 12; // số dòng liệt kê tối đa trong một thông báo

  function list(items) {
    const shown = items.slice(0, MAX_ROWS).join("; ");
    return items.length > MAX_ROWS ? `${shown}; và ${items.length - MAX_ROWS} dòng khác` : shown;
  }

  /* Tháng, năm của bảng lương so với tên file, nội dung file và tháng đang chọn. */
  function checkPeriod({ inName, inFile }, { month, year }) {
    const errors = [];
    if (inName.month && inFile.month && inName.month !== inFile.month) {
      errors.push(
        `Tên file ghi tháng ${inName.month} nhưng trang tính ${inFile.sheet} ghi tháng ${inFile.month}. Hãy sửa cho khớp.`,
      );
    } else if (month) {
      const known = inFile.month || inName.month;
      if (known && known !== Number(month)) {
        errors.push(`Đây là bảng lương tháng ${known}, không phải tháng ${Number(month)} đang chọn.`);
      }
    }
    for (const [found, where] of [
      [inName.year, "Tên file"],
      [inFile.year, `Trang tính ${inFile.sheet}`],
    ]) {
      if (found && found !== Number(year)) errors.push(`${where} ghi năm ${found}, trong khi phần mềm đang mở năm ${year}.`);
    }
    return errors;
  }

  function checkList(type, people, notes) {
    const { sheet } = App.PAYROLL_SHEETS[type];
    const errors = [];
    const warnings = [];
    for (const group of App.duplicateGroups(people)) {
      errors.push(
        `${sheet}: họ tên “${group[0].name}” có ở ${group.length} dòng (dòng ${group.map((p) => p.row).join(", ")}). ` +
          "Nếu nhập lặp thì xóa bớt; nếu là hai người thật thì ghi thêm để phân biệt, ví dụ “Nguyễn Văn A (1)”, “Nguyễn Văn A (2)”, và ghi giống nhau ở mọi tháng.",
      );
    }
    if (notes.nameless.length) {
      errors.push(`${sheet}: có tiền lương nhưng thiếu họ tên ở dòng ${list(notes.nameless)}.`);
    }
    const incomplete = people.filter((p) => tax.missingFields(p).length);
    if (incomplete.length) {
      const rows = incomplete.map((p) => `dòng ${p.row} ${p.name} (${tax.missingFields(p).join(", ")})`);
      errors.push(`${sheet}: ô bị lỗi hoặc không phải là số: ${list(rows)}.`);
    }
    if (notes.noNumber.length) {
      warnings.push(
        `${sheet}: số thứ tự bị trống hoặc không phải là số, vẫn được nhập: ${list(notes.noNumber.map((n) => `dòng ${n.row} ${n.name}`))}.`,
      );
    }
    if (notes.unknown.length) {
      warnings.push(
        `${sheet}: có tiền nhưng không có số thứ tự và họ tên nên không nhập: dòng ${list(notes.unknown)}.`,
      );
    }
    if (!notes.totalRow) warnings.push(`${sheet}: không thấy dòng “Cộng” ở cuối danh sách.`);
    if (notes.belowTotal.length) {
      warnings.push(
        `${sheet}: không nhập các dòng nằm dưới dòng “Cộng” (dòng ${notes.totalRow}): ${list(notes.belowTotal.map((n) => `dòng ${n.row} ${n.name}`))}.`,
      );
    }
    for (const t of notes.totals) {
      warnings.push(
        `${sheet}: cột ${t.label} cộng từng người được ${money(t.sum)} đ, dòng “Cộng” trong file ghi ${money(t.file)} đ. Hãy kiểm tra có dòng nào bị sót không.`,
      );
    }
    return { errors, warnings };
  }

  /* payroll: kết quả của readPayroll; month có thể là null khi chưa chọn tháng. */
  App.excel.checkPayroll = function (payroll, { month, year }) {
    const lists = App.TYPES.map((type) => checkList(type, payroll[type], payroll.notes[type]));
    const { inName, inFile } = payroll.period;
    return {
      errors: [...checkPeriod(payroll.period, { month, year }), ...lists.flatMap((l) => l.errors)],
      warnings: lists.flatMap((l) => l.warnings),
      month: inFile.month || inName.month || null, // null: file không ghi tháng, cán bộ phải tự xác nhận
    };
  };
})((window.TNCN = window.TNCN || {}));
