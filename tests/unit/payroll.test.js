const test = require("node:test");
const assert = require("node:assert/strict");
const App = require("./load-app")();

/* Bố cục giống mẫu bảng lương: tiêu đề hai tầng, dòng đánh số cột, bảng thống kê phía dưới. Tên là giả. */
const HEAD = [
  [],
  [1, 2, 3, 4],
  ["STT", "Họ & Tên", "Đơn vị", "Tiêu chuẩn được hưởng", "", "", "", "", "Phải trừ", "", "Số người giảm trừ"],
  ["", "", "", "Lương  cấp bậc", "P.cấp chức vụ", "Th. niên  PC-QP", "P.cấp  công vụ", "Cộng", "BHXH", "BHYT", ""],
];
const row = (stt, name, unit, base = 10e6) => [stt, name, unit, base, 1e6, 2e6, 2.5e6, 15.5e6, 800000, "", 1];
const parse = (rows, head = HEAD) => App.excel.parsePeople([...head, ...rows], "SQ");

test("lấy đúng các cột lương, bỏ thâm niên và liệt kê khoản không cộng", () => {
  const { people, columns } = parse([row(1, "Người Thử A", "c1")]);
  assert.equal(people[0].salary, 13.5e6);
  assert.equal(people[0].bhxh, 800000);
  assert.equal(people[0].bhyt, 0);
  assert.equal(people[0].dependents, 1);
  assert.deepEqual([...columns.salary], ["Lương cấp bậc", "P.cấp chức vụ", "P.cấp công vụ"]);
  assert.deepEqual([...columns.excluded], ["Th. niên PC-QP"]);
});

/* Thêm các cột vào cuối bảng, tiêu đề nằm ở dòng 3. */
const appendColumns = (labels, values) =>
  parse(
    [[...row(1, "Người Thử A", "c1"), ...values]],
    HEAD.map((r, i) => (i === 2 ? [...r, ...labels] : i === 3 ? [...r, ...labels.map(() => "")] : r)),
  );

test("cột thưởng ở cuối bảng: cộng đủ, các khoản khác giữ nguyên", () => {
  const plain = parse([row(1, "Người Thử A", "c1")]).people[0];
  for (const label of ["Thưởng", "Thưởng TT95", "Tiền thưởng\nTT 95", "TIỀN THƯỞNG", "Tien thuong", "TT95/2024", "Mức tiền thưởng"]) {
    const { people, columns } = appendColumns([label], [18720000]);
    assert.deepEqual({ ...people[0] }, { ...plain, bonus: 18720000 }, label);
    assert.equal(columns.bonus.length, 1);
  }
});

test("cột thưởng: không nhầm tên gần giống, không cộng hai lần cột tổng", () => {
  for (const label of ["Thường xuyên", "Phụ cấp thương tật", "Thuong xuyen", "Thượng tá"]) {
    assert.equal(appendColumns([label], [5e6]).people[0].bonus, 0, label);
  }
  const both = appendColumns(["Thưởng quý", "Tiền thưởng TT95", "Tổng thưởng"], [1e6, 2e6, 3e6]);
  assert.equal(both.people[0].bonus, 3e6);
  assert.equal(appendColumns(["Tổng tiền thưởng"], [3e6]).people[0].bonus, 3e6);
  const praise = appendColumns(["Khen thưởng"], [1e6]);
  assert.equal(praise.people[0].bonus, 0);
  assert.ok(praise.columns.excluded.includes("Khen thưởng"));
});

test("cộng mọi cột Thưởng, kể cả khi chèn giữa bảng", () => {
  const insert = (r, value) => [...r.slice(0, 7), value, ...r.slice(7)];
  const head = [HEAD[0], HEAD[1], insert(HEAD[2], ""), insert(HEAD[3], "Thưởng quý")];
  const { people } = parse([insert(row(1, "Người Thử A", "c1"), "1.500.000")], head);
  assert.equal(people[0].bonus, 1500000);
  assert.equal(people[0].bhxh, 800000);
});

test("ô không đọc được là thiếu số liệu, không phải 0", () => {
  assert.equal(parse([row(1, "Người Thử A", "c1", "#REF!")]).people[0].salary, null);
});

test("dòng không có họ tên được đặt tên tạm, bảng thống kê phía dưới bị bỏ qua", () => {
  const { people, unnamed } = parse([
    row(1, "", "c1"),
    row(2, "", "c1"),
    ["Cộng:", "", "", 20e6],
    [3, "", "", 5],
    [4, 0, "", 7],
  ]);
  assert.deepEqual([...people.map((p) => p.name)], ["SQ số 001", "SQ số 002"]);
  assert.equal(unnamed, 2);
});

test("dòng cộng từng đơn vị không làm mất người có tên phía dưới", () => {
  const { people } = parse([row(1, "Người Thử A", "c1"), ["", "Cộng c1"], row(2, "Người Thử B", "c2")]);
  assert.equal(people.length, 2);
});

test("ô Đơn vị gộp nhiều dòng được áp cho mọi dòng trong vùng gộp", () => {
  const grid = [...HEAD, row(1, "Người Thử A", "c1"), row(2, "Người Thử B", null)];
  grid.merges = [{ r1: 4, r2: 5, c1: 2, c2: 2 }];
  assert.deepEqual([...App.excel.parsePeople(grid, "SQ").people.map((p) => p.unit)], ["c1", "c1"]);
});

test("thiếu cột bắt buộc thì dừng và nêu tên cột", () => {
  const head = HEAD.map((r) => r.map((v) => (v === "BHXH" ? "" : v)));
  assert.throws(() => parse([row(1, "Người Thử A", "c1")], head), /BHXH/);
});

test("khôi phục được bản sao lưu chỉ có tổng thu nhập, bỏ cấu hình không còn dùng", () => {
  const old = {
    year: 2025,
    taxConfigs: {
      2025: { self: 11e6, dependent: 4400000, otherDeduction: 1e6, selfBasis: "months", brackets: [{ limit: "x", rate: 5 }] },
    },
    dataByYear: {
      2025: {
        1: { SQ: [{ stt: 1, name: "Người Thử A", taxableIncome: 9e6, bhxh: 1, bhyt: 2, dependents: 0 }] },
        13: {},
      },
    },
  };
  const state = App.sanitizeState(old);
  assert.deepEqual(Object.keys(state.dataByYear[2025]), ["1"]);
  assert.equal(state.dataByYear[2025][1].SQ[0].salary, 9e6);
  assert.equal(state.dataByYear[2025][1].CN.length, 0);
  assert.equal(state.taxConfigs[2025].brackets.length, 7);
  assert.deepEqual(Object.keys(state.taxConfigs[2025]), ["self", "dependent", "brackets"]);
});
