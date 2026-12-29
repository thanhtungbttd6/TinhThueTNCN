/* Thuế theo tháng. */
(function (App) {
  "use strict";

  const { $, icon, monthLabel, pad2, tax } = App;

  let month = null;
  let filters;
  const layout = App.layoutToggle(() => renderList());

  const allItems = () => {
    const batch = App.state.months()[month];
    const config = App.state.taxConfig();
    return App.TYPES.flatMap((type) =>
      batch[type].map((person) => ({ ...person, type, result: tax.monthly(person, config) })),
    );
  };

  function renderList() {
    const items = filters.filter(allItems());
    if (!items.length) {
      $("#monthlyTable").innerHTML = '<p class="empty">Không có Đồng chí nào khớp bộ lọc.</p>';
      return;
    }
    App.renderTaxTable($("#monthlyTable"), items, { full: layout.full });
  }

  function render() {
    const batch = month && App.state.months()[month];
    $("#monthlyMonths").innerHTML = App.monthGrid(month, "tax");
    $("#monthlyHint").hidden = !!month;
    $("#monthlyEmpty").hidden = !month || !!batch;
    $("#monthlyDetail").hidden = !batch;
    if (month) $("#monthlyEmptyTitle").textContent = `${monthLabel(month)} chưa có dữ liệu lương`;
    if (!batch) return;
    $("#monthlyTitle").textContent = `Thuế TNCN ${monthLabel(month).toLowerCase()} năm ${App.state.year}`;
    $("#monthlyConfig").innerHTML = App.configSummary(App.state.taxConfig());
    renderList();
  }

  function selectMonth(next) {
    if (next !== month) filters.reset();
    month = next;
    render();
    $(App.state.months()[month] ? "#monthlyDetail" : "#monthlyEmpty").scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function exportExcel() {
    App.exportReport({
      items: filters.filter(allItems()),
      filterText: filters.describe(),
      fileName: `Thue_TNCN_thang_${pad2(month)}_${App.state.year}.xlsx`,
      build: (items, report) =>
        App.excel.taxWorkbook(items, {
          ...report,
          title: "BẢNG TÍNH THUẾ THU NHẬP CÁ NHÂN",
          period: `Tháng ${pad2(month)} năm ${App.state.year}`,
        }),
    });
  }

  function init() {
    filters = new App.FilterBar($("#monthlyFilters"), {
      onChange: renderList,
      extra: `${layout.html}<button type="button" class="btn primary" data-export>${icon("download")}Xuất Excel</button>`,
    });
    layout.bind($("#monthlyFilters"));
    $("#monthlyFilters [data-export]").addEventListener("click", exportExcel);
    $("#monthlyMonths").addEventListener("click", (e) => {
      const card = e.target.closest("[data-month]");
      if (card) selectMonth(card.dataset.month);
    });
    $("#monthlyImport").addEventListener("click", () => {
      const target = month;
      App.showView("import");
      App.views.import.selectMonth(target);
    });
  }

  function reset() {
    month = null;
    filters.reset();
  }

  /* param: tháng cần mở sẵn khi chuyển từ màn hình khác sang. */
  const open = (param) => param && ((month = param), filters.reset());

  App.views = { ...App.views, monthly: { title: "Thuế theo tháng", init, render, reset, open } };
})((window.TNCN = window.TNCN || {}));
