/* Thanh kéo ngang đặt phía trên bảng, chỉ hiện khi bảng rộng hơn khung. */
(function (App) {
  "use strict";

  /* Gọi sau mỗi lần vẽ lại bảng trong host. */
  App.addTopScroll = function (host) {
    const wrap = host.querySelector(".table-wrap");
    if (!wrap) return;
    const table = wrap.querySelector("table");
    const bar = document.createElement("div");
    bar.className = "top-scroll";
    bar.hidden = true;
    bar.append(document.createElement("div"));
    wrap.before(bar);

    const update = () => {
      // So với cả bề rộng khung, không trừ thanh cuộn dọc, để trạng thái không bị lật qua lại.
      wrap.classList.toggle("wide", table.offsetWidth > wrap.offsetWidth + 1);
      bar.hidden = wrap.scrollWidth <= wrap.clientWidth + 1;
      bar.firstChild.style.width = `${wrap.scrollWidth + bar.clientWidth - wrap.clientWidth}px`;
      bar.scrollLeft = wrap.scrollLeft;
    };
    bar.addEventListener("scroll", () => (wrap.scrollLeft = bar.scrollLeft));
    wrap.addEventListener("scroll", () => (bar.scrollLeft = wrap.scrollLeft));
    const observer = new ResizeObserver(update);
    observer.observe(wrap);
    observer.observe(table);
  };
})((window.TNCN = window.TNCN || {}));
