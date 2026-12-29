/* Quyết toán năm và danh sách người có quyết toán trong năm. */
(function (App) {
  "use strict";

  const { $, icon, tax } = App;
  const EMPTY = '<p class="empty">Chưa có dữ liệu phù hợp. Hãy nhập bảng lương hoặc bỏ bớt điều kiện lọc.</p>';

  /* ---------- Quyết toán năm ---------- */
  let taxFilters;
  const layout = App.layoutToggle(() => renderTaxList());

  const importedCount = () => Object.keys(App.state.months()).length;

  const taxItems = () => {
    const config = App.state.taxConfig();
    return App.peopleOfYear().map((person) => ({ ...person, result: tax.annual(person, config, importedCount() === 12) }));
  };

  function renderTaxList() {
    const items = taxFilters.filter(taxItems());
    if (!items.length) $("#annualTable").innerHTML = EMPTY;
    else {
      App.renderTaxTable($("#annualTable"), items, {
        full: layout.full,
        yearly: true,
        detailFooter: (item) => `<p class="muted">Tháng có lương: ${item.months.join(", ")}</p>`,
      });
    }
  }

  function renderTax() {
    const config = App.state.taxConfig();
    const imported = importedCount();
    const problems = App.yearProblems(App.state.months());
    $("#annualProblems").innerHTML = App.noticeList("warn", problems);
    $("#annualConfig").innerHTML = App.configSummary(config);
    $("#annualNotice").hidden = imported === 12;
    $("#annualNoticeText").textContent =
      `Mới nhập ${imported}/12 tháng nên số thuế cả năm là tạm tính, thấp hơn thực tế.` +
      " Số hoàn thuế sẽ hiện khi nhập đủ 12 tháng.";
    renderTaxList();
  }

  function exportTax() {
    const imported = importedCount();
    App.exportReport({
      items: taxFilters.filter(taxItems()),
      filterText: taxFilters.describe(),
      fileName: `Thue_TNCN_quyet_toan_nam_${App.state.year}.xlsx`,
      build: (items, report) =>
        App.excel.taxWorkbook(items, {
          ...report,
          yearly: true,
          title: "BẢNG QUYẾT TOÁN THUẾ THU NHẬP CÁ NHÂN",
          period: `Năm ${App.state.year}${imported === 12 ? "" : ` (tạm tính, mới có ${imported}/12 tháng)`}`,
        }),
    });
  }

  function initTax() {
    taxFilters = new App.FilterBar($("#annualFilters"), {
      onChange: renderTaxList,
      extra: `${layout.html}<button type="button" class="btn primary" data-export>${icon("download")}Xuất Excel</button>`,
    });
    layout.bind($("#annualFilters"));
    $("#annualFilters [data-export]").addEventListener("click", exportTax);
  }

  /* ---------- Danh sách trong năm ---------- */
  let peopleFilters;
  const shownPeople = () => peopleFilters.filter(App.peopleOfYear());

  function renderPeople() {
    const people = shownPeople();
    $("#peopleCount").textContent = `${people.length} Đồng chí`;
    $("#peopleTable").innerHTML = people.length ? App.peopleTable(people) : EMPTY;
    App.addTopScroll($("#peopleTable"));
  }

  function exportPeople() {
    App.exportReport({
      items: shownPeople(),
      filterText: peopleFilters.describe(),
      fileName: `Danh_sach_huong_luong_nam_${App.state.year}.xlsx`,
      build: (items, report) =>
        App.excel.peopleWorkbook(items, {
          ...report,
          title: "DANH SÁCH NGƯỜI HƯỞNG LƯƠNG TRONG NĂM",
          period: `Năm ${App.state.year}`,
        }),
    });
  }

  function initPeople() {
    peopleFilters = new App.FilterBar($("#peopleFilters"), {
      onChange: renderPeople,
      extra: `<button type="button" class="btn primary" data-export>${icon("download")}Xuất Excel</button>`,
    });
    $("#peopleFilters [data-export]").addEventListener("click", exportPeople);
  }

  App.views = {
    ...App.views,
    annual: { title: "Quyết toán năm", init: initTax, render: renderTax, reset: () => taxFilters.reset() },
    people: {
      title: "Danh sách trong năm",
      init: initPeople,
      render: renderPeople,
      reset: () => peopleFilters.reset(),
    },
  };
})((window.TNCN = window.TNCN || {}));
