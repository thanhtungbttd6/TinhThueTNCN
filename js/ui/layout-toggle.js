/* Nút chuyển bảng thuế giữa dạng gọn và dạng đủ 18 cột. */
(function (App) {
  "use strict";

  App.layoutToggle = function (onChange) {
    const toggle = {
      full: false,
      html: `<div class="segmented" role="group" aria-label="Kiểu bảng">
        <button type="button" data-layout="compact" aria-pressed="true">${App.icon("rows")}Gọn</button>
        <button type="button" data-layout="full" aria-pressed="false">${App.icon("columns")}Đủ 18 cột</button></div>`,
      bind(host) {
        const buttons = host.querySelectorAll("[data-layout]");
        buttons.forEach((button) =>
          button.addEventListener("click", () => {
            toggle.full = button.dataset.layout === "full";
            buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
            onChange();
          }),
        );
      },
    };
    return toggle;
  };
})((window.TNCN = window.TNCN || {}));
