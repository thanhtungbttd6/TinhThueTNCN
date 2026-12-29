/* Hỏi thông tin đầu trang và chữ ký trước khi xuất Excel. Thông tin được nhớ cho lần xuất sau. */
(function (App) {
  "use strict";

  const { $, esc, pad2 } = App;
  const HINTS = ["NGƯỜI LẬP BIỂU", "TRƯỞNG BAN TÀI CHÍNH", "THỦ TRƯỞNG ĐƠN VỊ"]; // chỉ là gợi ý trong ô trống
  const PLACES = ["Bên trái", "Ở giữa", "Bên phải"];
  const input = (id) => $(`#report-${id}`);
  const textInput = (id, value, hint) =>
    `<input id="report-${id}" type="text" maxlength="120" autocomplete="off" value="${esc(value)}" placeholder="${esc(hint)}">`;

  function formHtml(saved, count, filterText) {
    const now = new Date();
    const today = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    const signers = saved.signers.map(
      (s, i) => `<fieldset><legend>Chữ ký ${PLACES[i].toLowerCase()}</legend>
        <label>Chức danh${textInput(`title${i}`, s.title, `Ví dụ: ${HINTS[i]}`)}</label>
        <label>Cấp bậc${textInput(`rank${i}`, s.rank, "Ví dụ: Thiếu tá")}</label>
        <label>Họ và tên${textInput(`name${i}`, s.name, "")}</label></fieldset>`,
    );
    return `<p class="notice info">Sẽ xuất ${count} Đồng chí${filterText ? `, chỉ gồm danh sách đang lọc: ${esc(filterText)}` : ", đủ danh sách"}.</p>
      <div class="form-grid">
        <label>Đơn vị cấp trên${textInput("parent", saved.parent, "Dòng thứ nhất, góc trái")}</label>
        <label>Đơn vị của mình${textInput("unit", saved.unit, "Dòng thứ hai, góc trái")}</label>
        <label>Địa danh${textInput("place", saved.place, "Ví dụ: Hà Nội")}</label>
        <label>Ngày ký<input id="report-date" type="date" value="${today}"></label>
      </div>
      <p class="muted">Bỏ trống ngày ký nếu muốn ghi tay sau khi in.</p>
      <div class="signers">${signers.join("")}</div>`;
  }

  const readForm = () => ({
    parent: input("parent").value,
    unit: input("unit").value,
    place: input("place").value,
    signers: [0, 1, 2].map((i) => ({
      title: input(`title${i}`).value,
      rank: input(`rank${i}`).value,
      name: input(`name${i}`).value,
    })),
  });

  function problemOf(form) {
    const names = { parent: "Đơn vị cấp trên", unit: "Đơn vị của mình", place: "Địa danh" };
    const empty = Object.keys(names).find((key) => !form[key].trim());
    if (empty) return `Hãy nhập ${names[empty]}.`;
    const i = form.signers.findIndex((s) => !s.title.trim());
    if (i >= 0) return `Hãy nhập chức danh của chữ ký ${PLACES[i].toLowerCase()}.`;
    return null;
  }

  /* build(items, report) trả về file; report gồm thông tin đã nhập, ngày ký và điều kiện lọc. */
  App.exportReport = async function ({ items, filterText, fileName, build }) {
    if (!items.length) {
      return App.notify("info", "Không có gì để xuất", "Danh sách đang trống hoặc bộ lọc không khớp ai.");
    }
    let form = null;
    let date = "";
    const ok = await App.ask({
      type: "edit",
      title: "Thông tin trên báo cáo",
      text: "Kiểm tra trước khi xuất. Phần mềm nhớ lại cho lần sau.",
      ok: "Xuất Excel",
      cancel: "Hủy",
      body: formHtml(App.state.report, items.length, filterText),
      validate() {
        form = readForm();
        date = input("date").value;
        return problemOf(form);
      },
    });
    if (!ok) return;
    if (!(await App.state.commit(() => App.state.setReport(form)))) return App.notifySaveFailed();
    App.downloadBlob(build(items, { ...App.state.report, date, filterText }), fileName);
    App.toast(`Đã xuất ${items.length} Đồng chí ra ${fileName}.`);
  };
})((window.TNCN = window.TNCN || {}));
