/* Bảng đối chiếu trước khi lưu: ai mới có tên, ai không còn tên, tách theo SQ và CN.
   Cán bộ phải xác nhận đã đối chiếu thì dữ liệu mới được lưu. */
(function (App) {
  "use strict";

  const { $, $$, esc, icon, monthLabel, nameKey } = App;

  /* Danh sách thông báo có biểu tượng; texts là chuỗi thường. */
  App.noticeList = (kind, texts) =>
    texts.length
      ? `<div class="notice ${kind}">${icon(kind === "error" ? "error" : "warn")}<ul>${texts.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>`
      : "";

  function nameList(title, className, people) {
    const names = people.map((p) => `<li>${esc(p.name)}${p.unit ? `<small>${esc(p.unit)}</small>` : ""}</li>`);
    return `<div class="${className}"><h5>${title}<b>${people.length}</b></h5>${
      names.length ? `<ol>${names.join("")}</ol>` : "<p>Không có</p>"
    }</div>`;
  }

  /* Phần đối chiếu của một tháng. after: dữ liệu của năm sau khi lưu. */
  function monthHtml(month, batch, after, warnings, open) {
    const previousMonth = App.previousMonth(after, month);
    const previous = previousMonth && after[previousMonth];
    const current = App.state.months()[month];
    const notes = [];
    if (current) {
      const edited = [...current.SQ, ...current.CN].some((p) => p.edited);
      notes.push(
        `Tháng này đang có dữ liệu từ file “${current.fileName}”${edited ? ", kể cả số đã sửa tay ở bản cũ" : ""}. Lưu lại sẽ thay toàn bộ bằng file mới.`,
      );
    }
    if (previous && previousMonth !== Number(month) - 1) {
      notes.push(`Chưa có dữ liệu ${monthLabel(month - 1).toLowerCase()} nên so với tháng gần nhất đã nhập.`);
    }
    let changed = false;
    const lists = App.TYPES.map((type) => {
      if (!previous) return "";
      const { arrived, left } = App.compareRoster(previous[type], batch[type]);
      changed ||= arrived.length + left.length > 0;
      const known = Object.entries(after)
        .filter(([m]) => Number(m) !== Number(month))
        .flatMap(([, b]) => b[type]);
      for (const { name, old } of App.similarNames(arrived, batch[type], known)) {
        notes.push(
          `${type}: “${name}” gần giống “${old}” ở tháng khác. Nếu là một người, hãy sửa file cho tên giống nhau rồi nhập lại; để nguyên thì phần mềm tính là hai người.`,
        );
      }
      return `<section><h4>${App.TYPE_NAMES[type]} (${type})</h4>
        ${nameList("Mới có tên", "arrived", arrived)}${nameList("Không còn tên", "left", left)}</section>`;
    });
    const both = App.crossTypeNames({ [month]: batch }).map((item) => item.name);
    if (both.length) notes.push(`Có tên ở cả SQ và CN trong tháng này, tính là hai người khác nhau: ${both.join(", ")}.`);
    const title = previous ? `so với ${monthLabel(previousMonth).toLowerCase()}` : "tháng đầu tiên của năm";
    const body = previous
      ? `<div class="roster">${lists.join("")}</div>`
      : '<p class="muted">Chưa có tháng trước để so sánh. Hãy kiểm tra số người đã khớp với bảng lương.</p>';
    return `<details class="review-month" ${open || changed || notes.length || warnings.length ? "open" : ""}>
      <summary><b>${monthLabel(month)}</b><span>${title}</span><small>${batch.SQ.length} SQ, ${batch.CN.length} CN · ${App.bonusText([...batch.SQ, ...batch.CN])}</small></summary>
      ${App.noticeList("warn", [...warnings, ...notes])}${body}</details>`;
  }

  /* Trùng họ tên ở SQ và CN nhưng khác tháng: có thể là một người chuyển diện, cán bộ chọn. */
  function crossHtml(items) {
    if (!items.length) return "";
    const separate = App.state.separateNames();
    const rows = items.map(
      ({ key, name, SQ, CN }, i) => `<li><div><b>${esc(name)}</b>
        <small>CN: tháng ${CN.join(", ")} · SQ: tháng ${SQ.join(", ")}</small></div>
        <select data-cross="${i}" aria-label="Xác nhận ${esc(name)}">
          <option value="same">Một người, chuyển diện</option>
          <option value="separate"${separate.includes(key) ? " selected" : ""}>Hai người khác nhau</option></select></li>`,
    );
    return `<h4 class="cross-title">Cùng họ tên nhưng tháng thì ở SQ, tháng thì ở CN</h4>
      <p class="muted">Một người chuyển diện được quyết toán chung cả năm. Hai người khác nhau được quyết toán riêng.</p>
      <ul class="folder-files">${rows.join("")}</ul>`;
  }

  /* batches: { tháng: dữ liệu }; info: { tháng: { warnings, unverified } }.
     Trả về true nếu cán bộ đồng ý và đã lưu xong. */
  App.reviewAndSave = async function (batches, info) {
    const months = Object.keys(batches);
    const after = { ...App.state.months(), ...batches };
    const inBatches = new Set(
      Object.values(batches)
        .flatMap((b) => [...b.SQ, ...b.CN])
        .map((p) => nameKey(p.name)),
    );
    const cross = App.crossTypeNames(after).filter((item) => !item.sameMonth && inBatches.has(item.key));
    const unverified = months.filter((m) => info[m].unverified).map((m) => monthLabel(m).toLowerCase());
    let separate = [];
    const ok = await App.ask({
      type: "review",
      title: months.length > 1 ? `Đối chiếu trước khi lưu ${months.length} tháng` : `Đối chiếu trước khi lưu ${monthLabel(months[0]).toLowerCase()}`,
      text: "Kiểm tra người mới về, người chuyển đi với quyết định và danh sách của đơn vị. Có sai sót thì bấm Chưa lưu, sửa file lương rồi nhập lại.",
      ok: "Đồng ý lưu",
      cancel: "Chưa lưu",
      body: `<div class="review">${months.map((m) => monthHtml(m, batches[m], after, info[m].warnings, months.length === 1)).join("")}${crossHtml(cross)}</div>
        ${unverified.length ? `<label class="check"><input type="checkbox" data-agree>Tên file và nội dung file không ghi tháng. Tôi xác nhận đây đúng là bảng lương ${unverified.join(", ")} năm ${App.state.year}.</label>` : ""}
        <label class="check"><input type="checkbox" data-agree>Tôi đã đối chiếu danh sách trên và thấy đúng.</label>`,
      validate() {
        if ($$("#dialogBody [data-agree]").some((box) => !box.checked)) return "Hãy đánh dấu vào ô xác nhận trước khi lưu.";
        const decided = new Set(cross.map((item) => item.key));
        separate = [
          ...App.state.separateNames().filter((key) => !decided.has(key)),
          ...$$("#dialogBody [data-cross]")
            .filter((select) => select.value === "separate")
            .map((select) => cross[select.dataset.cross].key),
        ];
        return null;
      },
      onOpen: () => ($("#dialogBody").scrollTop = 0),
    });
    if (!ok) return false;
    const withoutRows = (people) => people.map(({ row, ...person }) => person);
    const saved = await App.state.commit(() => {
      for (const m of months) {
        App.state.months()[m] = { ...batches[m], SQ: withoutRows(batches[m].SQ), CN: withoutRows(batches[m].CN) };
      }
      App.state.setSeparateNames(separate);
    });
    if (!saved) App.notifySaveFailed();
    return saved;
  };

  /* Tổng thưởng đã đọc được, để đối chiếu với file trước khi lưu. */
  App.bonusText = (people) => {
    const total = people.reduce((sum, p) => sum + (p.bonus || 0), 0);
    return total ? `tổng thưởng ${App.money(total)} đ` : "không có thưởng";
  };
})((window.TNCN = window.TNCN || {}));
