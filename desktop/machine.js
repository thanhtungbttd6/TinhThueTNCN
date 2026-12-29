/* UUID của máy, dùng để gắn license key. */
const { execFile } = require("node:child_process");
const path = require("node:path");
const { cleanUuid } = require("./license-key");

const TIMEOUT = 20000;
// Vài bo mạch chủ để UUID mặc định giống nhau trên mọi máy, không dùng được để phân biệt.
const SHARED = new Set([
  "00000000-0000-0000-0000-000000000000",
  "FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF",
  "03000200-0400-0500-0006-000700080009",
  "12345678-1234-5678-90AB-CDDEEFAABBCC",
]);

const system32 = (...parts) => path.join(process.env.SystemRoot || "C:\\Windows", "System32", ...parts);

/* Chạy lệnh có sẵn của Windows; không chạy được thì trả về chuỗi rỗng. */
const run = (file, args) =>
  new Promise((resolve) => {
    execFile(file, args, { windowsHide: true, timeout: TIMEOUT }, (error, stdout) => resolve(error ? "" : stdout));
  });

/* UUID của bo mạch chủ. */
async function boardUuid() {
  const command = "(Get-CimInstance Win32_ComputerSystemProduct).UUID";
  const powershell = system32("WindowsPowerShell", "v1.0", "powershell.exe");
  const uuid = cleanUuid(await run(powershell, ["-NoProfile", "-NonInteractive", "-Command", command]));
  return SHARED.has(uuid) ? "" : uuid;
}

/* Mã cài đặt Windows, dùng khi bo mạch chủ không có UUID riêng. */
async function windowsGuid() {
  const args = ["query", "HKLM\\SOFTWARE\\Microsoft\\Cryptography", "/v", "MachineGuid", "/reg:64"];
  const [guid = ""] = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/i.exec(await run(system32("reg.exe"), args)) || [];
  return cleanUuid(guid);
}

/* Các UUID của máy này; phần tử đầu là UUID để gửi cho người cấp key.
   Key khớp một trong hai là được, để máy đã kích hoạt không bị khóa khi có lần không đọc được UUID bo mạch chủ. */
async function machineUuids() {
  if (process.platform !== "win32") return [];
  return (await Promise.all([boardUuid(), windowsGuid()])).filter(Boolean);
}

module.exports = { machineUuids };
