/* Quyết toán năm và danh sách người có quyết toán trong năm. */
(function (App) {
  "use strict";

  const { $, icon, tax } = App;
  const EMPTY = '<p class="empty">Chưa có dữ liệu phù hợp. Hãy nhập bảng lương hoặc bỏ bớt điều kiện lọc.</p>';

  /* ---------- Quyết toán năm ---------- */
  let taxFilters;
  const layout = App.layoutToggle(() => renderTaxList());

  const taxItems = () => {
    const config = App.state.taxConfig();
    return App.peopleOfYear().map((person) => ({ ...person, result: tax.annual(person, config) }));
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
    const imported = Object.keys(App.state.months()).length;
    $("#annualConfig").innerHTML = App.configSummary(config);
    $("#annualNotice").hidden = imported === 12;
    $("#annualNoticeText").textContent =
      `Mới nhập ${imported}/12 tháng nên kết quả là tạm tính.` +
      " Giảm trừ bản thân đã tính đủ 12 tháng, vì vậy số thuế hiện thấp hơn và số hoàn thuế hiện cao hơn thực tế.";
    renderTaxList();
  }

  function exportTax() {
    const items = taxItems();
    if (!items.length) return App.notify("info", "Chưa có dữ liệu", "Hãy nhập bảng lương của ít nhất một tháng.");
    const fileName = `Thue_TNCN_quyet_toan_nam_${App.state.year}.xlsx`;
    App.downloadBlob(App.excel.taxWorkbook(items, true), fileName);
    App.toast(`Đã xuất ${fileName} với đủ danh sách của năm.`);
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
    const people = shownPeople();
    if (!people.length)
      return App.notify("info", "Không có gì để xuất", "Danh sách đang trống hoặc bộ lọc không khớp ai.");
    const fileName = `Danh_sach_quyet_toan_nam_${App.state.year}.xlsx`;
    App.downloadBlob(App.excel.peopleWorkbook(people, App.state.year, peopleFilters.describe()), fileName);
    App.toast(`Đã xuất ${people.length} Đồng chí ra ${fileName}.`);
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
