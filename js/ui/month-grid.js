/* Lưới 12 thẻ tháng, kèm số người mới và người đi so với tháng trước. */
(function (App) {
  "use strict";

  const { icon, money, pad2, tax, textKey } = App;

  /* So hai danh sách theo họ tên; người trùng tên được đếm đủ số lần xuất hiện. */
  App.compareNames = function (before, after) {
    const counts = new Map();
    for (const p of before) counts.set(textKey(p.name), (counts.get(textKey(p.name)) || 0) + 1);
    let arrived = 0;
    for (const p of after) {
      const left = counts.get(textKey(p.name)) || 0;
      if (left) counts.set(textKey(p.name), left - 1);
      else arrived++;
    }
    return { arrived, left: [...counts.values()].reduce((a, b) => a + b, 0) };
  };

  function changeHtml(previous, batch) {
    if (!previous) return "";
    const parts = App.TYPES.map((type) => ({ type, ...App.compareNames(previous[type], batch[type]) }))
      .filter((c) => c.arrived || c.left)
      .map(
        ({ type, arrived, left }) =>
          `${type}${arrived ? ` <i class="up">+${arrived}</i>` : ""}${left ? ` <i class="down">−${left}</i>` : ""}`,
      );
    return `<small>So với tháng trước:</small><span class="change">${parts.join(" · ") || "Không đổi"}</span>`;
  }

  /* mode: "import" hiển thị tổng thu nhập chịu thuế, "tax" hiển thị tổng thuế. */
  App.monthGrid = function (selected, mode) {
    const months = App.state.months();
    const config = App.state.taxConfig();
    return App.MONTHS.map((label, i) => {
      const key = String(i + 1);
      const batch = months[key];
      const pressed = `aria-pressed="${selected === key}"`;
      if (!batch) {
        return `<button type="button" class="month" data-month="${key}" ${pressed}><span class="month-no">${pad2(key)}</span>
          <span class="month-body"><b>${label}</b><small>Chưa có dữ liệu</small></span></button>`;
      }
      const people = [...batch.SQ, ...batch.CN];
      const value =
        mode === "tax"
          ? tax.totals(people.map((p) => tax.monthly(p, config))).actual
          : people.reduce((sum, p) => sum + (tax.incomeOf(p) || 0), 0);
      return `<button type="button" class="month done" data-month="${key}" ${pressed}><span class="month-no">${pad2(key)}</span>
        <span class="month-body"><b title="Số người trong bảng lương: sĩ quan và quân nhân chuyên nghiệp">${batch.SQ.length} SQ · ${batch.CN.length} CN</b>
        <small>${mode === "tax" ? "Tổng thuế phải nộp" : "Thu nhập chịu thuế"}</small><strong>${money(value)} đ</strong>
        ${changeHtml(months[i], batch)}</span>${icon("success", "month-ok")}</button>`;
    }).join("");
  };
})((window.TNCN = window.TNCN || {}));
