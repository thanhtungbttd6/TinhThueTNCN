const test = require("node:test");
const assert = require("node:assert/strict");
const App = require("./load-app")();
const backup = require("../../du-lieu-mau/Du_lieu_mau_2026_11_thang.json");

test("dữ liệu mẫu: 11 tháng, đủ số liệu, thuế đã nộp khớp thuế tháng", () => {
  const state = App.sanitizeState(backup.state);
  const months = state.dataByYear[2026];
  assert.deepEqual(Object.keys(months).map(Number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const config = App.defaultTaxConfig(2026);
  for (const batch of Object.values(months)) {
    const people = [...batch.SQ, ...batch.CN];
    assert.equal(App.excel.duplicateNames(people).length, 0);
    for (const person of people) {
      const result = App.tax.monthly({ ...person, otherIncome: 0 }, config);
      assert.equal(result.complete, true);
      assert.equal(person.taxPaid, result.actual || 0);
    }
  }
});
