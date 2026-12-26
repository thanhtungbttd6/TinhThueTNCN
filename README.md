# Quản lý Thuế TNCN

Phần mềm tính thuế thu nhập cá nhân từ bảng lương hằng tháng cho sĩ quan (SQ) và quân nhân chuyên nghiệp (CN). Phần mềm chạy hoàn toàn trên trình duyệt, không cần cài đặt và không cần mạng.

## Mở phần mềm

1. Tải hoặc `git pull` toàn bộ thư mục về máy.
2. Mở `index.html` bằng Google Chrome hoặc Microsoft Edge bản mới. Trên Windows có thể chạy `Mo_ung_dung.bat`.
3. Muốn có biểu tượng trên màn hình nền, chạy `Tao_bieu_tuong_ung_dung.bat` một lần. Nếu chuyển thư mục sang nơi khác thì chạy lại.

## Quy trình sử dụng

1. Chọn năm quyết toán ở màn hình chào. Mỗi năm là một bộ dữ liệu riêng.
2. Vào **Nhập bảng lương**, chọn tháng, chọn file Excel, kiểm tra danh sách rồi xác nhận lưu.
3. Xem kết quả ở **Thuế theo tháng** và **Quyết toán năm**. Bấm vào một dòng để xem chi tiết các khoản.
4. Xuất Excel theo mẫu 18 cột khi cần báo cáo.
5. Vào **Cấu hình** để sửa mức giảm trừ, biểu thuế, sao lưu hoặc khôi phục dữ liệu.

## File bảng lương

Phần mềm đọc `.xlsx`, `.xls` (Excel 97-2003) và `.xls` dạng XML Spreadsheet 2003. File cần có hai trang tính `SQ-New` và `CN-New`, tiêu đề cột nằm trong 4 dòng đầu, dữ liệu bắt đầu từ dòng 5. Cột được tìm theo tên, không theo vị trí.

| Dữ liệu | Tên cột được nhận diện |
|---|---|
| Số thứ tự, họ tên, đơn vị | `STT`; `Họ và tên`; `Đơn vị` hoặc `ĐV` (không bắt buộc) |
| Lương, phụ cấp của SQ | `Lương cấp bậc` + `P.cấp chức vụ` + `P.cấp công vụ 25%` |
| Lương, phụ cấp của CN | `Lương cấp bậc` + `P.cấp TNVK %` + `P.cấp công vụ 25%` |
| Thưởng | Mọi cột có tên bắt đầu bằng `Thưởng` |
| Bảo hiểm | `BHXH`, `BHYT` |
| Người phụ thuộc | `Số người giảm trừ`, `Số người phụ thuộc` hoặc `NPT` |

Số lưu dạng chữ được đọc theo cách viết Việt Nam: `15.000` là mười lăm nghìn, `1.600.000,5` là một triệu sáu trăm nghìn phẩy năm. Ô không đọc được sẽ báo thiếu số liệu, không tự coi là 0.

## Chạy thử với dữ liệu mẫu

Thư mục `du-lieu-mau/` có dữ liệu giả của năm 2026, không phải người thật:

1. Vào **Cấu hình**, bấm **Khôi phục từ file** và chọn `Du_lieu_mau_2026_11_thang.json`. Toàn bộ dữ liệu đang có trên máy sẽ được thay bằng dữ liệu mẫu, nên hãy sao lưu trước nếu còn cần.
2. Vào **Nhập bảng lương**, chọn tháng 12, chọn file `Luong_thang_12_2026.xlsx` rồi xác nhận lưu.
3. Mở **Quyết toán năm** để xem kết quả đủ 12 tháng.

## Cách tính thuế

- Thu nhập chịu thuế = lương, phụ cấp + thưởng + thu nhập khác.
- Thu nhập tính thuế = thu nhập chịu thuế − giảm trừ bản thân − giảm trừ người phụ thuộc − BHXH, BHYT − giảm trừ khác.
- Thuế tính lũy tiến từng phần. Quyết toán năm dùng ngưỡng tháng nhân 12.
- Khi quyết toán, giảm trừ bản thân luôn tính đủ 12 tháng. Người phụ thuộc tính theo từng tháng trong bảng lương.
- Cột "Đã nộp" luôn bằng 0. Toàn bộ số thuế cần nộp hiện ở cột "Còn phải nộp".
- Người chuyển từ CN sang SQ (hoặc ngược lại) trong năm được gộp thành một người nếu cùng họ tên và không trùng tháng.

| | Năm 2025 | Từ năm 2026 |
|---|---|---|
| Giảm trừ bản thân | 11.000.000 đồng/tháng | 15.500.000 đồng/tháng |
| Giảm trừ mỗi người phụ thuộc | 4.400.000 đồng/tháng | 6.200.000 đồng/tháng |
| Biểu thuế | 7 bậc, 5% đến 35% | 5 bậc, 5% đến 35% |

Văn bản áp dụng, nguồn tra cứu và các điểm cần cơ quan tài chính xác nhận nằm ở [docs/CAN_CU_PHAP_LY.md](docs/CAN_CU_PHAP_LY.md).

## Dữ liệu và bảo mật

- Dữ liệu chỉ nằm trong trình duyệt của máy đang dùng (IndexedDB) và **chưa được mã hóa**. Xóa dữ liệu duyệt web có thể làm mất dữ liệu, nên hãy sao lưu thường xuyên.
- File sao lưu và file Excel có thông tin cá nhân và tiền lương. Không đưa các file này lên GitHub. Riêng `du-lieu-mau/` là dữ liệu giả nên có trong repo.

## Dành cho người phát triển

Không có bước build và không có thư viện chạy kèm. Kiểm thử cần Node.js 20 trở lên:

```bash
npm test            # kiểm thử phần tính thuế, đọc và ghi Excel
npm run test:e2e    # chạy thử trên trình duyệt, cần có Playwright
npm run sample      # tạo lại dữ liệu mẫu
```

Quy ước mã nguồn nằm ở [CLAUDE.md](CLAUDE.md). Lịch sử thay đổi nằm ở [CHANGELOG.md](CHANGELOG.md).
