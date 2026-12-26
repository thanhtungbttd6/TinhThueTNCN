/* Màn hình nhập license key ở lần mở đầu tiên. */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  async function activate() {
    $("error").textContent = await window.license.activate($("key").value);
  }

  $("key").addEventListener("input", () => {
    $("error").textContent = "";
    $("activate").disabled = !$("key").value.trim();
  });
  $("activate").addEventListener("click", activate);
  $("file").addEventListener("change", async (e) => {
    const [file] = e.target.files;
    if (!file) return;
    $("key").value = (await file.text()).trim();
    e.target.value = "";
    $("activate").disabled = false;
    activate();
  });
  $("copy").addEventListener("click", () => {
    $("uuid").select();
    document.execCommand("copy");
    $("copy").textContent = "Đã sao chép";
  });

  window.license.uuid().then((uuid) => {
    $("uuid").value = uuid || "Không đọc được UUID của máy";
    $("copy").disabled = !uuid;
  });
})();
