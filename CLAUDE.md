# CLAUDE.md — Nền tảng trình chiếu tương tác có AI

## Công nghệ & Lệnh kiểm tra

- Cấu trúc Monorepo (`pnpm workspaces`): `packages/shared`, `apps/api` (Node.js + Express + Socket.IO + Prisma), `apps/web` (React + Vite + Tailwind + shadcn/ui + Zustand + TanStack Query).
- Cơ sở dữ liệu: PostgreSQL 16 (chạy local qua `docker compose up -d`).
- AI & Nhập liệu: `@google/genai` (`gemini-2.5-flash` dùng Structured Outputs khớp Zod) và `jszip` + `fast-xml-parser` cho tệp `.pptx`.
- Lệnh tự kiểm tra bắt buộc sau mỗi thay đổi:
  - `pnpm -r typecheck`
  - `pnpm --filter api test`
  - `pnpm --filter web build`
- Tài liệu đặc tả: `@docs/prd.md` (yêu cầu đồ án) và `@docs/ui-ux-spec.md` (thiết kế giao diện & quy tắc nghiệp vụ). Chỉ đọc đúng mục liên quan khi làm việc.

## Nguyên tắc bất biến (TUYỆT ĐỐI KHÔNG VI PHẠM)

1. **Lọc dữ liệu theo vai trò ở phía server:** Không bao giờ gửi ghi chú riêng (`notes`), slide kế tiếp (`nextSlide`), slide chưa công bố, hoặc phân bố đáp án quiz chưa công bố về socket/API của Sinh viên và Máy chiếu.
2. **Giới hạn xem slide:** Sinh viên chỉ được xem các slide đã từng được chiếu trong phiên (`publishedSlideIds`). Chặn mọi slide chưa chiếu ngay tại server.
3. **Vòng đời Quiz:** `DRAFT -> APPROVED` (trước buổi học); `OPEN -> CLOSED -> REVEALED` (trong buổi học). Dùng ràng buộc duy nhất `@@unique([quizRunId, participantId])` ở PostgreSQL để chống nộp trùng và từ chối mọi lượt nộp khi trạng thái khác `OPEN`.
4. **Tách biệt ở Frontend:** 3 nhánh route tải lười (`HostLayout`, `ProjectorLayout`, `StudentLayout`) và 3 store Zustand độc lập (`hostStore`, `projectorStore`, `viewerStore`). Component của Sinh viên TUYỆT ĐỐI KHÔNG import kiểu dữ liệu của Giảng viên (`HostView`).
5. **Một `SlideRenderer` duy nhất:** Dùng chung một component cho Trình soạn thảo, Bàn điều khiển, Máy chiếu và Điện thoại (điều chỉnh qua prop `size`).
6. **Hệ thống thiết kế (Design System):** Tuân thủ `tokens.css` (`--live` `#D93A3F` chỉ cho "Lớp đang thấy"/LIVE, `--private` `#6E56CF` chỉ cho "Chỉ bạn thấy", font `Be Vietnam Pro` và `JetBrains Mono`). Không dùng hiệu ứng chuyển slide, chỉ dùng hiệu ứng mờ (fade) 120–150ms.

## Bổ sung từ khung kiến trúc

- **Xác thực bằng Token không cần tài khoản:** Dùng `hostToken` (lưu `localStorage` của laptop) cho phiên và `deviceToken` (lưu `localStorage` của điện thoại, gắn với bảng `Participant`) để định danh sinh viên, chống nộp trùng quiz và giới hạn tần suất (rate-limit) gửi câu hỏi/biểu cảm.
- **Quy tắc công bố slide (`maxRevealedIndex`):** Lưu `maxRevealedIndex` trên `Session`. Sinh viên chỉ được xem các slide có `order <= maxRevealedIndex`.
- **Chạy mạng LAN khi demo:** Cấu hình Vite (`host: true`) và Express/Socket.IO CORS cho phép thiết bị khác trong cùng mạng LAN truy cập qua IP nội bộ.
