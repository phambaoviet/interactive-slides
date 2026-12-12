# Thiết kế UI/UX: Nền tảng trình chiếu tương tác có AI

**Nguyên tắc xuyên suốt.** Một buổi học diễn ra trên ba màn hình, và mỗi màn hình phải trả lời ngay được câu hỏi: **"Ai đang thấy cái này?"** Ở laptop giảng viên, mọi khối được gắn nhãn **Lớp đang thấy** (màu đỏ `--live`, nghĩa là đang lên máy chiếu) hoặc **Chỉ bạn thấy** (màu tím `--private`). Frontend chỉ làm việc hiển thị; dữ liệu bị chặn hoàn toàn ở server bằng projection theo vai trò.

Các màn hình và tính năng có nhãn **(P1)** thuộc ưu tiên mở rộng, ưu tiên hoàn thiện toàn bộ **P0** trước.

---

## 1. Sitemap và User Flow

### Sitemap

    HOST (laptop, >=1280px)                  PROJECTOR (16:9, fullscreen)     STUDENT (mobile-first)
    /login                                   /s/:id/projector?t=...           /join            (nhập mã)
    /                Dashboard               ├─ Slide                         /j/:code         (từ QR -> tự vào)
    ├─ /new/idea     AI tạo từ ý tưởng       ├─ Lớp QR                        /s/:id/live
    ├─ /new/paste    Dán nội dung            ├─ Quiz đang mở                  ├─ Theo dõi / Xem lại
    ├─ /new/pptx     Nhập .pptx              ├─ Kết quả (khi công bố)         ├─ Quiz (sheet)
    │   └─ Bản nháp (chung cho 3 luồng)      ├─ Câu hỏi được chiếu            ├─ Đặt câu hỏi (sheet)
    /p/:id/edit      Trình soạn thảo         └─ Phiên đã kết thúc             └─ Phiên đã kết thúc
    /p/:id/quizzes   Ngân hàng quiz + duyệt AI
    /s/:id/host      Bàn điều khiển (Presenter)
    /s/:id/report    Báo cáo sau buổi (P1)

### Các luồng chính

1. **Soạn bài:** Dashboard -> chọn 1 trong 3 cách (ý tưởng, dán nội dung, `.pptx`) -> **Bản nháp** (sửa, bỏ chọn slide) -> "Dùng bộ slide" -> Trình soạn thảo.
2. **Tạo quiz:** Trình soạn thảo -> tích chọn 1 hoặc vài slide -> "Tạo quiz bằng AI" -> Ngân hàng quiz (thẻ _Nháp AI_) -> sửa -> **Duyệt**. Chỉ quiz đã duyệt (`APPROVED`) mới mở được trong phiên.
3. **Mở buổi học:** "Bắt đầu trình chiếu" -> Bàn điều khiển -> "Mở máy chiếu" (mở cửa sổ mới, kéo sang màn hình thứ 2) -> bật QR -> sinh viên vào phiên.
4. **Sinh viên:** quét QR -> vào thẳng slide đang chiếu (chế độ **Theo dõi**) -> lùi lại xem slide đã chiếu (chế độ **Xem lại**) -> bấm **Về bài giảng** -> trả lời quiz / đặt câu hỏi / gửi biểu cảm.
5. **Vòng quiz:** **Mở (`OPEN`)** -> laptop thấy tiến độ nộp và phân bố đáp án (máy chiếu ẩn hoàn toàn) -> **Đóng (`CLOSED`)** -> **Công bố kết quả (`REVEALED`)** lên máy chiếu và điện thoại.
6. **Câu hỏi của sinh viên:** điện thoại gửi -> hàng chờ chỉ hiện trên laptop -> giảng viên chọn **Chiếu**, **Đã trả lời** hoặc **Ẩn**.

---

## 2. Danh sách màn hình

| Mã  | Màn hình                    | Vai trò   | Ưu tiên | Trạng thái cần thiết kế                    |
| --- | --------------------------- | --------- | ------- | ------------------------------------------ |
| H1  | Đăng nhập                   | Host      | P0      | lỗi, đang tải                              |
| H2  | Dashboard                   | Host      | P0      | rỗng, danh sách, bài đang LIVE             |
| H3  | Tạo từ ý tưởng              | Host      | P0      | form, AI đang tạo, lỗi/timeout             |
| H4  | Dán nội dung                | Host      | P0      | quá 12.000 ký tự, AI đang chia             |
| H5  | Nhập `.pptx`                | Host      | P0      | upload, sai định dạng, quá 10 MB           |
| H6  | Bản nháp (dùng chung H3–H5) | Host      | P0      | có nhãn nguồn: `Nháp AI` / `Từ PPTX`       |
| H7  | Trình soạn thảo             | Host      | P0      | khóa sửa slide khi phiên đang LIVE         |
| H8  | Ngân hàng quiz và duyệt     | Host      | P0      | Nháp AI / Đã duyệt / đang tạo              |
| H9  | Bàn điều khiển              | Host      | P0      | mất kết nối, quiz OPEN / CLOSED / REVEALED |
| H10 | Báo cáo sau buổi            | Host      | P1      | —                                          |
| P1  | Màn máy chiếu               | Projector | P0      | 6 trạng thái theo sitemap                  |
| S1  | Vào lớp                     | Student   | P0      | sai mã, phiên đã kết thúc                  |
| S2  | Theo dõi bài giảng          | Student   | P0      | Theo dõi / Xem lại / đang kết nối lại      |
| S3  | Quiz (sheet)                | Student   | P0      | chưa chọn / đã gửi / đã đóng / đã công bố  |
| S4  | Đặt câu hỏi (sheet)         | Student   | P0      | quá 300 ký tự, giới hạn gửi 20 giây        |
| S5  | Phiên kết thúc              | Student   | P0      | —                                          |

---

## 3. Design System

### Màu sắc

Màu được định nghĩa theo **ý nghĩa**, mỗi màu chỉ mang một ý nghĩa duy nhất:

| Token                   | Giá trị                     | Ý nghĩa, chỉ dùng cho                                           |
| ----------------------- | --------------------------- | --------------------------------------------------------------- |
| `--bg` / `--surface`    | `#F7F7F4` / `#FFFFFF`       | Nền giấy ấm và bề mặt thẻ                                       |
| `--ink` / `--ink-muted` | `#1A1D23` / `#5B6170`       | Chữ chính và chữ phụ                                            |
| `--border`              | `#E3E3DE`                   | Viền                                                            |
| `--primary`             | `#0E7C86` (hover `#0B656D`) | Hành động chính                                                 |
| `--live`                | `#D93A3F`                   | **Chỉ** báo "Lớp đang thấy" hoặc phiên LIVE                     |
| `--private`             | `#6E56CF`                   | **Chỉ** báo "Chỉ bạn thấy": ghi chú, slide kế tiếp, tiến độ nộp |
| `--pending`             | `#B7791F`                   | Cần xử lý: Nháp AI, câu hỏi chờ duyệt, biểu cảm _Em chưa rõ_    |
| `--success`             | `#2E7D32`                   | Đã duyệt, đáp án đúng, _Em hiểu_                                |
| `--danger`              | `#C62828`                   | Hành động phá hủy: Đóng quiz, Kết thúc phiên, Xóa               |

Yêu cầu bắt buộc:

- Mọi cặp chữ/nền đạt tương phản WCAG AA.
- Trạng thái **không chỉ thể hiện bằng màu**: luôn kèm icon và chữ.
- Bản đầu chỉ có chế độ sáng; giữ sẵn cấu trúc CSS tokens cho chế độ tối sau này.

### Typography

- **Font:** `Be Vietnam Pro` cho giao diện tiếng Việt; `JetBrains Mono` cho mã tham gia.
- Thang chữ cho Host và Student: `12 / 14 / 16 / 20 / 24 / 32px`. Line-height `1.5` cho thân bài, `1.2` cho tiêu đề. Ô nhập trên điện thoại tối thiểu `16px` để iOS không tự zoom.
- Máy chiếu dùng thang riêng theo `vw`:
  - Tiêu đề: `clamp(48px, 4.5vw, 96px)`.
  - Nội dung: `clamp(28px, 2.6vw, 56px)`.
  - Tối đa 6 gạch đầu dòng mỗi slide `CONTENT`.

### Spacing, bo góc, đổ bóng

- Spacing theo bội số 4px: `4, 8, 12, 16, 24, 32, 48, 64`.
- Bo góc: `6px` (ô nhập), `10px` (thẻ), `999px` (pill).
- Chỉ 2 mức đổ bóng: thẻ và overlay.
- Vùng chạm tối thiểu `44px` trên Host và `48px` trên Student.

### Buttons

- **Loại:** Primary, Secondary (viền), Ghost, Danger, và **Toggle trạng thái** (ví dụ "QR: Đang hiện / Đang ẩn").
- **Cỡ:** `sm` (32px), `md` (40px), `lg` (48px — dùng cho Student).
- **Trạng thái:** default, hover, `focus-visible` (vòng 2px), active, disabled, loading (giữ nguyên chữ, thêm spinner).
- **Quy tắc:** mỗi vùng chỉ có 1 nút Primary. Hành động không đảo ngược được (Đóng quiz, Kết thúc phiên) dùng Danger và hiện hộp thoại xác nhận.

### Cards

| Card           | Nội dung                                                                                                    |
| -------------- | ----------------------------------------------------------------------------------------------------------- |
| `SlideThumb`   | số thứ tự, tiêu đề, icon loại slide; trạng thái: hiện tại / kế tiếp / đã công bố / chưa công bố / đang chọn |
| `QuizCard`     | nhãn Nháp AI / Đã duyệt, chip "Căn cứ: Slide N"                                                             |
| `QuestionCard` | Chờ / Đang chiếu / Đã trả lời / Ẩn                                                                          |
| `StatCard`     | số online, số đã nộp                                                                                        |

### Các bộ trạng thái dùng chung

| Đối tượng            | Trạng thái                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------- |
| Kết nối              | online -> đang kết nối lại -> mất kết nối (banner, không chặn thao tác xem)                 |
| QuizRun              | `OPEN` -> `CLOSED` -> `REVEALED` (stepper 3 bước)                                           |
| Quiz                 | `DRAFT` / `APPROVED`                                                                        |
| Câu hỏi              | `PENDING` / `SHOWN` / `ANSWERED` / `HIDDEN`                                                 |
| Chế độ xem sinh viên | Theo dõi / Xem lại                                                                          |
| Tác vụ AI            | rỗng / đang tạo (thông điệp rõ ràng, không dùng phần trăm giả) / lỗi kèm nút thử lại / xong |

**Chuyển động:** chỉ dùng fade `120–150ms` khi đổi trạng thái. Không dùng hiệu ứng chuyển slide. Tôn trọng `prefers-reduced-motion`.

---

## 4. Wireframe

### H9: Bàn điều khiển (màn quan trọng nhất)

    ┌────────────────────────────────────────────────────────────────────────────────┐
    │ TicketBox · ● LIVE   Mã: K7P4QX [QR ▾]   👥 21 online   ● Đã kết nối            │
    │                                   [QR máy chiếu: Ẩn ⇄]  [Mở máy chiếu]  [Kết thúc]│
    ├──────┬──────────────────────────────────────────┬──────────────────────────────┤
    │Dàn ý │ 👁 LỚP ĐANG THẤY · Slide 4/6              │ [Quiz] [Câu hỏi ③] [Biểu cảm] │
    │ 1 ✓  │ ┌──────────────────────────────────────┐ │ Quiz "Ghế A5"                 │
    │ 2 ✓  │ │                                      │ │ ①Mở ──②Đóng ──③Công bố        │
    │ 3 ✓  │ │     SlideRenderer (16:9, lớn)        │ │ 🔒 Đã nộp 14/21               │
    │▶4    │ │                                      │ │ 🔒 Phân bố trực tiếp (chỉ Host)│
    │ 5 ○  │ └──────────────────────────────────────┘ │ [Đóng quiz]                   │
    │ 6 ○  │ [◀ Trước]      4 / 6       [Tiếp ▶]      │ ───────────────────────────── │
    │      │ 🔒 CHỈ BẠN THẤY                           │ Quiz đã duyệt của bài:        │
    │      │ ┌ Slide kế: 5 ───┐ ┌ Ghi chú ───────────┐│  • Ghế trống… (Căn cứ: S4)[Mở] │
    │      │ │ thumbnail      │ │ Nhấn mạnh: thấy     ││  • …                     [Mở] │
    │      │ └────────────────┘ │ ghế ≠ giữ ghế…      ││                               │
    └──────┴────────────────────┴─────────────────────┴──────────────────────────────┘

- **Phím tắt:** `←/→` đổi slide, `Q` bật/tắt QR.
- **Tab Câu hỏi:** mỗi câu có 3 nút Chiếu / Đã trả lời / Ẩn. Có badge đếm số câu đang chờ.
- **Tab Biểu cảm:** số 👍 và ❓ của slide hiện tại, kèm dải nhỏ theo từng slide.
- Dòng nhỏ dưới stepper luôn báo máy chiếu đang hiện gì (ví dụ: _"Máy chiếu đang hiện: Slide 4"_).

### P1: Máy chiếu

Không có thanh công cụ hay con trỏ. Các trạng thái:

    Slide ─────────────── Lớp QR (phủ lên slide) ─── Quiz đang mở ──────────── Kết quả (khi công bố)
    ┌──────────────────┐  ┌──────────────────┐       ┌──────────────────┐      ┌──────────────────┐
    │ Tiêu đề lớn      │  │  ▓▓▓  Quét để vào │       │ Câu hỏi…         │      │ A ███████ 8      │
    │ • ý 1            │  │  ▓▓▓  lớp         │       │ A ……   B ……      │      │ B ████████████ 12│
    │ • ý 2            │  │  ▓▓▓  K7P4QX      │       │ C ……   D ……      │      │ ✓ Đáp án B + GT  │
    │                  │  │  slides.app/j     │       │ Trả lời trên ĐT  │      │                  │
    └──────────────────┘  └──────────────────┘       └──────────────────┘      └──────────────────┘
    Câu hỏi được chiếu: dải dưới màn hình "❝ Nếu hai người bấm cùng lúc thì sao? ❞"

Khi quiz đang mở (`OPEN`), máy chiếu **không** hiện số người đã nộp hay phân bố đáp án.

### S2 và S3: Điện thoại (360px)

    Chế độ Theo dõi           Chế độ Xem lại                  Quiz (sheet phủ màn)
    ┌────────────────┐        ┌────────────────────────┐      ┌────────────────────┐
    │TicketBox ● 4/6 │        │⚠ Bạn đang xem slide 2  │      │ Quiz · đang mở     │
    │                │        │ Lớp đang ở slide 4     │      │ An và Bình cùng…   │
    │ Tiêu đề        │        │        [Về bài giảng]  │      │ ┌────────────────┐ │
    │ • ý 1          │        │ Tiêu đề slide 2        │      │ │ A  Có          │ │
    │ • ý 2          │        │ • …                    │      │ └────────────────┘ │
    │                │        │                        │      │ ┌────────────────┐ │
    │ ◀   4/6   ▶(⊘) │        │ ◀   2/4   ▶            │      │ │ B  Không    ✓  │ │
    ├────────────────┤        ├────────────────────────┤      │ └────────────────┘ │
    │[👍 Em hiểu]    │        │ (thanh tương tác giữ)  │      │ [  Gửi đáp án  ]   │
    │[❓ Em chưa rõ] │        └────────────────────────┘      └────────────────────┘
    │[💬 Đặt câu hỏi]│        Nút ▶ bị khóa ở slide hiện tại -> không có đường tới slide 5
    └────────────────┘

- **Sau khi gửi:** `"✓ Đã gửi — chờ giảng viên công bố"`.
- **Quiz đóng khi chưa gửi:** `"Quiz đã đóng"`. Không còn nút nào bấm được.
- **Khi quiz công bố (`REVEALED`):** hiện biểu đồ tỉ lệ, đáp án đúng và giải thích ngắn.

### S1: Vào lớp

- Logo và 1 ô nhập 6 ký tự kiểu OTP, tự viết hoa và tự loại ký tự `0, O, 1, I`. Nút **Vào lớp** (không bắt buộc nhập tên).
- Vào từ QR (`/j/:code`) thì bỏ qua màn này và vào thẳng phiên.
- Sai mã hoặc phiên đã kết thúc: báo lỗi ngay dưới ô nhập.

### H2: Dashboard

- Hàng trên: 4 thẻ cách bắt đầu — Trống / Từ ý tưởng / Dán nội dung / Nhập `.pptx`.
- Bên dưới: danh sách bài giảng, mỗi dòng có số slide, số quiz đã duyệt, nút `[Soạn]` và `[Trình chiếu]`.
- Bài đang LIVE có badge đỏ và nút `[Quay lại phiên]`.

### H3, H4, H5 và H6: Tạo slide & Bản nháp

- **H3 (Từ ý tưởng):** form gồm Chủ đề, Đối tượng học, Số slide (stepper 1–15). Bấm "Tạo bản nháp" hiện skeleton kèm thông điệp _"AI đang soạn N slide..."_.
- **H4 (Dán nội dung):** ô dán văn bản tối đa 12.000 ký tự, AI tự chia thành các slide nháp.
- **H5 (Nhập `.pptx`):** kéo thả hoặc chọn tệp `.pptx` tối đa 10 MB, có ghi chú _"Chỉ nhập văn bản; bỏ qua ảnh, bảng, hiệu ứng"_.
- **H6 (Bản nháp chung):** danh sách slide sửa trực tiếp được và có thể bỏ chọn từng slide. Có badge nguồn `Nháp AI` hoặc `Từ PPTX`. Nút chính: `[Dùng bộ slide này]`.

### H7: Trình soạn thảo

    ┌ Slides (kéo thả) ─┬ Biên tập (theo mẫu) ───────────────┬ 🔒 Ghi chú & AI ──────────┐
    │ ☐ 1 Tiêu đề       │ Mẫu: [Tiêu đề|Nội dung|Quiz]       │ Ghi chú thuyết trình      │
    │ ☑ 4 Nội dung  ●   │ Tiêu đề [....................]     │ [......................]  │
    │ ☐ 5 Quiz      ◇   │ Nội dung (mỗi dòng "- " = 1 ý)     │ AI: [Rút gọn] [Gợi ý ghi  │
    │ [+ Thêm slide]    │ [..........................]       │ chú] [Viết lại]           │
    │ ──────────────    │ Xem trước: SlideRenderer 16:9      │                           │
    │ [Tạo quiz từ 1    │                                    │                           │
    │  slide đã chọn]   │                                    │                           │
    └───────────────────┴────────────────────────────────────┴───────────────────────────┘

Khi phiên đang LIVE, hiện `LiveLockBanner` ("Đang trình chiếu — chỉ sửa được quiz") và khóa mọi thao tác thêm/xóa/sắp xếp/sửa slide.

### H8: Duyệt quiz

Mỗi quiz là một `QuizCard` có thể sửa:

- Câu hỏi;
- 2–4 lựa chọn, chọn đáp án đúng bằng radio;
- Giải thích ngắn;
- Chip **Căn cứ: Slide N**, bấm vào mở slide đó ở panel bên cạnh để đối chiếu;
- Nút `[Duyệt]` (Primary), `[Tạo lại]`, `[Xóa]`.

---

## 5. Component và cấu trúc Frontend

Stack: React, Vite, Tailwind CSS, shadcn/ui (chỉ giữ primitive, ghi đè toàn bộ token), Zustand, TanStack Query, Recharts, `qrcode.react`, `socket.io-client`.

    apps/web/src/
    ├─ app/            router.tsx · providers · layouts/{HostLayout, PresenterLayout,
    │                  ProjectorLayout, StudentLayout}  <- 3 cây route lazy-load tách biệt
    ├─ design-system/  tokens.css · Button · Badge · Card · Input · Textarea · Tabs · Dialog
    │                  · Sheet · Toast · Spinner · EmptyState · Stepper
    │                  · VisibilityTag (Lớp đang thấy / Chỉ bạn thấy) · ConnectionBanner · StatusPill
    ├─ features/
    │  ├─ slides/      SlideRenderer (1 component cho editor, host, projector, student; prop `size`)
    │  │               · SlideThumb · SlideOutline
    │  ├─ session/     useSessionSocket · stores/{hostStore, projectorStore, viewerStore}
    │  │               · SlideNav · QrPanel · ViewerModeBanner (Theo dõi/Xem lại)
    │  ├─ quiz/        QuizHostPanel · QuizRunStepper · QuizViewerSheet · QuizResultChart
    │  │               · QuizCard (duyệt) · QuizBank
    │  ├─ qa/          QaPanel · QuestionCard · QuestionSheet · ShownQuestionBanner
    │  ├─ reaction/    ReactionBar · ReactionSummary
    │  ├─ editor/      SlideList · SlideForm (theo mẫu) · NotesPanel · LiveLockBanner
    │  ├─ ai/          IdeaForm · PasteForm · DraftPreview · AiActionMenu · AiStatus
    │  ├─ import/      PptxUpload (dùng lại DraftPreview)
    │  └─ report/      SessionReport (P1)
    ├─ pages/          mỏng, chỉ ghép các feature lại
    └─ lib/            api.ts · socket.ts · errors.ts (đổi mã lỗi thành thông báo tiếng Việt)

Ba quyết định kiến trúc bắt buộc:

1. **Một `SlideRenderer` duy nhất** cho Editor, Host, Projector, Student.
2. **Mỗi vai trò có store riêng** gõ theo `HostView`, `ProjectorView`, `ViewerView` trong `packages/shared`. Component của Student không bao giờ import type của Host.
3. **Mọi mã lỗi `{ ok: false, code }`** đi qua một bảng `errors.ts` duy nhất để trả về thông báo tiếng Việt nhất quán.

---

## 6. Quy tắc nghiệp vụ đã chốt (Thay cho Mục 7 cũ)

Toàn bộ 10 điểm nghiệp vụ dưới đây đã được chốt chính thức để Frontend và Backend triển khai đồng nhất:

1. **Slide bị nhảy qua:** **Không** tính là đã công bố. Server lưu danh sách `publishedSlideIds` gồm các slide giảng viên thực sự đã chiếu qua; sinh viên chỉ xem lại được trong danh sách này.
2. **Nội dung khi "Công bố kết quả" (`REVEALED`):** Hiển thị **biểu đồ phân bố + đáp án đúng + giải thích ngắn** trên **cả máy chiếu và điện thoại** sinh viên.
3. **Laptop giảng viên khi quiz đang mở (`OPEN`):** Hiển thị **cả số người đã nộp (ví dụ 14/21) và phân bố đáp án trực tiếp** trong vùng gắn nhãn `Chỉ bạn thấy` (máy chiếu và sinh viên tuyệt đối không nhận dữ liệu này).
4. **Đổi đáp án quiz:** Sinh viên **chọn đáp án rồi bấm "Gửi đáp án"**, không cho sửa lại sau khi đã gửi thành công (khớp ràng buộc chống nộp trùng ở DB).
5. **Nhập tên khi vào lớp (S1):** **Không bắt buộc** nhập tên. Hệ thống tự tạo mã ẩn danh (`participantId` lưu trong `localStorage`) để sinh viên vào lớp ngay sau khi quét QR hoặc nhập mã 6 ký tự.
6. **Biểu cảm:** Gồm **2 loại** (_Em hiểu_ / _Em chưa rõ_), tính **theo từng slide**, hoạt động dạng nút bật/tắt và chỉ giữ trạng thái mới nhất của mỗi sinh viên trên slide đó.
7. **Câu hỏi được chiếu (`SHOWN`):** Hiện dải thông báo ở cạnh dưới màn hình trên **cả máy chiếu và điện thoại** sinh viên.
8. **Quiz mở từ ngân hàng khi đang ở slide nội dung:** Máy chiếu tạm thay thế slide bằng giao diện quiz, sau khi kết thúc quiz thì quay về slide đang giảng. Trên điện thoại, nếu sinh viên đang ở chế độ **Xem lại**, chỉ hiện banner `"Có quiz đang mở [Trả lời]"` chứ không tự bật sheet che màn hình.
9. **Mã tham gia trên máy chiếu:** Chỉ hiển thị mã QR và mã phòng khi giảng viên chủ động bật nút **QR máy chiếu** (hoặc nhấn phím `Q`), giữ màn hình chiếu sạch khi đang giảng.
10. **Phạm vi triển khai:** Làm đủ cả 3 cách tạo slide (H3 ý tưởng, H4 dán nội dung, H5 nhập `.pptx`) thuộc P0; tạm gác H10 (Báo cáo sau buổi) và tính năng so sánh 2 lượt quiz sang P1 (làm sau khi 4 tiêu chí demo đã chạy ổn định).
