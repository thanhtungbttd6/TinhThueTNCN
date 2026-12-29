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

/* Tạo bảng lương giả ngay trong trang bằng bộ ghi Excel của ứng dụng.
   options: extra (tên thêm vào SQ), broken (một ô BHXH lỗi), title (dòng tiêu đề), sheet (tên trang tính SQ). */
const makePayroll = (page, options = {}) =>
  page
    .evaluate(async ({ extra = [], broken = false, title = "BẢNG LƯƠNG THỬ", sheet: sqName = "SQ-New" }) => {
      const names = ["An", "Bình", "Cường", "Dũng", "Giang", "Hải", "Khánh", "Long", "Minh", "Nam", "Phúc", "Quân"];
      const sheet = (name, second, base, people) => ({
        name,
        widths: Array(12).fill(14),
        freeze: "C5",
        merges: ["A1:L1"],
        rows: [
          [title],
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
              broken && i === 5 ? "#REF!" : "",
              i % 3,
            ];
          }),
          ["Cộng"],
        ].map((cells) => ({ cells, style: "text" })),
      });
      const blob = window.TNCN.excel.buildWorkbook([
        sheet(
          sqName,
          "P.cấp chức vụ",
          14e6,
          [...names, ...extra].map((n) => `Nguyễn Thử ${n}`),
        ),
        sheet(
          "CN-New",
          "P.cấp TNVK %",
          12e6,
          names.map((n) => `Trần Văn Thử ${n}`),
        ),
      ]);
      return [...new Uint8Array(await blob.arrayBuffer())];
    }, options)
    .then((bytes) => Buffer.from(bytes));

async function main() {
  fs.mkdirSync(OUTPUT, { recursive: true });
  const browser = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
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
  const xlsx = (buffer, name = "bang-luong-thu.xlsx") => ({ name, mimeType: "application/octet-stream", buffer });
  /* Chọn file cho tháng rồi chờ thông báo chặn. */
  const expectBlocked = async (month, file, pattern) => {
    await go("import");
    await page.click(`#importMonths [data-month="${month}"]`);
    await page.setInputFiles("#importFile", file);
    await expectText("#dialog", pattern);
    await page.click("#dialogOk");
    assert.equal(await page.locator("[data-act=save]").count(), 0);
  };
  /* Đánh dấu mọi ô xác nhận trong bảng đối chiếu rồi đồng ý lưu. */
  const approve = async () => {
    await page.waitForSelector("#dialogBody [data-agree]");
    for (const box of await page.locator("#dialogBody [data-agree]").all()) await box.check();
    await page.click("#dialogOk");
    await page.waitForSelector("#dialog", { state: "hidden" });
  };
  const fillReport = async () => {
    await page.waitForSelector("#report-parent");
    for (const [id, value] of Object.entries({
      parent: "Đơn vị cấp trên thử",
      unit: "Đơn vị thử",
      place: "Địa danh thử",
      date: "2026-03-05",
      title0: "Người lập biểu",
      title1: "Phụ trách tài chính",
      title2: "Chỉ huy đơn vị",
      rank0: "Thượng úy",
      name0: "Người Thử Một",
      rank1: "Thiếu tá",
      name1: "Người Thử Hai",
      rank2: "Thượng tá",
      name2: "Người Thử Ba",
    }))
      await page.fill(`#report-${id}`, value);
  };
  const exportFile = async (button) => {
    await page.click(button);
    await fillReport();
    const [download] = await Promise.all([page.waitForEvent("download"), page.click("#dialogOk")]);
    const file = path.join(OUTPUT, download.suggestedFilename());
    await download.saveAs(file);
    return page.evaluate(
      async (bytes) => window.TNCN.excel.readWorkbook(new Blob([new Uint8Array(bytes)])),
      [...fs.readFileSync(file)],
    );
  };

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

  await step("chặn file sai: tên trang tính, trùng tên, ô lỗi, sai tháng", async () => {
    await expectBlocked(1, xlsx(await makePayroll(page, { sheet: "SQ-new" })), /đổi tên “SQ-new” thành “SQ-New”/);
    await expectBlocked(1, xlsx(await makePayroll(page, { extra: ["Bình"] })), /Nguyễn Thử Bình” có ở 2 dòng/);
    await expectBlocked(1, xlsx(await makePayroll(page, { broken: true })), /ô bị lỗi hoặc không phải là số/);
    await expectBlocked(1, xlsx(await makePayroll(page), "Luong T2-2026.xlsx"), /tháng 2, không phải tháng 1/);
    await page.setInputFiles("#importFile", xlsx(await makePayroll(page, { title: "BẢNG LƯƠNG THÁNG 05 NĂM 2025" })));
    await expectText("#dialog", /năm 2025/);
    await shot("02-chan-file-sai");
    await page.click("#dialogOk");
  });

  await step("nhập bảng lương: đối chiếu người mới về, chuyển đi rồi mới lưu", async () => {
    await importMonth(1, xlsx(await makePayroll(page, { extra: ["Tùng"] })));
    await expectText("#importNotes", /Thâm niên/);
    assert.equal(await page.locator("#importTable button").count(), 0); // không sửa số liệu trong phần mềm
    await shot("02-kiem-tra");
    await page.click("[data-act=save]");
    await expectText("#dialogBody", /không ghi tháng/);
    await page.click("#dialogOk");
    await expectText("#dialogError", /đánh dấu vào ô xác nhận/);
    await approve();
    await importMonth(2, xlsx(await makePayroll(page, { extra: ["Sơn"] }), "Luong T2-2026.xlsx"));
    await page.click("[data-act=save]");
    await expectText("#dialogBody .arrived", /Nguyễn Thử Sơn/);
    await expectText("#dialogBody .left", /Nguyễn Thử Tùng/);
    await shot("03-doi-chieu");
    await approve();
    await expectText('#importMonths [data-month="2"]', /SQ \+1/);
  });

  await step("rời màn hình khi chưa lưu thì hỏi lại", async () => {
    await importMonth(3, xlsx(await makePayroll(page)));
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
    const { bar, wrap, scrolled } = await page.evaluate(async () => {
      const barEl = document.querySelector("#monthlyTable .top-scroll");
      const wrapEl = document.querySelector("#monthlyTable .table-wrap");
      barEl.scrollLeft = 9999;
      await new Promise((done) => setTimeout(done, 100));
      return {
        bar: barEl.getBoundingClientRect().bottom,
        wrap: wrapEl.getBoundingClientRect().top,
        scrolled: wrapEl.scrollLeft,
      };
    });
    assert.ok(bar <= wrap + 1, "thanh kéo phải nằm trên bảng");
    assert.equal(scrolled, overflow, "kéo thanh phía trên phải cuộn hết bảng");
    await shot("06-keo-ngang");
  });

  await step("lọc theo thành phần, đơn vị, họ tên", async () => {
    const rows = () => page.locator("#monthlyTable tr[data-row]").count();
    assert.equal(await rows(), 25);
    await page.click("#monthlyFilters [data-type=SQ]");
    assert.equal(await rows(), 13);
    await page.click("#monthlyFilters .field-btn");
    await page.uncheck("#monthlyFilters .unit-list input >> nth=0");
    await page.click("#monthlyFilters [data-apply]");
    assert.equal(await rows(), 8);
    await page.fill("#monthlyFilters .search input", "bình");
    assert.equal(await rows(), 1);
  });

  await step("xuất Excel: hỏi thông tin báo cáo, đúng thể thức và theo bộ lọc", async () => {
    await page.click("#monthlyFilters [data-export]"); // đang lọc còn 1 người
    await expectText("#dialogBody", /Sẽ xuất 1 Đồng chí, chỉ gồm danh sách đang lọc/);
    await page.click("#dialogOk");
    await expectText("#dialogError", /Đơn vị cấp trên/);
    await fillReport();
    await shot("07-thong-tin-bao-cao");
    await page.click("#dialogCancel");
    const one = await exportFile("#monthlyFilters [data-export]");
    assert.deepEqual(Object.keys(one), ["SQ"]);
    const text = one.SQ.flat().filter(Boolean).join("|");
    for (const part of [
      "ĐƠN VỊ CẤP TRÊN THỬ",
      "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM",
      "Địa danh thử, ngày 05 tháng 3 năm 2026",
      "BẢNG TÍNH THUẾ THU NHẬP CÁ NHÂN",
      "Tháng 01 năm 2026",
      "NGƯỜI LẬP BIỂU",
      "Thượng tá Người Thử Ba",
      "Danh sách lọc theo",
    ])
      assert.ok(text.includes(part), part);
    for (const [view, sheets] of [
      ["annual", ["SQ", "CN", "Tổng"]],
      ["people", ["Danh sách"]],
    ]) {
      await go(view);
      assert.deepEqual(Object.keys(await exportFile(`#${view}Filters [data-export]`)), sheets);
      await shot(`07-${view}`);
      await noSideScroll();
    }
  });

  await step("rời Cấu hình khi chưa lưu thì hỏi lại", async () => {
    await go("settings");
    await page.fill("#set-self", "20.000.000");
    await go("home");
    await expectText("#dialogTitle", /Cấu hình chưa được lưu/);
    await page.click("#dialogCancel");
    assert.ok(await page.isVisible("#view-settings"));
    await go("home");
    await page.click("#dialogOk");
    await go("settings");
    assert.equal(await page.inputValue("#set-self"), "15.500.000");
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
      await approve();
      await page.click("[data-act=tax]");
      console.log(`  ${(await page.locator("#monthlyTable .total").allInnerTexts()).join("\n  ")}`);
    });
  }

  /* Dòng nào cũng phải có Hoàn thuế = Đã nộp − thuế cả năm, hoặc để trống khi là số âm. */
  const checkRefund = async () => {
    const heads = await page.$$eval("#annualTable thead th", (cells) => cells.map((c) => c.textContent));
    assert.ok(heads.includes("Đã nộp") && heads.includes("Hoàn thuế") && !heads.includes("Còn phải nộp"));
    const rows = await page.$$eval("#annualTable tr[data-row]", (list) =>
      list.map((tr) => [...tr.children].slice(-3).map((c) => c.textContent.replace(/\./g, ""))),
    );
    assert.ok(rows.length > 60);
    for (const [actual, paid, refund] of rows) {
      const expected = Number(paid) - (Number(actual) || 0);
      assert.equal(refund, expected < 0 ? "" : String(expected));
    }
    assert.ok(rows.some(([, , refund]) => Number(refund) > 0));
  };

  await step("nhập cả thư mục: nhận tháng, giữ tháng đã có, đối chiếu một lần", async () => {
    await go("home");
    await go("import");
    const selects = page.locator("#dialogBody select");
    await page.setInputFiles("#importFolder", SAMPLE);
    await page.waitForSelector(".folder-files");
    assert.equal(await selects.count(), 12); // bỏ qua file .json
    const chosen = () => selects.evaluateAll((list) => list.map((el) => Number(el.value)).sort((a, b) => a - b));
    assert.deepEqual(await chosen(), [0, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    await shot("13-nhap-thu-muc");
    await page.check("#folderReplace");
    assert.deepEqual(await chosen(), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    await expectText("#dialogBody", /sẽ được thay/);
    await page.click("#dialogOk");
    await expectText("#dialogTitle", /Đối chiếu trước khi lưu 12 tháng/);
    await expectText("#dialogBody", /Cùng họ tên nhưng tháng thì ở SQ/);
    await shot("13-doi-chieu-thu-muc");
    await approve();
    await expectText("#toasts", /Đã lưu 12 tháng/);
    await shot("13-da-nhap-thu-muc");
    await go("home");
    await expectText("#statMonths", /^12\/12$/);
  });

  await step("nhập cả thư mục: file hỏng, file tạm, khác năm, không rõ tháng", async () => {
    const folder = path.join(OUTPUT, "thu-muc-luong");
    fs.rmSync(folder, { recursive: true, force: true });
    fs.mkdirSync(path.join(folder, "phu"), { recursive: true });
    const payroll = await makePayroll(page);
    fs.writeFileSync(path.join(folder, "~$Luong T1.xlsx"), "tam");
    fs.writeFileSync(path.join(folder, "Luong T2.xlsx"), "hong");
    fs.writeFileSync(path.join(folder, "Luong T4-2025.xlsx"), payroll);
    fs.writeFileSync(path.join(folder, "phu", "Bang luong <b>moi<b>.xlsx"), payroll);
    fs.writeFileSync(path.join(folder, "Bang luong khac.xlsx"), payroll);
    await go("import");
    await page.setInputFiles("#importFolder", folder);
    await page.waitForSelector(".folder-files");
    assert.equal(await page.locator(".folder-files li").count(), 4);
    assert.equal(await page.locator(".folder-files .bad").count(), 2);
    await expectText(".folder-files", /Tên file ghi năm 2025/);
    await expectText(".folder-files", /File không ghi tháng/);
    await expectText(".folder-files", /<b>moi<b>.xlsxTrong thư mục phu/);
    await shot("14-thu-muc-co-loi");
    await page.click("#dialogOk");
    await expectText("#dialogError", /Chưa chọn tháng cho file nào/);
    for (const select of await page.locator("#dialogBody select").all()) await select.selectOption("3");
    await page.click("#dialogOk");
    await expectText("#dialogError", /Tháng 03 đang được chọn cho nhiều file/);
    await page.click("#dialogCancel");
    await go("home");
    await expectText("#statMonths", /^12\/12$/);
  });

  await step("dữ liệu mẫu: khôi phục 11 tháng, nhập tháng 12, quyết toán đủ năm", async () => {
    await go("settings");
    await page.setInputFiles("#restore", path.join(SAMPLE, "Du_lieu_mau_2026_11_thang.json"));
    await page.click("#dialogOk");
    await expectText("#statMonths", /^11\/12$/);
    await expectText("#statRefund", /^–$/);
    await shot("09-mau-11-thang");
    await importMonth(12, path.join(SAMPLE, "Luong_thang_12_2026.xlsx"));
    assert.equal(await page.locator("#importNotes .notice").count(), 0);
    await shot("10-mau-thang-12");
    await page.click("[data-act=save]");
    await approve();
    await expectText('#importMonths [data-month="12"]', /SQ/);
    await go("home");
    await expectText("#statMonths", /^12\/12$/);
    await expectText("#statRefund", /^5\.722\.280 đ$/);
    await expectText("#homeStart", /Xem quyết toán năm/);
    await shot("10-tong-quan");
    await go("annual");
    assert.ok(await page.isHidden("#annualNotice"));
    await checkRefund();
    await shot("11-mau-quyet-toan");
    await page.click('#annualTable tr[data-row="0"]');
    await expectText("#annualTable .detail", /Phải nộp cả năm.*Đã nộp \(cộng các tháng\).*Hoàn thuế/s);
    await page.click('#annualTable tr[data-row="0"]');
    await page.click("#annualFilters [data-layout=full]");
    await checkRefund();
    await shot("11-mau-du-18-cot");
    await page.click("#annualFilters [data-layout=compact]");
    const cells = (await exportFile("#annualFilters [data-export]"))["Tổng"].flat();
    assert.ok(cells.includes("Hoàn thuế") && cells.includes("18=17-16"));
    assert.ok(!cells.includes("Tiền thuế còn phải nộp"));
    await page.setViewportSize({ width: 800, height: 800 });
    for (const [view, table] of [
      ["annual", "#annualTable"],
      ["people", "#peopleTable"],
      ["import", "#importTable"],
    ]) {
      await go(view);
      if (view === "import") await page.click('#importMonths [data-month="12"]');
      await page.waitForSelector(`${table} table`);
      await page.waitForTimeout(100);
      const over = await page.$eval(`${table} .table-wrap`, (el) => el.scrollWidth - el.clientWidth);
      assert.equal(await page.isVisible(`${table} .top-scroll`), over > 1);
      await noSideScroll();
      await shot(`12-hep-${view}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  assert.deepEqual(problems, [], "có lỗi trong console");
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
