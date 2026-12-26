# TNCN QĐNDVN — Offline V4.13 (thẻ 12 tháng, bảng vừa khung hình, dòng tổng lên đầu)

## Chạy ứng dụng
1. Giải nén toàn bộ thư mục `TNCN_QDND_Offline_V3`.
2. Mở `index.html` bằng Chrome hoặc Microsoft Edge phiên bản mới.
3. Không cần cài Python, Node.js, máy chủ, thư viện hoặc kết nối Internet.
4. Vào **Nhập dữ liệu lương**, chọn tháng, chọn file Excel `.xlsx`, kiểm tra hai bảng xem trước rồi bấm **Xác nhận nhập dữ liệu**.

## Định dạng file
- Bản này đọc `.xlsx` trực tiếp bằng bộ đọc ZIP/XML viết bằng JavaScript và API sẵn có của trình duyệt; không tải thư viện bên ngoài.
- File `.xls` dạng cũ chưa được hỗ trợ trực tiếp. Mở file bằng Microsoft Excel, chọn **File → Save As → Excel Workbook (*.xlsx)**, sau đó nhập file `.xlsx` vừa lưu. Trước khi lưu, nếu Excel đang tính thủ công, nhấn `Ctrl + Alt + F9` để tính lại công thức.
- Workbook cần có đúng tên hai Sheet `SQ-New` và `CN-New`.
- Chỉ đọc dòng dữ liệu từ dòng 5 trở đi khi đồng thời thỏa mãn: cột A có STT là số nguyên dương và cột B là họ tên dạng văn bản. Nhờ đó các dòng Cộng, ghi chú, bảng chênh lệch và bảng thống kê phía dưới danh sách sẽ không bị nhập nhầm.

## Cột được đọc
| Trường | SQ-New | CN-New |
|---|---:|---:|
| Họ và tên | B | B |
| Tổng mức thu nhập chịu thuế | AG | AF |
| BHXH | Q | Q |
| BHYT | R | R |
| Số người giảm trừ | AD | AD |

Cột Thuế TNCN có sẵn trong bảng lương không được đọc. Các thành phần lương/phụ cấp/thưởng không được cộng lại. Tổng thu nhập chịu thuế ở AG/AF là nguồn đầu vào duy nhất theo yêu cầu đã thống nhất.

## Xử lý dữ liệu
- Tách biệt Sĩ quan và QNCN.
- Họ tên được chuẩn hóa Unicode NFC và khoảng trắng thừa; hậu tố `a`, `b` được giữ nguyên. STT gốc từ cột A được hiển thị trong dữ liệu tháng.
- Danh sách năm hợp nhất theo cặp **thành phần + họ tên**, không lấy riêng danh sách tháng 12.
- Người chuyển đi vẫn còn trong danh sách năm.
- Nhập lại một tháng sẽ hỏi xác nhận trước khi thay thế tháng đó.
- Dòng có lỗi công thức vẫn được giữ trong danh sách nhân sự, ô lỗi hiển thị `Lỗi nguồn` và có cảnh báo; không tự đổi lỗi thành 0 để tính.
- Dữ liệu ưu tiên lưu trong IndexedDB của trình duyệt; nếu môi trường mở file cục bộ không cấp IndexedDB, ứng dụng tự chuyển sang localStorage. Có xuất sao lưu JSON và khôi phục JSON; xuất danh sách NHL ra Excel (.xlsx) theo dạng 12 tháng.

## Phạm vi chưa triển khai
- Chưa tính ra tiền thuế chính thức và chưa làm hoàn thuế.
- Chưa xuất báo cáo Excel `.xlsx` theo biểu mẫu 18 cột; hiện xuất danh sách NHL ra Excel (.xlsx) theo dạng 12 tháng. Trong bảng, BHXH và BHYT được trình bày chung một cột theo dạng `BHXH / BHYT`.
- Chưa mã hóa dữ liệu lưu trữ. IndexedDB là lưu cục bộ, không phải mã hóa. Không dùng dữ liệu lương/quân nhân thật trên máy tính quân sự trước khi được phê duyệt và bổ sung mã hóa, phân quyền, kiểm soát sao lưu theo quy định của đơn vị.
- Bộ đọc XLSX cần trình duyệt hỗ trợ `DecompressionStream("deflate-raw")` (Chrome/Edge hiện đại). Nếu workbook được mã hóa bằng mật khẩu hoặc cấu trúc ZIP không chuẩn, ứng dụng sẽ báo lỗi.

## Giao diện V3.1
- Font ưu tiên Segoe UI Variable/Segoe UI/Aptos/Arial có sẵn trên Windows; không tải font qua mạng.
- Cỡ chữ, độ đậm, tương phản, khoảng cách bảng và thẻ thông tin đã được tăng để dễ đọc hơn.
- Nhãn thành phần hiển thị `SQ` và `QNCN`.

## Cập nhật V3.2
- Khi đọc file thành công, hiển thị hộp thoại hiện đại với số lượng SQ, QNCN và tổng cộng.
- Hộp thoại nhắc người dùng kiểm tra kỹ dữ liệu trước khi bấm xác nhận nhập.
- Tiêu đề cột: STT; Họ và tên; Tổng thu nhập chịu thuế (Lương, phụ cấp + Thưởng); BHXH,BHYT; NPT.
- BHXH và BHYT được hiển thị chung một ô, phân tách bằng dấu chấm giữa, không dùng dấu gạch chéo.
- Bỏ các dòng chú thích kỹ thuật khỏi phần xem danh sách; thay bằng hướng dẫn thân thiện.
- Tăng độ nổi bật của tiêu đề, thanh điều hướng, tiêu đề cột và kiểu chữ. Toàn bộ font dùng font có sẵn trong máy, không tải qua mạng.

## Cập nhật V3.3 (giao diện)
- Bảng màu xanh quân đội kết hợp vàng nhấn; thanh bên có biểu tượng, mục đang chọn được tô vàng.
- Tiêu đề trang và tiêu đề khối có thanh nhấn màu, chữ đậm; tiêu đề cột bảng nền xanh đậm, viền vàng, chữ trắng đậm.
- Bốn thẻ thống kê mỗi thẻ một màu và biểu tượng riêng; thanh tiến độ 12 tháng; thẻ tháng đã nhập tô xanh.
- Trang nhập dữ liệu có thanh 3 bước (Chọn tháng → Chọn file → Kiểm tra và xác nhận).
- Bảng: cột Tổng thu nhập chịu thuế được tô vàng nổi bật, số canh phải; nhãn SQ (xanh dương) và QNCN (cam); tháng xuất hiện dạng nhãn nhỏ; ô lỗi nguồn tô đỏ.
- Hộp thoại đọc file thành công: ba ô số liệu theo màu, hiệu ứng xuất hiện.
- Sửa lỗi gõ trong chính sách bảo mật (CSP) `form-action` ở index.html.
- Logic đọc file, lưu trữ và tính toán giữ nguyên như V3.2; vẫn hoạt động ngoại tuyến, không tải font hay thư viện.

## Cập nhật V3.4
- **Sửa lỗi chữ không đậm:** khai báo `@font-face` cũ chỉ có một độ đậm và `font-synthesis:none` tắt chữ đậm giả, nên trên Windows mọi tiêu đề hiện như chữ thường. Đã bỏ cả hai, dùng trực tiếp Segoe UI Variable / Segoe UI; tăng cỡ chữ nền từ 15px lên 16px, bảng 15px.
- Hộp thoại thông báo/xác nhận ở mọi bước: nhập thành công, thay thế tháng đã có, lỗi đọc file, lưu thiết lập, sao lưu, khôi phục, xóa dữ liệu, xuất danh sách, sửa và xóa từng dòng. Thông báo nhỏ (toast) cho thao tác sửa/xóa.
- Trang Nhập dữ liệu: thêm chú thích “Danh sách trích xuất các dữ liệu cần để tính Thuế TNCN từ Lương.”
- Toàn bộ chú thích, thông báo lỗi viết lại theo ngôn ngữ người dùng cuối (không còn thuật ngữ kỹ thuật).
- Bảng: cột STT đứng đầu ở Dữ liệu theo tháng; chia lại tỷ lệ cột (cột Tổng thu nhập chịu thuế gọn lại); thêm cột Thao tác với nút Sửa, Xóa ở bảng xem trước, Dữ liệu theo tháng và Tổng hợp năm (ở Tổng hợp năm: sửa họ tên / xóa người khỏi cả năm).
- Bộ biểu tượng SVG và hình minh họa nội bộ thay cho ký tự đặc biệt; không tải gì từ mạng.
- Sửa: đổi “Tháng lương” sau khi đã chọn file nay cập nhật đúng tháng sẽ lưu; file sao lưu được kiểm tra cấu trúc trước khi khôi phục.

## Cập nhật V3.5
- BHXH và BHYT hiển thị thành một giá trị tổng ở mọi danh sách. Dữ liệu từng khoản vẫn được giữ nguyên trong bộ nhớ; khi sửa, Đồng chí nhập một số tổng.
- Mọi danh sách có dòng tổng để đối chiếu nhanh: cộng SQ, cộng QNCN và tổng cộng (tổng thu nhập chịu thuế, tổng BHXH+BHYT, tổng số người phụ thuộc). Ô còn thiếu số liệu không được cộng và có ghi chú số ô bị bỏ qua. Ở bảng xem trước, dòng tổng tính trên toàn bộ danh sách, không chỉ 300 dòng đang hiển thị. Ở Dữ liệu theo tháng, dòng tổng tính theo các dòng đang được lọc/tìm kiếm.
- Toàn bộ ứng dụng xưng hô “Đồng chí”.

## Cập nhật V3.6
- **Cột lương nay được tìm theo tên cột** (trong 4 dòng tiêu đề đầu của mỗi trang tính), không phụ thuộc vị trí cột:
  - SQ-New: Lương cấp bậc + P.cấp chức vụ + P.cấp công vụ 25%.
  - CN-New: Lương cấp bậc + P.cấp TNVK % + P.cấp công vụ 25%.
- **Thưởng:** cột nào có tên bắt đầu bằng “Thưởng” (có hậu tố hay không đều được) được đọc; tháng không có cột này thì Thưởng = 0. Nếu có nhiều cột Thưởng thì cộng chung.
- **Tổng thu nhập chịu thuế** = Lương, phụ cấp + Thưởng. Không còn lấy cột “Mức tính thuế” (SQ) / “Thu nhập tính thuế” (CN) trong file.
- Danh sách có ba cột: Lương, phụ cấp | Thưởng | Tổng thu nhập chịu thuế; dòng tổng cộng đủ cả ba. Màn hình xem trước ghi rõ các cột đã nhận diện trong file để đối chiếu.
- Hộp thoại Sửa có ô Lương, phụ cấp và Thưởng; Tổng thu nhập chịu thuế tự cộng ngay khi nhập.
- Dữ liệu nhập bằng phiên bản cũ được giữ lại (số cũ coi là Lương, phụ cấp; Thưởng = 0) và có nhắc nhập lại tháng đó.
- Thuật ngữ: “nhân sự / người” chỉ chung SQ và QNCN đổi thành NHL (người hưởng lương). “Người phụ thuộc (NPT)” giữ nguyên.

## Cập nhật V3.7
- **Nhập dữ liệu lương** và **Dữ liệu theo tháng** mở ra 12 thẻ tháng. Bấm vào một tháng: nếu chưa có dữ liệu thì hiện khung tải file Excel (ở trang Nhập) hoặc nút chuyển sang nhập; nếu đã có dữ liệu thì hiện danh sách. Có nút “Nhập lại (thay thế)”.
- Dòng tổng (Tổng cộng, Cộng SQ, Cộng QNCN) nằm ngay dưới tiêu đề bảng, trên cùng danh sách.
- Bảng được chia lại tỷ lệ cột để vừa khung hình, không cuộn ngang trên màn hình thông thường; danh sách cuộn theo trang, tiêu đề cột dính trên cùng.
- Nút Sửa/Xóa chỉ còn biểu tượng (bút, thùng rác). Tiêu đề cột trình bày hai dòng thống nhất.
- “NHL” chỉ còn ở thẻ “NHL trong năm” trong Tổng quan; các nơi khác dùng “Đồng chí”.

## V3.8 — Thuế TNCN theo tháng và cấu hình theo năm

### Dữ liệu được tính
- Thu nhập chịu thuế = Lương, phụ cấp + Thưởng + Thu nhập khác.
- Lương, phụ cấp và thưởng được lấy theo các cột đã nhận diện trong hai sheet SQ-New/CN-New của V3.7.
- Thu nhập khác mặc định bằng 0 vì mẫu nhập hiện tại chưa có cột nguồn được xác định cho khoản này.
- Giảm trừ gồm: bản thân, người phụ thuộc, BHXH+BHYT và giảm trừ khác.
- Thu nhập tính thuế = max(0, thu nhập chịu thuế - tổng giảm trừ).
- Thuế phải nộp được tính theo phương pháp lũy tiến từng phần. Cột thuế suất hiển thị thuế suất của bậc cao nhất mà thu nhập tính thuế chạm tới.
- Giảm thuế và tiền thuế đã nộp mặc định bằng 0; có thể nhập bổ sung khi sửa thông tin từng người. Số thuế còn phải nộp = thực tế nộp - số đã nộp; số âm thể hiện đã nộp vượt, để dành cho logic hoàn thuế ở giai đoạn sau.

### Cấu hình mặc định
**Năm 2025**
- Giảm trừ bản thân: 11.000.000 đồng/tháng.
- Giảm trừ người phụ thuộc: 4.400.000 đồng/tháng.
- Biểu thuế lũy tiến 7 bậc: 5% đến 5 triệu; 10% trên 5–10 triệu; 15% trên 10–18 triệu; 20% trên 18–32 triệu; 25% trên 32–52 triệu; 30% trên 52–80 triệu; 35% trên 80 triệu.
- Căn cứ mức giảm trừ theo Nghị quyết 954/2020/UBTVQH14 và biểu thuế theo Luật Thuế TNCN hiện hành trong kỳ tính thuế 2025.

**Năm 2026**
- Giảm trừ bản thân: 15.500.000 đồng/tháng.
- Giảm trừ người phụ thuộc: 6.200.000 đồng/tháng.
- Biểu thuế lũy tiến 5 bậc: 5% đến 10 triệu; 10% trên 10–30 triệu; 20% trên 30–60 triệu; 30% trên 60–100 triệu; 35% trên 100 triệu.
- Căn cứ Nghị quyết 110/2025/UBTVQH15 và Luật Thuế TNCN 109/2025/QH15. Các quy định về tiền lương, tiền công áp dụng từ kỳ tính thuế năm 2026.

### Quản lý năm
- Dữ liệu tháng được tách riêng theo năm 2025 và 2026. Chọn năm trong Cấu hình và bấm lưu để chuyển bộ dữ liệu năm đang làm việc.
- Cấu hình thuế cũng được lưu riêng theo từng năm; chỉnh sửa cấu hình năm này không làm thay đổi cấu hình năm kia.
- Trên trang Thuế TNCN theo tháng, khung cấu hình chỉ để xem; muốn thay đổi phải vào Cấu hình.

### Lưu ý nghiệp vụ
- Mẫu lương hiện tại chỉ cung cấp các khoản đã được nhận diện là lương, phụ cấp và thưởng; khoản thu nhập khác, giảm trừ khác, giảm thuế và số thuế đã nộp mặc định bằng 0 nếu chưa được bổ sung.
- Chưa phân loại tự động từng loại phụ cấp của lực lượng vũ trang thành khoản chịu thuế hoặc miễn thuế. Cần đối chiếu quy định riêng về từng khoản phụ cấp với cơ quan tài chính của đơn vị trước khi dùng làm số liệu quyết toán chính thức.
- BHXH và BHYT được cộng theo đúng số tiền đọc từ hai cột nguồn. Không tự tính tỷ lệ đóng bảo hiểm.
- Bảng thuế tháng chưa phải chức năng hoàn thuế/quyết toán năm. Logic hoàn thuế sẽ được bổ sung ở giai đoạn tiếp theo.
- Tính toán chạy hoàn toàn trên trình duyệt, không kết nối mạng và không tải thư viện ngoài.

## V3.9 — Tinh chỉnh giao diện Thuế TNCN theo tháng
- Thẻ tháng trong trang Thuế TNCN theo tháng hiển thị Tổng Thuế TNCN (tổng số thuế thực tế phải nộp sau giảm thuế); thẻ tháng tại trang nhập dữ liệu vẫn hiển thị Tổng TNCT.
- Thứ tự trang chi tiết: thông tin file và thời điểm nhập; cấu hình thuế rút gọn; tiêu đề danh sách thuế tháng; bộ lọc/tìm kiếm; bảng kết quả.
- Thông tin file hiển thị theo mẫu “Đã nhập dữ liệu để tính thuế từ bảng lương từ file ... · giờ ngày”.
- Bảng thuế có thanh cuộn ngang ở phía trên và thanh cuộn dưới đồng bộ; cột Họ và tên được cố định khi cuộn ngang.
- Ô nhãn ở các dòng tổng đã gộp hai cột STT và Họ tên để không còn đường kẻ dọc chạy qua nội dung.
- Các cột tổng thu nhập, tổng giảm trừ, tổng thuế và các khoản thanh toán có màu nền nhẹ khác nhau.

## V4.0 — Hoàn thiện bảng Thuế TNCN
- Thu gọn cột STT còn 42 px và mở rộng cột Họ và tên lên 280 px; cố định cột Họ và tên khi cuộn ngang.
- Căn phải toàn bộ dữ liệu số; STT căn giữa và họ tên căn trái.
- Chuẩn hóa màu theo phong cách xanh lá trầm, xám xanh; thẻ SQ/QNCN dùng chung tông màu trung tính.
- Các dòng tổng cộng, cộng SQ, cộng QNCN dùng chữ trắng đậm trên nền xanh lá đồng nhất. Không tô màu riêng các giá trị số tổng.
- Màu nền tiêu đề nhóm cột được phân biệt nhẹ nhàng để nhận diện nhóm thu nhập, giảm trừ và số tiền phải nộp.
- Khắc phục cuộn ngang khi danh sách dài: vùng bảng là vùng cuộn dọc chính; thanh cuộn ngang đặt sticky ở đầu vùng này nên vẫn nhìn thấy khi cuộn đến giữa danh sách. Thanh ngang trên và thanh cuộn ngang của bảng được đồng bộ.

## V4.1 — Đồng bộ thẻ tháng và cố định bảng
- 12 thẻ tháng dùng chung một tông màu. Tháng đã có dữ liệu dùng xanh lá trầm; tháng chưa có dữ liệu dùng xám xanh nhạt. Tháng đang chọn vẫn có viền nổi bật.
- Cố định đồng thời hai cột STT và Họ và tên khi cuộn ngang.
- Chuyển vùng bảng sang một vùng cuộn duy nhất theo cả hai chiều; thanh ngang phía trên được đồng bộ với vị trí cuộn ngang của vùng này và giữ sticky khi cuộn dọc.
- Ghim hai hàng tiêu đề cột ở đầu vùng bảng khi cuộn dọc. Các dòng tổng cộng nằm trong phần thân bảng nên cuộn đi cùng dữ liệu, không bị ghim.
- Tô nền rất nhẹ theo ba nhóm cột: Thu nhập chịu thuế, Các khoản giảm trừ và Số tiền phải nộp. Dòng tổng vẫn giữ nền xanh, chữ trắng đậm.

## V4.2 — Khôi phục trang thuế tháng và xuất Excel theo biểu mẫu
- Trang Thuế TNCN theo tháng giữ đúng thứ tự: thông tin file và thời điểm nhập; cấu hình đang áp dụng (năm, giảm trừ bản thân, giảm trừ người phụ thuộc, biểu thuế); tiêu đề danh sách tháng; bộ lọc và tìm kiếm; bảng kết quả.
- Bộ lọc SQ/QNCN và tìm kiếm họ tên được giữ lại; thêm nút Xuất Excel ngay cạnh bộ lọc.
- Dòng trạng thái file hiển thị thống nhất: “Đã nhập dữ liệu để tính thuế từ bảng lương từ file ... · giờ ngày”.
- Trang Nhập dữ liệu lương có nút chuyển thẳng sang Thuế TNCN theo tháng của tháng đang chọn. Danh sách lưu trong trang nhập được đặt tên rõ là dữ liệu lương, tránh nhầm với bảng kết quả tính thuế.
- Xuất file XLSX trực tiếp bằng mã JavaScript nội bộ, không dùng thư viện hoặc kết nối mạng. File có một sheet cho tháng đang chọn, đầy đủ 18 cột theo mẫu Excel người dùng cung cấp, 3 tầng tiêu đề gộp ô, dòng mã cột, tổng cộng/SQ/QNCN và danh sách từng người.
- Dữ liệu xuất theo bộ lọc thành phần và nội dung tìm kiếm đang hiển thị. Người chưa đủ dữ liệu tính thuế vẫn có tên; các trường chưa tính được để trống, không tự điền số 0 vào kết quả chưa xác định.

## V4.3 — Excel 3 sheet và bảng thuế toàn chiều dài
- Xuất XLSX gồm 3 sheet: SQ, CN, Tổng. Mỗi sheet giữ đủ 18 cột theo mẫu, tiêu đề nhiều tầng, cố định 2 cột đầu và 4 hàng tiêu đề.
- Toàn bộ chữ dùng Times New Roman cỡ 12; tiêu đề và dòng tổng in đậm; không tô màu nền; STT căn giữa, họ tên căn trái, số liệu căn phải, thuế suất căn giữa.
- Các dòng tổng được đưa xuống cuối danh sách. Sheet SQ có tổng SQ, sheet CN có tổng QNCN; sheet Tổng có tổng SQ, tổng QNCN và tổng cộng.
- Xuất đủ dữ liệu của tháng, không bị phụ thuộc bộ lọc/tìm kiếm đang bật trên giao diện.
- Bảng thuế trong ứng dụng không còn giới hạn chiều cao 10–12 dòng; danh sách mở hết theo chiều dài trang. Tiêu đề hai tầng, bao gồm “Lương, phụ cấp”, được neo khi cuộn dọc. Thanh cuộn ngang riêng vẫn điều khiển toàn bộ bảng.
- Nền phân biệt ba nhóm Thu nhập chịu thuế, Các khoản giảm trừ, Số tiền phải nộp được tăng độ tương phản nhẹ để dễ quan sát.

## V4.4 — tinh chỉnh thứ tự tổng và màu bảng
- Trong phần mềm, các dòng TỔNG CỘNG, CỘNG SQ và CỘNG QNCN trở lại đầu danh sách như giao diện trước đó. Thay đổi này chỉ áp dụng cho giao diện; file Excel vẫn đặt các dòng tổng ở cuối từng sheet.
- Ba nhóm cột Thu nhập chịu thuế, Các khoản giảm trừ và Số tiền phải nộp có màu nền riêng, không trùng nhau.
- Khi rê chuột lên một dòng, toàn bộ dòng chuyển sang nền hồng-đỏ nhạt, kể cả hai cột STT và Họ tên được ghim; màu hover ưu tiên cao hơn màu phân nhóm.

## V4.5 — bảng thuế dễ nhìn hơn
- Ghim cột STT và Họ và tên khi kéo ngang; tiêu đề cột ghim khi kéo dọc (các dòng tổng cuộn đi theo danh sách).
- Bỏ màu xen kẽ các dòng; ô dữ liệu nền trắng, riêng ba nhóm cột có ba màu nhạt (vàng, xanh dương, tím) dùng chung cho ô tiêu đề và ô dữ liệu.
- Ba dòng tổng nền xanh lá, chữ trắng đậm.
- In đậm các cột tổng: Tổng thu nhập chịu thuế, Tổng giảm trừ, Thu nhập tính thuế, Tổng số tiền phải nộp, Thực tế nộp, Tiền thuế còn phải nộp.
- Thu nhỏ cột Khác (2 mục), Tiền thuế đã nộp, Thuế suất (căn giữa).
- Gom toàn bộ CSS của bảng thuế thành một khối duy nhất, bỏ các lớp ghi đè chồng chéo.

## V4.6 — kéo ngang mượt, bảng gọn hơn, thanh bên tự ẩn
- Sửa giật khi kéo ngang: cách ly vùng cuộn của bảng, bỏ đổ bóng ở cột ghim. Vẫn hiển thị đủ toàn bộ dòng, không cắt bớt.
- Thu nhỏ cỡ chữ và khoảng đệm của bảng; độ rộng cột tự khớp nội dung. Cột Khác (2 mục) chỉ rộng vừa chữ tiêu đề; Thu nhập tính thuế và Tiền thuế đã nộp thu nhỏ, tiêu đề xuống dòng.
- Thanh bên mặc định tự ẩn: rê chuột vào mép trái để mở. Nút "Ghim thanh bên" / "Tự ẩn thanh bên" ở cuối thanh bên để đổi chế độ (ghi nhớ lần sau). Bảng tự giãn theo không gian còn lại.

## V4.7 — danh sách xổ hết theo chiều dọc, ghim tiêu đề trang, trả lại danh sách yếu tố tính thuế
- "Thuế TNCN theo tháng": bảng không còn khung cuộn dọc riêng, hiển thị đủ toàn bộ dòng theo trang. Khối tiêu đề cột (kèm thanh cuộn ngang) ghim ngay dưới tiêu đề trang khi cuộn xuống; STT và Họ và tên vẫn ghim khi kéo ngang.
- Tiêu đề trang ghim khi cuộn (cả khi thanh bên ẩn hoặc ghim).
- "Nhập dữ liệu lương": danh sách đã lưu trả về dạng số liệu gốc từ bảng lương (Lương, phụ cấp / Thưởng / Tổng thu nhập chịu thuế / BHXH+BHYT / NPT), có nút sửa, xóa, bộ lọc Thành phần và ô tìm kiếm; ba dòng tổng nền xanh lá chữ trắng đậm; tên danh sách: "Danh sách các yếu tố tính Thuế TNCN từ bảng lương". Thuế chỉ được tính ở trang "Thuế TNCN theo tháng".
- Sửa nhãn nút ghim thanh bên bị đảo (đang ẩn thì ghi "Ghim thanh bên", đang ghim thì ghi "Tự ẩn thanh bên").

## V4.8 — Hoàn thiện Tổng hợp năm
- Sidebar "Tổng hợp năm" mở hai chức năng con: "Tổng thuế TNCN của năm" và "Tổng số NHL đã quyết toán trong năm".
- Tổng thuế TNCN năm sử dụng cùng cấu trúc bảng 18 cột, bộ lọc SQ/QNCN, tìm kiếm, cấu hình năm, ba dòng tổng (Tổng cộng/SQ/QNCN), ghim tiêu đề và cố định cột như trang thuế tháng.
- Dữ liệu thu nhập, thưởng, thu nhập khác, BHXH/BHYT, người phụ thuộc, giảm trừ khác, giảm thuế và thuế đã nộp được cộng dồn từ các tháng đã nhập.
- Giảm trừ bản thân tính đủ 12 tháng theo hướng dẫn quyết toán; giảm trừ người phụ thuộc được cộng theo số người phụ thuộc ghi nhận từng tháng. Ngưỡng các bậc thuế tháng trong cấu hình được nhân 12 để tính biểu lũy tiến năm; thuế suất hiển thị là thuế suất biên tại bậc cao nhất của thu nhập tính thuế năm.
- Nếu một hoặc nhiều tháng của một người thiếu lương, thưởng, bảo hiểm hoặc số người phụ thuộc, ứng dụng đánh dấu thiếu dữ liệu và không tính kết quả quyết toán cho người đó; dòng tổng ghi rõ số trường hợp chưa được tính, không tự coi dữ liệu thiếu là 0.
- Danh sách NHL hiển thị mỗi người một lần theo thành phần + họ tên, số tháng có dữ liệu và các tháng cụ thể; có lọc thành phần và tìm kiếm.
- Chức năng xuất CSV của danh sách NHL được giữ lại, với thứ tự cột theo giao diện mới.

## V4.9 — Điều chỉnh Tổng hợp năm và đọc Excel
- Hai danh sách trong Tổng hợp năm sắp xếp mặc định SQ trước, QNCN sau; trong từng thành phần sắp xếp họ tên tiếng Việt.
- Chỉ bảng Tổng thuế TNCN của năm được thu hẹp cột Họ tên và tăng chiều rộng tối thiểu các cột số liệu; bảng thuế theo tháng giữ nguyên kích thước.
- Danh sách NHL đã quyết toán năm phân bổ 54% chiều rộng cho cột Các tháng quyết toán, thu gọn tag và không xuống dòng để hiển thị đủ 12 tháng trên một hàng.
- Khi nhập Excel, ứng dụng chỉ đọc các cột thành phần Lương, phụ cấp theo cấu hình từng loại quân nhân và các cột Thưởng. Không đọc cột tổng thu nhập chịu thuế / mức chịu thuế có sẵn trong Excel.
- Thu nhập chịu thuế tháng được tự tính = Lương, phụ cấp + Thưởng + Khác; Khác mặc định 0 theo cấu hình hiện tại. Thuế tháng và thuế quyết toán năm đều sử dụng tổng được tính từ các thành phần này.
- SQ: Lương cấp bậc + P.cấp chức vụ + P.cấp công vụ 25%. QNCN: Lương cấp bậc + P.cấp TNVK % + P.cấp công vụ 25%. Thưởng: cộng các cột có tiêu đề bắt đầu bằng “Thưởng”.

## V4.9.1 — Sửa giảm trừ bản thân khi quyết toán năm
- Giảm trừ bản thân = mức giảm trừ bản thân theo tháng × số tháng quyết toán thực tế (đếm tháng duy nhất có dữ liệu của từng cá nhân), không còn nhân cố định 12 tháng.
- Cột Họ và tên ở riêng bảng Tổng thuế TNCN của năm được nới nhẹ: chiều rộng tối thiểu 165px, tối đa 185px theo nội dung. Các bảng khác không đổi.

## V4.10 — Màn hình chào và quản lý kỳ quyết toán riêng biệt
- Màn hình chào có tiêu đề "Tài chính Trung đoàn 5", "Phần mềm tính thuế TNCN", chọn năm quyết toán và nút Bắt đầu.
- Các năm được lưu độc lập trong dataByYear. Chọn năm đã có dữ liệu sẽ mở lại dữ liệu năm đó; chọn năm mới sẽ tạo bộ dữ liệu rỗng, không lấy dữ liệu của năm khác.
- Hỗ trợ chọn các năm 2025–2030; cấu hình của năm mới được khởi tạo từ bộ tham số năm 2026 và hiển thị nhắc nhở cần kiểm tra văn bản áp dụng. Không tự khẳng định đó là cấu hình pháp lý đã cập nhật cho năm tương lai.
- Bỏ lựa chọn năm khỏi trang Cấu hình. Năm quyết toán được cố định theo năm đã chọn ở màn hình chào; trang Cấu hình chỉ điều chỉnh các tham số thuế của năm hiện tại.
- Các khoản giảm trừ và ngưỡng thu nhập của biểu thuế được hiển thị theo định dạng hàng nghìn x.xxx.xxx đồng. Ngưỡng biểu thuế nhập trực tiếp bằng đồng/tháng, không còn nhập theo triệu đồng.
- Nút "Thoát về màn hình chào" ở sidebar đưa người dùng ra màn hình chọn năm mà không xóa dữ liệu. Khi thoát nếu còn file lương chưa lưu ở bước xem trước, ứng dụng hỏi xác nhận.
- Giữ nguyên các logic tính thuế đã thống nhất ở V4.9.1 và cấu trúc dữ liệu lưu offline trên máy.

## Hướng dẫn nhanh V4.10
1. Mở `index.html` hoặc chạy `Mo_ung_dung.bat`.
2. Tại màn hình chào, chọn năm quyết toán rồi nhấn **Bắt đầu**.
3. Năm đã có dữ liệu sẽ mở lại dữ liệu cũ của chính năm đó. Năm mới sẽ bắt đầu với danh sách trống.
4. Vào **Cấu hình thuế** để điều chỉnh các tham số của năm đang mở. Không còn mục đổi năm trong trang cấu hình.
5. Nhấn **Thoát về màn hình chào** ở sidebar để quay lại màn hình chọn năm.

## V4.11 — Xuất Excel quyết toán năm và biến động tháng
- Tại giao diện **Tổng thuế TNCN của năm**, có nút **Xuất Excel (3 sheet)**.
- File quyết toán năm có 3 sheet: `SQ`, `CN`, `Tổng`, giữ cấu trúc 18 cột và bố cục bảng/định dạng gần tương tự file Excel thuế theo tháng. Các dòng tổng cộng chỉ cộng những trường hợp đủ dữ liệu bắt buộc; cá nhân thiếu dữ liệu không bị tự tính bằng 0.
- Bỏ dòng chú thích căn cứ luật/nghị quyết khỏi giao diện Cấu hình.
- Ở 2 màn hình **Nhập dữ liệu lương** và **Thuế TNCN theo tháng**, 12 thẻ tháng hiển thị số lượng SQ và QNCN. Từ tháng 2, nếu tháng liền trước có dữ liệu, hiển thị riêng mức tăng/giảm của SQ và QNCN; tăng màu xanh lá, giảm màu đỏ, không đổi màu trung tính. Nếu tháng liền trước chưa có dữ liệu, thẻ ghi rõ chưa đủ dữ liệu so sánh.
- Giá trị tổng TNCT / tổng thuế trên thẻ tháng được đánh dấu ước tính bằng dấu `~` phía trước và thêm hậu tố `đồng`.


## V4.12
- Đối chiếu nhân sự theo họ tên giữa tháng hiện tại và tháng liền trước trên cả màn hình nhập dữ liệu lương và thuế TNCN theo tháng.
- Hiển thị danh sách Sĩ quan/QNCN đi (đỏ) và mới (xanh); nếu danh sách không đổi hiển thị “Không có thay đổi”.
- Có tiêu đề nhỏ “So với tháng trước”. Không thay đổi công thức tính thuế, cấu trúc dữ liệu hay các chức năng khác.


## V4.13 — Đối chiếu biến động nhân sự
- Trên thẻ tháng, mục “So với tháng trước” chỉ hiển thị số lượng người mới (+) và người đi (-) theo từng nhóm: `SQ: +n, -n` và `QNCN: +n, -n`.
- Số dương hiển thị màu xanh, số âm hiển thị màu đỏ. Nếu cả hai nhóm không biến động, chỉ hiển thị “Không có thay đổi”. Việc đối chiếu dựa trên họ tên, không dựa vào chênh lệch tổng quân số.


## V4.14
- Sidebar cuộn dọc.
- Thống kê SQ/QNCN đếm số đồng chí duy nhất theo thành phần và họ tên trong năm, không cộng lượt tháng.
- Đồng bộ chú thích ba thẻ tổng quan thành “Đồng chí có quyết toán”; đổi tên thẻ NHL thành “Tổng số NHL”.
- Nút nhập bảng lương đổi nhãn theo tiến độ 0/12, 1-11/12 và 12/12; luôn chuyển đến màn hình nhập dữ liệu lương.

## V4.15 — logo và biểu tượng ứng dụng
- Logo thật nằm ở `assets/logo.png`; đã thay vào màn hình chào, thanh bên và hình minh họa Tổng quan. Muốn đổi logo, ghi đè file này và các file trong `assets` (favicon-16/32/48.png, app.ico).
- Biểu tượng tab trình duyệt: khai báo trong `index.html` (các thẻ `link rel="icon"`).
- Biểu tượng ứng dụng: chạy `Tao_bieu_tuong_ung_dung.bat` một lần để tạo lối tắt "Thuế TNCN" trên màn hình nền (và trong thư mục phần mềm). Lối tắt mở phần mềm trong cửa sổ riêng bằng Chrome hoặc Edge, dùng cùng trình duyệt nên dữ liệu giữ nguyên. Nếu chuyển thư mục phần mềm sang nơi khác, chạy lại file này. `Mo_ung_dung.bat` vẫn mở như cũ.

## v1.0.0 — tùy biến màn hình chào và chân trang
- Màn hình chào, chân trang và tiêu đề tab đổi theo yêu cầu; chữ phiên bản ở thanh bên đổi thành V1.0.0.
- Chân trang: sửa nội dung ở hằng `APP_FOOTER_TEXT` (js/app.js) và chữ dự phòng trong index.html.

## v1.0.0 (r2) — màn hình bên trong
- Tag ghim đầu trang: "QL THUẾ TNCN E5"; "Năm quyết toán".
- Tổng quan: khối nền xanh dùng nội dung giống màn hình chào; bỏ "(SQ)" ở thẻ Sĩ quan; câu cuối trang đổi theo yêu cầu.
- Thanh bên: chữ menu nhỏ lại; bỏ ô "Hoạt động ngoại tuyến", nút ghim chuyển xuống vị trí đó.
- Trang Tổng thuế TNCN của năm: bỏ khung "Nguyên tắc tính thuế quyết toán năm".
- Mọi nhãn hiển thị QNCN đổi thành CN (không đổi tên sheet CN-New khi đọc file).

- r3: sửa lỗi "Unable to save shortcut" khi tạo lối tắt (tạo bằng tên không dấu rồi sao chép sang tên "Thuế TNCN e5.lnk").


## Cập nhật r4 — Thông báo và âm thanh
- Bổ sung âm thanh thông báo ngắn, nhẹ, khác nhau theo trạng thái thành công, thông tin, nhắc kiểm tra và lỗi; âm thanh được tạo trực tiếp bằng Web Audio API, không tải tệp hay thư viện từ Internet.
- Có nút **Âm thanh: Bật/Tắt** ở cuối thanh bên. Trình duyệt chỉ phát âm thanh sau thao tác đầu tiên của cán bộ sử dụng; nếu máy không hỗ trợ âm thanh, các hộp thoại và thông báo trực quan vẫn hoạt động bình thường.
- Hộp thoại xác nhận và thông báo nghiệp vụ hiện có tiếp tục được sử dụng cho các thao tác quan trọng như nhập/thay dữ liệu tháng, xóa đồng chí, lưu cấu hình, xuất bảng tính, sao lưu và khôi phục.
- Thông báo nhanh được phân biệt màu theo kết quả: thành công, thông tin, cần kiểm tra và lỗi.


## r5 - Cột Đơn vị (ĐV)
- Đọc cột “Đơn vị” trong bảng lương (SQ-New và CN-New, kể cả ô gộp nhiều dòng) và hiển thị cột ĐV cạnh Họ và tên ở các danh sách thuế, danh sách nhập lương và danh sách NHL.
- Bộ lọc Đơn vị kiểu Excel: tick chọn nhiều đơn vị cùng lúc, có ô tìm đơn vị, “Chọn tất cả”, “Bỏ lọc”. Các dòng tổng tự tính lại theo đơn vị đang lọc.
- “Xuất Excel” của danh sách NHL: mỗi Đồng chí một dòng, cột 1–12 là 12 tháng, ô có X là đã quyết toán tháng đó; xuất đúng theo bộ lọc đang hiển thị.
- Dữ liệu các tháng đã nhập trước r5 chưa có đơn vị; cần nhập lại file bảng lương của tháng đó (hoặc sửa từng người) để có cột ĐV.


## Cập nhật r6 – Hoàn thuế TNCN và an toàn thao tác

- Bổ sung chức năng **Hoàn thuế TNCN** trên thanh chức năng.
- Chỉ cho phép làm việc khi đã có dữ liệu bảng lương đủ 12 tháng của năm đang chọn.
- Hiển thị tổng số NHL, Sĩ quan, Quân nhân chuyên nghiệp và tổng thuế TNCN phải nộp.
- Đọc bảng Excel hoàn thuế theo tiêu đề cột, không phụ thuộc vị trí cột; tìm bảng tiêu đề trong các trang tính.
- Đối chiếu quân số, họ tên, số thuế đã thu, thuế phải nộp và tiền hoàn trả. Cột số thuế bị bỏ trống có thể được bổ sung từ kết quả quyết toán trong phần mềm; các trường hợp bổ sung được ghi rõ tại cột ghi chú.
- Những trường hợp lệch quân số, họ tên, thuế hoặc chưa đủ dữ liệu được cảnh báo và chưa cho xuất danh sách xác nhận.
- Hiển thị danh sách hoàn thuế 7 cột và hỗ trợ xuất Excel.
- Lưu trạng thái danh sách hoàn thuế theo từng năm trên máy đang sử dụng.
- Khi đang xem trước bảng lương chưa lưu mà chuyển sang màn hình khác, ứng dụng yêu cầu xác nhận; nếu rời màn hình, phần xem trước chưa lưu sẽ được đóng.
- Giữ nguyên nguyên tắc hoạt động ngoại tuyến, không bổ sung thư viện hoặc dịch vụ trực tuyến.

## Cập nhật r7 – Đọc bảng lương không phụ thuộc thứ tự cột
- Nhận diện động các cột STT, Họ tên, BHXH, BHYT và Số người giảm trừ/Người phụ thuộc theo tên tiêu đề.
- Các cột lương, phụ cấp và Thưởng tiếp tục được nhận diện theo tên; nếu có thêm cột Thưởng, các cột nằm phía sau vẫn được đọc đúng.
- Không còn dùng vị trí cố định để lấy BHXH, BHYT và số người phụ thuộc. Cột “Số người giảm trừ” không thể bị đọc nhầm thành “Trả qua ATM” chỉ vì vị trí cột thay đổi.
- Nếu không nhận diện được tiêu đề bắt buộc, ứng dụng dừng nhập và thông báo rõ cột cần kiểm tra, thay vì tự lấy nhầm dữ liệu.
- Màn hình kiểm tra trước khi lưu hiển thị cả tên các cột BHXH, BHYT và người phụ thuộc đã được nhận diện để cán bộ đối chiếu.

## Cập nhật r8
- Gỡ hoàn toàn chức năng **Hoàn thuế TNCN** (mục trên thanh chức năng, màn hình, mã xử lý và dữ liệu lưu kèm). Dữ liệu hoàn thuế cũ (nếu có) trong máy sẽ không còn được dùng.
- Danh sách **Tổng số NHL trong năm**: cột các tháng quyết toán hiển thị đúng vị trí 01–12; tháng nào không có thì để trống, không dồn về bên trái.
- Nhập bảng lương cho phép chọn file **.xls** (Excel 97-2003) ngoài .xlsx; đọc trực tiếp, vẫn hoạt động ngoại tuyến, không dùng thư viện. Cũng đọc được file .xls dạng “XML Spreadsheet 2003”. File .xls thực chất là trang web, file Excel 5/95 hoặc có mật khẩu sẽ được báo rõ để Đồng chí lưu lại thành .xlsx.

## Cập nhật r9
- Thu nhập tính thuế hiện cả số âm (màu đỏ) thay vì 0; khi âm, các cột sau (Thuế suất, Tổng số, Giảm thuế, Thực tế nộp, Đã nộp, Còn phải nộp) hiện "_" (không có số liệu), không tính vào dòng cộng. Áp dụng cho Thuế TNCN tháng và Thuế quyết toán năm; xuất Excel để trống ô tương ứng.
- Thẻ tháng (Nhập bảng lương, Thuế TNCN tháng) hiện đầy đủ số tiền, ví dụ 11.098.934 đồng.
