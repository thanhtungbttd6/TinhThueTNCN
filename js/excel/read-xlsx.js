/* Đọc file .xlsx (ZIP + XML) bằng API sẵn có của trình duyệt.
   Kết quả: { tênTrangTính: lưới } với lưới[dòng][cột] và lưới.merges là các vùng ô gộp. */
(function (App) {
  "use strict";
  const { UserError } = App;
  const BAD_FILE =
    "Không mở được file này. File có thể bị hỏng, đang đặt mật khẩu hoặc không phải bảng lương Excel (.xlsx hoặc .xls).";
  async function unzip(file) {
    const buf = await file.arrayBuffer(),
      dv = new DataView(buf),
      u8 = new Uint8Array(buf);
    const dec = new TextDecoder("utf-8");
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) throw new UserError(BAD_FILE);
    const count = dv.getUint16(eocd + 10, true),
      cdOffset = dv.getUint32(eocd + 16, true);
    const entries = new Map();
    let p = cdOffset;
    for (let i = 0; i < count; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new UserError(BAD_FILE);
      const method = dv.getUint16(p + 10, true),
        csize = dv.getUint32(p + 20, true),
        nlen = dv.getUint16(p + 28, true),
        elen = dv.getUint16(p + 30, true),
        clen = dv.getUint16(p + 32, true),
        lhoff = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.slice(p + 46, p + 46 + nlen));
      entries.set(name, { method, csize, lhoff });
      p += 46 + nlen + elen + clen;
    }
    async function get(name) {
      const ent = entries.get(name);
      if (!ent) throw new UserError(BAD_FILE);
      const o = ent.lhoff,
        nl = dv.getUint16(o + 26, true),
        el = dv.getUint16(o + 28, true),
        start = o + 30 + nl + el,
        compressed = u8.slice(start, start + ent.csize);
      if (ent.method === 0)
        return compressed.buffer.slice(compressed.byteOffset, compressed.byteOffset + compressed.byteLength);
      if (ent.method !== 8) throw new UserError(BAD_FILE);
      if (typeof DecompressionStream === "undefined")
        throw new UserError(
          "Trình duyệt hiện tại chưa mở được file Excel. Vui lòng dùng Google Chrome hoặc Microsoft Edge bản mới.",
        );
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return await new Response(stream).arrayBuffer();
    }
    return { entries, getText: async (n) => dec.decode(await get(n)), has: (n) => entries.has(n) };
  }
  function xml(text) {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new UserError(BAD_FILE);
    return doc;
  }
  function children(el, local) {
    return [...el.children].filter((x) => x.localName === local);
  }
  function colIndex(ref) {
    let letters = (ref.match(/^[A-Z]+/i) || ["A"])[0].toUpperCase(),
      n = 0;
    for (const c of letters) n = n * 26 + c.charCodeAt(0) - 64;
    return n - 1;
  }
  function cellValue(c, shared) {
    const t = c.getAttribute("t"),
      v = children(c, "v")[0],
      inline = children(c, "is")[0];
    if (t === "inlineStr" && inline) return [...inline.getElementsByTagName("t")].map((x) => x.textContent).join("");
    if (!v) return null;
    const raw = v.textContent;
    if (t === "s") return shared[Number(raw)] ?? "";
    if (t === "b") return raw === "1";
    if (t === "str" || t === "e") return raw;
    if (raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : raw;
  }
  async function readXlsx(file) {
    const zip = await unzip(file);
    if (!zip.has("xl/workbook.xml")) throw new UserError(BAD_FILE);
    const workbook = xml(await zip.getText("xl/workbook.xml"));
    let shared = [];
    if (zip.has("xl/sharedStrings.xml")) {
      const sdoc = xml(await zip.getText("xl/sharedStrings.xml"));
      shared = [...sdoc.getElementsByTagNameNS("*", "si")].map((si) =>
        [...si.getElementsByTagNameNS("*", "t")].map((t) => t.textContent).join(""),
      );
    }
    let rels = {};
    if (zip.has("xl/_rels/workbook.xml.rels")) {
      const rdoc = xml(await zip.getText("xl/_rels/workbook.xml.rels"));
      for (const rel of [...rdoc.getElementsByTagNameNS("*", "Relationship")])
        rels[rel.getAttribute("Id")] = rel.getAttribute("Target");
    }
    const sheets = {};
    for (const sh of [...workbook.getElementsByTagNameNS("*", "sheet")]) {
      const name = sh.getAttribute("name"),
        rid =
          sh.getAttribute("r:id") ||
          sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
      let target = rels[rid];
      if (!target) continue;
      let path = target.startsWith("/") ? target.slice(1) : ("xl/" + target).replace(/\/\.\//g, "/");
      const parts = [];
      for (const x of path.split("/")) {
        if (x === "..") parts.pop();
        else if (x !== ".") parts.push(x);
      }
      path = parts.join("/");
      if (!zip.has(path)) continue;
      const sdoc = xml(await zip.getText(path)),
        grid = [];
      for (const row of [...sdoc.getElementsByTagNameNS("*", "row")]) {
        const ri = Number(row.getAttribute("r")) - 1;
        if (!Number.isFinite(ri) || ri < 0) continue;
        grid[ri] = grid[ri] || [];
        for (const c of children(row, "c")) {
          const ci = colIndex(c.getAttribute("r"));
          grid[ri][ci] = cellValue(c, shared);
        }
      }
      // Ô gộp (ví dụ cột Đơn vị gộp nhiều dòng): chỉ ô đầu có giá trị, các dòng còn lại cần tra ngược về ô đầu.
      const refPos = (ref) => {
        const m = /^([A-Z]+)(\d+)$/.exec(ref || "");
        return m ? { r: Number(m[2]) - 1, c: colIndex(ref) } : null;
      };
      grid.merges = [...sdoc.getElementsByTagNameNS("*", "mergeCell")]
        .map((x) => {
          const [a, b] = String(x.getAttribute("ref") || "").split(":");
          const p1 = refPos(a),
            p2 = refPos(b || a);
          return p1 && p2 ? { r1: p1.r, c1: p1.c, r2: p2.r, c2: p2.c } : null;
        })
        .filter(Boolean);
      sheets[name] = grid;
    }
    return sheets;
  }
  App.excel = { ...App.excel, BAD_FILE, xml, readXlsx };
})((window.TNCN = window.TNCN || {}));
