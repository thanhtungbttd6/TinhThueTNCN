/* Kiểm tra license key không cần mạng. Ứng dụng chỉ có khóa công khai nên không tạo được key. */
const crypto = require("node:crypto");
const { cleanUuid, licenseMessage, parseKey } = require("./license-key");

const SPKI_ED25519 = "302a300506032b6570032100"; // phần đầu của khóa công khai Ed25519 dạng DER

function isValid(key, uuid, publicKeyHex) {
  const signature = parseKey(key);
  if (!signature || !cleanUuid(uuid) || !/^[0-9a-f]{64}$/.test(publicKeyHex)) return false;
  const publicKey = crypto.createPublicKey({
    key: Buffer.from(SPKI_ED25519 + publicKeyHex, "hex"),
    format: "der",
    type: "spki",
  });
  return crypto.verify(null, licenseMessage(uuid), publicKey, signature);
}

module.exports = { isValid };
