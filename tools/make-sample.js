/* Tạo bộ dữ liệu mẫu năm 2026 trong du-lieu-mau/: bản sao lưu có 11 tháng và bảng lương Excel của 12 tháng.
   Mọi người và số liệu đều do file này bịa ra; chạy lại luôn cho cùng số liệu. Lệnh: npm run sample */
const fs = require("node:fs");
const path = require("node:path");
const App = require("../tests/unit/load-app")();

const OUTPUT = path.join(__dirname, "../du-lieu-mau");
const YEAR = 2026;
const UNITS = 5;

/* ---------- Danh sách người giả ---------- */
const SURNAMES = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Đặng", "Bùi", "Đỗ", "Ngô", "Dương"];
const MIDDLES = ["Văn", "Đức", "Minh", "Quang", "Hữu", "Thành", "Xuân"];
const GIVEN = ["An", "Bảo", "Cường", "Dũng", "Giang", "Hải", "Khánh", "Long", "Nam", "Phúc", "Quân", "Sơn", "Tuấn"];

/* Hệ số lương cấp bậc và phụ cấp chức vụ, từ cao xuống thấp; count là số người. */
const SQ_RANKS = [
  { count: 1, rank: 8.0, position: 1.1, seniority: 0.32 },
  { count: 3, rank: 7.3, position: 0.9, seniority: 0.27 },
  { count: 6, rank: 6.6, position: 0.7, seniority: 0.22 },
  { count: 8, rank: 6.0, position: 0.5, seniority: 0.17 },
  { count: 10, rank: 5.4, position: 0.4, seniority: 0.12 },
  { count: 7, rank: 5.0, position: 0.3, seniority: 0.08 },
  { count: 5, rank: 4.6, position: 0.2, seniority: 0 },
];
/* position của CN là phụ cấp thâm niên vượt khung, tính theo phần trăm lương cấp bậc. */
const CN_RANKS = [
  { count: 3, rank: 7.7, position: 0.08, seniority: 0.3 },
  { count: 7, rank: 6.5, position: 0, seniority: 0.22 },
  { count: 9, rank: 5.45, position: 0, seniority: 0.15 },
  { count: 6, rank: 4.45, position: 0, seniority: 0.08 },
];
const DEPENDENTS = [1, 0, 2, 1, 0, 0, 2, 1, 3, 0];

let nameIndex = 0;
function nextName() {
  const i = nameIndex++;
  return `${SURNAMES[i % SURNAMES.length]} ${MIDDLES[i % MIDDLES.length]} ${GIVEN[i % GIVEN.length]}`;
}

function makePeople(type, ranks) {
  const people = ranks.flatMap(({ count, ...pay }) => Array.from({ length: count }, () => ({ ...pay })));
  return people.map((pay, i) => ({
    ...pay,
    type,
    name: nextName(),
    unit: (i % UNITS) + 1,
    dependents: DEPENDENTS[i % DEPENDENTS.length],
    from: 1,
    to: 12,
  }));
}

function makeRoster() {
  const sq = makePeople("SQ", SQ_RANKS);
  const cn = makePeople("CN", CN_RANKS);
  // Biến động trong năm: đến, đi, thêm người phụ thuộc, đổi thành phần.
  sq[12].from = 3;
  sq[20].to = 5;
  sq[30].to = 11;
  sq[39].from = 12;
  cn[8].from = 6;
  cn[15].to = 9;
  sq[2].newDependentFrom = 8;
  cn[4].newDependentFrom = 5;
  cn[20].to = 6;
  sq.push({ ...cn[20], type: "SQ", rank: 4.6, position: 0.2, seniority: 0.1, from: 7, to: 12 });
  return [...sq, ...cn];
}

/* ---------- Bảng lương từng tháng ---------- */
const LABELS = {
  SQ: { position: "P.cấp chức vụ", bonusRate: 1 },
  CN: { position: "P.cấp TNVK %", bonusRate: 0.8 },
};
const headers = (type) => [
  "STT",
  "Họ & Tên",
  "Đơn vị",
  "Lương cấp bậc",
  LABELS[type].position,
  "Thâm niên PC-QP",
  "P.cấp trách nhiệm",
  "P.cấp đặc thù",
  "P.cấp công vụ 25%",
  "15% UBKTĐ",
  "Cộng",
  "Thưởng",
  "BHXH",
  "BHYT",
  "Số người giảm trừ",
];
const WIDTHS = [7, 28, 13, 16, 15, 16, 16, 15, 17, 14, 16, 15, 14, 12, 14];

const baseSalary = (month) => (month < 7 ? 2340000 : 2530000); // lương cơ sở tăng từ 01/7/2026
const BONUS = { 1: 6000000, 4: 1500000, 7: 2000000, 9: 3000000, 12: 5000000 };

function payRow(person, index, month) {
  const { type, rank, position, seniority } = person;
  const base = baseSalary(month);
  const salary = Math.round(rank * base);
  const extra = Math.round(position * (type === "SQ" ? base : salary));
  const years = Math.round((salary + extra) * seniority);
  const duty = Math.round((salary + extra) * 0.25);
  const responsibility = index % 6 === 0 ? Math.round(0.2 * base) : 0;
  const special = index % 4 === 0 ? Math.round(salary * 0.1) : 0;
  const inspection = index % 13 === 5 ? Math.round((salary + extra) * 0.15) : 0;
  const total = salary + extra + years + responsibility + special + duty + inspection;
  const bonus = (BONUS[month] || 0) * LABELS[type].bonusRate;
  const insurance = Math.round((salary + extra + years) * 0.08);
  const dependents = person.dependents + (month >= person.newDependentFrom ? 1 : 0);
  return [
    index + 1,
    person.name,
    `Đại đội ${person.unit}`,
    salary,
    extra,
    years,
    responsibility,
    special,
    duty,
    inspection,
    total,
    bonus,
    insurance,
    0,
    dependents,
  ];
}

function payrollGrid(roster, type, month) {
  const people = roster.filter((p) => p.type === type && p.from <= month && month <= p.to);
  const rows = people.map((p, i) => payRow(p, i, month));
  const totals = headers(type).map((_, col) => (col < 3 ? "" : rows.reduce((sum, row) => sum + row[col], 0)));
  totals[0] = "Cộng";
  return [
    [`BẢNG LƯƠNG THÁNG ${App.pad2(month)} NĂM ${YEAR}`],
    ["Dữ liệu mẫu để chạy thử, không phải người thật"],
    [],
    headers(type),
    ...rows,
    totals,
  ];
}

function payrollSheet(roster, type, month) {
  const grid = payrollGrid(roster, type, month);
  const number = Array(WIDTHS.length - 4).fill("number");
  const styles = { 0: "title", 1: "note", 2: "note", 3: "header", [grid.length - 1]: "boldNumber" };
  return {
    name: App.PAYROLL_SHEETS[type].sheet,
    widths: WIDTHS,
    freeze: "D5",
    merges: ["A1:O1", "A2:O2"],
    rows: grid.map((cells, i) => ({
      cells,
      style: styles[i] || ["center", "text", "text", ...number, "center"],
      height: i === 3 ? 42 : 0,
    })),
  };
}

/* ---------- Dữ liệu 11 tháng ---------- */
function monthBatch(roster, month) {
  const people = (type) =>
    App.excel
      .parsePeople(payrollGrid(roster, type, month), type)
      // Một người có thêm thu nhập khác trong tháng 10.
      .people.map((p) => (p.name === roster[4].name && month === 10 ? { ...p, otherIncome: 8000000 } : p));
  return {
    month,
    fileName: `Luong_thang_${App.pad2(month)}_${YEAR}.xlsx`,
    importedAt: `${YEAR}-${App.pad2(month)}-25T02:00:00.000Z`,
    SQ: people("SQ"),
    CN: people("CN"),
  };
}

async function main() {
  const roster = makeRoster();
  const config = App.defaultTaxConfig(YEAR);
  const months = {};
  for (let month = 1; month <= 11; month++) months[month] = monthBatch(roster, month);
  const state = { year: YEAR, taxConfigs: { [YEAR]: config }, dataByYear: { [YEAR]: months } };
  const backup = { app: "THUE_TNCN", version: 4, exportedAt: `${YEAR}-11-25T02:00:00.000Z`, state };

  fs.mkdirSync(OUTPUT, { recursive: true });
  fs.writeFileSync(path.join(OUTPUT, "Du_lieu_mau_2026_11_thang.json"), JSON.stringify(backup));
  // Tháng 12 để riêng; tháng 1 đến 11 nằm trong thư mục con, để thử nhập cả thư mục du-lieu-mau.
  const folder = path.join(OUTPUT, `Bang_luong_${YEAR}`);
  fs.mkdirSync(folder, { recursive: true });
  for (let month = 1; month <= 12; month++) {
    const workbook = App.excel.buildWorkbook(App.TYPES.map((type) => payrollSheet(roster, type, month)));
    const file = path.join(month === 12 ? OUTPUT : folder, `Luong_thang_${App.pad2(month)}_${YEAR}.xlsx`);
    fs.writeFileSync(file, Buffer.from(await workbook.arrayBuffer()));
  }
}

main();
