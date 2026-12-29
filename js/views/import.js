/* Nhập bảng lương: chọn tháng, đọc file, kiểm tra rồi lưu. Danh sách đang kiểm tra (pending) và
   danh sách đã lưu dùng chung một bảng, chỉ khác nơi ghi thay đổi. */
(function (App) {
  "use strict";

  const { $, esc, icon, monthLabel, tax } = App;

  let month = null;
  let pending = null; // { batch, columns, unnamed }: đã đọc từ file, chưa lưu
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
        lines.push(["Không cộng vào thu nhập chịu thuế", c.excluded.map((n) => `“${esc(n)}”`).join(", ")]);
      return `<section><h4>Trang tính ${App.PAYROLL_SHEETS[type].sheet}</h4><dl>${lines
        .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`)
        .join("")}</dl></section>`;
    });
    return `<details class="columns-note"><summary>${icon("columns")}Các cột đã lấy từ bảng lương</summary><div>${sheets.join("")}</div></details>`;
  }

  function warnings() {
    const { SQ, CN } = pending.batch;
    const list = [];
    const incomplete = [...SQ, ...CN].filter((p) => tax.missingFields(p).length).length;
    const duplicates = [...App.excel.duplicateNames(SQ), ...App.excel.duplicateNames(CN)];
    if (pending.unnamed) {
      list.push(
        `${pending.unnamed} dòng không có họ tên, được đặt tên tạm theo STT. Quyết toán năm ghép các tháng theo họ tên nên chỉ dùng tên tạm để chạy thử.`,
      );
    }
    if (incomplete)
      list.push(`${incomplete} người thiếu số liệu, đánh dấu đỏ trong danh sách. Bấm biểu tượng bút để bổ sung.`);
    if (duplicates.length) {
      list.push(
        `Trùng họ tên: ${duplicates.map(esc).join(", ")}. Khi quyết toán, người trùng tên bị gộp làm một; hãy thêm hậu tố a, b để phân biệt.`,
      );
    }
    return list.length
      ? `<div class="notice warn">${icon("warn")}<ul>${list.map((text) => `<li>${text}</li>`).join("")}</ul></div>`
      : "";
  }

  function headHtml() {
    const current = batch();
    const count = current
      ? `${current.SQ.length} SQ, ${current.CN.length} CN · ${App.bonusText([...current.SQ, ...current.CN])}`
      : "";
    if (pending) {
      return `<div><h2>${monthLabel(month)}: kiểm tra trước khi lưu</h2><p>${count} · ${esc(current.fileName)}</p></div>
        <div class="actions"><button type="button" class="btn ghost" data-act="discard">Bỏ file này</button>
        <button type="button" class="btn primary" data-act="save">${icon("check")}Lưu ${monthLabel(month).toLowerCase()}</button></div>`;
    }
    if (!current) return `<div><h2>${monthLabel(month)}</h2><p>Chưa có dữ liệu lương.</p></div>`;
    const when = current.importedAt ? ` · nhập ${new Date(current.importedAt).toLocaleString("vi-VN")}` : "";
    return `<div><h2>${monthLabel(month)}</h2><p>${count} · ${esc(current.fileName)}${when}</p></div>
      <div class="actions"><button type="button" class="btn ghost" data-act="replace">${icon("upload")}Nhập lại</button>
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
    $("#importNotes").innerHTML = pending ? warnings() + columnsNote() : "";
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
      const { SQ, CN, columns, unnamed } = await App.excel.readPayroll(file);
      if (target !== month) return; // đã chuyển sang tháng khác trong lúc đọc
      pending = {
        columns,
        unnamed,
        batch: { month: Number(month), fileName: file.name, importedAt: new Date().toISOString(), SQ, CN },
      };
      replacing = false;
      filters.reset();
      render();
      App.toast(`Đã đọc ${SQ.length} SQ và ${CN.length} CN. Hãy kiểm tra rồi bấm Lưu.`, "info");
    } catch (error) {
      const friendly = error instanceof App.UserError;
      if (!friendly) console.error(error);
      App.notify("error", "Chưa đọc được bảng lương", friendly ? error.message : App.excel.BAD_FILE);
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
    const previous = saved();
    if (previous) {
      const yes = await App.ask({
        type: "warn",
        title: `Thay dữ liệu ${monthLabel(month)}?`,
        text: `Tháng này đang có dữ liệu từ file “${previous.fileName}”. Dữ liệu cũ, kể cả các chỗ đã sửa tay, sẽ được thay bằng file mới.`,
        ok: "Thay dữ liệu",
        cancel: "Không thay",
      });
      if (!yes) return;
    }
    const data = pending.batch;
    if (!(await App.state.commit(() => (App.state.months()[month] = data)))) return App.notifySaveFailed();
    pending = null;
    render();
    App.toast(`Đã lưu ${monthLabel(month)}: ${data.SQ.length} SQ, ${data.CN.length} CN.`);
  }

  /* Ghi thay đổi vào danh sách đang kiểm tra (chưa cần lưu) hoặc vào dữ liệu đã lưu. */
  async function update(change) {
    if (pending) change(pending.batch);
    else if (!(await App.state.commit(() => change(saved())))) App.notifySaveFailed();
    render();
  }

  async function onListClick(e) {
    const button = e.target.closest("[data-act]");
    if (!button) return;
    const { act, type, index } = button.dataset;
    const person = batch()[type][index];
    if (act === "edit") {
      const changes = await App.editPerson(person, `${monthLabel(month)} · ${type} · STT ${person.stt}`);
      if (changes) await update((b) => Object.assign(b[type][index], changes));
      return;
    }
    const yes = await App.ask({
      type: "danger",
      title: "Xóa khỏi danh sách?",
      text: `“${person.name}” (${type}) sẽ bị xóa khỏi ${monthLabel(month)}.`,
      ok: "Xóa",
      cancel: "Giữ lại",
    });
    if (!yes) return;
    await update((b) => {
      b[type].splice(index, 1);
      if (!pending && !b.SQ.length && !b.CN.length) delete App.state.months()[month];
    });
  }

  function onHeadClick(e) {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "save") save();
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
    $("#importTable").addEventListener("click", onListClick);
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
    import: { title: "Nhập bảng lương", init, render, reset, canLeave, selectMonth },
  };
})((window.TNCN = window.TNCN || {}));
