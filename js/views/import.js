/* Nhập bảng lương: chọn tháng, đọc file, kiểm tra, đối chiếu rồi lưu. Số liệu chỉ lấy từ file lương,
   không sửa trong phần mềm; sai thì sửa file rồi nhập lại. */
(function (App) {
  "use strict";

  const { $, esc, icon, monthLabel } = App;

  let month = null;
  let pending = null; // { batch, columns, warnings, unverified }: đã đọc từ file, chưa lưu
  let replacing = false; // đang mở khung chọn file cho tháng đã có dữ liệu
  let filters;

  const saved = () => (month ? App.state.months()[month] : null);
  const batch = () => (pending ? pending.batch : saved());

  /* ---------- Hiển thị ---------- */
  function columnsNote() {
    const quote = (names) => names.map((name) => `“${esc(name)}”`).join(" + ");
    const sheets = App.TYPES.map((type) => {
      const c = pending.columns[type];
      const lines = [
        ["Lương, phụ cấp", quote(c.salary)],
        ["Thưởng", c.bonus.length ? quote(c.bonus) : "không có cột thưởng, tính bằng 0"],
        ["Bảo hiểm", quote([c.bhxh, c.bhyt])],
        ["Người phụ thuộc", quote([c.dependents])],
        ["Đơn vị", c.unit ? quote([c.unit]) : "không có cột Đơn vị"],
      ];
      if (c.excluded.length)
        lines.push(["Không tính thuế", c.excluded.map((n) => `“${esc(n)}”`).join(", ")]);
      return `<section><h4>Trang tính ${App.PAYROLL_SHEETS[type].sheet}</h4><dl>${lines
        .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`)
        .join("")}</dl></section>`;
    });
    return `<details class="columns-note"><summary>${icon("columns")}Xem các cột phần mềm đã lấy từ file lương</summary><div>${sheets.join("")}</div></details>`;
  }

  function headHtml() {
    const current = batch();
    const count = current
      ? `${current.SQ.length} SQ, ${current.CN.length} CN · ${App.bonusText([...current.SQ, ...current.CN])}`
      : "";
    if (pending) {
      return `<div><h2>${monthLabel(month)}: kiểm tra trước khi lưu</h2><p>${count} · ${esc(current.fileName)}</p></div>
        <div class="actions"><button type="button" class="btn ghost" data-act="discard">Bỏ file này</button>
        <button type="button" class="btn primary" data-act="save">${icon("check")}Đối chiếu và lưu</button></div>`;
    }
    if (!current) return `<div><h2>${monthLabel(month)}</h2><p>Chưa có dữ liệu lương.</p></div>`;
    const when = current.importedAt ? ` · nhập ${new Date(current.importedAt).toLocaleString("vi-VN")}` : "";
    return `<div><h2>${monthLabel(month)}</h2><p>${count} · ${esc(current.fileName)}${when}</p></div>
      <div class="actions"><button type="button" class="btn ghost" data-act="remove">${icon("trash")}Xóa tháng này</button>
      <button type="button" class="btn ghost" data-act="replace">${icon("upload")}Nhập lại</button>
      <button type="button" class="btn primary" data-act="tax">${icon("receipt")}Xem thuế tháng</button></div>`;
  }

  function renderList() {
    const current = batch();
    const items = App.TYPES.flatMap((type) =>
      current[type].map((person, index) => ({ name: person.name, unit: person.unit, type, person, index })),
    );
    const shown = filters.filter(items);
    $("#importTable").innerHTML = shown.length
      ? App.payrollTable(shown)
      : '<p class="empty">Không có Đồng chí nào khớp bộ lọc.</p>';
    App.addTopScroll($("#importTable"));
  }

  function render() {
    $("#importMonths").innerHTML = App.monthGrid(month, "import");
    $("#importHint").hidden = !!month;
    $("#importDetail").hidden = !month;
    if (!month) return;
    const current = batch();
    const choosing = !pending && (!current || replacing);
    $("#importHead").innerHTML = headHtml();
    $("#importDrop").hidden = !choosing;
    $("#importCancel").hidden = !replacing;
    $("#importList").hidden = !current || choosing;
    $("#importNotes").innerHTML = pending ? App.noticeList("warn", pending.warnings) + columnsNote() : "";
    if (current && !choosing) renderList();
  }

  /* ---------- Thao tác ---------- */
  /* Trả về true nếu được phép rời danh sách đang kiểm tra. */
  async function canLeave() {
    if (!pending) return true;
    const leave = await App.ask({
      type: "warn",
      title: "Bỏ danh sách đang kiểm tra?",
      text: `Bảng lương ${monthLabel(month)} chưa được lưu. Nếu rời đi, Đồng chí phải chọn lại file.`,
      ok: "Bỏ và rời đi",
      cancel: "Ở lại",
    });
    if (leave) pending = null;
    return leave;
  }

  async function selectMonth(next) {
    if (next !== month) {
      if (!(await canLeave())) return;
      month = next;
      replacing = false;
      filters.reset();
    }
    render();
    $("#importDetail").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function readFile(file) {
    if (!file) return;
    const target = month;
    $("#importDrop").classList.add("busy");
    try {
      const payroll = await App.excel.readPayroll(file);
      if (target !== month) return; // đã chuyển sang tháng khác trong lúc đọc
      const { errors, warnings, month: known } = App.excel.checkPayroll(payroll, { month, year: App.state.year });
      if (errors.length) {
        App.ask({
          type: "error",
          title: "Chưa nhập được file này",
          text: `Hãy sửa các lỗi sau trong file “${file.name}” rồi chọn lại. Dữ liệu đang có không thay đổi.`,
          body: App.noticeList("error", errors),
        });
        return;
      }
      const { SQ, CN, columns } = payroll;
      pending = {
        columns,
        warnings,
        unverified: !known,
        batch: { month: Number(month), fileName: file.name, importedAt: new Date().toISOString(), SQ, CN },
      };
      replacing = false;
      filters.reset();
      render();
      App.toast(`Đã đọc ${SQ.length} SQ và ${CN.length} CN. Hãy kiểm tra rồi bấm Đối chiếu và lưu.`, "info");
    } catch (error) {
      const friendly = error instanceof App.UserError;
      if (!friendly) console.error(error);
      App.notify("error", "Chưa nhập được file này", friendly ? error.message : App.excel.BAD_FILE);
    } finally {
      $("#importDrop").classList.remove("busy");
      $("#importFile").value = "";
    }
  }

  async function readFolder(e) {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length || !(await canLeave())) return;
    const button = $("#importFolderButton");
    const label = button.querySelector("span");
    const idle = label.textContent;
    button.classList.add("busy");
    try {
      const done = await App.importFolder(files, (read, total) => (label.textContent = `Đang đọc ${read + 1}/${total}`));
      if (done) replacing = false;
    } finally {
      label.textContent = idle;
      button.classList.remove("busy");
    }
    render();
  }

  async function save() {
    const { batch: data, warnings, unverified } = pending;
    if (!(await App.reviewAndSave({ [month]: data }, { [month]: { warnings, unverified } }))) return;
    pending = null;
    render();
    App.toast(`Đã lưu ${monthLabel(month)}: ${data.SQ.length} SQ, ${data.CN.length} CN.`);
  }

  async function removeMonth() {
    const yes = await App.ask({
      type: "danger",
      title: `Xóa dữ liệu ${monthLabel(month).toLowerCase()}?`,
      text: "Bảng lương của tháng này sẽ bị xóa khỏi phần mềm. File lương trên máy vẫn còn, có thể nhập lại.",
      ok: "Xóa",
      cancel: "Giữ lại",
    });
    if (!yes) return;
    if (!(await App.state.commit(() => delete App.state.months()[month]))) App.notifySaveFailed();
    render();
  }

  function onHeadClick(e) {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "save") save();
    else if (act === "remove") removeMonth();
    else if (act === "tax") App.showView("monthly", month);
    else if (act === "discard") {
      pending = null;
      render();
    } else if (act === "replace") {
      replacing = true;
      render();
    }
  }

  function initDrop() {
    const zone = $("#importDrop");
    const highlight = (on) => zone.classList.toggle("over", on);
    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      highlight(true);
    });
    zone.addEventListener("dragleave", () => highlight(false));
    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      highlight(false);
      readFile(e.dataTransfer.files[0]);
    });
  }

  function init() {
    filters = new App.FilterBar($("#importFilters"), { onChange: renderList });
    $("#importMonths").addEventListener("click", (e) => {
      const card = e.target.closest("[data-month]");
      if (card) selectMonth(card.dataset.month);
    });
    $("#importHead").addEventListener("click", onHeadClick);
    $("#importFile").addEventListener("change", (e) => readFile(e.target.files[0]));
    $("#importFolder").addEventListener("change", readFolder);
    $("#importCancel").addEventListener("click", () => {
      replacing = false;
      render();
    });
    initDrop();
  }

  function reset() {
    month = null;
    pending = null;
    replacing = false;
    filters.reset();
  }

  App.views = {
    ...App.views,
    import: { title: "Nhập bảng lương", init, render, reset, canLeave, selectMonth, hasUnsaved: () => !!pending },
  };
})((window.TNCN = window.TNCN || {}));
