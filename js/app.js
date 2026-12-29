/* Khởi động ứng dụng và chuyển màn hình. */
(function (App) {
  "use strict";

  const { $, $$ } = App;
  const SIDEBAR_KEY = "thue_tncn_sidebar";
  let currentView = "home";

  /* param được chuyển cho hàm open() của màn hình, ví dụ tháng cần mở sẵn. */
  App.showView = async function (name, param) {
    const leaving = App.views[currentView];
    if (name !== currentView && leaving.canLeave && !(await leaving.canLeave())) return;
    currentView = name;
    const view = App.views[name];
    $$(".view").forEach((el) => (el.hidden = el.id !== `view-${name}`));
    $$(".nav [data-go]").forEach((el) => {
      if (el.dataset.go === name) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });
    $("#viewTitle").textContent = view.title;
    $("#viewYear").textContent = App.state.year;
    if (view.open) view.open(param);
    view.render();
    window.scrollTo({ top: 0 });
  };

  /* Đưa mọi màn hình về ban đầu, dùng khi đổi năm hoặc khôi phục dữ liệu. */
  App.resetViews = () => Object.values(App.views).forEach((view) => view.reset && view.reset());

  async function exitToWelcome() {
    const { canLeave } = App.views[currentView];
    if (canLeave && !(await canLeave())) return;
    App.welcome.show();
  }

  function initSidebar() {
    const apply = (rail) => {
      $("#app").classList.toggle("rail", rail);
      $("#sidebarToggle").setAttribute("aria-expanded", String(!rail));
    };
    apply(localStorage.getItem(SIDEBAR_KEY) === "rail");
    $("#sidebarToggle").addEventListener("click", () => {
      const rail = !$("#app").classList.contains("rail");
      localStorage.setItem(SIDEBAR_KEY, rail ? "rail" : "wide");
      apply(rail);
    });
  }

  async function start() {
    App.mountSprite();
    App.initDialogs();
    await App.storage.open();
    await App.state.load();
    Object.values(App.views).forEach((view) => view.init());
    initSidebar();
    document.addEventListener("click", (e) => {
      const target = e.target.closest("[data-go]");
      if (target) App.showView(target.dataset.go);
    });
    $("#exit").addEventListener("click", exitToWelcome);
    // Đóng cửa sổ khi còn thay đổi chưa lưu thì hỏi lại; bản cài Windows hỏi bằng hộp thoại riêng (desktop/main.js).
    window.addEventListener("beforeunload", (e) => {
      if (Object.values(App.views).some((view) => view.hasUnsaved && view.hasUnsaved())) e.preventDefault();
    });
    $("#sound").addEventListener("click", () => {
      const on = App.toggleSound();
      $("#sound").setAttribute("aria-pressed", String(on));
      $("#sound use").setAttribute("href", on ? "#i-sound" : "#i-mute");
      $("#sound span").textContent = on ? "Âm thanh: bật" : "Âm thanh: tắt";
    });
    $$("[data-version]").forEach((el) => (el.textContent = `Phiên bản ${App.VERSION}`));
    await App.welcome.init();
  }

  start().catch((error) => {
    console.error(error);
    document.body.innerHTML =
      '<p class="fatal">Không khởi động được phần mềm. Vui lòng mở bằng Google Chrome hoặc Microsoft Edge bản mới.</p>';
  });
})((window.TNCN = window.TNCN || {}));
