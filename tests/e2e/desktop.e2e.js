/* Chạy thử màn hình kích hoạt và trang cấp key. Cần npm install để có Electron.
   UUID của máy và khóa ký đều là giả, thay vào trước khi nạp desktop/main.js. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { _electron, chromium } = require("playwright");
const { init } = require("../../tools/license/license-tool");

const ROOT = path.join(__dirname, "../..");
const OUTPUT = path.join(__dirname, "output");
const PUBLIC_KEY_FILE = path.join(ROOT, "desktop/public-key.js");
const UUID = "4C4C4544-0051-3510-8052-B4C04F4A3732";
const OTHER = "4C4C4544-0051-3510-8052-B4C04F4A3733";

const folder = fs.mkdtempSync(path.join(os.tmpdir(), "thue-license-"));

/* Tạo khóa thử mà không đổi khóa công khai thật trong mã nguồn. */
function makeTestKeys() {
  const original = fs.readFileSync(PUBLIC_KEY_FILE);
  try {
    init(folder);
    fs.copyFileSync(PUBLIC_KEY_FILE, path.join(folder, "public-key.js"));
  } finally {
    fs.writeFileSync(PUBLIC_KEY_FILE, original);
  }
}

async function launch(uuid) {
  const entry = path.join(folder, `main-${uuid}.js`);
  const inDesktop = (file) => JSON.stringify(path.join(ROOT, "desktop", file));
  fs.writeFileSync(
    entry,
    `require("electron").app.setPath("userData", ${JSON.stringify(path.join(folder, "data"))});
     require(${inDesktop("machine.js")}).machineUuids = async () => [${JSON.stringify(uuid)}];
     require(${inDesktop("public-key.js")});
     require.cache[require.resolve(${inDesktop("public-key.js")})].exports = require("./public-key.js");
     require(${inDesktop("main.js")});`,
  );
  const app = await _electron.launch({
    executablePath: require("electron"),
    args: [entry, "--thu-kich-hoat", "--no-sandbox"],
  });
  const page = await app.firstWindow();
  page.setDefaultTimeout(8000);
  return { app, page };
}

async function issueKeys() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  await page.goto(pathToFileURL(path.join(folder, "Cap_license.html")).href);
  const issue = async (uuid) => {
    await page.fill("#uuid", uuid);
    await page.click("#create");
    await page.waitForFunction(() => document.querySelector("#key").value);
    return page.inputValue("#key");
  };
  const keys = { [OTHER]: await issue(OTHER), [UUID]: await issue(UUID.toLowerCase()) };
  assert.equal(await page.locator("#log tr").count(), 2);
  await page.screenshot({ path: path.join(OUTPUT, "20-cap-license.png") });
  await browser.close();
  return keys;
}

async function main() {
  fs.mkdirSync(OUTPUT, { recursive: true });
  makeTestKeys();
  const keys = await issueKeys();
  console.log("✓ trang cấp key tạo được key và ghi sổ");

  let { app, page } = await launch(UUID);
  await page.waitForFunction((uuid) => document.querySelector("#uuid")?.value === uuid, UUID);
  await page.fill("#key", keys[OTHER]);
  await page.click("#activate");
  await page.waitForFunction(() => /không đúng/.test(document.querySelector("#error").textContent));
  await page.screenshot({ path: path.join(OUTPUT, "21-kich-hoat.png") });
  const file = path.join(folder, "license.key");
  fs.writeFileSync(file, keys[UUID]);
  await page.setInputFiles("#file", file);
  await page.click("#welcomeStart");
  await page.waitForSelector("#statMonths");
  await page.screenshot({ path: path.join(OUTPUT, "22-ung-dung.png") });
  await app.close();
  console.log("✓ key của máy khác bị từ chối, key đúng thì mở phần mềm");

  ({ app, page } = await launch(UUID));
  await page.waitForSelector("#welcomeStart");
  await app.close();
  console.log("✓ lần mở sau không hỏi lại key, chưa sửa gì thì đóng được ngay");

  ({ app, page } = await launch(UUID));
  await page.click("#welcomeStart");
  await page.click("nav [data-go=settings]");
  page.on("dialog", () => {}); // để phần mềm tự hỏi, Playwright không trả lời thay
  await page.fill("#set-self", "20.000.000");
  // Lần đầu chọn Ở lại, lần sau chọn Thoát.
  await app.evaluate(({ dialog }) => {
    global.asked = 0;
    dialog.showMessageBoxSync = () => global.asked++;
  });
  const closeWindow = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await closeWindow();
  for (let i = 0; i < 50 && !(await app.evaluate(() => global.asked)); i++) await page.waitForTimeout(100);
  assert.equal(await app.evaluate(() => global.asked), 1);
  assert.equal(await page.inputValue("#set-self"), "20.000.000");
  const closed = app.waitForEvent("close", { timeout: 8000 });
  await closeWindow().catch(() => {}); // phần mềm thoát ngay nên lệnh có thể không kịp trả lời
  await closed;
  console.log("✓ đóng khi cấu hình chưa lưu thì hỏi lại");

  ({ app, page } = await launch(OTHER));
  await page.waitForSelector("#activate");
  await app.close();
  console.log("✓ chép cả thư mục dữ liệu sang máy khác thì phải nhập key lại");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => fs.rmSync(folder, { recursive: true, force: true }));
