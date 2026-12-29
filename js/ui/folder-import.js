/* Nhập cùng lúc cả thư mục bảng lương: đọc mọi file Excel, đoán tháng, cho kiểm tra rồi lưu một lần. */
(function (App) {
  "use strict";

  const { $, $$, esc, monthLabel, tax } = App;

  /* Bỏ qua file khác Excel và file tạm "~$..." do Excel tạo khi đang mở. */
  const isPayrollFile = (file) => /\.xlsx?$/i.test(file.name) && !file.name.startsWith("~$");
  const pathOf = (file) => file.webkitRelativePath || file.name;

  /* Tổng thưởng đã đọc được, để đối chiếu với file trước khi lưu. */
  App.bonusText = (people) => {
    const total = people.reduce((sum, p) => sum + (p.bonus || 0), 0);
    return total ? `tổng thưởng ${App.money(total)} đ` : "không có thưởng";
  };

  async function readOne(file) {
    const entry = { file, path: pathOf(file) };
    try {
      const { SQ, CN, unnamed, title } = await App.excel.readPayroll(file);
      const folders = entry.path.split("/").slice(0, -1).reverse();
      const name = file.name.replace(/\.xlsx?$/i, "");
      return { ...entry, SQ, CN, unnamed, ...App.excel.guessPeriod([name, ...folders, title]) };
    } catch (error) {
      const friendly = error instanceof App.UserError;
      if (!friendly) console.error(error);
      return { ...entry, error: friendly ? error.message : App.excel.BAD_FILE };
    }
  }

  function notesOf(entry) {
    const people = [...entry.SQ, ...entry.CN];
    const incomplete = people.filter((p) => tax.missingFields(p).length).length;
    const duplicates = [entry.SQ, entry.CN].flatMap(App.excel.duplicateNames);
    const notes = [];
    if (!entry.month) notes.push("Không rõ tháng, hãy chọn");
    if (entry.year && entry.year !== App.state.year) notes.push(`File ghi năm ${entry.year}`);
    if (incomplete) notes.push(`${incomplete} người thiếu số liệu`);
    if (entry.unnamed) notes.push(`${entry.unnamed} dòng không có họ tên`);
    if (duplicates.length) notes.push(`Trùng họ tên: ${duplicates.join(", ")}`);
    return notes;
  }

  /* File khác năm hoặc tháng đã có dữ liệu thì mặc định không nhập, để không ghi đè ngoài ý muốn. */
  function defaultMonth(entry, replace) {
    if (!entry.month || (entry.year && entry.year !== App.state.year)) return "";
    return App.state.months()[entry.month] && !replace ? "" : String(entry.month);
  }

  function rowHtml(entry, index) {
    const folder = entry.path.split("/").slice(1, -1).join("/"); // bỏ tên thư mục gốc vì file nào cũng có
    const name = `<b>${esc(entry.file.name)}</b>${folder ? `<small>Trong thư mục ${esc(folder)}</small>` : ""}`;
    if (entry.error) return `<li class="bad"><div>${name}<small>${esc(entry.error)}</small></div></li>`;
    const options = App.MONTHS.map((label, i) => `<option value="${i + 1}">${label}</option>`).join("");
    const notes = notesOf(entry).map((note) => `<small class="note">${esc(note)}</small>`);
    return `<li><div>${name}<small>${entry.SQ.length} SQ · ${entry.CN.length} CN · ${App.bonusText([...entry.SQ, ...entry.CN])}</small>${notes.join("")}
      <small class="note" data-existing></small></div>
      <select data-file="${index}" aria-label="Tháng của ${esc(entry.path)}"><option value="">Không nhập</option>${options}</select></li>`;
  }

  const choices = () => $$("#dialogBody [data-file]").filter((select) => select.value);

  function showExisting() {
    for (const select of $$("#dialogBody [data-file]")) {
      const entry = select.entry;
      const month = select.value || (entry.year && entry.year !== App.state.year ? "" : entry.month);
      const exists = month && App.state.months()[month];
      select.closest("li").querySelector("[data-existing]").textContent = !exists
        ? ""
        : select.value
          ? `Dữ liệu ${monthLabel(month)} đang có, kể cả chỗ đã sửa tay, sẽ bị thay`
          : `${monthLabel(month)} đã có dữ liệu nên được giữ lại`;
    }
  }

  function validate() {
    const months = choices().map((select) => select.value);
    if (!months.length) return "Chưa chọn tháng cho file nào.";
    const repeated = months.find((month, i) => months.indexOf(month) !== i);
    return repeated ? `${monthLabel(repeated)} đang được chọn cho nhiều file. Mỗi tháng chỉ nhập một file.` : null;
  }

  /* Trả về { tháng: dữ liệu } theo lựa chọn của người dùng, hoặc null nếu bấm Hủy. */
  async function review(entries) {
    const existing = entries.some((entry) => entry.month && App.state.months()[entry.month]);
    let batches = null;
    const ok = await App.ask({
      type: "edit",
      title: "Nhập cả thư mục lương",
      text: `Kiểm tra tháng của từng file trước khi lưu vào năm ${App.state.year}.`,
      ok: "Lưu các tháng đã chọn",
      cancel: "Hủy",
      body: `${existing ? '<label class="check"><input type="checkbox" id="folderReplace">Thay cả các tháng đã có dữ liệu</label>' : ""}
        <ul class="folder-files">${entries.map(rowHtml).join("")}</ul>`,
      validate() {
        const problem = validate();
        if (problem) return problem;
        const importedAt = new Date().toISOString();
        batches = {};
        for (const { value, entry } of choices()) {
          const { file, SQ, CN } = entry;
          batches[value] = { month: Number(value), fileName: file.name, importedAt, SQ, CN };
        }
        return null;
      },
      onOpen() {
        const fill = (replace) => {
          for (const select of $$("#dialogBody [data-file]")) select.value = defaultMonth(select.entry, replace);
          showExisting();
        };
        for (const select of $$("#dialogBody [data-file]")) {
          select.entry = entries[select.dataset.file];
          select.addEventListener("change", showExisting);
        }
        fill(false);
        if (existing) $("#folderReplace").addEventListener("change", (e) => fill(e.target.checked));
      },
    });
    return ok ? batches : null;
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
    if (entries.every((entry) => entry.error)) {
      App.notify("error", "Chưa đọc được bảng lương", `${entries[0].path}: ${entries[0].error}`);
      return false;
    }
    const batches = await review(entries);
    if (!batches) return false;
    if (!(await App.state.commit(() => Object.assign(App.state.months(), batches)))) {
      App.notifySaveFailed();
      return false;
    }
    const saved = Object.keys(batches);
    App.toast(`Đã lưu ${saved.length} tháng: ${saved.join(", ")}.`);
    return true;
  };
})((window.TNCN = window.TNCN || {}));
