/* Quy ước của license key, dùng chung cho ứng dụng và trang cấp key.
   Key là chữ ký Ed25519 trên UUID của máy, viết bằng base32 và chia nhóm 6 ký tự. */
const LICENSE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const LICENSE_KEY_LENGTH = 103; // số ký tự của 64 byte chữ ký, không kể dấu gạch

/* UUID viết hoa đúng mẫu, hoặc chuỗi rỗng nếu không phải UUID. */
function cleanUuid(text) {
  const uuid = String(text).trim().replace(/^\{|\}$/g, "").toUpperCase();
  return /^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$/.test(uuid) ? uuid : "";
}

const licenseMessage = (uuid) => new TextEncoder().encode(`ThueTNCN license 1\n${cleanUuid(uuid)}`);

function formatKey(signature) {
  const bits = [...signature].map((byte) => byte.toString(2).padStart(8, "0")).join("");
  const text = bits.match(/.{1,5}/g).map((group) => LICENSE_ALPHABET[parseInt(group.padEnd(5, "0"), 2)]);
  return text.join("").match(/.{1,6}/g).join("-");
}

/* Đọc key người dùng dán vào, bỏ qua dấu gạch, dấu cách và xuống dòng. Trả về 64 byte hoặc null. */
function parseKey(text) {
  const key = String(text).toUpperCase().replace(/[^A-Z2-7]/g, "");
  if (key.length !== LICENSE_KEY_LENGTH) return null;
  const bits = [...key].map((char) => LICENSE_ALPHABET.indexOf(char).toString(2).padStart(5, "0")).join("");
  return Uint8Array.from(bits.slice(0, 512).match(/.{8}/g), (byte) => parseInt(byte, 2));
}

if (typeof module !== "undefined") module.exports = { cleanUuid, licenseMessage, formatKey, parseKey };
