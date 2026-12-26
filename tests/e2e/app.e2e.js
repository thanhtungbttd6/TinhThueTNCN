/* Chạy thử toàn bộ quy trình trên trình duyệt, mở index.html qua file:// với dữ liệu giả.
   Ảnh chụp nằm ở tests/e2e/output/. Đặt PAYROLL=<đường dẫn> để thử thêm một file lương thật trên máy. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const OUTPUT = path.join(__dirname, "output");
const SAMPLE = path.join(__dirname, "../../du-lieu-mau");
const INDEX = pathToFileURL(path.join(__dirname, "../../index.html")).href;

/* Tạo bảng lương giả ngay trong trang bằng bộ ghi Excel của ứng dụng. */
const makePayroll = (page, extra) =>
  page
    .evaluate(async (extraPeople) => {
      const names = ["An", "Bình", "Cường", "Dũng", "Giang", "Hải", "Khánh", "Long", "Minh", "Nam", "Phúc", "Quân"];
      const sheet = (name, second, base, people) => ({
        name,
        widths: Array(12).fill(14),
        freeze: "C5",
        merges: ["A1:L1"],
        rows: [
          ["BẢNG LƯƠNG THỬ"],
          [],
          [],
          [
            "STT",
            "Họ và tên",
            "Đơn vị",
            "Lương cấp bậc",
            second,
            "Thâm niên",
            "P.cấp công vụ 25%",
            "Cộng",
            "Thưởng",
            "BHXH",
            "BHYT",
            "Số người giảm trừ",
          ],
          ...people.map((p, i) => {
            const pay = base + i * 1500000;
            return [
              i + 1,
              p,
              `Đại đội ${1 + (i % 3)}`,
              pay,
              700000,
              2e6,
              pay / 4,
              "",
              i % 4 ? "" : "1.500.000",
              pay * 0.08,
              i === 5 ? "#REF!" : "",
              i % 3,
            ];
          }),
        ].map((cells) => ({ cells, style: "text" })),
      });
      const blob = window.TNCN.excel.buildWorkbook([
        sheet(
          "SQ-New",
          "P.cấp chức vụ",
          14e6,
          [...names, ...extraPeople].map((n) => `Nguyễn Thử ${n}`),
        ),
        sheet(
          "CN-New",
          "P.cấp TNVK %",
          12e6,
          names.map((n) => `Trần Văn Thử ${n}`),
        ),
      ]);
      return [...new Uint8Array(await blob.arrayBuffer())];
    }, extra)
    .then((bytes) => Buffer.from(bytes));

async function main() {
  fs.mkdirSync(OUTPUT, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const problems = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  const shot = (name, fullPage = false) => page.screenshot({ path: path.join(OUTPUT, `${name}.png`), fullPage });
  const step = async (name, run) => {
    await run();
    console.log(`✓ ${name}`);
  };
  /* Chờ tới khi nội dung khớp, vì lưu dữ liệu là bất đồng bộ. */
  const expectText = (selector, pattern) =>
    page
      .waitForFunction(
        ([sel, source]) => new RegExp(source).test(document.querySelector(sel)?.textContent || ""),
        [selector, pattern.source],
      )
      .catch(async () => assert.match((await page.textContent(selector)) || "", pattern));
  const go = (view) => page.click(`nav [data-go=${view}]`);
  const noSideScroll = async () =>
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "trang bị cuộn ngang");
  const importMonth = async (month, file) => {
    await go("import");
    await page.click(`#importMonths [data-month="${month}"]`);
    await page.setInputFiles("#importFile", file);
    await page.waitForSelector("[data-act=save]");
  };
  const xlsx = (buffer) => ({ name: "bang-luong-thu.xlsx", mimeType: "application/octet-stream", buffer });

  await step("màn hình chào, font và năm trống", async () => {
    await page.goto(INDEX);
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, ""));
    });
    assert.ok(fonts.includes("Inter") && fonts.includes("Be Vietnam Pro"), "chưa nạp được font");
    await page.selectOption("#welcomeYear", "2026");
    await shot("01-chao");
    await page.click("#welcomeStart");
    await expectText("#statMonths", /^0\/12$/);
  });

  await step("nhập bảng lương, cảnh báo thiếu số liệu và bổ sung", async () => {
    await importMonth(1, xlsx(await makePayroll(page, [])));
    await expectText("#importNotes", /2 người thiếu số liệu/);
    await expectText("#importNotes", /Thâm niên/);
    await shot("02-kiem-tra");
    await page.click('#importTable [data-act=edit][data-type=SQ][data-index="5"]');
    await shot("03-sua");
    await page.click("#dialogOk");
    await expectText("#dialogError", /BHXH, BHYT/);
    await page.fill("#edit-insurance", "1800000");
    await page.click("#dialogOk");
    await expectText("#importNotes", /1 người thiếu số liệu/);
    await page.click("[data-act=save]");
    await importMonth(2, xlsx(await makePayroll(page, ["Sơn"])));
    await page.click("[data-act=save]");
    await expectText('#importMonths [data-month="2"]', /SQ \+1/);
  });

  await step("rời màn hình khi chưa lưu thì hỏi lại", async () => {
    await importMonth(3, xlsx(await makePayroll(page, [])));
    await go("home");
    await page.click("#dialogCancel");
    assert.ok(await page.isVisible("[data-act=save]"));
    await go("home");
    await page.click("#dialogOk");
    await expectText("#statMonths", /^2\/12$/);
    await shot("04-tong-quan");
  });

  await step("thuế tháng dạng gọn không cuộn ngang, mở chi tiết", async () => {
    await go("monthly");
    await page.click('#monthlyMonths [data-month="1"]');
    await page.click('#monthlyTable tr[data-row="0"]');
    await expectText(".detail", /17\.500\.000|Lương, phụ cấp/);
    assert.doesNotMatch(await page.textContent("#monthlyTable"), /<span/);
    await expectText("#monthlyConfig", /10–30 tr/);
    await noSideScroll();
    await shot("05-thue-thang", true);
    for (const width of [1366, 1120, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      const wrap = await page.$eval("#monthlyTable .table-wrap", (el) => el.scrollWidth - el.clientWidth);
      assert.ok(wrap <= 1, `bảng gọn bị tràn ở ${width}px: ${wrap}`);
      await noSideScroll();
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.click("#monthlyFilters [data-layout=full]");
    await page.locator("#monthlyTable").scrollIntoViewIfNeeded();
    await shot("06-du-18-cot");
    const overflow = await page.$eval("#monthlyTable .table-wrap", (el) => el.scrollWidth - el.clientWidth);
    console.log(`  bảng 18 cột vượt khung ${overflow}px ở 1440px`);
  });

  await step("lọc theo thành phần, đơn vị, họ tên", async () => {
    const rows = () => page.locator("#monthlyTable tr[data-row]").count();
    assert.equal(await rows(), 24);
    await page.click("#monthlyFilters [data-type=SQ]");
    assert.equal(await rows(), 12);
    await page.click("#monthlyFilters .field-btn");
    await page.uncheck("#monthlyFilters .unit-list input >> nth=0");
    await page.click("#monthlyFilters [data-apply]");
    assert.equal(await rows(), 8);
    await page.fill("#monthlyFilters .search input", "bình");
    assert.equal(await rows(), 1);
  });

  await step("xuất Excel tháng và năm rồi đọc lại được", async () => {
    for (const [view, button, sheets] of [
      ["monthly", "#monthlyFilters [data-export]", ["SQ", "CN", "Tổng"]],
      ["annual", "#annualFilters [data-export]", ["SQ", "CN", "Tổng"]],
      ["people", "#peopleFilters [data-export]", ["Năm 2026"]],
    ]) {
      await go(view);
      const [download] = await Promise.all([page.waitForEvent("download"), page.click(button)]);
      const file = path.join(OUTPUT, download.suggestedFilename());
      await download.saveAs(file);
      const names = await page.evaluate(
        async (bytes) => {
          const result = await window.TNCN.excel.readWorkbook(new Blob([new Uint8Array(bytes)]));
          return Object.keys(result);
        },
        [...fs.readFileSync(file)],
      );
      assert.deepEqual(names, sheets);
      await shot(`07-${view}`);
      await noSideScroll();
    }
  });

  await step("cấu hình: đổi mức giảm trừ, sao lưu, xóa hết rồi khôi phục", async () => {
    await go("annual");
    const before = await page.textContent("#annualTable .total");
    await go("settings");
    await shot("08-cau-hinh", true);
    await page.fill("#set-self", "16.000.000");
    await page.click("#settingsSave");
    await expectText("#toasts", /Đã lưu cấu hình/);
    await go("annual");
    assert.notEqual(await page.textContent("#annualTable .total"), before);
    await go("settings");
    const [download] = await Promise.all([page.waitForEvent("download"), page.click("#backup")]);
    const file = path.join(OUTPUT, "sao-luu.json");
    await download.saveAs(file);
    await page.evaluate(
      (name) =>
        new Promise((done) => {
          const request = indexedDB.open(name, 1);
          request.onsuccess = () => (request.result.close(), done());
        }),
      "tncn_qdnd_local_v3",
    );
    await page.click("#clearAll");
    await page.click("#dialogOk");
    await page.waitForFunction(async () => (await indexedDB.databases()).every((d) => d.name === "thue_tncn"));
    await page.click("#welcomeStart");
    await expectText("#statMonths", /^0\/12$/);
    await go("settings");
    await page.setInputFiles("#restore", file);
    await page.click("#dialogOk");
    await page.waitForFunction(() => document.querySelector("#statMonths").textContent === "2/12");
    await page.reload();
    await expectText("#welcomeNote", /2\/12/);
    await page.click("#welcomeStart");
  });

  if (process.env.PAYROLL) {
    await step("đọc file lương thật trên máy", async () => {
      await importMonth(5, process.env.PAYROLL);
      console.log(`  ${await page.textContent("#importHead p")}`);
      console.log(`  ${(await page.locator("#importTable .total").allInnerTexts()).join("\n  ")}`);
      console.log(`  ${await page.textContent("#importNotes")}`);
      await page.click("[data-act=save]");
      await page.click("[data-act=tax]");
      console.log(`  ${(await page.locator("#monthlyTable .total").allInnerTexts()).join("\n  ")}`);
    });
  }

  await step("dữ liệu mẫu: khôi phục 11 tháng, nhập tháng 12, quyết toán đủ năm", async () => {
    await go("settings");
    await page.setInputFiles("#restore", path.join(SAMPLE, "Du_lieu_mau_2026_11_thang.json"));
    await page.click("#dialogOk");
    await expectText("#statMonths", /^11\/12$/);
    await shot("09-mau-11-thang");
    await importMonth(12, path.join(SAMPLE, "Luong_thang_12_2026.xlsx"));
    assert.doesNotMatch(await page.textContent("#importNotes"), /thiếu số liệu/);
    await shot("10-mau-thang-12");
    await page.click("[data-act=save]");
    await expectText('#importMonths [data-month="12"]', /SQ/);
    await go("home");
    await expectText("#statMonths", /^12\/12$/);
    await go("annual");
    assert.ok(await page.isHidden("#annualNotice"));
    await shot("11-mau-quyet-toan");
  });

  assert.deepEqual(problems, [], "có lỗi trong console");
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
