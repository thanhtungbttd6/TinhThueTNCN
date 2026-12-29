/* Nạp các file không phụ thuộc giao diện vào một ngữ cảnh riêng, giống thứ tự trong index.html. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "../..");

module.exports = function loadApp() {
  const window = {};
  const context = vm.createContext({ window, console, TextEncoder, TextDecoder, Blob });
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  for (const [, file] of html.matchAll(/src="(js\/(?:core|tax|excel)\/[^"]+)"/g)) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), context, { filename: file });
  }
  return window.TNCN;
};
