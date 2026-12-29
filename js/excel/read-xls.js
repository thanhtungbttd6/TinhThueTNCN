/* Đọc file .xls (Excel 97-2003, định dạng BIFF8) và .xls dạng XML Spreadsheet 2003,
   sau đó chọn đúng bộ đọc theo nội dung file, không theo đuôi file. */
(function (App) {
  "use strict";
  const { UserError } = App;
  /* Mã lỗi công thức: phải giữ lại thành chữ để ô lỗi được báo thiếu số liệu, không bị coi là ô trống (0). */
  const FORMULA_ERRORS = {
    0x00: "#NULL!",
    0x07: "#DIV/0!",
    0x0f: "#VALUE!",
    0x17: "#REF!",
    0x1d: "#NAME?",
    0x24: "#NUM!",
    0x2a: "#N/A",
  };
  const errorText = (code) => FORMULA_ERRORS[code] || "#VALUE!";
  const { BAD_FILE, xml, readXlsx } = App.excel;
  const OLD_XLS =
    "File Excel này được lưu ở định dạng quá cũ (Excel 5/95) nên phần mềm chưa mở được. Đồng chí hãy mở file bằng Excel, chọn File → Save As → “Excel Workbook (*.xlsx)” rồi chọn lại file vừa lưu.";
  function readOle(buf) {
    const u8 = new Uint8Array(buf),
      dv = new DataView(buf);
    const SIG = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
    if (u8.length < 512 || SIG.some((b, i) => u8[i] !== b)) throw new UserError(BAD_FILE);
    const ss = 1 << dv.getUint16(0x1e, true),
      mss = 1 << dv.getUint16(0x20, true);
    const nFat = dv.getUint32(0x2c, true),
      dirStart = dv.getUint32(0x30, true),
      cutoff = dv.getUint32(0x38, true),
      miniStart = dv.getUint32(0x3c, true),
      nMini = dv.getUint32(0x40, true);
    const END = 0xfffffffa,
      difat = [];
    for (let i = 0; i < 109; i++) {
      const v = dv.getUint32(0x4c + i * 4, true);
      if (v < END) difat.push(v);
    }
    let dif = dv.getUint32(0x44, true);
    const nDif = dv.getUint32(0x48, true);
    const secOff = (x) => (x + 1) * ss;
    for (let k = 0; k < nDif && dif < END; k++) {
      const o = secOff(dif);
      if (o + ss > u8.length) break;
      for (let i = 0; i < ss / 4 - 1; i++) {
        const v = dv.getUint32(o + i * 4, true);
        if (v < END) difat.push(v);
      }
      dif = dv.getUint32(o + ss - 4, true);
    }
    const fat = [];
    for (const x of difat.slice(0, nFat)) {
      const o = secOff(x);
      if (o + ss > u8.length) continue;
      for (let i = 0; i < ss / 4; i++) fat.push(dv.getUint32(o + i * 4, true));
    }
    const chain = (start) => {
      const out = [];
      let x = start,
        g = 0;
      while (x < END && g++ < 2000000) {
        out.push(x);
        x = fat[x];
      }
      return out;
    };
    const readChain = (start, size) => {
      const secs = chain(start),
        out = new Uint8Array(secs.length * ss);
      secs.forEach((x, i) => {
        const o = secOff(x);
        if (o < u8.length) out.set(u8.subarray(o, Math.min(o + ss, u8.length)), i * ss);
      });
      return size == null ? out : out.subarray(0, size);
    };
    const dir = readChain(dirStart),
      ents = [];
    for (let o = 0; o + 128 <= dir.length; o += 128) {
      const dd = new DataView(dir.buffer, dir.byteOffset + o, 128),
        nl = dd.getUint16(0x40, true);
      if (!nl) continue;
      let name = "";
      for (let i = 0; i < (nl - 2) / 2; i++) name += String.fromCharCode(dd.getUint16(i * 2, true));
      ents.push({ name, type: dd.getUint8(0x42), start: dd.getUint32(0x74, true), size: dd.getUint32(0x78, true) });
    }
    const root = ents.find((e) => e.type === 5);
    let mini = null,
      miniFat = null;
    const getStream = (e) => {
      if (e.size < cutoff && root && e.type === 2) {
        if (!mini) {
          mini = readChain(root.start, root.size);
          const mf = readChain(miniStart, nMini * ss),
            mdv = new DataView(mf.buffer, mf.byteOffset, mf.byteLength);
          miniFat = [];
          for (let i = 0; i < mf.length / 4; i++) miniFat.push(mdv.getUint32(i * 4, true));
        }
        const out = new Uint8Array(e.size);
        let x = e.start,
          pos = 0,
          g = 0;
        while (x < END && pos < e.size && g++ < 2000000) {
          const o = x * mss;
          out.set(mini.subarray(o, o + Math.min(mss, e.size - pos)), pos);
          pos += mss;
          x = miniFat[x];
        }
        return out;
      }
      return readChain(e.start, e.size);
    };
    return { ents, getStream };
  }
  function biffStr(d, pos, lenBytes) {
    const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
    const cch = lenBytes === 1 ? d[pos] : dv.getUint16(pos, true);
    pos += lenBytes;
    const fl = d[pos++],
      wide = fl & 1;
    let runs = 0,
      extLen = 0;
    if (fl & 8) {
      runs = dv.getUint16(pos, true);
      pos += 2;
    }
    if (fl & 4) {
      extLen = dv.getUint32(pos, true);
      pos += 4;
    }
    let t = "";
    if (wide) {
      for (let i = 0; i < cch; i++) t += String.fromCharCode(dv.getUint16(pos + i * 2, true));
      pos += cch * 2;
    } else {
      for (let i = 0; i < cch; i++) t += String.fromCharCode(d[pos + i]);
      pos += cch;
    }
    return { s: t, end: pos + runs * 4 + extLen };
  }
  /* Bảng chuỗi dùng chung (SST): chuỗi dài có thể bị cắt sang các bản ghi CONTINUE nên phải đọc theo từng đoạn. */
  function parseSst(segs) {
    let si = 0,
      pi = 0;
    const ensure = () => {
      while (si < segs.length && pi >= segs[si].length) {
        si++;
        pi = 0;
      }
      return si < segs.length;
    };
    const b8 = () => {
      if (!ensure()) throw new Error("sst");
      return segs[si][pi++];
    };
    const b16 = () => {
      const a = b8(),
        b = b8();
      return a | (b << 8);
    };
    const b32 = () => (b16() | (b16() << 16)) >>> 0;
    const skip = (n) => {
      while (n > 0 && ensure()) {
        const k = Math.min(n, segs[si].length - pi);
        pi += k;
        n -= k;
      }
    };
    b32();
    const uniq = b32(),
      out = [];
    for (let i = 0; i < uniq; i++) {
      if (!ensure()) break;
      const cch = b16(),
        fl = b8();
      let wide = fl & 1,
        runs = 0,
        extLen = 0;
      if (fl & 8) runs = b16();
      if (fl & 4) extLen = b32();
      let t = "",
        left = cch;
      while (left > 0) {
        if (pi >= segs[si].length) {
          si++;
          pi = 0;
          if (si >= segs.length) break;
          wide = segs[si][pi++] & 1;
        }
        const per = wide ? 2 : 1,
          take = Math.min(left, Math.floor((segs[si].length - pi) / per));
        if (take === 0) {
          si++;
          pi = 0;
          if (si >= segs.length) break;
          wide = segs[si][pi++] & 1;
          continue;
        }
        for (let k = 0; k < take; k++) {
          if (wide) {
            t += String.fromCharCode(segs[si][pi] | (segs[si][pi + 1] << 8));
            pi += 2;
          } else t += String.fromCharCode(segs[si][pi++]);
        }
        left -= take;
      }
      skip(runs * 4 + extLen);
      out.push(t);
    }
    return out;
  }
  function readXlsBiff(buf) {
    const ole = readOle(buf);
    if (ole.ents.some((e) => e.name === "EncryptedPackage")) throw new UserError(BAD_FILE);
    const ent = ole.ents.find((e) => e.name === "Workbook") || ole.ents.find((e) => e.name === "Book");
    if (!ent) throw new UserError(BAD_FILE);
    const u8 = ole.getStream(ent),
      dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const rk = (v) => {
      let x;
      if (v & 2) x = (v | 0) >> 2;
      else {
        const b = new DataView(new ArrayBuffer(8));
        b.setUint32(4, (v & 0xfffffffc) >>> 0, true);
        x = b.getFloat64(0, true);
      }
      return v & 1 ? x / 100 : x;
    };
    const sheets = {},
      byOff = new Map();
    let sst = [],
      p = 0,
      depth = 0,
      grid = null,
      first = true,
      lastFormula = null;
    const put = (r, c, v) => {
      (grid[r] || (grid[r] = []))[c] = v;
    };
    while (p + 4 <= u8.length) {
      const id = dv.getUint16(p, true),
        n = dv.getUint16(p + 2, true),
        o = p + 4;
      if (o + n > u8.length) break;
      const d = u8.subarray(o, o + n);
      if (id === 0x0809) {
        if (first) {
          first = false;
          if (dv.getUint16(o, true) !== 0x0600) throw new UserError(OLD_XLS);
        }
        if (depth === 0 && byOff.has(p)) {
          grid = [];
          grid.merges = [];
          sheets[byOff.get(p)] = grid;
        }
        depth++;
      } else if (id === 0x000a) {
        depth = Math.max(0, depth - 1);
        if (depth === 0) grid = null;
      } else if (id === 0x002f) throw new UserError(BAD_FILE);
      else if (id === 0x0085) {
        if (d[5] === 0) byOff.set(dv.getUint32(o, true), biffStr(d, 6, 1).s);
      } else if (id === 0x00fc) {
        const segs = [d];
        let q = o + n;
        while (q + 4 <= u8.length && dv.getUint16(q, true) === 0x003c) {
          const m = dv.getUint16(q + 2, true);
          segs.push(u8.subarray(q + 4, q + 4 + m));
          q += 4 + m;
        }
        try {
          sst = parseSst(segs);
        } catch (_) {
          throw new UserError(BAD_FILE);
        }
        p = q;
        continue;
      } else if (grid) {
        const r = n >= 2 ? dv.getUint16(o, true) : 0,
          c = n >= 4 ? dv.getUint16(o + 2, true) : 0;
        if (id === 0x00fd) put(r, c, sst[dv.getUint32(o + 6, true)] ?? "");
        else if (id === 0x0203) put(r, c, dv.getFloat64(o + 6, true));
        else if (id === 0x027e) put(r, c, rk(dv.getUint32(o + 6, true)));
        else if (id === 0x00bd) {
          const cnt = (n - 6) / 6;
          for (let i = 0; i < cnt; i++) put(r, c + i, rk(dv.getUint32(o + 6 + i * 6, true)));
        } else if (id === 0x0204) put(r, c, biffStr(d, 6, 2).s);
        else if (id === 0x0006) {
          if (dv.getUint16(o + 12, true) === 0xffff) {
            const t = d[6];
            if (t === 0) lastFormula = { r, c };
            else if (t === 1) put(r, c, d[8] !== 0);
            else if (t === 2) put(r, c, errorText(d[8]));
            else if (t === 3) put(r, c, "");
          } else put(r, c, dv.getFloat64(o + 6, true));
        } else if (id === 0x0207) {
          if (lastFormula) {
            put(lastFormula.r, lastFormula.c, biffStr(d, 0, 2).s);
            lastFormula = null;
          }
        } else if (id === 0x0205) {
          put(r, c, d[7] === 0 ? d[6] !== 0 : errorText(d[6]));
        } else if (id === 0x00e5) {
          const cnt = dv.getUint16(o, true);
          for (let i = 0; i < cnt; i++) {
            const k = o + 2 + i * 8;
            grid.merges.push({
              r1: dv.getUint16(k, true),
              r2: dv.getUint16(k + 2, true),
              c1: dv.getUint16(k + 4, true),
              c2: dv.getUint16(k + 6, true),
            });
          }
        }
      }
      p = o + n;
    }
    if (!Object.keys(sheets).length) throw new UserError(BAD_FILE);
    return sheets;
  }
  /* File .xls lưu dạng "XML Spreadsheet 2003" (một số phần mềm kế toán xuất ra). */
  function readSpreadsheetMl(text) {
    const NS = "urn:schemas-microsoft-com:office:spreadsheet";
    const at = (el, n) => el.getAttribute("ss:" + n) || el.getAttributeNS(NS, n) || "";
    const doc = xml(text),
      sheets = {};
    for (const ws of [...doc.getElementsByTagNameNS("*", "Worksheet")]) {
      const table = [...ws.children].find((x) => x.localName === "Table");
      if (!table) continue;
      const grid = [];
      grid.merges = [];
      let r = -1;
      for (const row of [...table.children].filter((x) => x.localName === "Row")) {
        const ri = at(row, "Index");
        r = ri ? Number(ri) - 1 : r + 1;
        let c = -1;
        for (const cell of [...row.children].filter((x) => x.localName === "Cell")) {
          const ci = at(cell, "Index");
          c = ci ? Number(ci) - 1 : c + 1;
          const data = [...cell.children].find((x) => x.localName === "Data");
          if (data) {
            const t = at(data, "Type"),
              raw = data.textContent;
            let v = raw;
            if (t === "Number") {
              const x = Number(raw);
              v = Number.isFinite(x) ? x : raw;
            } else if (t === "Boolean") v = raw === "1";
            (grid[r] || (grid[r] = []))[c] = v;
          }
          const ma = Number(at(cell, "MergeAcross") || 0),
            md = Number(at(cell, "MergeDown") || 0);
          if (ma || md) grid.merges.push({ r1: r, c1: c, r2: r + md, c2: c + ma });
          c += ma;
        }
      }
      sheets[ws.getAttribute("ss:Name") || ws.getAttributeNS(NS, "Name") || ""] = grid;
    }
    if (!Object.keys(sheets).length) throw new UserError(BAD_FILE);
    return sheets;
  }
  /* Mở file Excel bất kể đuôi: .xlsx, .xls (Excel 97-2003) hoặc .xls dạng XML. */
  async function readWorkbook(file) {
    const buf = await file.arrayBuffer(),
      u8 = new Uint8Array(buf);
    if (u8[0] === 0x50 && u8[1] === 0x4b) return readXlsx(file);
    if (u8[0] === 0xd0 && u8[1] === 0xcf && u8[2] === 0x11 && u8[3] === 0xe0) return readXlsBiff(buf);
    const head = new TextDecoder("utf-8")
      .decode(u8.subarray(0, Math.min(u8.length, 4096)))
      .replace(/^﻿/, "")
      .trimStart()
      .toLowerCase();
    if (head.includes("urn:schemas-microsoft-com:office:spreadsheet"))
      return readSpreadsheetMl(new TextDecoder("utf-8").decode(u8));
    if (head.includes("<html") || head.includes("<table"))
      throw new UserError(
        "File này thực chất là trang web được đổi đuôi thành .xls nên phần mềm chưa đọc được. Đồng chí hãy mở file bằng Excel, chọn File → Save As → “Excel Workbook (*.xlsx)” rồi chọn lại file vừa lưu.",
      );
    throw new UserError(BAD_FILE);
  }
  App.excel = { ...App.excel, readWorkbook };
})((window.TNCN = window.TNCN || {}));
