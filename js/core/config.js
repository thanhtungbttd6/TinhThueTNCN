/* Hằng số của ứng dụng và tham số thuế theo năm.
   Căn cứ và nguồn của các tham số thuế: docs/CAN_CU_PHAP_LY.md */
(function (App) {
  "use strict";

  App.VERSION = "2.0.0";
  App.APP_NAME = "Quản lý Thuế TNCN";

  App.MONTHS = Array.from({ length: 12 }, (_, i) => `Tháng ${String(i + 1).padStart(2, "0")}`);
  App.TYPES = ["SQ", "CN"];
  App.TYPE_NAMES = { SQ: "Sĩ quan", CN: "Quân nhân chuyên nghiệp" };

  /* Các cột cộng thành "Lương, phụ cấp" của từng trang tính. key là tên cột đã bỏ dấu và ký tự đặc biệt. */
  App.PAYROLL_SHEETS = {
    SQ: {
      sheet: "SQ-New",
      salary: [
        { label: "Lương cấp bậc", key: "luongcapbac" },
        { label: "P.cấp chức vụ", key: "pcapchucvu" },
        { label: "P.cấp công vụ 25%", key: "pcapcongvu" },
      ],
    },
    CN: {
      sheet: "CN-New",
      salary: [
        { label: "Lương cấp bậc", key: "luongcapbac" },
        { label: "P.cấp TNVK %", key: "pcaptnvk" },
        { label: "P.cấp công vụ 25%", key: "pcapcongvu" },
      ],
    },
  };

  const TAX_2025 = {
    self: 11000000,
    dependent: 4400000,
    brackets: [
      { limit: 5000000, rate: 5 },
      { limit: 10000000, rate: 10 },
      { limit: 18000000, rate: 15 },
      { limit: 32000000, rate: 20 },
      { limit: 52000000, rate: 25 },
      { limit: 80000000, rate: 30 },
      { limit: null, rate: 35 },
    ],
  };
  const TAX_2026 = {
    self: 15500000,
    dependent: 6200000,
    brackets: [
      { limit: 10000000, rate: 5 },
      { limit: 30000000, rate: 10 },
      { limit: 60000000, rate: 20 },
      { limit: 100000000, rate: 30 },
      { limit: null, rate: 35 },
    ],
  };

  /* selfBasis: "year"   = quyết toán năm giảm trừ bản thân đủ 12 tháng
                "months" = chỉ tính số tháng có dữ liệu lương */
  App.defaultTaxConfig = function (year) {
    const base = Number(year) <= 2025 ? TAX_2025 : TAX_2026;
    return {
      self: base.self,
      dependent: base.dependent,
      otherDeduction: 0,
      selfBasis: "year",
      brackets: base.brackets.map((b) => ({ ...b })),
    };
  };

  /* Số thuế còn phải nộp sau quyết toán từ mức này trở xuống được miễn. */
  App.SETTLEMENT_WAIVER = 50000;
})((window.TNCN = window.TNCN || {}));
