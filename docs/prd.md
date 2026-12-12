# Đồ án cuối kỳ — Nền tảng trình chiếu giảng dạy tương tác có AI hỗ trợ

Sinh viên xây dựng một ứng dụng web cho phép giảng viên soạn slide, trình chiếu và tương tác với cả lớp ngay trong buổi học. Giảng viên điều khiển bài giảng trên laptop, máy chiếu hiển thị nội dung chung, còn sinh viên quét mã QR để theo dõi slide, trả lời câu hỏi trắc nghiệm, đặt câu hỏi và gửi biểu cảm bằng điện thoại.

Điểm quan trọng của đồ án là giảng viên có thể dùng phản hồi của lớp để quyết định giảng tiếp hay dừng lại giải thích. AI hỗ trợ khâu soạn bài và tạo câu hỏi, còn giảng viên quyết định nội dung nào được sử dụng và khi nào công bố kết quả.

---

## 1. Hệ thống hoạt động như thế nào?

### Trước buổi học — Soạn slide và chuẩn bị quiz

Giảng viên có thể bắt đầu theo ba cách:

| Cách bắt đầu | Hệ thống cần hỗ trợ |
|---|---|
| **Đã có nội dung** | Nhập hoặc dán nội dung vào trình soạn thảo. AI có thể rút gọn đoạn dài, chia ý thành các slide hoặc gợi ý ghi chú thuyết trình. |
| **Mới có ý tưởng** | Nhập chủ đề, đối tượng học và số slide mong muốn. AI tạo một bộ slide nháp để giảng viên sửa. |
| **Đã có PowerPoint** | Nhập tệp `.pptx`, cho phép sửa tiêu đề và nội dung văn bản đã nhập. Có thể dùng AI để viết lại hoặc bổ sung nội dung. Không cần giữ nguyên mọi hiệu ứng và bố cục phức tạp của PowerPoint. |

Với cả ba cách, giảng viên có thể chọn một hoặc vài slide và yêu cầu AI tạo quiz từ nội dung đã chọn. Mỗi câu hỏi nháp cần có:
- Các lựa chọn (2–4 đáp án).
- Đáp án đúng.
- Giải thích ngắn.
- Slide làm căn cứ (`sourceSlideId`).

Giảng viên được sửa và **phải duyệt (`APPROVED`)** trước khi đưa vào buổi học. Chỉ cần tích hợp một nhà cung cấp AI thật trong sản phẩm.

### Trong buổi học — Một phiên trình chiếu, ba giao diện

| Giao diện | Nội dung và thao tác |
|---|---|
| **Laptop của giảng viên (Host)** | Xem slide hiện tại, slide kế tiếp, ghi chú riêng và dàn ý. Điều khiển chuyển slide, chia sẻ QR hoặc link, mở/đóng/công bố quiz, xem câu hỏi và biểu cảm của lớp. |
| **Máy chiếu (Projector)** | Hiển thị slide đang giảng. Có thể bật mã QR lúc mời lớp tham gia và chiếu kết quả tổng hợp khi giảng viên chọn. Không hiển thị ghi chú riêng hay bảng điều khiển. |
| **Điện thoại của sinh viên (Student)** | Quét QR hoặc mở link để vào đúng phiên. Mặc định theo slide đang chiếu. Có thể xem lại slide đã chiếu, bấm **Về bài giảng** để quay lại slide hiện tại, nhưng không được xem slide chưa công bố. Có thể làm quiz đang mở, đặt câu hỏi và gửi biểu cảm như *Em hiểu* hoặc *Em chưa rõ*. |

**Lưu ý về QR:** QR dẫn vào **phiên học**, không dẫn đến một slide cố định. Vì vậy, sinh viên vào muộn vẫn thấy đúng slide đang trình chiếu.

---

## 2. Kịch bản minh họa (TicketBox — Hai người cùng đặt một ghế)

1. **Soạn bài:** Giảng viên nhập ý tưởng *"Giải thích vì sao hai người không thể cùng mua một ghế cho một suất chiếu"*. AI tạo 6 slide nháp. Giảng viên sửa slide 4 để nhấn mạnh: nhìn thấy ghế trống không đồng nghĩa với đã giữ được ghế.
2. **Vào lớp:** Giảng viên chiếu QR ở slide đầu. Khi bài giảng đến slide 4, một sinh viên có thể quay lại xem slide 2, rồi bấm **Về bài giảng** để trở về slide 4. Sinh viên đó chưa thể mở slide 5.
3. **Kiểm tra nhanh:** Giảng viên mở câu quiz do AI tạo từ slide 4 và đã duyệt: *"An và Bình cùng nhìn thấy ghế A5 đang trống. Chỉ riêng việc nhìn thấy ghế trống có nghĩa là cả hai đã giữ được ghế không?"* — Đáp án là **Không** (hệ thống phải xác nhận yêu cầu giữ ghế thành công thì một người mới có quyền giữ ghế đó).
4. **Điều chỉnh cách giảng:** Giả sử 12 trong 20 bạn trả lời sai. Giảng viên xem tiến độ/kết quả trên laptop, đóng quiz rồi mới chiếu biểu đồ. Thay vì chuyển sang slide tiếp theo, giảng viên dừng lại giải thích và có thể đặt câu hỏi tương tự để kiểm tra lại.

---

## 3. Ba bổ sung bắt buộc trong thiết kế

| Bổ sung | Lý do |
|---|---|
| **Tách "Mở quiz", "Đóng quiz" và "Công bố kết quả"** | Giảng viên biết đã có bao nhiêu người nộp mà lớp chưa thấy lựa chọn của người trả lời trước. Chỉ chiếu kết quả khi giảng viên chủ động bấm công bố. |
| **Chỉ rõ AI dựa vào slide nào** | Nếu AI gợi ý đáp án sai hoặc hỏi nội dung chưa dạy, giảng viên có thể đối chiếu ngay với slide làm căn cứ. |
| **Câu hỏi của sinh viên chỉ hiện trên laptop theo mặc định** | Giảng viên chủ động chọn câu nào để trả lời hoặc chiếu cho cả lớp, tránh gián đoạn bài giảng. |

---

## 4. Phạm vi và 4 tiêu chí demo cuối kỳ

Giữ cả ba cách tạo slide nhưng giới hạn độ phức tạp của trình soạn thảo: chỉ cần **3 mẫu slide** (`TITLE` - Tiêu đề, `CONTENT` - Nội dung, `QUIZ` - Câu hỏi). Ưu tiên làm chắc luồng trình chiếu và tương tác trước khi thêm hiệu ứng hoặc tính năng phụ.

Demo sử dụng **1 laptop, 1 màn hình chiếu và ít nhất 2 điện thoại** để chứng minh 4 tiêu chí:

1. **Đồng bộ đúng:** Giảng viên chuyển slide thì máy chiếu và điện thoại đang ở chế độ Theo dõi cập nhật ngay không cần tải lại trang. Người xem có thể xem lại slide cũ nhưng không vào được slide chưa công bố.
2. **Tách đúng quyền:** Điện thoại không xem được ghi chú riêng, không điều khiển slide và không mở hoặc đóng quiz.
3. **Thu phản hồi đúng:** Hai điện thoại gửi được đáp án, câu hỏi và biểu cảm. Hệ thống không tính trùng lượt nộp, không nhận bài sau khi đã đóng quiz và chỉ chiếu kết quả khi giảng viên chọn.
4. **AI hỗ trợ thật:** Giảng viên tạo được slide nháp từ ý tưởng, chọn một slide để tạo quiz, sửa câu hỏi hoặc đáp án rồi đưa bản đã duyệt vào phiên trình chiếu.

**Trọng tâm kiến trúc (cho báo cáo môn Kiến trúc phần mềm):** Hệ thống phải giải thích rõ hai quyết định: (1) đồng bộ ba giao diện như thế nào (Socket.IO Rooms theo phiên và vai trò), và (2) kiểm tra quyền của người xem ở đâu (Server-side Role Projection + kiểm tra quyền ngay trên từng socket event và REST endpoint).