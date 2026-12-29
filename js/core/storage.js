/* Lưu dữ liệu trên máy bằng IndexedDB; nếu trình duyệt không cho dùng thì chuyển sang localStorage. */
(function (App) {
  "use strict";

  const DB_NAME = "thue_tncn";
  const STORE = "app";
  const FORMER_DB = "tncn_qdnd_local_v3"; // tên kho của các bản thử trước, chỉ dùng khi xóa toàn bộ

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

  /* Xóa mọi dữ liệu phần mềm từng lưu trên trình duyệt này. */
  async function clear() {
    [`${FORMER_DB}_state`, "tncn_sidebar"].forEach((key) => localStorage.removeItem(key));
    if (db) indexedDB.deleteDatabase(FORMER_DB);
    if (db) return toPromise(store("readwrite").clear());
    localStorage.removeItem(`${DB_NAME}_state`);
  }

  App.storage = { open, get, put, clear };
})((window.TNCN = window.TNCN || {}));
