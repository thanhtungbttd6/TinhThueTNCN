# Lịch sử thay đổi

## 2.2.0 (26/12/2026)

- Thanh kéo ngang của các danh sách nằm phía trên bảng, chỉ hiện khi bảng rộng hơn khung.
- Cột "Đã nộp" luôn bằng 0, số thuế cần nộp hiện ở "Còn phải nộp". Bỏ ô nhập tiền thuế đã nộp và phần báo nộp thừa.

## 2.1.0 (26/12/2026)

- Quyết toán năm luôn giảm trừ bản thân đủ 12 tháng. Bỏ lựa chọn tính theo số tháng có lương.
- Bỏ "Giảm trừ khác mặc định" áp cho mọi người. Giảm trừ khác chỉ nhập cho từng người, từng tháng.
- Bỏ thông báo về dữ liệu cũ ở màn hình chào. "Xóa toàn bộ dữ liệu" xóa luôn dữ liệu do các bản trước 2.0 để lại trên trình duyệt.
- Ghi nhận phụ cấp trách nhiệm và 15% UBKTĐ là khoản không chịu thuế.
- Thêm dữ liệu mẫu năm 2026: 11 tháng đã nhập và bảng lương tháng 12.

## 2.0.0 (26/12/2026)

### Giao diện
- Màu, font, icon, logo và hình minh họa mới. Bỏ mọi chỗ ghi tên đơn vị.
- Bảng thuế có dạng gọn 9 cột, vừa màn hình; bấm vào dòng để xem từng khoản. Dạng đủ 18 cột vẫn có, và file Excel vẫn theo mẫu 18 cột.
- Tách "Quyết toán năm" và "Danh sách trong năm" thành hai mục riêng. Kéo thả được file bảng lương.

### Tính thuế
- Quyết toán năm mặc định giảm trừ bản thân đủ 12 tháng; có thể đổi lại theo số tháng có lương trong Cấu hình.
- Người có thu nhập tính thuế năm âm nhưng đã nộp thuế trong năm được hiện số nộp thừa.
- Đánh dấu "được miễn" khi số thuế phải nộp thêm sau quyết toán từ 50.000 đồng trở xuống.
- Người đổi thành phần CN, SQ giữa năm được gộp thành một người, tránh giảm trừ bản thân hai lần.

### Sửa lỗi
- Số lưu dạng chữ như `15.000` từng bị đọc thành 15 đồng; `1.600.000` từng bị báo thiếu số liệu.
- Bảng thuế từng hiện mã HTML thay cho chữ báo thiếu số liệu.
- Khung cấu hình từng ghi sai khoảng của các bậc thuế.

### Nhập bảng lương
- Liệt kê các khoản có tiền trong file nhưng không cộng vào thu nhập chịu thuế, để đối chiếu.
- Dòng có lương nhưng bỏ trống họ tên được đặt tên tạm theo STT kèm cảnh báo, thay vì bị bỏ qua.

### Dữ liệu và mã nguồn
- Bản mới bắt đầu với dữ liệu trống. Màn hình chào nhắc xóa dữ liệu của bản cũ nếu còn trên trình duyệt. Bản sao lưu cũ vẫn khôi phục được.
- Chia mã nguồn thành các file nhỏ theo chức năng, thêm kiểm thử tự động.
- Bỏ hộp thoại xác nhận thừa sau khi đọc và lưu file.

## Trước 2.0

Các bản V3 đến V4.15 và 1.0.0 (r1 đến r9) xây dựng phần đọc `.xlsx`, `.xls` không cần thư viện, tính thuế tháng, tổng hợp năm, lọc theo đơn vị và xuất Excel 18 cột. Chi tiết nằm trong lịch sử git của `README.md`.
