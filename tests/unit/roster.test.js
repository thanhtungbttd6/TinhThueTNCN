const test = require("node:test");
const assert = require("node:assert/strict");
const App = require("./load-app")();

const people = (...names) => names.map((name) => ({ name, unit: "", salary: 1, bonus: 0, bhxh: 0, bhyt: 0, dependents: 0 }));
const names = (list) => [...list.map((p) => p.name)];
const month = (SQ, CN = []) => ({ SQ: people(...SQ), CN: people(...CN) });

test("khóa họ tên: bỏ qua cách đặt dấu, hoa thường, dấu cách, ký tự ẩn; giữ khác biệt về dấu", () => {
  for (const [a, b] of [
    ["Nguyễn Văn Hòa", "Nguyễn Văn Hoà"],
    ["Trần Thúy", "TRẦN  THUÝ "],
    ["Đỗ An", "Ðỗ An"],
    ["Lê Khỏe", "Lê Kho\u200bẻ"],
  ]) {
    assert.equal(App.nameKey(a), App.nameKey(b), `${a} / ${b}`);
  }
  assert.notEqual(App.nameKey("Lê Quý"), App.nameKey("Lê Quy"));
  assert.notEqual(App.nameKey("Lê Văn Mưa"), App.nameKey("Lê Văn Mua"));
});

test("so danh sách: người mới về và người chuyển đi", () => {
  const { arrived, left } = App.compareRoster(people("Lê Hòa", "Lê B"), people("Lê Hoà", "Lê C"));
  assert.deepEqual(names(arrived), ["Lê C"]);
  assert.deepEqual(names(left), ["Lê B"]);
});

test("tên gần giống người đã có trong năm được nhắc", () => {
  const similar = (now, known) => App.similarNames(people(now), people(now), people(known)).length;
  assert.equal(similar("Nguyễn Văn Quý", "Nguyễn Văn Quy"), 1);
  assert.equal(similar("Nguyễn Văn Nam", "Nguyễn Văn Nm"), 1);
  assert.equal(similar("Nguyễn Văn Nam", "Nguyễn Văn Long"), 0);
});

test("trùng tên ở SQ và CN: cùng tháng là hai người, khác tháng thì theo xác nhận", () => {
  const same = { 1: month(["Lê A"], ["Lê A"]) };
  assert.equal(App.crossTypeNames(same)[0].sameMonth, true);
  assert.equal(App.peopleOfYear(same, []).length, 2);
  const moved = { 1: month([], ["Lê A"]), 2: month(["Lê A"]) };
  assert.equal(App.crossTypeNames(moved)[0].sameMonth, false);
  assert.equal(App.peopleOfYear(moved, []).length, 1);
  assert.equal(App.peopleOfYear(moved, [App.nameKey("Lê A")]).length, 2);
});

test("vấn đề của năm: thiếu tháng, trùng tên, số sửa tay", () => {
  const months = { 1: month(["Lê A", "Lê A"]), 3: month(["Lê B"]) };
  months[3].SQ[0].edited = true;
  const text = App.yearProblems(months).join("\n");
  assert.match(text, /Chưa nhập bảng lương tháng 2/);
  assert.match(text, /trùng họ tên trong danh sách SQ: Lê A/);
  assert.match(text, /sửa tay/);
  assert.equal(App.yearProblems({ 1: month(["Lê A"]) }).length, 0);
});

test("bản sao lưu giữ xác nhận trùng tên và thông tin báo cáo, bản cũ không có vẫn mở được", () => {
  const state = App.sanitizeState({
    year: 2026,
    dataByYear: {},
    separateNames: { 2026: ["lê a", 5] },
    report: { unit: " Đơn vị  thử ", signers: [{ title: "Người lập" }] },
  });
  assert.deepEqual([...state.separateNames[2026]], ["lê a"]);
  assert.equal(state.report.unit, "Đơn vị thử");
  assert.equal(state.report.signers.length, 3);
  assert.equal(App.sanitizeState({ year: 2026 }).report.parent, "");
});
