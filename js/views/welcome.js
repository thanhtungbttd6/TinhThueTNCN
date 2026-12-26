/* Màn hình chào: chọn năm quyết toán và đồng hồ. */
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

  function tick() {
    const now = new Date();
    $("#welcomeClock").textContent =
      `${pad2(now.getHours())}:${pad2(now.getMinutes())} · ${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()}`;
  }

  function init() {
    $("#welcomeYear").addEventListener("change", describeYear);
    $("#welcomeStart").addEventListener("click", start);
    tick();
    setInterval(tick, 10000);
    show();
  }

  App.welcome = { init, show };
})((window.TNCN = window.TNCN || {}));
