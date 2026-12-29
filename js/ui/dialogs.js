/* Hộp thoại, thông báo nhanh và âm thanh đi kèm. */
(function (App) {
  "use strict";

  const { $, $$, esc, icon } = App;

  /* ---------- Âm thanh ---------- */
  const TUNES = {
    success: [
      [660, 0],
      [880, 0.105],
      [1046, 0.21],
    ],
    info: [
      [587, 0],
      [740, 0.12],
    ],
    warn: [
      [740, 0],
      [587, 0.15],
    ],
    error: [
      [440, 0],
      [330, 0.17],
    ],
    danger: [
      [392, 0],
      [294, 0.18],
    ],
  };
  let audio = null;
  let soundOn = true;

  /* Trình duyệt chỉ cho phát âm thanh sau thao tác đầu tiên của người dùng. */
  function unlockAudio() {
    if (!audio && window.AudioContext) audio = new AudioContext();
  }
  function playSound(kind) {
    if (!soundOn || !audio || audio.state !== "running") return;
    const start = audio.currentTime + 0.015;
    for (const [frequency, delay] of TUNES[kind] || TUNES.info) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const at = start + delay;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.06, at + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.19);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.2);
    }
  }
  function toggleSound() {
    soundOn = !soundOn;
    playSound("success");
    return soundOn;
  }

  /* ---------- Hộp thoại ---------- */
  const ICON_OF = { success: "success", info: "info", warn: "warn", error: "error", danger: "trash", edit: "edit", review: "users" };
  let current = null;

  /* Trả về true nếu bấm nút chính. body là HTML đã an toàn; validate trả về chuỗi lỗi hoặc null. */
  function ask({ type = "info", title, text = "", ok = "Đã hiểu", cancel = null, body = "", validate, onOpen }) {
    if (current) close(false);
    return new Promise((resolve) => {
      current = { resolve, validate, opener: document.activeElement };
      $("#toasts").replaceChildren(); // thông báo cũ không được che nút của hộp thoại
      $("#dialogBox").className = `dialog t-${type}`;
      $("#dialogIcon").innerHTML = icon(ICON_OF[type]);
      $("#dialogTitle").textContent = title;
      $("#dialogText").textContent = text;
      $("#dialogText").hidden = !text;
      $("#dialogBody").innerHTML = body;
      $("#dialogBody").hidden = !body;
      $("#dialogError").hidden = true;
      const okButton = $("#dialogOk");
      okButton.textContent = ok;
      okButton.className = `btn ${type === "danger" ? "danger" : "primary"}`;
      const cancelButton = $("#dialogCancel");
      cancelButton.textContent = cancel || "";
      cancelButton.hidden = !cancel;
      if (onOpen) onOpen();
      $("#dialog").hidden = false;
      const first = type === "edit" && $("#dialogBody input");
      (first || (type === "danger" ? cancelButton : okButton)).focus();
      playSound(type);
    });
  }

  function close(result) {
    if (!current) return;
    const { resolve, opener } = current;
    current = null;
    $("#dialog").hidden = true;
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    resolve(result);
  }

  function submit() {
    const problem = current && current.validate && current.validate();
    if (!problem) return close(true);
    $("#dialogError").textContent = problem;
    $("#dialogError").hidden = false;
  }

  function keepFocusInside(event) {
    const items = $$("#dialogBox input, #dialogBox select, #dialogBox button").filter((el) => !el.hidden);
    const edge = event.shiftKey ? items[0] : items[items.length - 1];
    if (document.activeElement !== edge) return;
    event.preventDefault();
    (event.shiftKey ? items[items.length - 1] : items[0]).focus();
  }

  function initDialogs() {
    document.addEventListener("pointerdown", unlockAudio, { once: true, capture: true });
    $("#dialogOk").addEventListener("click", submit);
    $("#dialogCancel").addEventListener("click", () => close(false));
    $("#dialog").addEventListener("mousedown", (e) => e.target.id === "dialog" && close(false));
    $("#dialog").addEventListener("keydown", (e) => {
      if (e.key === "Escape") close(false);
      else if (e.key === "Tab") keepFocusInside(e);
      else if (e.key === "Enter" && e.target.tagName === "INPUT") {
        e.preventDefault();
        submit();
      }
    });
  }

  const notify = (type, title, text) => ask({ type, title, text });
  const notifySaveFailed = () =>
    notify(
      "error",
      "Chưa lưu được",
      "Trình duyệt không cho lưu thêm dữ liệu, có thể do bộ nhớ đầy. Dữ liệu trước đó vẫn giữ nguyên.",
    );

  function toast(text, type = "success") {
    const element = document.createElement("div");
    element.className = `toast t-${type}`;
    element.innerHTML = `${icon(ICON_OF[type])}<span>${esc(text)}</span>`;
    $("#toasts").replaceChildren(element); // chỉ giữ thông báo mới nhất để không che danh sách
    playSound(type);
    setTimeout(() => element.remove(), 3600);
  }

  Object.assign(App, { ask, notify, notifySaveFailed, toast, toggleSound, initDialogs });
})((window.TNCN = window.TNCN || {}));
