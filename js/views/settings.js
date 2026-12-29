/* Cấu hình thuế của năm đang mở, sao lưu, khôi phục và xóa dữ liệu. */
(function (App) {
  "use strict";

  const { $, $$, icon, money, parseMoneyInput } = App;
  const BACKUP_APP = "THUE_TNCN";
  const BACKUP_APPS = [BACKUP_APP, "TNCN_QDND_OFFLINE"]; // các mã file sao lưu được chấp nhận khi khôi phục
  const MAX_BRACKETS = 12;
  let savedForm = null; // nội dung biểu mẫu lúc mở hoặc lúc lưu; null là chưa mở màn hình này

  /* ---------- Biểu thuế ---------- */
  function renderBrackets(brackets) {
    const last = brackets.length - 1;
    $("#bracketRows").innerHTML = brackets
      .map(
        ({ limit, rate }, i) => `<div class="bracket">
          <b>Bậc ${i + 1}</b>
          <input class="money" type="text" inputmode="numeric" aria-label="Ngưỡng trên của bậc ${i + 1}"
            value="${limit === null ? "" : money(limit)}" ${i === last ? 'placeholder="Không giới hạn" readonly' : ""}>
          <input type="number" min="0" max="100" step="0.1" aria-label="Thuế suất bậc ${i + 1}" value="${rate}">
          <button type="button" class="icon-btn del" data-remove="${i}" aria-label="Xóa bậc ${i + 1}" ${i === last || last < 2 ? "disabled" : ""}>${icon("trash")}</button>
        </div>`,
      )
      .join("");
  }

  const readBrackets = () =>
    $$("#bracketRows .bracket").map((row, i, rows) => {
      const [limit, rate] = row.querySelectorAll("input");
      return { limit: i === rows.length - 1 ? null : parseMoneyInput(limit.value), rate: rate.valueAsNumber };
    });

  function addBracket() {
    const brackets = readBrackets();
    if (brackets.length >= MAX_BRACKETS) return App.toast(`Tối đa ${MAX_BRACKETS} bậc thuế.`, "warn");
    const last = brackets[brackets.length - 1];
    const previous = brackets[brackets.length - 2];
    last.limit = previous.limit + 10000000;
    renderBrackets([...brackets, { limit: null, rate: last.rate }]);
  }

  function bracketProblem(brackets) {
    for (let i = 0; i < brackets.length; i++) {
      const { limit, rate } = brackets[i];
      if (!(rate >= 0 && rate <= 100)) return `Thuế suất bậc ${i + 1} phải từ 0 đến 100.`;
      if (limit !== null && limit <= (i ? brackets[i - 1].limit : 0)) {
        return `Ngưỡng của bậc ${i + 1} phải lớn hơn ngưỡng của bậc trước.`;
      }
    }
    return null;
  }

  /* ---------- Cấu hình ---------- */
  function fill(config) {
    for (const key of ["self", "dependent"]) $(`#set-${key}`).value = money(config[key]);
    renderBrackets(config.brackets);
  }

  function render() {
    $("#settingsYear").textContent = App.state.year;
    fill(App.state.taxConfig());
    savedForm = JSON.stringify(readForm());
  }

  const readForm = () => ({
    self: parseMoneyInput($("#set-self").value),
    dependent: parseMoneyInput($("#set-dependent").value),
    brackets: readBrackets(),
  });

  const hasUnsaved = () => savedForm !== null && JSON.stringify(readForm()) !== savedForm;

  async function canLeave() {
    if (!hasUnsaved()) return true;
    const leave = await App.ask({
      type: "warn",
      title: "Cấu hình chưa được lưu",
      text: "Đồng chí đã thay đổi mức giảm trừ hoặc biểu thuế nhưng chưa bấm Lưu cấu hình. Rời đi thì các thay đổi này sẽ mất.",
      ok: "Rời đi, không lưu",
      cancel: "Ở lại",
    });
    if (leave) render();
    return leave;
  }

  async function save() {
    const config = readForm();
    const problem = bracketProblem(config.brackets);
    if (problem) return App.notify("warn", "Biểu thuế chưa hợp lệ", problem);
    if (!(await App.state.commit(() => App.state.setTaxConfig(config)))) return App.notifySaveFailed();
    render();
    App.toast(`Đã lưu cấu hình thuế năm ${App.state.year}.`);
  }

  function restoreDefaults() {
    fill(App.defaultTaxConfig(App.state.year));
    App.toast("Đã điền lại mức mặc định. Bấm Lưu cấu hình để áp dụng.", "info");
  }

  /* ---------- Sao lưu ---------- */
  function backup() {
    const now = new Date();
    const stamp = [now.getFullYear(), App.pad2(now.getMonth() + 1), App.pad2(now.getDate())].join("");
    const content = { app: BACKUP_APP, version: 4, exportedAt: now.toISOString(), state: App.state.snapshot() };
    App.downloadBlob(
      new Blob([JSON.stringify(content)], { type: "application/json" }),
      `Sao_luu_thue_TNCN_${stamp}.json`,
    );
    App.toast("Đã tải bản sao lưu. File có thông tin cá nhân, hãy cất giữ cẩn thận.");
  }

  async function restore(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    let next = null;
    try {
      const content = JSON.parse(await file.text());
      if (BACKUP_APPS.includes(content.app)) next = App.sanitizeState(content.state);
    } catch (_) {
      // Không phải JSON: báo lỗi chung bên dưới.
    }
    if (!next) return App.notify("error", "Chưa khôi phục được", "File này không phải bản sao lưu của phần mềm.");

    const summary = Object.entries(next.dataByYear)
      .map(([year, months]) => `năm ${year}: ${Object.keys(months).length} tháng`)
      .join(", ");
    const yes = await App.ask({
      type: "warn",
      title: "Khôi phục từ bản sao lưu?",
      text: `Bản sao lưu có ${summary}. Toàn bộ dữ liệu hiện có trên máy sẽ được thay thế.`,
      ok: "Khôi phục",
      cancel: "Hủy",
    });
    if (!yes) return;
    if (!(await App.state.commit(() => App.state.replace(next)))) return App.notifySaveFailed();
    App.resetViews();
    App.showView("home");
    App.toast("Đã khôi phục dữ liệu.");
  }

  async function clearAll() {
    const yes = await App.ask({
      type: "danger",
      title: "Xóa toàn bộ dữ liệu?",
      text: "Bảng lương của mọi năm và cấu hình thuế trên máy này sẽ bị xóa, không lấy lại được. Hãy tải bản sao lưu trước nếu còn cần.",
      ok: "Xóa toàn bộ",
      cancel: "Hủy",
    });
    if (!yes) return;
    await App.state.reset();
    render();
    App.welcome.show();
    App.toast("Đã xóa toàn bộ dữ liệu.");
  }

  function init() {
    $("#view-settings").addEventListener("input", (e) => {
      if (e.target.classList.contains("money")) App.formatMoneyField(e.target);
    });
    $("#bracketRows").addEventListener("click", (e) => {
      const button = e.target.closest("[data-remove]");
      if (button) renderBrackets(readBrackets().filter((_, i) => i !== Number(button.dataset.remove)));
    });
    $("#bracketAdd").addEventListener("click", addBracket);
    $("#settingsSave").addEventListener("click", save);
    $("#settingsDefaults").addEventListener("click", restoreDefaults);
    $("#backup").addEventListener("click", backup);
    $("#restore").addEventListener("change", restore);
    $("#clearAll").addEventListener("click", clearAll);
  }

  App.views = { ...App.views, settings: { title: "Cấu hình", init, render, reset: render, canLeave, hasUnsaved } };
})((window.TNCN = window.TNCN || {}));
