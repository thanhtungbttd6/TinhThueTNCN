# Quản lý Thuế TNCN

Phần mềm tính thuế thu nhập cá nhân từ bảng lương hằng tháng cho sĩ quan (SQ) và quân nhân chuyên nghiệp (CN). Phần mềm chạy hoàn toàn trên trình duyệt, không cần cài đặt và không cần mạng.

## Mở phần mềm

1. Tải hoặc `git pull` toàn bộ thư mục về máy.
2. Mở `index.html` bằng Google Chrome hoặc Microsoft Edge bản mới. Trên Windows có thể chạy `Mo_ung_dung.bat`.
3. Muốn có biểu tượng trên màn hình nền, chạy `Tao_bieu_tuong_ung_dung.bat` một lần. Nếu chuyển thư mục sang nơi khác thì chạy lại.

Hoặc dùng bản cài `.exe` cho Windows 10, 11 (64-bit), xem phần dưới. Dữ liệu của bản cài và của trình duyệt nằm riêng; muốn chuyển qua lại thì dùng **Tải bản sao lưu** và **Khôi phục từ file**.

## Bản cài Windows và license key

Bản cài chạy trong cửa sổ riêng và chỉ mở được khi có license key của đúng máy đó. Mở `index.html` từ mã nguồn thì không hỏi key.

**Tạo bộ cài:** cài [Node.js](https://nodejs.org/) một lần, rồi bấm đúp `dong-goi.bat`. Kết quả là `dist\CaiDat-ThueTNCN-1.2.0.exe`. Khách không cần quyền quản trị. Cài đè bản mới thì dữ liệu và key vẫn giữ nguyên.

**Cấp key:**

1. Khách mở phần mềm lần đầu, bấm **Sao chép** rồi gửi UUID.
2. Người cấp mở `Cap_license.html` bằng Chrome hoặc Edge, dán UUID, bấm **Tạo key**.
3. Gửi khách dòng key hoặc file `license.key`. Khách dán vào rồi bấm **Kích hoạt**.

`Cap_license.html` và `khoa-bi-mat.txt` chứa khóa bí mật, nằm ngoài repo. Không gửi cho ai, không đưa lên GitHub và cất thêm một bản ở nơi khác. Mất khóa thì không cấp thêm được key cho các bản đã gửi.

Không chạy `license-tool.js init` với thư mục khóa khác: lệnh này đổi khóa công khai trong `desktop/public-key.js`, làm các key đã cấp không dùng được cho bộ cài tạo sau đó.

## Quy trình sử dụng

1. Chọn năm quyết toán ở màn hình chào. Mỗi năm là một bộ dữ liệu riêng.
2. Vào **Nhập bảng lương**, chọn tháng, chọn file Excel, bấm **Đối chiếu và lưu**. Kiểm tra người mới về, người chuyển đi rồi đánh dấu xác nhận để lưu. Có nhiều tháng thì bấm **Nhập cả thư mục**.
3. Xem kết quả ở **Thuế theo tháng** và **Quyết toán năm**. Bấm vào một dòng để xem chi tiết các khoản.
4. Bấm **Xuất Excel**, nhập thông tin đơn vị, địa danh, ngày và ba chữ ký. File chỉ gồm danh sách đang lọc.
5. Vào **Cấu hình** để sửa mức giảm trừ, biểu thuế, sao lưu hoặc khôi phục dữ liệu.

## File bảng lương

Phần mềm đọc `.xlsx`, `.xls` (Excel 97-2003) và `.xls` dạng XML Spreadsheet 2003. File cần có hai trang tính `SQ-New` và `CN-New`, tiêu đề cột nằm trong 4 dòng đầu, dữ liệu bắt đầu từ dòng 5. Cột được tìm theo tên, không theo vị trí.

| Dữ liệu | Tên cột được nhận diện |
|---|---|
| Số thứ tự, họ tên, đơn vị | `STT`; `Họ và tên`; `Đơn vị` hoặc `ĐV` (không bắt buộc) |
| Lương, phụ cấp của SQ | `Lương cấp bậc` + `P.cấp chức vụ` + `P.cấp công vụ 25%` |
| Lương, phụ cấp của CN | `Lương cấp bậc` + `P.cấp TNVK %` + `P.cấp công vụ 25%` |
| Thưởng | Mọi cột tên `Thưởng…`, `Tiền thưởng…` hoặc `TT95…`, đặt ở đâu cũng được, kể cả cuối bảng. Cột `Khen thưởng` không được cộng |
| Bảo hiểm | `BHXH`, `BHYT` |
| Người phụ thuộc | `Số người giảm trừ`, `Số người phụ thuộc` hoặc `NPT` |

Số lưu dạng chữ được đọc theo cách viết Việt Nam: `15.000` là mười lăm nghìn, `1.600.000,5` là một triệu sáu trăm nghìn phẩy năm. Ô không đọc được sẽ báo thiếu số liệu, không tự coi là 0.

### Nhập cả thư mục

Bấm **Nhập cả thư mục** ở màn hình **Nhập bảng lương** và chọn thư mục chứa các file lương, kể cả file trong thư mục con. Trình duyệt có thể hỏi có muốn "tải lên" các file không; phần mềm chỉ đọc file ngay trên máy, không gửi đi đâu.

Tháng được đọc từ tên file (`Luong_thang_01_2026`, `T1-2026`, `01-2026`) và từ nội dung file. File không ghi tháng thì phải tự chọn và xác nhận. Tháng đã có dữ liệu được giữ nguyên, trừ khi chọn **Thay cả các tháng đã có dữ liệu**.

### Khi nào phần mềm không cho nhập

Số liệu chỉ lấy từ file lương, không sửa được trong phần mềm. File có một trong các lỗi sau phải sửa rồi nhập lại:

- Trang tính không đặt đúng tên `SQ-New`, `CN-New` (đúng cả chữ hoa, chữ thường).
- Trùng họ tên trong cùng một danh sách. Hai người thật trùng tên thì ghi thêm để phân biệt, ví dụ "Nguyễn Văn A (1)", "Nguyễn Văn A (2)", và ghi giống nhau ở mọi tháng.
- Có tiền lương nhưng thiếu họ tên, hoặc ô bị lỗi công thức.
- Tháng, năm trong file khác với tháng, năm đang nhập.

Từ dòng "Cộng" trở xuống không được nhập. Một người có tên ở CN rồi chuyển sang SQ (hoặc ngược lại) thì phần mềm hỏi là một người hay hai người.

## Chạy thử với dữ liệu mẫu

Thư mục `du-lieu-mau/` có dữ liệu giả của năm 2026, không phải người thật:

1. Vào **Cấu hình**, bấm **Khôi phục từ file** và chọn `Du_lieu_mau_2026_11_thang.json`. Toàn bộ dữ liệu đang có trên máy sẽ được thay bằng dữ liệu mẫu, nên hãy sao lưu trước nếu còn cần.
2. Vào **Nhập bảng lương**, chọn tháng 12, chọn file `Luong_thang_12_2026.xlsx`, đối chiếu rồi lưu.
3. Mở **Quyết toán năm** để xem kết quả đủ 12 tháng.

Để thử nhập cả thư mục, bấm **Nhập cả thư mục** rồi chọn chính thư mục `du-lieu-mau/`: có đủ bảng lương 12 tháng.

## Cách tính thuế

- Thu nhập chịu thuế = lương, phụ cấp + thưởng + thu nhập khác.
- Thu nhập tính thuế = thu nhập chịu thuế − giảm trừ bản thân − giảm trừ người phụ thuộc − BHXH, BHYT − giảm trừ khác.
- Thuế tính lũy tiến từng phần. Quyết toán năm dùng ngưỡng tháng nhân 12.
- Khi quyết toán, giảm trừ bản thân luôn tính đủ 12 tháng. Người phụ thuộc tính theo từng tháng trong bảng lương.
- Bảng theo tháng: cột "Đã nộp" luôn bằng 0, số thuế của tháng hiện ở cột "Còn phải nộp".
- Bảng quyết toán năm: cột "Đã nộp" là tổng thuế đã tính cho từng tháng, cột "Hoàn thuế" = đã nộp − thuế phải nộp cả năm, để trống nếu là số âm. Chỉ hiện khi đã nhập đủ 12 tháng. Số này đúng khi thuế từng tháng đã thực sự được khấu trừ và nộp đủ.
- Người chuyển từ CN sang SQ (hoặc ngược lại) trong năm được quyết toán chung, trừ khi cán bộ xác nhận là hai người khác nhau. Có tên ở cả hai danh sách trong cùng tháng thì luôn là hai người.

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

Không có bước build và không có thư viện chạy kèm. Mỗi lần đẩy mã, GitHub Actions tạo bộ cài và cài thử trên Windows. Kiểm thử cần Node.js 20 trở lên:

```bash
npm test            # kiểm thử phần tính thuế, đọc và ghi Excel
npm run test:e2e    # chạy thử trên trình duyệt, cần có Playwright
npm run sample      # tạo lại dữ liệu mẫu
npm ci              # cài Electron, chỉ cần khi đóng gói hoặc chạy hai lệnh dưới
npm run test:desktop  # thử màn hình kích hoạt và trang cấp key
npm run build       # tạo bộ cài .exe
```

Quy ước mã nguồn nằm ở [CLAUDE.md](CLAUDE.md). Lịch sử thay đổi nằm ở [CHANGELOG.md](CHANGELOG.md).
