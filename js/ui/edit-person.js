/* Hộp thoại sửa số liệu của một người trong một tháng. */
(function (App) {
  "use strict";

  const { $, $$, money, normalizeText, parseMoneyInput, tax } = App;

  const MONEY_FIELDS = [
    { id: "salary", label: "Lương, phụ cấp", required: true },
    { id: "bonus", label: "Thưởng", required: true },
    { id: "otherIncome", label: "Thu nhập khác" },
    { id: "insurance", label: "BHXH, BHYT", required: true },
    { id: "otherDeduction", label: "Giảm trừ khác" },
    { id: "taxReduction", label: "Giảm thuế" },
    { id: "taxPaid", label: "Tiền thuế đã nộp" },
  ];
  const input = (id) => $(`#edit-${id}`);

  function formHtml() {
    const text = (id, label) =>
      `<label class="wide">${label}<input id="edit-${id}" type="text" maxlength="120" autocomplete="off"></label>`;
    const amounts = MONEY_FIELDS.map(
      ({ id, label }) =>
        `<label>${label} (đồng)<input id="edit-${id}" class="money" type="text" inputmode="numeric" autocomplete="off"></label>`,
    );
    return `<div class="form-grid">${text("name", "Họ và tên")}${text("unit", "Đơn vị")}${amounts.join("")}
      <label>Số người phụ thuộc<input id="edit-dependents" type="number" min="0" step="1"></label></div>`;
  }

  function fill(person) {
    const values = { ...person, insurance: tax.insuranceOf(person) };
    values.otherDeduction ??= App.state.taxConfig().otherDeduction;
    input("name").value = person.name;
    input("unit").value = person.unit;
    input("dependents").value = person.dependents ?? "";
    for (const { id } of MONEY_FIELDS) {
      input(id).value = App.isNil(values[id]) ? "" : money(Math.round(values[id]));
    }
    $$("#dialogBody .money").forEach((el) => el.addEventListener("input", () => App.formatMoneyField(el)));
  }

  function validate() {
    if (!normalizeText(input("name").value)) return "Vui lòng nhập họ và tên.";
    const empty = MONEY_FIELDS.find(({ id, required }) => required && !input(id).value.trim());
    if (empty) return `Vui lòng nhập ${empty.label}. Nếu không có thì nhập 0.`;
    if (!/^\d+$/.test(input("dependents").value)) return "Số người phụ thuộc phải là số nguyên, không âm.";
    return null;
  }

  /* Chỉ những ô người dùng thực sự đổi mới được ghi lại, để giữ phần lẻ của số liệu gốc. */
  function readChanges(person, before) {
    const changes = {
      name: normalizeText(input("name").value),
      unit: normalizeText(input("unit").value),
      dependents: Number(input("dependents").value),
      edited: true,
    };
    for (const { id } of MONEY_FIELDS) {
      if (input(id).value === before[id]) continue;
      const value = parseMoneyInput(input(id).value);
      if (id === "insurance") Object.assign(changes, { bhxh: value, bhyt: 0 });
      else changes[id] = value;
    }
    return changes;
  }

  /* Trả về các trường đã sửa, hoặc null nếu bấm Hủy. */
  App.editPerson = async function (person, subtitle) {
    let before = {};
    const ok = await App.ask({
      type: "edit",
      title: "Sửa số liệu",
      text: subtitle,
      ok: "Lưu",
      cancel: "Hủy",
      body: formHtml(),
      validate,
      onOpen() {
        fill(person);
        before = Object.fromEntries(MONEY_FIELDS.map(({ id }) => [id, input(id).value]));
      },
    });
    return ok ? readChanges(person, before) : null;
  };
})((window.TNCN = window.TNCN || {}));
