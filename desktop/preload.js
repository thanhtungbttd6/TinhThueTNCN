/* Chỉ màn hình kích hoạt dùng tới phần này. */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("license", {
  uuid: () => ipcRenderer.invoke("license:uuid"),
  activate: (key) => ipcRenderer.invoke("license:activate", key),
});
