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

test("từ dòng Cộng trở xuống không nhập, người có tên phía dưới được liệt kê", () => {
  const { people, notes } = parse([
    row(1, "Người Thử A", "c1"),
    ["Cộng:", "", "", 10e6],
    row(2, "Người Thử B", "c2"),
    [3, "Đại úy", "", 0],
  ]);
  assert.deepEqual([...people.map((p) => p.name)], ["Người Thử A"]);
  assert.equal(notes.totalRow, 6);
  assert.deepEqual({ ...notes.belowTotal[0] }, { row: 7, name: "Người Thử B" });
  assert.equal(notes.belowTotal.length, 1);
});

test("người họ Công không bị coi là dòng Cộng", () => {
  const { people } = parse([row(1, "Công Thử A", "c1"), row("", "Công Thử B", "c1"), ["", "TỔNG CỘNG"]]);
  assert.equal(people.length, 2);
});

test("số thứ tự trống hoặc có chữ vẫn được nhập và được liệt kê; thiếu họ tên thì báo", () => {
  const { people, notes } = parse([
    ["", "Khối cơ quan"],
    row(1, "Người Thử A", "c1"),
    row("", "Người Thử B", "c1"),
    row("3a", "Người Thử C", "c1"),
    row(4, "", "c1"),
    ["Cộng"],
  ]);
  assert.deepEqual([...people.map((p) => p.name)], ["Người Thử A", "Người Thử B", "Người Thử C"]);
  assert.deepEqual([...notes.noNumber.map((n) => n.row)], [7, 8]);
  assert.deepEqual([...notes.nameless], [9]);
});

test("lệch với dòng Cộng của file thì báo", () => {
  const total = ["Cộng", "", "", 20e6, 2e6, 4e6, 5e6, 31e6, 1600000, 0, 2];
  assert.equal(parse([row(1, "Người Thử A", "c1"), row(2, "Người Thử B", "c1"), total]).notes.totals.length, 0);
  assert.equal(parse([row(1, "Người Thử A", "c1"), total]).notes.totals.length, 2);
});

/* Kết quả giống readPayroll, đủ để thử phần kiểm tra. */
const payroll = (rows, period = {}) => {
  const none = { month: null, year: null };
  const { people, notes } = parse(rows);
  const empty = parse([["Cộng"]]);
  return {
    SQ: people,
    CN: empty.people,
    notes: { SQ: notes, CN: empty.notes },
    period: { inName: { ...none, ...period.inName }, inFile: { ...none, sheet: "DLieu", ...period.inFile } },
  };
};
const check = (data, month = 3) => App.excel.checkPayroll(data, { month, year: 2026 });

test("trùng họ tên trong cùng danh sách thì chặn, kể cả khác cách đặt dấu", () => {
  const { errors } = check(payroll([row(1, "Người Hoà", "c1"), row(2, "NGƯỜI  HÒA", "c2"), ["Cộng"]]));
  assert.equal(errors.length, 1);
  assert.match(errors[0], /dòng 5, 6/);
  assert.equal(check(payroll([row(1, "Người Thử A", "c1"), row(2, "Người Thử A (2)", "c2"), ["Cộng"]])).errors.length, 0);
});

test("sai tháng, sai năm, tên file và nội dung không khớp thì chặn", () => {
  const at = (period, month) => check(payroll([row(1, "Người Thử A", "c1"), ["Cộng"]], period), month);
  assert.match(at({ inName: { month: 12 } }).errors[0], /tháng 12, không phải tháng 3/);
  assert.match(at({ inName: { month: 3 }, inFile: { month: 2 } }).errors[0], /Hãy sửa cho khớp/);
  assert.match(at({ inFile: { month: 3, year: 2025 } }).errors[0], /năm 2025/);
  assert.equal(at({ inName: { month: 3, year: 2026 }, inFile: { month: 3 } }).errors.length, 0);
  assert.equal(at({}).month, null);
});

test("ô lỗi hoặc thiếu họ tên thì chặn và chỉ rõ dòng", () => {
  const { errors } = check(payroll([row(1, "Người Thử A", "c1", "#REF!"), row(2, "", "c1"), ["Cộng"]]));
  assert.match(errors.join("\n"), /họ tên ở dòng 6/);
  assert.match(errors.join("\n"), /dòng 5 Người Thử A \(Lương, phụ cấp\)/);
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
