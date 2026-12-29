const test = require("node:test");
const assert = require("node:assert/strict");
const App = require("./load-app")();

test("đọc tháng và năm từ tên file", () => {
  const cases = {
    Luong_thang_01_2026: [1, 2026],
    "Lương tháng 12 năm 2026": [12, 2026],
    "BẢNG LƯƠNG T3.2026": [3, 2026],
    "Tháng 9": [9, null],
    "luong 05-2026": [5, 2026],
    "2026-07 luong": [7, 2026],
    luong_082026: [8, 2026],
    202611: [11, 2026],
    "Luong 2026": [null, 2026],
    "Bảng lương lần 2": [null, null], // số đứng riêng không chắc là tháng, cán bộ tự xác nhận
    "Lương tháng 13": [null, null],
    "Thưởng TT95": [null, null],
  };
  for (const [name, [month, year]] of Object.entries(cases)) {
    assert.deepEqual({ ...App.excel.guessPeriod(name) }, { month, year }, name);
  }
});

test("đọc tháng ghi trong file: tiêu đề hoặc trang tính DLieu, không nhầm cột truy lĩnh", () => {
  const read = (sheets) => ({ ...App.excel.readPeriod(sheets, ["SQ-New", "CN-New"]) });
  assert.deepEqual(read({ "SQ-New": [["BẢNG LƯƠNG THÁNG 08 NĂM 2026"]] }), { month: 8, year: 2026, sheet: "SQ-New" });
  assert.deepEqual(read({ "SQ-New": [["Truy lĩnh tháng 6"]], DLieu: [[], [null, "Tháng", 1, "Ngày", 1, "Năm", 2026]] }), {
    month: 1,
    year: 2026,
    sheet: "DLieu",
  });
  assert.equal(read({ "SQ-New": [["Danh sách cấp phát lương"]] }).month, null);
});
