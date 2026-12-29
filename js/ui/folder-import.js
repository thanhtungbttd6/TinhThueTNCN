/* Nhập cùng lúc cả thư mục bảng lương: đọc và kiểm tra mọi file Excel, chọn tháng, đối chiếu rồi lưu một lần. */
(function (App) {
  "use strict";

  const { $, $$, esc, monthLabel } = App;

  /* Bỏ qua file khác Excel và file tạm "~$..." do Excel tạo khi đang mở. */
  const isPayrollFile = (file) => /\.xlsx?$/i.test(file.name) && !file.name.startsWith("~$");
  const pathOf = (file) => file.webkitRelativePath || file.name;

  async function readOne(file) {
    const entry = { file, path: pathOf(file) };
    try {
      const payroll = await App.excel.readPayroll(file);
      return { ...entry, payroll, ...App.excel.checkPayroll(payroll, { month: null, year: App.state.year }) };
    } catch (error) {
      const friendly = error instanceof App.UserError;
      if (!friendly) console.error(error);
      return { ...entry, errors: [friendly ? error.message : App.excel.BAD_FILE] };
    }
  }

  function rowHtml(entry, index) {
    const folder = entry.path.split("/").slice(1, -1).join("/"); // bỏ tên thư mục gốc vì file nào cũng có
    const name = `<b>${esc(entry.file.name)}</b>${folder ? `<small>Trong thư mục ${esc(folder)}</small>` : ""}`;
    if (entry.errors.length) {
      const errors = entry.errors.map((error) => `<small>${esc(error)}</small>`).join("");
      return `<li class="bad"><div>${name}${errors}</div><span>Phải sửa file</span></li>`;
    }
    // File đã ghi tháng thì chỉ được nhập đúng tháng đó; không ghi thì cán bộ tự chọn.
    const months = entry.month ? [entry.month] : App.MONTHS.map((_, i) => i + 1);
    const options = months.map((m) => `<option value="${m}">${monthLabel(m)}</option>`).join("");
    const { SQ, CN } = entry.payroll;
    return `<li><div>${name}<small>${SQ.length} SQ · ${CN.length} CN · ${App.bonusText([...SQ, ...CN])}</small>
      ${entry.month ? "" : '<small class="note">File không ghi tháng, hãy chọn đúng tháng</small>'}
      <small class="note" data-existing></small></div>
      <select data-file="${index}" aria-label="Tháng của ${esc(entry.path)}"><option value="">Không nhập</option>${options}</select></li>`;
  }

  const selects = () => $$("#dialogBody [data-file]");
  const choices = () => selects().filter((select) => select.value);

  function showExisting() {
    for (const select of selects()) {
      const month = select.value || select.entry.month;
      const exists = month && App.state.months()[month];
      select.closest("li").querySelector("[data-existing]").textContent = !exists
        ? ""
        : select.value
          ? `${monthLabel(month)} đang có dữ liệu, sẽ được thay bằng file này`
          : `${monthLabel(month)} đã có dữ liệu nên được giữ nguyên`;
    }
  }

  function validate() {
    const months = choices().map((select) => select.value);
    if (!months.length) return "Chưa chọn tháng cho file nào.";
    const repeated = months.find((month, i) => months.indexOf(month) !== i);
    return repeated ? `${monthLabel(repeated)} đang được chọn cho nhiều file. Mỗi tháng chỉ nhập một file.` : null;
  }

  /* Trả về { batches, info } theo lựa chọn, hoặc null nếu bấm Hủy. */
  async function chooseMonths(entries) {
    const existing = entries.some((entry) => entry.month && App.state.months()[entry.month]);
    const bad = entries.filter((entry) => entry.errors.length).length;
    let result = null;
    const ok = await App.ask({
      type: "review",
      title: "Nhập cả thư mục lương",
      text:
        `Kiểm tra tháng của từng file, nhập vào năm ${App.state.year}.` +
        (bad ? ` Có ${bad} file phải sửa, các file còn lại vẫn nhập được.` : ""),
      ok: "Tiếp tục đối chiếu",
      cancel: "Hủy",
      body: `${existing ? '<label class="check"><input type="checkbox" id="folderReplace">Thay cả các tháng đã có dữ liệu</label>' : ""}
        <ul class="folder-files">${entries.map(rowHtml).join("")}</ul>`,
      validate() {
        const problem = validate();
        if (problem) return problem;
        const importedAt = new Date().toISOString();
        result = { batches: {}, info: {} };
        for (const { value, entry } of choices()) {
          const { SQ, CN } = entry.payroll;
          result.batches[value] = { month: Number(value), fileName: entry.file.name, importedAt, SQ, CN };
          result.info[value] = { warnings: entry.warnings, unverified: !entry.month };
        }
        return null;
      },
      onOpen() {
        const fill = (replace) => {
          for (const select of selects()) {
            const { month } = select.entry;
            select.value = month && (replace || !App.state.months()[month]) ? String(month) : "";
          }
          showExisting();
        };
        for (const select of selects()) {
          select.entry = entries[select.dataset.file];
          select.addEventListener("change", showExisting);
        }
        fill(false);
        if (existing) $("#folderReplace").addEventListener("change", (e) => fill(e.target.checked));
      },
    });
    return ok ? result : null;
  }

  /* onProgress(số file đã đọc, tổng số). Trả về true nếu đã lưu. */
  App.importFolder = async function (fileList, onProgress) {
    const files = [...fileList]
      .filter(isPayrollFile)
      .sort((a, b) => pathOf(a).localeCompare(pathOf(b), "vi", { numeric: true }));
    if (!files.length) {
      App.notify("warn", "Không có bảng lương", "Thư mục này không có file Excel .xlsx hoặc .xls nào.");
      return false;
    }
    const entries = [];
    for (const file of files) {
      onProgress(entries.length, files.length);
      entries.push(await readOne(file));
    }
    if (entries.every((entry) => entry.errors.length)) {
      await App.ask({
        type: "error",
        title: "Chưa nhập được file nào",
        text: "Hãy sửa các lỗi sau trong file lương rồi chọn lại thư mục.",
        body: `<ul class="folder-files">${entries.map(rowHtml).join("")}</ul>`,
      });
      return false;
    }
    const chosen = await chooseMonths(entries);
    if (!chosen || !(await App.reviewAndSave(chosen.batches, chosen.info))) return false;
    const saved = Object.keys(chosen.batches);
    App.toast(`Đã lưu ${saved.length} tháng: ${saved.join(", ")}.`);
    return true;
  };
})((window.TNCN = window.TNCN || {}));
