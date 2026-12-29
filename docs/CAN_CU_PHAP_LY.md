# Căn cứ pháp lý của cách tính thuế

Tra cứu ngày 26/12/2026; Điều 48 và Điều 51 Nghị định 253/2026 tra lại trên Công báo ngày 29/12/2026. Phần lớn nội dung được đọc qua các trang tóm tắt và dẫn lại văn bản, chưa đối chiếu với bản gốc trên Công báo. Trước khi dùng số liệu để quyết toán chính thức, cần cơ quan tài chính xác nhận.

## Văn bản áp dụng

| Văn bản | Nội dung dùng trong phần mềm |
|---|---|
| Luật Thuế TNCN 109/2025/QH15 | Biểu thuế 5 bậc cho tiền lương, tiền công từ kỳ tính thuế 2026 |
| Nghị quyết 110/2025/UBTVQH15 | Giảm trừ 15,5 triệu đồng/tháng cho bản thân, 6,2 triệu đồng/tháng cho mỗi người phụ thuộc từ kỳ tính thuế 2026 |
| Nghị định 253/2026/NĐ-CP | Quy định chi tiết Luật 109/2025, hiệu lực 01/7/2026; tiền lương áp dụng cho cả kỳ tính thuế 2026 |
| Nghị định 252/2026/NĐ-CP | Miễn số thuế phải nộp thêm sau quyết toán từ 50.000 đồng trở xuống |
| Thông tư 87/2026/TT-BTC | Hướng dẫn Luật 109/2025, thay Thông tư 111/2013/TT-BTC, hiệu lực 01/7/2026 |
| Thông tư liên tịch 212/2013/TTLT-BTC-BQP | Khoản nào của người hưởng lương thuộc Bộ Quốc phòng là thu nhập chịu thuế |
| Nghị quyết 954/2020/UBTVQH14 | Giảm trừ 11 và 4,4 triệu đồng/tháng, dùng cho năm 2025 cùng biểu 7 bậc cũ |

## Áp dụng vào công thức

**Biểu thuế từ 2026 (thu nhập tính thuế theo tháng):** đến 10 triệu 5%; trên 10 đến 30 triệu 10%; trên 30 đến 60 triệu 20%; trên 60 đến 100 triệu 30%; trên 100 triệu 35%. Quyết toán năm nhân các ngưỡng với 12.

**Giảm trừ bản thân khi quyết toán:** Điều 48 Nghị định 253/2026 cho giảm trừ đủ 12 tháng khi quyết toán nếu trong năm chưa giảm trừ đủ. Phần mềm luôn tính theo cách này, không có lựa chọn khác.

Điểm b khoản 1 Điều 48 ghi người chưa giảm trừ hoặc giảm trừ chưa đủ 12 tháng thì "được giảm trừ đủ 12 tháng khi thực hiện quyết toán thuế theo quy định". Vì vậy năm 2026 mọi cá nhân cư trú được trừ 15,5 × 12 = 186 triệu đồng, kể cả người chỉ có lương vài tháng. Riêng người nước ngoài tính từ tháng đến tới tháng rời Việt Nam (điểm c).

Mức 186 triệu áp dụng một lần cho toàn bộ thu nhập từ tiền lương trong năm của một người. Người có lương ở nơi khác trong các tháng còn lại phải cộng cả phần đó khi quyết toán, nên kết quả tính từ bảng lương của riêng đơn vị chưa phải số cuối cùng.

**Vì sao thuế cả năm thường thấp hơn tổng thuế 12 tháng:** thuế từng tháng là số tạm tính. Tháng có thu nhập thấp hơn mức giảm trừ thì thuế bằng 0 và phần giảm trừ chưa dùng hết bị bỏ; khi quyết toán, phần đó được bù cho các tháng có thưởng. Người có lương dưới 12 tháng còn được trừ thêm cho các tháng không có lương. Phần đã khấu trừ vượt quá thuế cả năm là tiền nộp thừa, được hoàn hoặc bù trừ vào kỳ sau (Điều 51).

**Giảm trừ người phụ thuộc:** tính theo số tháng thực tế, bằng tổng số người phụ thuộc ghi trong bảng lương từng tháng.

**Đã nộp (cột 17) và cột 18:** ở bảng tháng, đã nộp bằng 0 và cột 18 là số còn phải nộp, bằng cột 16. Ở bảng năm, theo yêu cầu của người dùng, đã nộp là tổng thuế phần mềm đã tính cho từng tháng và cột 18 là số hoàn thuế, bằng cột 17 trừ cột 16, để trống nếu âm hoặc chưa nhập đủ 12 tháng. Phần mềm không theo dõi việc nộp thực tế: nếu đơn vị khấu trừ khác số đã tính thì số hoàn thực tế cũng khác.

**Số thuế nhỏ:** quy định miễn số phải nộp thêm từ 50.000 đồng trở xuống không ảnh hưởng tới bảng năm, vì bảng năm không có cột số phải nộp thêm.

**Khoản cộng vào thu nhập chịu thuế:** khoản 2 Điều 2 Thông tư liên tịch 212/2013 coi mọi phụ cấp là thu nhập chịu thuế, trừ các khoản được liệt kê. Đối chiếu với các cột trong bảng lương:

| Cột | Cách xử lý | Lý do |
|---|---|---|
| Lương cấp bậc, chức vụ, công vụ, thâm niên vượt khung | Cộng | Không nằm trong danh sách loại trừ |
| Thưởng | Cộng | Chỉ loại trừ thưởng kèm danh hiệu, giải thưởng, sáng kiến theo luật |
| Thâm niên nghề (PC-QP) | Không cộng | Điểm a.2 |
| Phụ cấp đặc thù quân sự | Không cộng | Điểm a.7, a.8 |
| Phụ cấp kiêm nhiệm chức danh lãnh đạo | Không cộng | Điểm a.6 |
| Phụ cấp trách nhiệm | Không cộng | Người dùng xác nhận ngày 26/12/2026 là khoản không chịu thuế. Danh sách chỉ nêu rõ phụ cấp trách nhiệm của ngành cơ yếu. Cột "Mức chịu thuế" trong mẫu bảng lương không cộng khoản này |
| 15% UBKTĐ | Không cộng | Người dùng xác nhận ngày 26/12/2026 là khoản không chịu thuế. Không thấy nêu trong danh sách. Mẫu bảng lương không cộng khoản này |

Khoản 3 Điều 8 Nghị định 253/2026 cũng loại "trợ cấp, phụ cấp quốc phòng, an ninh; trợ cấp, phụ cấp đối với lực lượng vũ trang" khỏi thu nhập chịu thuế, nhưng nguồn đã đọc không liệt kê từng khoản. Chưa xác định được Thông tư liên tịch 212/2013 còn hiệu lực đầy đủ hay đã có văn bản thay thế.

## Chưa đưa vào phần mềm

- Giảm trừ y tế (tối đa 23 triệu đồng/năm) và giáo dục (tối đa 24 triệu đồng/năm) theo Điều 49 Nghị định 253/2026. Khoản này cần hóa đơn và cá nhân phải tự quyết toán, không ủy quyền cho đơn vị.
- Kiểm tra điều kiện của người phụ thuộc. Phần mềm dùng đúng số người ghi trong bảng lương.

## Nguồn

- Biểu thuế và giảm trừ 2026: [Thư viện Pháp luật](https://thuvienphapluat.vn/ma-so-thue/phap-luat-thue/cong-thuc-tinh-thue-tncn-theo-bieu-thue-luy-tien-5-bac-moi-nhat-2026-80072-216563.html)
- Giảm trừ gia cảnh, ví dụ tính thuế: [ECN](https://ecn.net.vn/tin-tuc/giam-tru-gia-canh-2026-nghi-dinh-253)
- Nghị định 253/2026: [Công báo số 402, 16/7/2026](https://congbaocdn.chinhphu.vn/180507251028987904/2026/7/16/469959-1784171413_v1_1784174315_signed.pdf), [Xây dựng chính sách, chinhphu.vn](https://xaydungchinhsach.chinhphu.vn/quy-dinh-giam-tru-gia-canh-119260703144038062.htm), [MAN](https://thue.man.net.vn/en/nghi-dinh-253-2026/), [LT Group](https://ltgroup.com.vn/ban-tin-thue-07-2026-nghi-dinh-253-2026-nd-cp-thue-tncn/)
- Phụ cấp không tính thuế: [Thư viện Pháp luật](https://thuvienphapluat.vn/lao-dong-tien-luong/chi-tiet-13-khoan-phu-cap-tro-cap-khong-tinh-thue-tncn-moi-nhat-theo-nghi-dinh-253-250934-62386.html)
- Tiền thưởng: [ACAC](https://acac.vn/cac-khoan-tien-thuong-khong-tinh-thue-tncn/)
- Ngưỡng 50.000 đồng: [Luật Nguyễn](https://luatnguyen.vn/ho-tro-phap-luat/tu-01-7-2026-thay-doi-cach-quyet-toan-thue-tncn-3257.html)
- Thông tư 87/2026: [Luật Việt An](https://luatvietan.vn/thong-tu-87-2026-tt-btc.html)
- Thông tư liên tịch 212/2013: [Thư viện Pháp luật](https://thuvienphapluat.vn/van-ban/Thue-Phi-Le-Phi/Thong-tu-lien-tich-212-2013-TTLT-BTC-BQP-thu-nop-thue-thu-nhap-sy-quan-quan-nhan-can-bo-218385.aspx)
