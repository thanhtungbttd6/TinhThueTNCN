const test = require("node:test");
const assert = require("node:assert/strict");
const App = require("./load-app")();

const guess = (...sources) => ({ ...App.excel.guessPeriod(sources) });

test("đoán tháng và năm từ tên file", () => {
  const cases = {
    Luong_thang_01_2026: [1, 2026],
    "Lương tháng 12 năm 2026": [12, 2026],
    "BẢNG LƯƠNG T3.2026": [3, 2026],
    "T10-2026": [10, 2026],
    "Tháng 9": [9, null],
    "luong 05-2026": [5, 2026],
    "2026-07 luong": [7, 2026],
    luong_082026: [8, 2026],
    202611: [11, 2026],
    11: [11, null],
    "Lương 4": [4, null],
    "Luong 2026": [null, 2026],
    "Bảng lương": [null, null],
    "Lương tháng 13": [null, null],
    "SQ-CN c1": [null, null],
  };
  for (const [name, [month, year]] of Object.entries(cases)) assert.deepEqual(guess(name), { month, year }, name);
});

test("tên file không ghi tháng thì xét thư mục rồi tới tiêu đề", () => {
  assert.deepEqual(guess("luong", "Tháng 6", "Năm 2026"), { month: 6, year: 2026 });
  assert.deepEqual(guess("luong", "Đại đội 3", "BẢNG LƯƠNG THÁNG 08 NĂM 2026"), { month: 8, year: 2026 });
  assert.deepEqual(guess("Thang 2", "Tháng 6"), { month: 2, year: null });
});
