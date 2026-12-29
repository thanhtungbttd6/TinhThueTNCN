# Lịch sử thay đổi

## 1.1.1 (29/12/2026)

- Nhận cột thưởng ở cuối bảng lương với nhiều cách đặt tên: "Thưởng TT95", "Tiền thưởng", "TT95". Có cả cột chi tiết và cột tổng thì chỉ cộng cột chi tiết.
- Màn hình nhập hiện tổng thưởng đã đọc để đối chiếu trước khi lưu. Cột "Khen thưởng" không được cộng, chỉ liệt kê.
- Sửa lỗi file `.xls`: ô công thức bị lỗi (`#N/A`, `#VALUE!`…) được tính là 0; nay báo thiếu số liệu như file `.xlsx`.
- Thẻ tháng: số liệu "So với tháng trước" nằm ở dòng riêng.

## 1.1.0 (29/12/2026)

- Quyết toán năm: cột "Đã nộp" là tổng thuế đã tính cho từng tháng; cột cuối đổi thành "Hoàn thuế", bằng đã nộp trừ phải nộp, để trống nếu là số âm. Áp dụng cho bảng, phần chi tiết và file Excel. Bảng theo tháng giữ nguyên.
- Nhập cùng lúc cả thư mục bảng lương: tự nhận tháng từ tên file, cho kiểm tra rồi lưu một lần.
- Bỏ ghi chú miễn 50.000 đồng khi quyết toán vì bảng năm không còn cột "Còn phải nộp".
- Dữ liệu mẫu có thêm bảng lương Excel của tháng 1 đến tháng 11.

## 1.0.1 (29/12/2026)

- Thẻ tháng ở "Nhập bảng lương" và "Thuế theo tháng" ghi rõ từng con số là gì, kèm dòng chú thích bên dưới.
- Bổ sung căn cứ giảm trừ bản thân khi quyết toán năm và lý do thuế cả năm khác tổng thuế 12 tháng.
- Bản cài không còn thử tải từ điển kiểm tra chính tả khi máy có mạng.

## 1.0.0 (26/12/2026)

Bản phát hành chính thức đầu tiên. Các số phiên bản dùng trước đó là bản thử, chi tiết nằm trong lịch sử git.

### Bản cài Windows
- Bộ cài `.exe`, phần mềm chạy trong cửa sổ riêng, không có thanh trình duyệt, không cần mạng.
- License key gắn với UUID của máy. Chép phần mềm hoặc dữ liệu sang máy khác thì phải có key của máy đó.

### Tính thuế
- Tính thuế tháng và quyết toán năm theo biểu 5 bậc và mức giảm trừ từ 2026; năm 2025 dùng biểu 7 bậc.
- Quyết toán năm luôn giảm trừ bản thân đủ 12 tháng. Giảm trừ khác nhập cho từng người, từng tháng.
- Cột "Đã nộp" luôn bằng 0, số thuế cần nộp hiện ở "Còn phải nộp". Từ 50.000 đồng trở xuống được đánh dấu miễn khi quyết toán.
- Người đổi thành phần CN, SQ giữa năm được gộp thành một người.
- Phụ cấp trách nhiệm và 15% UBKTĐ là khoản không chịu thuế.

### Bảng lương và danh sách
- Đọc `.xlsx`, `.xls`; liệt kê các khoản không cộng vào thu nhập chịu thuế để đối chiếu.
- Bảng thuế dạng gọn và dạng đủ 18 cột, thanh kéo ngang nằm phía trên; xuất Excel theo mẫu 18 cột.
- Dữ liệu mẫu năm 2026: 11 tháng đã nhập và bảng lương tháng 12.
