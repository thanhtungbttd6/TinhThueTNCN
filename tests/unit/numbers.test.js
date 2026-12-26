const test = require("node:test");
const assert = require("node:assert/strict");
const App = require("./load-app")();

const cases = [
  [1500, 1500],
  [0.5, 0.5],
  ["15.000", 15000],
  ["1.600.000", 1600000],
  ["1.600.000,5", 1600000.5],
  ["1,600,000", 1600000],
  ["1,600,000.5", 1600000.5],
  ["1600000", 1600000],
  ["1234,5", 1234.5],
  ["1234.56", 1234.56],
  ["0.500", 0.5],
  [" 2 500 000 ", 2500000],
  ["15.000 đ", 15000],
  ["(1.000)", -1000],
  ["-1.000", -1000],
  ["-", 0],
  ["1.60.000", null],
  ["#VALUE!", null],
  ["abc", null],
  [NaN, null],
  [true, null],
];

for (const [input, expected] of cases) {
  test(`parseNumber(${JSON.stringify(input)}) = ${expected}`, () => {
    assert.equal(App.parseNumber(input), expected);
  });
}
