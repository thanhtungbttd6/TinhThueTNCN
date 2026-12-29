# CLAUDE.md

Hướng dẫn cho Claude Code khi làm việc trong repo này. Trả lời người dùng bằng tiếng Việt.

## Dự án

Phần mềm tính thuế TNCN từ bảng lương, chạy offline bằng cách mở thẳng `index.html` qua `file://`. HTML, CSS và JavaScript thuần, không build, không thư viện chạy kèm.

## Lệnh

```bash
npm test            # node --test, không cần cài gì
npm run test:e2e    # Playwright, mở index.html qua file://
npm run sample      # tạo lại du-lieu-mau/ từ tools/make-sample.js
npm run test:desktop  # màn hình kích hoạt và trang cấp key, cần npm ci
npm run build       # bộ cài .exe cho Windows, cần npm ci
```

## Ràng buộc bắt buộc

- **Phải chạy được qua `file://`.** Không dùng ES module (`type="module"`, `import`), `fetch`, web worker hay file SVG sprite bên ngoài, vì trình duyệt chặn các thứ này trên `file://`.
- **CSP trong `index.html`** cấm script và style inline. Không viết thuộc tính `style="..."` hay `onclick="..."` trong HTML; dùng class, hoặc `el.style.x` trong JavaScript.
- **Không gọi mạng.** Font và hình nằm trong `assets/`.
- **Không đưa dữ liệu thật vào repo**: bảng lương, họ tên, file sao lưu. Dữ liệu thử phải là dữ liệu giả.
- **Không ghi tên đơn vị** trong giao diện, mã nguồn hoặc tài liệu. Cột "Đơn vị" lấy từ bảng lương thì được giữ.

## Cấu trúc

Mỗi file JavaScript là một IIFE gắn vào đối tượng chung `window.TNCN` (tham số `App`). Thứ tự thẻ `<script>` trong `index.html` là thứ tự phụ thuộc; thêm file mới thì thêm thẻ vào đó.

| Thư mục | Nội dung |
|---|---|
| `js/core/` | Hằng số và tham số thuế (`config`), tiện ích và đọc số (`utils`), lưu trữ (`storage`), trạng thái (`state`), so danh sách giữa các tháng (`roster`) |
| `js/tax/` | Công thức thuế tháng và năm; hàm thuần, không đụng DOM |
| `js/excel/` | Đọc `.xlsx`, `.xls`; nhận diện cột bảng lương; ghi và xuất `.xlsx` |
| `js/ui/` | Icon, hộp thoại, âm thanh, bộ lọc đơn vị, bảng, thẻ tháng, đối chiếu trước khi lưu, thông tin báo cáo |
| `js/views/` | Từng màn hình; `js/app.js` khởi động và điều hướng |
| `css/` | `tokens` (màu, font), `base`, `layout`, `components`, `tables`, `views` |
| `desktop/` | Vỏ Electron của bản `.exe`: cửa sổ, UUID của máy, kiểm tra license key, màn hình kích hoạt |
| `tools/license/` | Công cụ tạo khóa và trang cấp key cho người cung cấp phần mềm |
| `tools/`, `du-lieu-mau/` | Script tạo dữ liệu mẫu và kết quả của nó; toàn bộ là dữ liệu giả |
| `tests/` | `unit/` chạy bằng `node:test`; `e2e/` chạy bằng Playwright |

## License key

- Chỉ bản đóng gói hỏi key. Key là chữ ký Ed25519 trên UUID của máy; ứng dụng chỉ chứa khóa công khai (`desktop/public-key.js`).
- Khóa bí mật và trang `Cap_license.html` nằm ngoài repo. Không bao giờ đưa vào Git, bộ cài hay nhật ký.
- Không đổi `desktop/public-key.js` hoặc nội dung được ký trong `desktop/license-key.js`: các key đã cấp sẽ hỏng.

## Quy ước

- Mọi chuỗi từ file Excel hoặc người dùng phải qua `esc()` trước khi vào `innerHTML`. Trong bảng, ô là chuỗi sẽ được escape; ô chứa HTML phải bọc `{ html: "..." }`.
- Số lưu dạng chữ phải đọc bằng `parseNumber()`, không dùng `Number()` trực tiếp. `Number("15.000")` ra 15.
- Thiếu số liệu là `null`, không phải 0. Người thiếu số liệu không được tính thuế và không cộng vào dòng tổng.
- Màu lấy từ biến trong `css/tokens.css`. Icon lấy từ `js/ui/icons.js`, gọi bằng `icon("ten")`.
- Đổi công thức hoặc tham số thuế thì phải sửa test trong `tests/unit/tax.test.js` và `docs/CAN_CU_PHAP_LY.md`, kèm nguồn.
- Đổi cấu trúc dữ liệu lưu thì sửa `sanitizeState()` để bản sao lưu cũ vẫn khôi phục được.
- Số liệu chỉ lấy từ file lương, không cho sửa trong giao diện. Lỗi chặn nhập và cảnh báo nằm ở `js/excel/payroll-check.js`; mọi đường lưu bảng lương phải qua `App.reviewAndSave()`.
- So họ tên bằng `App.nameKey()`. Trùng tên trong cùng SQ hoặc CN là lỗi; trùng giữa SQ và CN là hợp lệ.
- Mọi file Excel xuất ra đi qua `App.exportReport()` để có phần đầu văn bản và ba chữ ký. Không điền sẵn tên đơn vị, địa danh, người ký.
- Màn hình có thay đổi chưa lưu phải có `canLeave()` và `hasUnsaved()`.
- Giao diện gọi người dùng là "Đồng chí". Chú thích viết cho cán bộ chuyên môn, tránh từ kỹ thuật.

## Trước khi đẩy code

Chạy `npm test` và `npm run test:e2e` (thêm `npm run test:desktop` khi sửa `desktop/` hoặc `tools/license/`), xem ảnh chụp màn hình khi có sửa giao diện, cập nhật `CHANGELOG.md` và `VERSION.txt`.
