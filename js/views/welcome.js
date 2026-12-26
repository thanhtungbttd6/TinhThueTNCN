/* Màn hình chào: chọn năm quyết toán, đồng hồ và nhắc xóa dữ liệu của phiên bản cũ. */
(function (App) {
  "use strict";

  const { $, pad2 } = App;

  function describeYear() {
    const year = $("#welcomeYear").value;
    const count = Object.keys(App.state.snapshot().dataByYear[year] || {}).length;
    $("#welcomeNote").textContent = count
      ? `Năm ${year} đã có ${count}/12 tháng dữ liệu trên máy này.`
      : `Năm ${year} chưa có dữ liệu, sẽ bắt đầu với danh sách trống.`;
  }

  function show() {
    $("#welcomeYear").value = String(App.state.year);
    describeYear();
    $("#app").hidden = true;
    $("#welcome").hidden = false;
    window.scrollTo({ top: 0 });
  }

  async function start() {
    const year = $("#welcomeYear").value;
    if (!(await App.state.commit(() => App.state.selectYear(year)))) return App.notifySaveFailed();
    $("#welcome").hidden = true;
    $("#app").hidden = false;
    App.resetViews();
    App.showView("home");
  }

  async function removeLegacy() {
    const yes = await App.ask({
      type: "danger",
      title: "Xóa dữ liệu của phiên bản cũ?",
      text: "Toàn bộ bảng lương và cấu hình do bản trước 2.0 lưu trên trình duyệt này sẽ bị xóa và không lấy lại được.",
      ok: "Xóa dữ liệu cũ",
      cancel: "Để sau",
    });
    if (!yes) return;
    try {
      await App.storage.removeLegacyData();
      $("#legacyNotice").hidden = true;
      App.toast("Đã xóa dữ liệu của phiên bản cũ.");
    } catch (_) {
      App.notify("warn", "Chưa xóa được", "Đồng chí hãy đóng các cửa sổ đang mở phần mềm bản cũ rồi thử lại.");
    }
  }

  function tick() {
    const now = new Date();
    $("#welcomeClock").textContent =
      `${pad2(now.getHours())}:${pad2(now.getMinutes())} · ${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()}`;
  }

  async function init() {
    $("#welcomeYear").addEventListener("change", describeYear);
    $("#welcomeStart").addEventListener("click", start);
    $("#legacyRemove").addEventListener("click", removeLegacy);
    tick();
    setInterval(tick, 10000);
    show();
    $("#legacyNotice").hidden = !(await App.storage.hasLegacyData());
  }

  App.welcome = { init, show };
})((window.TNCN = window.TNCN || {}));
