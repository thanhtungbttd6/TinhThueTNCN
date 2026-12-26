/* Tổng quan: số liệu chung của năm và tiến độ nhập 12 tháng. */
(function (App) {
  "use strict";

  const { $, icon, money, pad2, tax } = App;

  function render() {
    const months = App.state.months();
    const config = App.state.taxConfig();
    const people = App.peopleOfYear();
    const imported = Object.keys(months).length;
    const count = (type) => people.filter((p) => p.type === type).length;
    // Đủ 12 tháng mới có số quyết toán; trước đó hiển thị tổng thuế đã tính theo từng tháng.
    const results =
      imported === 12
        ? people.map((p) => tax.annual(p, config))
        : Object.values(months).flatMap((b) => [...b.SQ, ...b.CN].map((p) => tax.monthly(p, config)));

    $("#statMonths").textContent = `${imported}/12`;
    $("#statSQ").textContent = count("SQ");
    $("#statCN").textContent = count("CN");
    $("#statTax").textContent = `${money(tax.totals(results).actual)} đ`;
    $("#statTaxNote").textContent =
      imported === 12 ? "Thuế quyết toán cả năm" : `Tổng thuế ${imported} tháng đã nhập`;
    $("#homeStart").innerHTML =
      `${imported ? "Tiếp tục nhập bảng lương" : "Nhập bảng lương đầu tiên"}${icon("arrow")}`;
    $("#homeProgress").value = imported;
    $("#homeMonths").innerHTML = App.MONTHS.map((label, i) => {
      const batch = months[i + 1];
      return `<button type="button" class="progress-month ${batch ? "done" : ""}" data-month="${i + 1}" title="${label}">
        <b>${pad2(i + 1)}</b><small>${batch ? `${batch.SQ.length + batch.CN.length} người` : "Chưa nhập"}</small></button>`;
    }).join("");
  }

  function init() {
    $("#homeMonths").addEventListener("click", (e) => {
      const button = e.target.closest("[data-month]");
      if (!button) return;
      App.showView("import");
      App.views.import.selectMonth(button.dataset.month);
    });
  }

  App.views = { ...App.views, home: { title: "Tổng quan", init, render } };
})((window.TNCN = window.TNCN || {}));
