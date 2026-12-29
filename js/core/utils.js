/* Tiện ích dùng chung: DOM, chuỗi, đọc và hiển thị số. */
(function (App) {
  "use strict";

  App.$ = (selector) => document.querySelector(selector);
  App.$$ = (selector) => [...document.querySelectorAll(selector)];

  /* Lỗi có thông báo viết cho người dùng cuối. */
  App.UserError = class UserError extends Error {};

  const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  App.esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

  App.isNil = (value) => value === null || value === undefined;
  App.pad2 = (value) => String(value).padStart(2, "0");
  App.monthLabel = (month) => App.MONTHS[Number(month) - 1] || `Tháng ${month}`;

  /* ---------- Chuỗi ---------- */
  App.normalizeText = (value) =>
    String(value ?? "")
      .normalize("NFC")
      .replace(/\s+/g, " ")
      .trim();
  App.textKey = (value) => App.normalizeText(value).toLocaleLowerCase("vi");
  /* Khóa để so họ tên. Coi là một: "Hoà" và "Hòa" (vị trí đặt dấu), chữ hoa và chữ thường, thừa dấu cách,
     dấu chấm, ký tự ẩn, chữ "Ð" gõ nhầm bảng mã. Tên khác dấu ("Quý", "Quy") vẫn là hai tên. */
  App.nameKey = (value) =>
    App.normalizeText(String(value ?? "").replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, "").replace(/[.,]/g, " "))
      .toLocaleLowerCase("vi")
      .replace(/ð/g, "đ")
      .normalize("NFD")
      .split(" ")
      .map((word) => {
        const tones = word.match(/[\u0300\u0301\u0303\u0309\u0323]/g) || [];
        return word.replace(/[\u0300\u0301\u0303\u0309\u0323]/g, "") + tones.join("");
      })
      .join(" ");
  /* Bỏ dấu và ký tự đặc biệt, dùng để so tên cột. */
  App.fold = (value) =>
    String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

  /* ---------- Số ---------- */
  const numberFormat = new Intl.NumberFormat("vi-VN");
  App.money = (value) => numberFormat.format(Number(value) || 0);
  App.round2 = (value) => Math.round(value * 100) / 100;

  /* Đọc số từ ô Excel. Ô kiểu số giữ nguyên; ô kiểu chữ được đọc theo cách viết Việt Nam
     ("15.000", "1.600.000,5") và cả kiểu Anh ("1,600,000.5").
     Trả về null nếu không phải là số, để nơi gọi báo thiếu số liệu thay vì tính nhầm. */
  App.parseNumber = function (value) {
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    if (typeof value !== "string") return null;
    let text = value.replace(/\s/g, "").replace(/(đồng|đ|₫|vnđ|vnd)$/i, "");
    if (/^[-–—]$/.test(text)) return 0; // dấu gạch trong bảng kế toán nghĩa là không có

    let sign = 1;
    const parenthesized = /^\((.+)\)$/.exec(text);
    if (parenthesized) {
      sign = -1;
      text = parenthesized[1];
    } else if (/^[-+]/.test(text)) {
      if (text[0] === "-") sign = -1;
      text = text.slice(1);
    }

    let digits = null;
    if (/^\d+$/.test(text)) digits = text;
    else if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(text)) digits = text.replace(/\./g, "").replace(",", ".");
    else if (/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(text)) digits = text.replace(/,/g, "");
    else if (/^\d+[.,]\d+$/.test(text)) digits = text.replace(",", ".");
    return digits === null ? null : sign * Number(digits);
  };

  /* Ô nhập tiền: chỉ giữ chữ số. */
  App.parseMoneyInput = function (value) {
    const digits = String(value ?? "").replace(/\D/g, "");
    return digits ? Number(digits) : 0;
  };
  /* Tự thêm dấu chấm hàng nghìn khi gõ, giữ nguyên vị trí con trỏ. */
  App.formatMoneyField = function (input) {
    if (!input || input.readOnly) return;
    const digitsBefore = input.value.slice(0, input.selectionStart || 0).replace(/\D/g, "").length;
    const raw = input.value.replace(/\D/g, "");
    input.value = raw ? numberFormat.format(Number(raw)) : "";
    let position = 0;
    for (let seen = 0; position < input.value.length && seen < digitsBefore; position++) {
      if (/\d/.test(input.value[position])) seen++;
    }
    input.setSelectionRange(position, position);
  };

  App.downloadBlob = function (blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
})((window.TNCN = window.TNCN || {}));
