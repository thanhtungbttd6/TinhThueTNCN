/* Thanh lọc dùng chung cho các danh sách: thành phần, đơn vị (chọn nhiều như Excel) và tìm theo họ tên. */
(function (App) {
  "use strict";

  const { esc, icon, normalizeText, textKey } = App;
  const NO_UNIT = "(Chưa có đơn vị)";
  const bars = [];

  class FilterBar {
    /* extra: HTML của các nút thêm vào cuối thanh. */
    constructor(host, { onChange, extra = "" }) {
      this.host = host;
      this.onChange = onChange;
      this.type = "ALL";
      this.query = "";
      this.units = []; // [{ key, label, count }]
      this.selected = null; // null = mọi đơn vị
      host.classList.add("filter-bar");
      host.innerHTML = `
        <div class="segmented" role="group" aria-label="Thành phần">
          <button type="button" data-type="ALL" aria-pressed="true">Tất cả</button>
          <button type="button" data-type="SQ" aria-pressed="false">SQ</button>
          <button type="button" data-type="CN" aria-pressed="false">CN</button>
        </div>
        <div class="unit-filter">
          <button type="button" class="field-btn" aria-expanded="false">${icon("filter")}<span></span></button>
          <div class="unit-pop" hidden>
            <input type="search" placeholder="Tìm đơn vị" aria-label="Tìm đơn vị">
            <label class="unit-all"><input type="checkbox"><span>Chọn tất cả</span></label>
            <div class="unit-list"></div>
            <div class="unit-actions">
              <button type="button" class="btn ghost sm" data-clear>Bỏ lọc</button>
              <button type="button" class="btn primary sm" data-apply>Áp dụng</button>
            </div>
          </div>
        </div>
        <label class="search">${icon("search")}<input type="search" placeholder="Tìm họ tên" aria-label="Tìm họ tên"></label>
        <div class="filter-extra">${extra}</div>`;
      this.button = host.querySelector(".field-btn");
      this.pop = host.querySelector(".unit-pop");
      this.unitSearch = this.pop.querySelector("input[type=search]");
      this.all = this.pop.querySelector(".unit-all input");
      this.list = this.pop.querySelector(".unit-list");
      this.bind();
      bars.push(this);
    }

    bind() {
      this.host.querySelector(".segmented").addEventListener("click", (e) => {
        if (e.target.dataset.type) (this.setType(e.target.dataset.type), this.onChange());
      });
      this.host.querySelector(".search input").addEventListener("input", (e) => {
        this.query = textKey(e.target.value);
        this.onChange();
      });
      this.button.addEventListener("click", () => (this.pop.hidden ? this.open() : this.close()));
      this.unitSearch.addEventListener("input", () => this.renderUnits());
      this.all.addEventListener("change", () => {
        for (const unit of this.visibleUnits()) this.draft[this.all.checked ? "add" : "delete"](unit.key);
        this.renderUnits();
      });
      this.list.addEventListener("change", (e) => {
        this.draft[e.target.checked ? "add" : "delete"](e.target.value);
        this.updateAll();
      });
      this.pop.querySelector("[data-apply]").addEventListener("click", () => this.apply(this.draft));
      this.pop.querySelector("[data-clear]").addEventListener("click", () => this.apply(null));
    }

    setType(type) {
      this.type = type;
      this.host
        .querySelectorAll("[data-type]")
        .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.type === type)));
    }

    /* Bỏ mọi điều kiện lọc, dùng khi chuyển sang tháng khác. */
    reset() {
      this.setType("ALL");
      this.query = "";
      this.host.querySelector(".search input").value = "";
      this.selected = null;
      this.close();
    }

    /* Cập nhật danh sách đơn vị theo dữ liệu đang xem, rồi trả về các mục khớp bộ lọc. */
    filter(items) {
      const map = new Map();
      for (const { unit } of items) {
        const label = normalizeText(unit);
        const key = textKey(label);
        if (!map.has(key)) map.set(key, { key, label: label || NO_UNIT, count: 0 });
        map.get(key).count++;
      }
      this.units = [...map.values()].sort(
        (a, b) => !a.key - !b.key || a.label.localeCompare(b.label, "vi", { numeric: true }),
      );
      if (this.selected) {
        const kept = this.units.filter((u) => this.selected.has(u.key)).map((u) => u.key);
        this.selected = kept.length && kept.length < this.units.length ? new Set(kept) : null;
      }
      this.updateButton();
      return items.filter(
        (item) =>
          (this.type === "ALL" || item.type === this.type) &&
          (!this.selected || this.selected.has(textKey(item.unit))) &&
          textKey(item.name).includes(this.query),
      );
    }

    updateButton() {
      const chosen = this.selected && this.units.filter((u) => this.selected.has(u.key));
      const label = !chosen ? "Mọi đơn vị" : chosen.length === 1 ? chosen[0].label : `${chosen.length} đơn vị`;
      this.button.querySelector("span").textContent = label;
      this.button.classList.toggle("active", !!chosen);
      this.button.disabled = !this.units.length;
    }

    describe() {
      const parts = [];
      if (this.type !== "ALL") parts.push(this.type);
      if (this.selected) {
        parts.push(
          `đơn vị ${this.units
            .filter((u) => this.selected.has(u.key))
            .map((u) => u.label)
            .join(", ")}`,
        );
      }
      if (this.query) parts.push(`họ tên có “${this.query}”`);
      return parts.join("; ");
    }

    /* ---------- Bảng chọn đơn vị ---------- */
    open() {
      bars.forEach((bar) => bar !== this && bar.close());
      this.draft = new Set(this.selected || this.units.map((u) => u.key));
      this.unitSearch.value = "";
      this.pop.hidden = false;
      this.button.setAttribute("aria-expanded", "true");
      this.renderUnits();
      this.unitSearch.focus();
    }
    close() {
      this.pop.hidden = true;
      this.button.setAttribute("aria-expanded", "false");
    }
    visibleUnits() {
      const query = textKey(this.unitSearch.value);
      return this.units.filter((u) => textKey(u.label).includes(query));
    }
    renderUnits() {
      this.list.innerHTML =
        this.visibleUnits()
          .map(
            (u) =>
              `<label><input type="checkbox" value="${esc(u.key)}"${this.draft.has(u.key) ? " checked" : ""}>` +
              `<span>${esc(u.label)}</span><small>${u.count}</small></label>`,
          )
          .join("") || '<p class="muted">Không có đơn vị nào khớp.</p>';
      this.updateAll();
    }
    updateAll() {
      const visible = this.visibleUnits();
      const checked = visible.filter((u) => this.draft.has(u.key)).length;
      this.all.checked = checked > 0 && checked === visible.length;
      this.all.indeterminate = checked > 0 && checked < visible.length;
      this.pop.querySelector("[data-apply]").disabled = !this.draft.size;
    }
    apply(selection) {
      this.selected = selection && selection.size < this.units.length ? new Set(selection) : null;
      this.close();
      this.onChange();
    }
  }

  document.addEventListener("click", (e) => {
    // Phần tử vừa bấm có thể đã bị vẽ lại nên xét theo đường đi của sự kiện.
    const path = e.composedPath();
    bars.forEach((bar) => !path.includes(bar.host.querySelector(".unit-filter")) && bar.close());
  });
  document.addEventListener("keydown", (e) => e.key === "Escape" && bars.forEach((bar) => bar.close()));

  App.FilterBar = FilterBar;
})((window.TNCN = window.TNCN || {}));
