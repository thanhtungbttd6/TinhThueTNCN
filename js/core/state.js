/* Trạng thái ứng dụng: năm đang làm việc, cấu hình thuế và dữ liệu lương theo năm, tháng. */
(function (App) {
  "use strict";

  const { isNil, textKey, normalizeText } = App;
  const YEAR = /^20\d{2}$/;
  const MONTH = /^(?:[1-9]|1[0-2])$/;

  const createState = (year = 2026) => ({
    year,
    taxConfigs: { [year]: App.defaultTaxConfig(year) },
    dataByYear: { [year]: {} },
  });

  let state = createState();

  /* ---------- Làm sạch dữ liệu đọc từ máy hoặc từ bản sao lưu ---------- */
  const numberOrNull = (value) => (typeof value === "number" && Number.isFinite(value) ? value : null);
  const amount = (value) => Math.max(0, Number(value) || 0);

  function sanitizePerson(source, type) {
    if (!source || typeof source !== "object") return null;
    const name = normalizeText(source.name);
    if (!name) return null;
    // Bản rất cũ chỉ có taxableIncome: coi là lương, thưởng bằng 0.
    const legacy = source.salary === undefined;
    return {
      stt: Number(source.stt) || 0,
      name,
      type,
      unit: normalizeText(source.unit),
      salary: numberOrNull(legacy ? source.taxableIncome : source.salary),
      bonus: legacy ? 0 : numberOrNull(source.bonus),
      otherIncome: amount(source.otherIncome),
      bhxh: numberOrNull(source.bhxh),
      bhyt: numberOrNull(source.bhyt),
      dependents: numberOrNull(source.dependents),
      otherDeduction: isNil(source.otherDeduction) ? null : amount(source.otherDeduction),
      taxReduction: amount(source.taxReduction),
      taxPaid: amount(source.taxPaid),
      edited: !!source.edited,
    };
  }

  function sanitizeMonths(source) {
    const months = {};
    for (const [key, batch] of Object.entries(source || {})) {
      if (!MONTH.test(key) || !batch || typeof batch !== "object") continue;
      const people = (type) =>
        (Array.isArray(batch[type]) ? batch[type] : []).map((p) => sanitizePerson(p, type)).filter(Boolean);
      months[key] = {
        month: Number(key),
        fileName: String(batch.fileName || "(không rõ tên file)"),
        importedAt: batch.importedAt || null,
        SQ: people("SQ"),
        CN: people("CN"),
      };
    }
    return months;
  }

  function sanitizeTaxConfig(source, year) {
    const config = App.defaultTaxConfig(year);
    if (!source || typeof source !== "object") return config;
    for (const key of ["self", "dependent", "otherDeduction"]) {
      if (Number.isFinite(source[key]) && source[key] >= 0) config[key] = source[key];
    }
    if (source.selfBasis === "months") config.selfBasis = "months";
    const brackets = Array.isArray(source.brackets) ? source.brackets : [];
    const valid =
      brackets.length >= 2 &&
      brackets.every((b, i) => {
        if (!b || !Number.isFinite(b.rate)) return false;
        if (i === brackets.length - 1) return b.limit === null;
        return Number.isFinite(b.limit) && b.limit > (i ? brackets[i - 1].limit : 0);
      });
    if (valid) config.brackets = brackets.map(({ limit, rate }) => ({ limit, rate }));
    return config;
  }

  App.sanitizeState = function (source) {
    if (!source || typeof source !== "object") return null;
    const year = YEAR.test(String(source.year)) ? Number(source.year) : 2026;
    const result = createState(year);
    for (const [y, config] of Object.entries(source.taxConfigs || {})) {
      if (YEAR.test(y)) result.taxConfigs[y] = sanitizeTaxConfig(config, y);
    }
    const dataByYear = source.dataByYear || (source.months ? { [year]: source.months } : {});
    for (const [y, months] of Object.entries(dataByYear)) {
      if (YEAR.test(y)) result.dataByYear[y] = sanitizeMonths(months);
    }
    return result;
  };

  /* ---------- Truy cập ---------- */
  App.state = {
    get year() {
      return state.year;
    },
    snapshot: () => state,
    months: (year = state.year) => state.dataByYear[year] || (state.dataByYear[year] = {}),
    taxConfig: () =>
      state.taxConfigs[state.year] || (state.taxConfigs[state.year] = App.defaultTaxConfig(state.year)),
    setTaxConfig(config) {
      state.taxConfigs[state.year] = config;
    },
    selectYear(year) {
      state.year = Number(year);
      App.state.months();
      App.state.taxConfig();
    },
    replace(next) {
      state = next;
    },
    async load() {
      state = App.sanitizeState(await App.storage.get("state")) || createState();
    },
    async reset() {
      await App.storage.clear();
      state = createState();
    },
    /* Thực hiện thay đổi rồi lưu; nếu không lưu được thì trả lại dữ liệu trước đó. */
    async commit(change) {
      const before = JSON.stringify(state);
      try {
        change();
        await App.storage.put("state", state);
        return true;
      } catch (_) {
        state = JSON.parse(before);
        return false;
      }
    },
  };

  /* ---------- Danh sách người trong năm ---------- */
  /* Mỗi người nhận diện theo thành phần + họ tên. Người đổi thành phần giữa năm (CN sang SQ hoặc ngược lại)
     được gộp làm một khi trùng họ tên và không có tháng nào xuất hiện ở cả hai danh sách. */
  App.peopleOfYear = function (months = App.state.months()) {
    const map = new Map();
    for (const [month, batch] of Object.entries(months)) {
      for (const type of App.TYPES) {
        for (const person of batch[type]) {
          const key = `${type}|${textKey(person.name)}`;
          if (!map.has(key)) map.set(key, { key, type, name: person.name, records: [] });
          map.get(key).records.push({ ...person, month: Number(month) });
        }
      }
    }
    for (const sq of [...map.values()].filter((p) => p.type === "SQ")) {
      const cn = map.get(`CN|${textKey(sq.name)}`);
      if (!cn) continue;
      const sqMonths = new Set(sq.records.map((r) => r.month));
      if (cn.records.some((r) => sqMonths.has(r.month))) continue;
      const lastOf = (p) => Math.max(...p.records.map((r) => r.month));
      const [from, to] = lastOf(cn) < lastOf(sq) ? [cn, sq] : [sq, cn];
      to.records.push(...from.records);
      to.movedFrom = from.type;
      map.delete(from.key);
    }
    const people = [...map.values()].map((person) => {
      const records = person.records.sort((a, b) => a.month - b.month);
      const withUnit = records.filter((r) => r.unit);
      return {
        ...person,
        records,
        unit: withUnit.length ? withUnit[withUnit.length - 1].unit : "",
        months: [...new Set(records.map((r) => r.month))],
      };
    });
    return people.sort(
      (a, b) => App.TYPES.indexOf(a.type) - App.TYPES.indexOf(b.type) || a.name.localeCompare(b.name, "vi"),
    );
  };
})((window.TNCN = window.TNCN || {}));
