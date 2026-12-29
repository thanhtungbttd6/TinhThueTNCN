/* Ứng dụng Windows: mở index.html trong cửa sổ riêng, không có thanh trình duyệt.
   Bản đóng gói đòi license key của đúng máy này trước khi mở. */
const { app, BrowserWindow, Menu, dialog, ipcMain, session } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { isValid } = require("./license");
const machine = require("./machine");
const PUBLIC_KEY = require("./public-key");

const ROOT = path.join(__dirname, "..");
const PREVIEW = "--thu-kich-hoat"; // mở màn hình kích hoạt khi chạy từ mã nguồn

let window = null;
let uuids = [];

const licenseFile = () => path.join(app.getPath("userData"), "license.key");
const check = (key) => uuids.some((uuid) => isValid(key, uuid, PUBLIC_KEY));

function savedKeyIsValid() {
  try {
    return check(fs.readFileSync(licenseFile(), "utf8"));
  } catch (_) {
    return false; // chưa có file key
  }
}

const openApp = () => window.loadFile(path.join(ROOT, "index.html"));
const openActivation = () => window.loadFile(path.join(__dirname, "activation.html"));

function activate(key) {
  if (!check(key)) {
    return "Key không đúng với máy này. Hãy kiểm tra đã dán đủ key, và key được tạo từ đúng UUID ở trên.";
  }
  try {
    fs.writeFileSync(licenseFile(), key.trim());
  } catch (error) {
    return `Không lưu được key: ${error.message}`;
  }
  openApp();
  return "";
}

function createWindow() {
  window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 640,
    show: false,
    backgroundColor: "#f3faf7",
    icon: path.join(ROOT, "assets/app.ico"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), devTools: !app.isPackaged, spellcheck: false },
  });
  window.maximize();
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  window.webContents.on("will-prevent-unload", (event) => {
    const choice = dialog.showMessageBoxSync(window, {
      type: "warning",
      title: "Còn thay đổi chưa lưu",
      message: "Còn thay đổi chưa lưu. Đồng chí có chắc muốn thoát?",
      buttons: ["Ở lại", "Thoát, không lưu"],
      defaultId: 0,
      cancelId: 0,
    });
    if (choice === 1) event.preventDefault(); // bỏ qua yêu cầu giữ lại của trang, cho phép đóng
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
}

async function start() {
  await app.whenReady();
  Menu.setApplicationMenu(null);
  // Phần mềm chạy hoàn toàn trên máy: chặn mọi kết nối mạng và mọi quyền của trang.
  const { webRequest } = session.defaultSession;
  webRequest.onBeforeRequest({ urls: ["http://*/*", "https://*/*", "ws://*/*", "wss://*/*"] }, (_, done) =>
    done({ cancel: true }),
  );
  session.defaultSession.setSpellCheckerEnabled(false); // nếu bật, Chromium tự tải từ điển về
  session.defaultSession.setPermissionRequestHandler((_, permission, done) => done(false));

  createWindow();
  const locked = app.isPackaged || process.argv.includes(PREVIEW);
  if (locked) uuids = await machine.machineUuids();
  ipcMain.handle("license:uuid", () => uuids[0] || "");
  ipcMain.handle("license:activate", (_, key) => activate(String(key)));
  await (!locked || savedKeyIsValid() ? openApp() : openActivation());
}

if (app.requestSingleInstanceLock()) {
  app.on("second-instance", () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on("window-all-closed", () => app.quit());
  start();
} else {
  app.quit();
}
