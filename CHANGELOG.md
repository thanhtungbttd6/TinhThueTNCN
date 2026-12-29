# Lịch sử thay đổi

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
