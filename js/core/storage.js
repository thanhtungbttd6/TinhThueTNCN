/* Lưu dữ liệu trên máy bằng IndexedDB; nếu trình duyệt không cho dùng thì chuyển sang localStorage. */
(function (App) {
  "use strict";

  const DB_NAME = "thue_tncn";
  const STORE = "app";
  const LEGACY_DB = "tncn_qdnd_local_v3"; // nơi lưu của các bản trước 2.0
  const LEGACY_KEYS = [`${LEGACY_DB}_state`, "tncn_sidebar"];

  let db = null;

  const toPromise = (request) =>
    new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

  async function open() {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      db = await toPromise(request);
    } catch (_) {
      db = null;
    }
  }

  const store = (mode) => db.transaction(STORE, mode).objectStore(STORE);

  async function get(key) {
    if (db) return toPromise(store("readonly").get(key));
    try {
      return JSON.parse(localStorage.getItem(`${DB_NAME}_${key}`) || "null");
    } catch (_) {
      return null;
    }
  }

  async function put(key, value) {
    if (db) return toPromise(store("readwrite").put(value, key));
    localStorage.setItem(`${DB_NAME}_${key}`, JSON.stringify(value));
  }

  async function clear() {
    if (db) return toPromise(store("readwrite").clear());
    localStorage.removeItem(`${DB_NAME}_state`);
  }

  /* ---------- Dữ liệu của phiên bản cũ ---------- */
  async function hasLegacyData() {
    try {
      if (localStorage.getItem(LEGACY_KEYS[0])) return true;
      const list = indexedDB.databases ? await indexedDB.databases() : [];
      return list.some((item) => item.name === LEGACY_DB);
    } catch (_) {
      return false;
    }
  }

  function removeLegacyData() {
    LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
    return new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase(LEGACY_DB);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("blocked")); // bản cũ đang mở ở tab khác
    });
  }

  App.storage = { open, get, put, clear, hasLegacyData, removeLegacyData };
})((window.TNCN = window.TNCN || {}));
