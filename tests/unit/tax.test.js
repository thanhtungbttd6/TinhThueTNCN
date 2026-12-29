const test = require("node:test");
const assert = require("node:assert/strict");
const App = require("./load-app")();

const { tax } = App;
const config2025 = App.defaultTaxConfig(2025);
const config2026 = App.defaultTaxConfig(2026);
const person = (values) => ({
  name: "Người Thử",
  unit: "",
  salary: 0,
  bonus: 0,
  otherIncome: 0,
  bhxh: 0,
  bhyt: 0,
  dependents: 0,
  otherDeduction: null,
  taxReduction: 0,
  ...values,
});
const yearOf = (months, values) =>
  App.peopleOfYear(Object.fromEntries(months.map((m) => [m, { SQ: [person(values)], CN: [] }])))[0];

test("biểu 2026: thuế tại các mốc bậc", () => {
  const at = (millions) => tax.progressive(millions * 1e6, config2026.brackets);
  assert.deepEqual({ ...at(10) }, { tax: 500000, rate: 5 });
  assert.deepEqual({ ...at(30) }, { tax: 2500000, rate: 10 });
  assert.deepEqual({ ...at(60) }, { tax: 8500000, rate: 20 });
  assert.deepEqual({ ...at(100) }, { tax: 20500000, rate: 30 });
  assert.deepEqual({ ...at(120) }, { tax: 27500000, rate: 35 });
  assert.deepEqual({ ...at(0) }, { tax: 0, rate: 0 });
});

test("biểu 2025: thuế tại các mốc bậc", () => {
  const at = (millions) => tax.progressive(millions * 1e6, config2025.brackets).tax;
  assert.deepEqual(
    [5, 10, 18, 32, 52, 80, 100].map(at),
    [250000, 750000, 1950000, 4750000, 9750000, 18150000, 25150000],
  );
});

test("thuế tháng: trừ gia cảnh và bảo hiểm trước khi tính lũy tiến", () => {
  const r = tax.monthly(person({ salary: 40e6, dependents: 1 }), config2026);
  assert.equal(r.taxable, 18300000);
  assert.equal(r.actual, 1330000); // ví dụ công bố cho Nghị định 253/2026
});

test("thu nhập tính thuế âm được giữ, các cột thuế để trống", () => {
  const r = tax.monthly(person({ salary: 10e6 }), config2026);
  assert.equal(r.taxable, -5500000);
  assert.equal(r.actual, null);
  assert.equal(r.remaining, null);
});

test("thiếu số liệu thì không tính thuế", () => {
  const r = tax.monthly(person({ salary: 40e6, bhxh: null }), config2026);
  assert.equal(r.complete, false);
  assert.deepEqual([...r.missing], ["BHXH, BHYT"]);
});

test("quyết toán: giảm trừ bản thân đủ 12 tháng dù chỉ có 6 tháng lương", () => {
  const p = yearOf([1, 2, 3, 4, 5, 6], { salary: 40e6, dependents: 1 });
  const r = tax.annual(p, config2026);
  assert.equal(r.personal, 186e6);
  assert.equal(r.dependent, 37200000);
  assert.equal(r.taxable, 16800000);
  assert.equal(r.actual, 840000);
});

test("quyết toán: đủ 12 tháng lương đều thì bằng 12 lần thuế tháng", () => {
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const r = tax.annual(yearOf(months, { salary: 40e6, dependents: 1 }), config2026);
  assert.equal(r.actual, 1330000 * 12);
});

test("quyết toán: tháng dư giảm trừ bù cho tháng có thưởng nên thấp hơn tổng thuế tháng", () => {
  const months = { 1: { SQ: [person({ salary: 25.5e6 })], CN: [] } };
  for (let m = 2; m <= 12; m++) months[m] = { SQ: [person({ salary: 15e6 })], CN: [] };
  const [p] = App.peopleOfYear(months);
  const monthlyTotal = p.records.reduce((sum, r) => sum + (tax.monthly(r, config2026).actual || 0), 0);
  assert.equal(monthlyTotal, 500000);
  assert.equal(tax.annual(p, config2026).actual, 225000); // (190,5 − 186) triệu × 5%
});

test("bảng tháng: đã nộp bằng 0, còn phải nộp bằng số thuế thực tế", () => {
  const month = tax.monthly(person({ salary: 40e6, dependents: 1, taxPaid: 500000 }), config2026);
  assert.equal(month.paid, 0);
  assert.equal(month.remaining, 1330000);
});

test("bảng năm: đã nộp là tổng thuế các tháng, hoàn thuế là phần vượt thuế cả năm", () => {
  const mixed = App.peopleOfYear({
    1: { SQ: [person({ salary: 25.5e6 })], CN: [] }, // thuế tháng 500.000
    2: { SQ: [person({ salary: 165e6 })], CN: [] },
  })[0];
  const r = tax.annual(mixed, config2026);
  assert.equal(r.paid, 500000 + tax.monthly(mixed.records[1], config2026).actual);
  assert.equal(r.actual, 225000);
  assert.equal(r.refund, r.paid - 225000);
});

test("bảng năm: thu nhập cả năm dưới mức giảm trừ thì hoàn toàn bộ số đã nộp", () => {
  const r = tax.annual(yearOf([1, 2], { salary: 20e6 }), config2026);
  assert.equal(r.negative, true);
  assert.equal(r.paid, 450000);
  assert.equal(r.refund, 450000);
});

test("bảng năm: đã nộp ít hơn phải nộp thì hoàn thuế để trống, không cộng vào tổng", () => {
  // Mỗi tháng 0,45 đồng làm tròn thành 0, cả năm 5,4 đồng làm tròn thành 5.
  const less = tax.annual(yearOf([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], { salary: 15500009 }), config2026);
  assert.equal(less.paid, 0);
  assert.equal(less.actual, 5);
  assert.equal(less.refund, null);
  assert.equal(tax.totals([less]).refund, null);
});

test("đổi thành phần giữa năm: gộp thành một người khi không trùng tháng", () => {
  const batch = (type) => ({ SQ: [], CN: [], [type]: [person({ salary: 20e6 })] });
  const [p, ...rest] = App.peopleOfYear({ 1: batch("CN"), 2: batch("CN"), 3: batch("SQ") });
  assert.equal(rest.length, 0);
  assert.equal(p.type, "SQ");
  assert.equal(p.movedFrom, "CN");
  assert.deepEqual([...p.months], [1, 2, 3]);
  const both = { SQ: [person({})], CN: [person({})] };
  assert.equal(App.peopleOfYear({ 1: both }).length, 2);
});

test("dòng tổng bỏ qua người thiếu số liệu và báo số người bị bỏ qua", () => {
  const results = [person({ salary: 40e6 }), person({ salary: null })].map((p) => tax.monthly(p, config2026));
  const total = tax.totals(results);
  assert.equal(total.totalIncome, 40e6);
  assert.equal(total.missing, 1);
});

test("bảng năm: chưa đủ 12 tháng thì chưa có hoàn thuế", () => {
  const r = tax.annual(yearOf([1, 2], { salary: 20e6 }), config2026, false);
  assert.equal(r.paid, 450000);
  assert.equal(r.refund, null);
});

test("bảng năm: dữ liệu cũ có người trùng tên trong một tháng thì không tính, tránh gộp nhầm", () => {
  const [p] = App.peopleOfYear({ 1: { SQ: [person({ salary: 25e6 }), person({ salary: 25e6 })], CN: [] } });
  const r = tax.annual(p, config2026);
  assert.equal(r.complete, false);
  assert.deepEqual([...r.repeated], [1]);
});
