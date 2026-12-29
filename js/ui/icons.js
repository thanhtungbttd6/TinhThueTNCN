/* Bộ icon hai tông: nét viền theo màu chữ, phần tô nhạt cùng màu.
   Trong HTML dùng <svg class="ic"><use href="#i-ten"/></svg>; trong JavaScript dùng App.icon("ten"). */
(function (App) {
  "use strict";

  /* tint: hình tô nhạt phía sau; line: nét vẽ phía trước (viewBox 24x24). */
  const ICONS = {
    home: {
      tint: '<path d="M5 10.5 12 4.5l7 6V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/>',
      line: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/><path d="M10 20v-5h4v5"/>',
    },
    upload: {
      tint: '<path d="M4 14h16v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>',
      line: '<path d="M12 15V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    },
    receipt: {
      tint: '<path d="M5 3.5h14V21l-2.4-1.6L14.3 21 12 19.4 9.7 21l-2.3-1.6L5 21z"/>',
      line: '<path d="M5 3.5h14V21l-2.4-1.6L14.3 21 12 19.4 9.7 21l-2.3-1.6L5 21z"/><path d="M9 14.5 15 8.5"/><path d="M9.3 9h.01M14.7 14h.01"/>',
    },
    chart: {
      tint: '<rect x="3.5" y="11" width="4.5" height="9" rx="1.5"/><rect x="16" y="8" width="4.5" height="12" rx="1.5"/>',
      line: '<rect x="3.5" y="11" width="4.5" height="9" rx="1.5"/><rect x="9.75" y="4" width="4.5" height="16" rx="1.5"/><rect x="16" y="8" width="4.5" height="12" rx="1.5"/>',
    },
    users: {
      tint: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0z"/>',
      line: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.4a6.5 6.5 0 0 1 3 5.6"/>',
    },
    settings: {
      tint: '<circle cx="15" cy="7" r="2.5"/><circle cx="9" cy="17" r="2.5"/>',
      line: '<path d="M4 7h8.5M17.5 7H20M4 17h2.5M11.5 17H20"/><circle cx="15" cy="7" r="2.5"/><circle cx="9" cy="17" r="2.5"/>',
    },
    calendar: {
      tint: '<path d="M3.5 10h17v8.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
      line: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    },
    wallet: {
      tint: '<path d="M3.5 8.5h17V17a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3z"/>',
      line: '<path d="M17.5 8.5V6a2 2 0 0 0-2.5-1.9L5 6.5a2 2 0 0 0-1.5 2V17a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-5.5a3 3 0 0 0-3-3H4"/><path d="M16.5 14.2h.01"/>',
    },
    shield: {
      tint: '<path d="M12 3l8 3v5.5c0 4.6-3.3 8-8 9.5-4.7-1.5-8-4.9-8-9.5V6z"/>',
      line: '<path d="M12 3l8 3v5.5c0 4.6-3.3 8-8 9.5-4.7-1.5-8-4.9-8-9.5V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    },
    file: {
      tint: '<path d="M14 3v5h5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/>',
      line: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    },
    download: {
      tint: '<path d="M4 15h16v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>',
      line: '<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    },
    restore: {
      tint: '<circle cx="12" cy="12" r="8.5"/>',
      line: '<path d="M3.5 12a8.5 8.5 0 1 0 2.8-6.3"/><path d="M3.5 4.5V9H8"/><path d="M12 8v4.5l3 1.5"/>',
    },
    edit: {
      tint: '<path d="M4 20h4L18.5 9.5l-4-4L4 16z"/>',
      line: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    },
    trash: {
      tint: '<path d="M6 7h12l-1 12.5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 19.5z"/>',
      line: '<path d="M4 7h16M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/><path d="m6 7 1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7M10 11v6M14 11v6"/>',
    },
    warn: {
      tint: '<path d="M10.3 4a2 2 0 0 1 3.4 0l8 14A2 2 0 0 1 20 21H4a2 2 0 0 1-1.7-3z"/>',
      line: '<path d="M10.3 4a2 2 0 0 1 3.4 0l8 14A2 2 0 0 1 20 21H4a2 2 0 0 1-1.7-3z"/><path d="M12 9.5v4M12 17h.01"/>',
    },
    info: {
      tint: '<circle cx="12" cy="12" r="9"/>',
      line: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    },
    success: {
      tint: '<circle cx="12" cy="12" r="9"/>',
      line: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.8L16 9.5"/>',
    },
    error: {
      tint: '<circle cx="12" cy="12" r="9"/>',
      line: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
    },
    filter: { tint: '<path d="M3.5 5h17L14 13v6.5l-4-2V13z"/>', line: '<path d="M3.5 5h17L14 13v6.5l-4-2V13z"/>' },
    search: {
      tint: '<circle cx="11" cy="11" r="6.5"/>',
      line: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    },
    rows: {
      tint: '<rect x="3.5" y="4" width="17" height="6.5" rx="2"/>',
      line: '<rect x="3.5" y="4" width="17" height="6.5" rx="2"/><rect x="3.5" y="13.5" width="17" height="6.5" rx="2"/>',
    },
    columns: {
      tint: '<rect x="3.5" y="4" width="5.7" height="16" rx="1.5"/>',
      line: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M9.2 4v16M14.8 4v16"/>',
    },
    panel: {
      tint: '<path d="M6 4h3.5v16H6a2.5 2.5 0 0 1-2.5-2.5v-11A2.5 2.5 0 0 1 6 4z"/>',
      line: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M9.5 4v16"/>',
    },
    exit: {
      tint: '<path d="M4 6a2 2 0 0 1 2-2h5v16H6a2 2 0 0 1-2-2z"/>',
      line: '<path d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M15 16l4-4-4-4M19 12H10"/>',
    },
    sound: {
      tint: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>',
      line: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11"/>',
    },
    mute: {
      tint: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>',
      line: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 10 4 4M20 10l-4 4"/>',
    },
    check: { line: '<path d="M5 12.5 9.5 17 19 7.5"/>' },
    close: { line: '<path d="m6 6 12 12M18 6 6 18"/>' },
    plus: { line: '<path d="M12 5v14M5 12h14"/>' },
    arrow: { line: '<path d="M5 12h14M13 6l6 6-6 6"/>' },
    chevron: { line: '<path d="m9 6 6 6-6 6"/>' },
  };

  function mountSprite() {
    const symbols = Object.entries(ICONS).map(
      ([name, { tint = "", line }]) =>
        `<symbol id="i-${name}" viewBox="0 0 24 24"><g fill="currentColor" fill-opacity=".22" stroke="none">${tint}</g>` +
        `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${line}</g></symbol>`,
    );
    document.body.insertAdjacentHTML(
      "afterbegin",
      `<svg class="sprite" aria-hidden="true" focusable="false">${symbols.join("")}</svg>`,
    );
  }

  App.icon = (name, className = "") =>
    `<svg class="ic ${className}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  App.mountSprite = mountSprite;
})((window.TNCN = window.TNCN || {}));
