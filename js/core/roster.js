/* So danh sách giữa các tháng: trùng tên, người mới về, người chuyển đi, tên gõ gần giống. Hàm thuần. */
(function (App) {
  "use strict";

  const { fold, monthLabel, nameKey } = App;

  /* Các nhóm trùng họ tên trong một danh sách: [[người, người...], ...] */
  App.duplicateGroups = function (people) {
    const groups = new Map();
    for (const person of people) {
      const key = nameKey(person.name);
      groups.set(key, [...(groups.get(key) || []), person]);
    }
    return [...groups.values()].filter((group) => group.length > 1);
  };

  /* So hai danh sách cùng thành phần theo họ tên. */
  App.compareRoster = function (before, after) {
    const keysOf = (people) => new Set(people.map((p) => nameKey(p.name)));
    const [old, now] = [keysOf(before), keysOf(after)];
    return {
      arrived: after.filter((p) => !old.has(nameKey(p.name))),
      left: before.filter((p) => !now.has(nameKey(p.name))),
    };
  };

  /* Hai tên chỉ khác dấu hoặc khác một ký tự. */
  function isSimilar(a, b) {
    const [short, long] = [fold(a), fold(b)].sort((x, y) => x.length - y.length);
    if (short === long) return true;
    if (short.length < 6 || long.length - short.length > 1) return false;
    let i = 0;
    while (i < short.length && short[i] === long[i]) i++;
    return short.slice(short.length === long.length ? i + 1 : i) === long.slice(i + 1);
  }

  /* Người mới có tên gần giống một người từng có trong năm nhưng không còn trong bảng lương này. */
  App.similarNames = function (arrived, batchPeople, knownPeople) {
    const now = new Set(batchPeople.map((p) => nameKey(p.name)));
    const known = new Map(knownPeople.filter((p) => !now.has(nameKey(p.name))).map((p) => [nameKey(p.name), p.name]));
    return arrived.flatMap((p) => {
      if (known.has(nameKey(p.name))) return [];
      const old = [...known.values()].find((name) => isSimilar(name, p.name));
      return old ? [{ name: p.name, old }] : [];
    });
  };

  App.previousMonth = (months, month) =>
    Object.keys(months)
      .map(Number)
      .filter((m) => m < Number(month))
      .sort((a, b) => b - a)[0] || null;

  /* Họ tên có ở cả SQ và CN trong năm. sameMonth: có tháng nằm ở cả hai danh sách, chắc chắn là hai người. */
  App.crossTypeNames = function (months) {
    const map = new Map();
    for (const [month, batch] of Object.entries(months)) {
      for (const type of App.TYPES) {
        for (const { name } of batch[type]) {
          const key = nameKey(name);
          if (!map.has(key)) map.set(key, { key, name, SQ: [], CN: [] });
          map.get(key)[type].push(Number(month));
        }
      }
    }
    return [...map.values()]
      .filter((item) => item.SQ.length && item.CN.length)
      .map((item) => ({ ...item, sameMonth: item.SQ.some((m) => item.CN.includes(m)) }));
  };

  /* Các vấn đề của dữ liệu đã lưu cần cán bộ xử lý trước khi quyết toán. */
  App.yearProblems = function (months) {
    const problems = [];
    const saved = Object.keys(months).map(Number);
    const missing = App.MONTHS.map((_, i) => i + 1).filter((m) => m < Math.max(0, ...saved) && !saved.includes(m));
    if (missing.length) problems.push(`Chưa nhập bảng lương tháng ${missing.join(", ")}.`);
    for (const month of saved) {
      const batch = months[month];
      const label = monthLabel(month);
      for (const type of App.TYPES) {
        const names = App.duplicateGroups(batch[type]).map(([p]) => p.name);
        if (names.length) {
          problems.push(
            `${label} có người trùng họ tên trong danh sách ${type}: ${names.join(", ")}. Hãy sửa file lương rồi nhập lại tháng này.`,
          );
        }
      }
      const people = [...batch.SQ, ...batch.CN];
      const incomplete = people.filter((p) => App.tax.missingFields(p).length).map((p) => p.name);
      if (incomplete.length) {
        problems.push(
          `${label} có ${incomplete.length} người thiếu số liệu nên chưa tính được thuế: ${incomplete.join(", ")}. Hãy sửa file lương rồi nhập lại.`,
        );
      }
      const edited = people.filter((p) => p.edited).length;
      if (edited) {
        problems.push(
          `${label} còn ${edited} người có số liệu sửa tay từ bản cũ. Nhập lại file lương để lấy đúng số trong file.`,
        );
      }
    }
    return problems;
  };
})((window.TNCN = window.TNCN || {}));
