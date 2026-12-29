/* Công cụ của người cấp license. Khóa bí mật nằm ngoài repo, không bao giờ đưa lên GitHub hay gửi cho khách.

   node tools/license/license-tool.js init                  tạo khóa (nếu chưa có) và trang cấp key
   node tools/license/license-tool.js issue <UUID> [file]   tạo key, có thể ghi ra file license.key

   Thêm --folder <thư mục> để đổi nơi cất khóa. Mất khóa bí mật thì không cấp thêm được key cho các bản đã gửi. */
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { cleanUuid, formatKey, licenseMessage } = require("../../desktop/license-key");

const PKCS8_ED25519 = "302e020100300506032b657004220420"; // phần đầu của khóa bí mật Ed25519 dạng DER
const PUBLIC_KEY_FILE = path.join(__dirname, "../../desktop/public-key.js");
const SECRET_FILE = "khoa-bi-mat.txt";
const PAGE_FILE = "Cap_license.html";

const defaultFolder = () => path.join(process.env.LOCALAPPDATA || os.homedir(), "ThueTNCN-CapLicense");

const privateKey = (secret) =>
  crypto.createPrivateKey({ key: Buffer.from(PKCS8_ED25519 + secret, "hex"), format: "der", type: "pkcs8" });

const publicKey = (secret) =>
  crypto.createPublicKey(privateKey(secret)).export({ format: "der", type: "spki" }).subarray(-32).toString("hex");

function readSecret(folder) {
  const secret = fs.readFileSync(path.join(folder, SECRET_FILE), "ascii").trim();
  if (!/^[0-9a-f]{64}$/.test(secret)) throw new Error(`File khóa bí mật bị hỏng: ${path.join(folder, SECRET_FILE)}`);
  return secret;
}

function makeKey(secret, uuid) {
  if (!cleanUuid(uuid)) throw new Error("UUID chưa đúng mẫu, ví dụ 4C4C4544-0051-3510-8052-B4C04F4A3732.");
  return formatKey(crypto.sign(null, licenseMessage(uuid), privateKey(secret)));
}

/* Không bao giờ ghi đè khóa bí mật đã có. */
function init(folder) {
  fs.mkdirSync(folder, { recursive: true });
  const secretFile = path.join(folder, SECRET_FILE);
  if (!fs.existsSync(secretFile)) {
    fs.writeFileSync(secretFile, crypto.randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 });
  }
  const secret = readSecret(folder);
  fs.writeFileSync(
    PUBLIC_KEY_FILE,
    `/* Khóa công khai để kiểm tra license key, do tools/license/license-tool.js ghi. */\nmodule.exports = "${publicKey(secret)}";\n`,
  );
  const shared = fs.readFileSync(path.join(__dirname, "../../desktop/license-key.js"), "utf8");
  const page = fs
    .readFileSync(path.join(__dirname, "page.html"), "utf8")
    .replace("/*LICENSE_KEY_JS*/", () => shared)
    .replace("SECRET_PKCS8_HEX", PKCS8_ED25519 + secret);
  fs.writeFileSync(path.join(folder, PAGE_FILE), page, { mode: 0o600 });
}

function main(args) {
  const at = args.indexOf("--folder");
  const folder = at < 0 ? defaultFolder() : args.splice(at, 2)[1];
  const [command, uuid, output] = args;
  if (command === "init") {
    init(folder);
    console.log(`Khóa bí mật và trang cấp key nằm ở: ${folder}`);
  } else if (command === "issue") {
    const key = makeKey(readSecret(folder), uuid || "");
    if (output) fs.writeFileSync(output, key);
    console.log(key);
  } else {
    console.log("Cách dùng: license-tool.js init | issue <UUID> [file] [--folder <thư mục>]");
    process.exitCode = 1;
  }
}

module.exports = { init, makeKey, publicKey };
if (require.main === module) main(process.argv.slice(2));
