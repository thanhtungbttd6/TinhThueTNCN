const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { isValid } = require("../../desktop/license");
const { cleanUuid, formatKey, parseKey } = require("../../desktop/license-key");
const { makeKey, publicKey } = require("../../tools/license/license-tool");

const UUID = "4C4C4544-0051-3510-8052-B4C04F4A3732";
const OTHER = "4C4C4544-0051-3510-8052-B4C04F4A3733";
const SECRET = crypto.createHash("sha256").update("khoa thu").digest("hex");
const PUBLIC = publicKey(SECRET);

test("key chỉ dùng được trên đúng một máy", () => {
  const key = makeKey(SECRET, ` ${UUID.toLowerCase()} `);
  assert.equal(isValid(key, UUID, PUBLIC), true);
  assert.equal(isValid(`${key.replaceAll("-", " ").toLowerCase()}\n`, UUID, PUBLIC), true);
  assert.equal(isValid(key, OTHER, PUBLIC), false);
  assert.equal(isValid(key, "", PUBLIC), false);
});

test("key sai, thiếu hoặc ký bằng khóa khác thì bị từ chối", () => {
  const key = makeKey(SECRET, UUID);
  const changed = (key[0] === "A" ? "B" : "A") + key.slice(1);
  for (const broken of ["", "ABC", key.slice(0, -3), "7".repeat(103), changed]) {
    assert.equal(isValid(broken, UUID, PUBLIC), false);
  }
  assert.equal(isValid(key, UUID, publicKey("ab".repeat(32))), false);
  assert.equal(isValid(key, UUID, ""), false);
});

test("UUID sai mẫu thì không tạo key", () => {
  assert.throws(() => makeKey(SECRET, "khong phai uuid"), /UUID chưa đúng mẫu/);
  assert.equal(cleanUuid(`{${UUID.toLowerCase()}}`), UUID);
});

test("viết và đọc lại key giữ nguyên 64 byte", () => {
  const bytes = crypto.randomBytes(64);
  assert.deepEqual(Buffer.from(parseKey(formatKey(bytes))), bytes);
});

test("khóa công khai trong ứng dụng đúng định dạng", () => {
  assert.match(require("../../desktop/public-key"), /^[0-9a-f]{64}$/);
});
