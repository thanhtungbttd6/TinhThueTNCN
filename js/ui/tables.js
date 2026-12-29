/* Bảng số liệu lương và bảng thuế. Ô là chuỗi/số thì được escape; ô chứa HTML phải bọc { html }. */
(function (App) {
  "use strict";

  const { esc, icon, isNil, money, tax } = App;

  const cellHtml = (value) => (value && typeof value === "object" && "html" in value ? value.html : esc(value));
  const td = (value, className = "", span = 1) =>
    `<td class="${className}"${span > 1 ? ` colspan="${span}"` : ""}>${cellHtml(value)}</td>`;

  const missing = { html: '<span class="missing">Thiếu</span>' };
  const none = { html: '<span class="none">–</span>' };

  /* ---------- Ô dùng chung ---------- */
  const typeChip = (type) => `<span class="chip ${type.toLowerCase()}">${type}</span>`;
  function personCell({ name, type, unit, edited, movedFrom }) {
    const notes = [esc(unit)];
    if (movedFrom) notes.push(`chuyển từ ${movedFrom}`);
    if (edited) notes.push("đã sửa");
    const sub = notes.filter(Boolean).join(" · ");
    return {
      html: `<div class="person">${typeChip(type)}<div><b>${esc(name)}</b>${sub ? `<small>${sub}</small>` : ""}</div></div>`,
    };
  }
  const amount = (value) => (isNil(value) ? missing : value === 0 ? none : money(value));
  const result = (value) => (isNil(value) ? none : money(value));
  const signed = (value) => (value < 0 ? { html: `<span class="negative">${money(value)}</span>` } : result(value));

  /* Nhóm các dòng tổng: tổng cộng rồi từng thành phần; chỉ có một thành phần thì chỉ một dòng. */
  function totalGroups(items) {
    const groups = App.TYPES.map((type) => [`Cộng ${type}`, items.filter((item) => item.type === type)]).filter(
      ([, list]) => list.length,
    );
    return groups.length > 1 ? [["Tổng cộng", items], ...groups] : groups;
  }
  const totalLabel = (label, count, missingCount, unit) => ({
    html:
      `<b>${label}</b> <span>${count} Đồng chí</span>` +
      (missingCount ? `<small>${missingCount} ${unit}</small>` : ""),
  });

  /* ---------- Số liệu từ bảng lương ---------- */
  /* items: [{ name, type, unit, index, person }] */
  function payrollTable(items) {
    const totalRows = totalGroups(items).map(([label, list]) => {
      const sum = (pick) => list.reduce((total, { person }) => total + (pick(person) || 0), 0);
      const incomplete = list.filter(({ person }) => tax.missingFields(person).length).length;
      return (
        `<tr class="total">${td(totalLabel(label, list.length, incomplete, "người thiếu số liệu"), "", 2)}` +
        [(p) => p.salary, (p) => p.bonus, (p) => p.otherIncome, tax.incomeOf, tax.insuranceOf, (p) => p.dependents]
          .map((pick) => td(money(sum(pick)), "num"))
          .join("") +
        "<td></td></tr>"
      );
    });
    const rows = items.map(({ person: p, type, index }) => {
      const target = `data-type="${type}" data-index="${index}"`;
      const actions = {
        html:
          `<button type="button" class="icon-btn" data-act="edit" ${target} title="Sửa" aria-label="Sửa ${esc(p.name)}">${icon("edit")}</button>` +
          `<button type="button" class="icon-btn del" data-act="delete" ${target} title="Xóa" aria-label="Xóa ${esc(p.name)}">${icon("trash")}</button>`,
      };
      return (
        `<tr>${td(p.stt, "ctr")}${td(personCell(p))}${td(amount(p.salary), "num")}${td(amount(p.bonus), "num")}` +
        `${td(amount(p.otherIncome), "num")}${td(amount(tax.incomeOf(p)), "num strong")}` +
        `${td(amount(tax.insuranceOf(p)), "num")}${td(amount(p.dependents), "num")}${td(actions, "acts")}</tr>`
      );
    });
    return `<div class="table-wrap"><table class="table payroll">
      <thead><tr><th class="ctr">STT</th><th>Họ và tên</th><th class="num">Lương, phụ cấp</th><th class="num">Thưởng</th>
      <th class="num">Khác</th><th class="num">Thu nhập chịu thuế</th><th class="num">BHXH, BHYT</th>
      <th class="num" title="Số người phụ thuộc">NPT</th><th><span class="sr-only">Thao tác</span></th></tr></thead>
      <tbody>${totalRows.join("")}${rows.join("")}</tbody></table></div>`;
  }

  /* ---------- Bảng thuế ---------- */
  /* items: [{ name, type, unit, result, ... }]. Dạng gọn có 9 cột, bấm vào dòng để xem từng khoản. */
  const missingText = (r) =>
    r.missing[0].month
      ? `Thiếu số liệu tháng ${r.missing.map((m) => m.month).join(", ")}`
      : `Thiếu: ${r.missing.join("; ")}`;
  /* Hai cột cuối khác nhau giữa bảng tháng và bảng năm. Hoàn thuế âm (null) thì để trống. */
  const MONTH_END = [
    ["Đã nộp", "num", (r) => money(r.paid), "paid"],
    ["Còn phải nộp", "num strong", (r) => result(r.remaining), "remaining"],
  ];
  const YEAR_END = [
    ["Đã nộp", "num", (r) => money(r.paid), "paid", "Tổng thuế đã tính cho từng tháng trong năm"],
    [
      "Hoàn thuế",
      "num strong",
      (r) => (isNil(r.refund) ? "" : money(r.refund)),
      "refund",
      "Đã nộp trừ thuế phải nộp cả năm; để trống nếu là số âm",
    ],
  ];
  const rateCell = (r) => (isNil(r.rate) ? none : `${money(r.rate)}%`);

  const COMPACT = [
    ["Thu nhập chịu thuế", "num", (r) => money(r.totalIncome), "totalIncome"],
    ["Giảm trừ", "num", (r) => money(r.deductions), "deductions"],
    ["Thu nhập tính thuế", "num", (r) => signed(r.taxable), "taxable"],
    ["Thuế suất", "ctr", rateCell, null],
    ["Thuế phải nộp", "num strong", (r) => result(r.actual), "actual"],
  ];
  const FULL = [
    ["Tổng số", "num strong g1", (r) => money(r.totalIncome), "totalIncome"],
    ["Lương, phụ cấp", "num g1", (r) => amount(r.salary), "salary"],
    ["Thưởng", "num g1", (r) => amount(r.bonus), "bonus"],
    ["Khác", "num g1", (r) => amount(r.otherIncome), "otherIncome"],
    ["Tổng số", "num strong g2", (r) => money(r.deductions), "deductions"],
    ["Bản thân", "num g2", (r) => amount(r.personal), "personal"],
    ["Người phụ thuộc", "num g2", (r) => amount(r.dependent), "dependent"],
    ["BHXH, BHYT", "num g2", (r) => amount(r.insurance), "insurance"],
    ["Khác", "num g2", (r) => amount(r.otherDeduction), "otherDeduction"],
    ["Thu nhập tính thuế", "num strong", (r) => signed(r.taxable), "taxable"],
    ["Thuế suất", "ctr", rateCell, null],
    ["Tổng số", "num strong g3", (r) => result(r.taxTotal), "taxTotal"],
    ["Giảm thuế", "num g3", (r) => (r.reduction ? money(r.reduction) : none), "reduction"],
    ["Thực tế nộp", "num g3", (r) => result(r.actual), "actual"],
  ];

  const headCell = ([label, className, , , hint], attributes = "") =>
    `<th ${attributes} class="${className}"${hint ? ` title="${hint}"` : ""}>${label}</th>`;

  function fullHead(columns) {
    const alone = (i) => headCell(columns[i], 'rowspan="2"');
    const group = (from, to) =>
      columns
        .slice(from, to)
        .map((column) => headCell(column))
        .join("");
    return `<tr><th rowspan="2" class="ctr">STT</th><th rowspan="2">Họ và tên</th>
      <th colspan="4" class="group g1">Thu nhập chịu thuế</th><th colspan="5" class="group g2">Các khoản giảm trừ</th>
      ${alone(9)}${alone(10)}<th colspan="3" class="group g3">Số tiền phải nộp</th>${alone(14)}${alone(15)}</tr>
      <tr>${group(0, 4)}${group(4, 9)}${group(11, 14)}</tr>`;
  }

  function taxTable(items, full, yearly) {
    const columns = [...(full ? FULL : COMPACT), ...(yearly ? YEAR_END : MONTH_END)];
    const head = full
      ? fullHead(columns)
      : `<tr><th class="ctr">STT</th><th>Họ và tên</th>${columns.map((column) => headCell(column)).join("")}</tr>`;
    const totalRows = totalGroups(items).map(([label, list]) => {
      const total = tax.totals(list.map((item) => item.result));
      const cells = columns.map(([, className, , key]) => td(key ? money(total[key]) : "", className));
      return `<tr class="total">${td(totalLabel(label, total.count, total.missing, "người thiếu số liệu, chưa tính"), "", 2)}${cells.join("")}</tr>`;
    });
    const rows = items.map((item, i) => {
      const r = item.result;
      const cells = r.complete
        ? columns.map(([, className, render]) => td(render(r), className)).join("")
        : td({ html: `<span class="missing">${missingText(r)}</span>` }, "", columns.length);
      const expand = full
        ? i + 1
        : {
            html: `<button type="button" class="expand" aria-expanded="false" aria-label="Xem chi tiết ${esc(item.name)}">${icon("chevron")}<span>${i + 1}</span></button>`,
          };
      return `<tr data-row="${i}">${td(expand, "ctr")}${td(personCell(item))}${cells}</tr>`;
    });
    return `<div class="table-wrap ${full ? "scroll" : ""}"><table class="table tax ${full ? "full" : "compact"}">
      <thead>${head}</thead><tbody>${totalRows.join("")}${rows.join("")}</tbody></table></div>`;
  }

  function taxDetail(r, yearly, footer) {
    const line = (label, value, className = "") =>
      `<div class="${className}"><dt>${label}</dt><dd>${cellHtml(value)}</dd></div>`;
    const card = (title, lines) => `<section><h4>${title}</h4><dl>${lines.join("")}</dl></section>`;
    const cards = r.complete
      ? card("Thu nhập chịu thuế", [
          line("Lương, phụ cấp", amount(r.salary)),
          line("Thưởng", amount(r.bonus)),
          line("Khác", amount(r.otherIncome)),
          line("Cộng", money(r.totalIncome), "sum"),
        ]) +
        card("Các khoản giảm trừ", [
          line("Bản thân", amount(r.personal)),
          line("Người phụ thuộc", amount(r.dependent)),
          line("BHXH, BHYT", amount(r.insurance)),
          line("Khác", amount(r.otherDeduction)),
          line("Cộng", money(r.deductions), "sum"),
        ]) +
        card("Tiền thuế", [
          line("Thuế tính theo biểu", result(r.taxTotal)),
          line("Giảm thuế", r.reduction ? money(r.reduction) : none),
          ...(yearly
            ? [
                line("Phải nộp cả năm", money(r.actual)),
                line("Đã nộp (tổng thuế các tháng)", money(r.paid)),
                line("Hoàn thuế", isNil(r.refund) ? "" : money(r.refund), "sum"),
              ]
            : [line("Đã nộp", money(r.paid)), line("Còn phải nộp", result(r.remaining), "sum")]),
        ])
      : `<p class="missing">${missingText(r)}. Bổ sung số liệu để tính thuế.</p>`;
    return `<div class="detail">${cards}${footer}</div>`;
  }

  /* Vẽ bảng thuế vào host và gắn thao tác mở chi tiết từng dòng. yearly: bảng quyết toán năm.
     detailFooter(item) trả về HTML thêm. */
  function renderTaxTable(host, items, { full, yearly = false, detailFooter = () => "" }) {
    host.innerHTML = taxTable(items, full, yearly);
    App.addTopScroll(host);
    if (full) return;
    host.querySelector("tbody").onclick = (e) => {
      const row = e.target.closest("tr[data-row]");
      if (!row) return;
      const open = row.classList.toggle("open");
      row.querySelector(".expand").setAttribute("aria-expanded", String(open));
      if (!open) return row.nextElementSibling.remove();
      const item = items[row.dataset.row];
      const html = taxDetail(item.result, yearly, detailFooter(item));
      row.insertAdjacentHTML(
        "afterend",
        `<tr class="detail-row"><td colspan="${row.cells.length}">${html}</td></tr>`,
      );
    };
  }

  /* ---------- Danh sách người trong năm ---------- */
  function peopleTable(people) {
    const rows = people.map((p, i) => {
      const slots = App.MONTHS.map((_, m) => {
        const has = p.months.includes(m + 1);
        return `<span class="${has ? "on" : ""}">${has ? m + 1 : ""}</span>`;
      });
      return `<tr>${td(i + 1, "ctr")}${td(personCell(p))}${td({ html: `<div class="slots">${slots.join("")}</div>` })}${td(p.months.length, "ctr strong")}</tr>`;
    });
    return `<div class="table-wrap"><table class="table people"><thead><tr><th class="ctr">STT</th><th>Họ và tên</th>
      <th>Tháng có dữ liệu lương</th><th class="ctr">Số tháng</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
  }

  /* ---------- Dòng tóm tắt cấu hình đang áp dụng ---------- */
  function bracketText(brackets) {
    const million = (value) => money(value / 1e6);
    return brackets.map(({ limit, rate }, i) => {
      const from = i ? brackets[i - 1].limit : 0;
      const range = !i
        ? `Đến ${million(limit)}`
        : limit === null
          ? `Trên ${million(from)}`
          : `${million(from)}–${million(limit)}`;
      return { range: `${range} tr`, rate: `${money(rate)}%` };
    });
  }
  function configSummary(config) {
    const steps = bracketText(config.brackets).map((b) => `<li><span>${b.range}</span><b>${b.rate}</b></li>`);
    return `<div class="config-summary">
      <div><small>Giảm trừ bản thân</small><b>${money(config.self)} đ/tháng</b></div>
      <div><small>Mỗi người phụ thuộc</small><b>${money(config.dependent)} đ/tháng</b></div>
      <div class="steps"><small>Biểu thuế theo tháng</small><ol>${steps.join("")}</ol></div>
      <button type="button" class="btn ghost sm" data-go="settings">${icon("settings")}Thay đổi</button></div>`;
  }

  Object.assign(App, { payrollTable, renderTaxTable, peopleTable, configSummary });
})((window.TNCN = window.TNCN || {}));
