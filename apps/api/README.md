# apps/api — Backend trình chiếu tương tác

Node.js + Express 5 + Socket.IO + Prisma 7 (PostgreSQL 16) + `@google/genai` + `officeparser`.

## Chạy

```bash
docker compose up -d                       # Postgres 16 ở cổng 5440 (DB `slides` và `slides_test`)
cp apps/api/.env.example apps/api/.env     # điền GEMINI_API_KEY nếu muốn dùng AI
pnpm --filter api db:migrate               # áp migration (gồm partial unique index)
pnpm --filter api db:seed                  # nạp bài "TicketBox — Đặt vé xem phim"
pnpm dev:api                               # http://0.0.0.0:3001 (in kèm địa chỉ LAN)
pnpm --filter api test                     # test tích hợp trên DB `slides_test`
```

Demo qua LAN: đặt `PUBLIC_WEB_URL=http://<IP-LAN>:5173` để QR/link vào lớp trỏ đúng web; Vite chạy `host: true`.

## Phân quyền

Không có tài khoản. Token do server sinh, so sánh bằng `timingSafeEqual`, **vai trò suy ra từ token lúc kết nối** (không đọc từ payload từng event):

| Vai trò | Token | Nhận view |
|---|---|---|
| `host` | `hostToken` (trả một lần khi `POST /api/sessions`) | `HostView` — có `notes`, `nextSlide`, tiến độ, phân bố trực tiếp |
| `projector` | `projectorToken` (có trong `HostView`) | `ProjectorView` — slide hiện tại, QR khi bật, quiz công khai |
| `viewer` | `deviceToken` do điện thoại tự sinh | `ViewerView` — chỉ slide đã công bố + dữ liệu của chính mình |

Projection nằm ở `src/session/projections/*` (hàm thuần trên `Snapshot`, vốn **không chứa** `hostToken`/`deviceToken`).
Đáp án đúng, phân bố, giải thích và tổng lượt nộp chỉ xuất hiện khi quiz `REVEALED`.

## Socket.IO

Kết nối: `io(url, { auth: { sessionId, role, token } })`. Lỗi kết nối: `connect_error.message` là mã (`UNAUTHORIZED`, `SESSION_NOT_FOUND`).
Server phát `view` (payload theo vai trò) mỗi khi trạng thái đổi. Mọi lệnh có ack `ApiResult` (`{ ok: true, data }` | `{ ok: false, code }`).

| Vai trò | Event → payload |
|---|---|
| host | `change_slide {slideId}` · `toggle_qr {visible}` · `open_quiz {quizId}` · `close_quiz` · `reveal_quiz` · `dismiss_quiz` · `show_question {questionId}` · `hide_question {questionId}` · `answer_question {questionId}` · `end_session` |
| viewer | `submit_answer {runId, optionId}` · `ask_question {text}` · `react {slideId, kind \| null}` · `get_slide {slideId}` |

Role sai → `FORBIDDEN`; slide chưa chiếu → `SLIDE_NOT_PUBLISHED`; nộp trùng → `QUIZ_ALREADY_ANSWERED`;
nộp khi không `OPEN` → `QUIZ_NOT_OPEN`; hỏi quá nhanh (20 s) → `QUESTION_RATE_LIMITED`; biểu cảm (0,5 s) → `REACTION_RATE_LIMITED`.

## REST (`/api`, trả `ApiResult`)

- Bài giảng: `GET/POST /decks`, `GET/PUT/DELETE /decks/:id` · Slide: `POST /decks/:id/slides`, `POST /decks/:id/slides/reorder`, `PATCH/DELETE /slides/:id`
- Quiz: `GET/POST /decks/:id/quizzes`, `PATCH/DELETE /quizzes/:id`, `POST /quizzes/:id/approve`, `POST /quizzes/:id/regenerate`
- Phiên: `POST /sessions {deckId}` · `GET /join/:code` · `GET /sessions/:id/slides/:slideId` (header `x-device-token`)
- Nhập: `POST /import/pptx` (multipart, trường `file`, ≤ 10 MB)
- AI: `POST /ai/generate-slides` · `/ai/paste-to-slides` · `/ai/generate-quiz` · `/ai/rewrite-slide`
- Mọi thao tác ghi lên bài đang có phiên LIVE → `DECK_LOCKED_LIVE`.

Ghi chú: CRUD bài giảng không có xác thực (một giảng viên, đồ án demo); chỉ phiên trình chiếu được bảo vệ bằng token.
Xóa slide/quiz/bài sẽ xóa kéo theo lịch sử các phiên đã kết thúc của bài đó (cascade) — chưa có báo cáo sau buổi (P1).

## Toàn vẹn ở tầng DB

- `Answer @@unique([quizRunId, participantId])` — chống nộp trùng.
- Partial unique index `QuizRun_one_active_per_session` (`status IN ('OPEN','CLOSED')`) — mỗi phiên tối đa 1 quiz đang chạy.
- Nộp đáp án dùng `SELECT … FOR SHARE` trên `QuizRun`, "đóng quiz" là `UPDATE … WHERE status='OPEN'` → không có đáp án nào lọt vào sau khi đóng.

## Deploy production (1 server, ví dụ Render)

Một tiến trình Express phục vụ `/api`, `/socket.io` **và** giao diện đã build (`apps/web/dist`) khi `NODE_ENV=production`;
mọi GET không thuộc `/api`/`/socket.io` và không phải tệp tĩnh được trả về `index.html` (React Router chạy khi reload `/join`, `/s/:id/live`, ...).

| | Lệnh |
|---|---|
| Build | `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm build` |
| Start | `pnpm start` (= `prisma generate && prisma migrate deploy && tsx src/index.ts`) |
| Health check | `/api/health` |

Biến môi trường: `NODE_ENV=production`, `NODE_VERSION=22`, `DATABASE_URL`, `GEMINI_API_KEY`, tùy chọn `GEMINI_MODEL`, `AI_TIMEOUT_MS`,
`PUBLIC_WEB_URL`, `CORS_ORIGINS`. `PORT` do nền tảng cấp. Không đặt `VITE_API_URL` (web gọi cùng origin).
Origin trong QR/link vào lớp: `PUBLIC_WEB_URL` → `RENDER_EXTERNAL_URL` (Render tự đặt) → `x-forwarded-host`/`Host` của host/máy chiếu.
`@slides/shared` không có bước build riêng (web và api dùng trực tiếp mã nguồn TS); `pnpm --filter api build` chỉ kiểm kiểu.
