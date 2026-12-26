/* Công thức tính thuế TNCN theo tháng và quyết toán năm. Hàm thuần, không đụng tới giao diện. */
(function (App) {
  "use strict";

  const { isNil } = App;
  const num = (value) => Number(value) || 0;

  const insuranceOf = (p) => (isNil(p.bhxh) || isNil(p.bhyt) ? null : p.bhxh + p.bhyt);
  const incomeOf = (p) => (isNil(p.salary) || isNil(p.bonus) ? null : p.salary + p.bonus + num(p.otherIncome));

  /* Các khoản bắt buộc còn thiếu số liệu của một dòng lương. */
  function missingFields(p) {
    const missing = [];
    if (isNil(p.salary)) missing.push("Lương, phụ cấp");
    if (isNil(p.bonus)) missing.push("Thưởng");
    if (insuranceOf(p) === null) missing.push("BHXH, BHYT");
    if (isNil(p.dependents)) missing.push("Người phụ thuộc");
    return missing;
  }

  /* Thuế lũy tiến từng phần. factor = 12 khi dùng biểu tháng để tính cho cả năm. */
  function progressive(taxable, brackets, factor = 1) {
    let tax = 0;
    let lower = 0;
    let rate = 0;
    const value = Math.max(0, taxable);
    for (const bracket of brackets) {
      const upper = bracket.limit === null ? Infinity : bracket.limit * factor;
      if (value > lower) {
        tax += ((Math.min(value, upper) - lower) * bracket.rate) / 100;
        rate = bracket.rate;
      }
      if (value <= upper) break;
      lower = upper;
    }
    return { tax: Math.round(tax), rate };
  }

  /* Phần chung của tháng và năm: từ thu nhập và giảm trừ ra số thuế.
     Thu nhập tính thuế âm được giữ nguyên để hiển thị, các cột sau để trống (null). */
  function settle(parts, brackets, factor) {
    const deductions = parts.personal + parts.dependent + parts.insurance + parts.otherDeduction;
    const taxable = App.round2(parts.totalIncome - deductions);
    const result = { ...parts, complete: true, deductions, taxable };
    if (taxable < 0) {
      return {
        ...result,
        negative: true,
        rate: null,
        taxTotal: null,
        reduction: null,
        actual: null,
        // Đã khấu trừ trong năm mà cuối cùng không phải nộp thì số đó là tiền nộp thừa.
        paid: parts.paid || null,
        remaining: parts.paid ? -parts.paid : null,
      };
    }
    const { tax, rate } = progressive(taxable, brackets, factor);
    const reduction = Math.min(tax, parts.reduction);
    const actual = tax - reduction;
    return { ...result, rate, taxTotal: tax, reduction, actual, remaining: actual - parts.paid };
  }

  const otherDeductionOf = (p, config) => (isNil(p.otherDeduction) ? num(config.otherDeduction) : p.otherDeduction);

  function monthly(p, config) {
    const missing = missingFields(p);
    if (missing.length) return { complete: false, missing };
    return settle(
      {
        totalIncome: incomeOf(p),
        salary: p.salary,
        bonus: p.bonus,
        otherIncome: num(p.otherIncome),
        personal: config.self,
        dependent: p.dependents * config.dependent,
        insurance: insuranceOf(p),
        otherDeduction: otherDeductionOf(p, config),
        reduction: num(p.taxReduction),
        paid: num(p.taxPaid),
      },
      config.brackets,
      1,
    );
  }

  /* person: một phần tử của App.peopleOfYear() */
  function annual(person, config) {
    const { records, months } = person;
    const missing = records
      .map((r) => ({ month: r.month, fields: missingFields(r) }))
      .filter((item) => item.fields.length);
    if (missing.length) return { complete: false, missing };

    const sum = (pick) => records.reduce((total, r) => total + num(pick(r)), 0);
    const selfMonths = config.selfBasis === "months" ? months.length : 12;
    const result = settle(
      {
        totalIncome: sum(incomeOf),
        salary: sum((r) => r.salary),
        bonus: sum((r) => r.bonus),
        otherIncome: sum((r) => r.otherIncome),
        personal: config.self * selfMonths,
        dependent: sum((r) => r.dependents) * config.dependent,
        insurance: sum(insuranceOf),
        otherDeduction: sum((r) => otherDeductionOf(r, config)),
        reduction: sum((r) => r.taxReduction),
        paid: sum((r) => r.taxPaid),
      },
      config.brackets,
      12,
    );
    // Số phải nộp thêm rất nhỏ sau quyết toán được miễn; vẫn giữ nguyên con số, chỉ đánh dấu.
    result.waived = result.remaining > 0 && result.remaining <= App.SETTLEMENT_WAIVER;
    return result;
  }

  const SUM_KEYS = [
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
    "taxTotal",
    "reduction",
    "actual",
    "paid",
    "remaining",
  ];

  /* Cộng các kết quả đã tính được; người thiếu số liệu chỉ được đếm. */
  function totals(results) {
    const complete = results.filter((r) => r.complete);
    const out = { count: results.length, missing: results.length - complete.length };
    for (const key of SUM_KEYS) out[key] = complete.reduce((total, r) => total + num(r[key]), 0);
    return out;
  }

  App.tax = { insuranceOf, incomeOf, missingFields, progressive, monthly, annual, totals };
})((window.TNCN = window.TNCN || {}));
