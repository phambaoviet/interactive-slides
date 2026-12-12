import type { Quiz, SlideContent } from "@slides/shared";
import type { Db } from "./db.js";
import { toJson } from "./mappers.js";

/** Dữ liệu mẫu "TicketBox — Đặt vé xem phim" (khớp apps/web/src/lib/mockSeed.ts, id cố định). */
export const TICKETBOX_DECK_ID = "deck-ticketbox";

const SLIDES: Array<{ content: SlideContent; notes: string }> = [
  {
    content: {
      type: "TITLE",
      title: "TicketBox: Đặt vé xem phim",
      subtitle: "Xử lý tranh chấp khi nhiều người cùng giữ một ghế",
    },
    notes: "Chào lớp, giới thiệu bài toán đặt vé. Hỏi nhanh: ai từng bị mất ghế khi đang thanh toán?",
  },
  {
    content: {
      type: "CONTENT",
      title: "Bối cảnh",
      bullets: [
        "Rạp có sơ đồ ghế, mỗi suất chiếu ~200 ghế",
        "Giờ cao điểm: hàng nghìn người mở cùng một suất",
        "Người dùng chọn ghế rồi mới thanh toán",
      ],
    },
    notes: "Nhấn mạnh khoảng thời gian giữa lúc chọn ghế và lúc thanh toán — đó là nơi tranh chấp xảy ra.",
  },
  {
    content: {
      type: "CONTENT",
      title: "Thấy ghế trống ≠ giữ được ghế",
      bullets: [
        "Màn hình chỉ là ảnh chụp trạng thái tại một thời điểm",
        "Hai người có thể cùng thấy ghế A5 trống",
        "Chỉ server mới quyết định ai giữ ghế",
      ],
    },
    notes: "Nhấn mạnh: thấy ghế ≠ giữ ghế. Vẽ nhanh timeline 2 người bấm cùng lúc lên bảng.",
  },
  {
    content: {
      type: "CONTENT",
      title: "Giữ ghế tạm thời (hold)",
      bullets: [
        "Bấm chọn → server tạo hold có hạn 10 phút",
        "Ràng buộc duy nhất (suất chiếu, ghế) ở cơ sở dữ liệu",
        "Hết hạn hold → ghế tự trả lại",
        "Thanh toán thành công → hold thành vé",
      ],
    },
    notes:
      "Liên hệ với ràng buộc unique trong PostgreSQL. Gợi ý câu hỏi: nếu hold hết hạn đúng lúc đang thanh toán thì sao?",
  },
  {
    content: { type: "QUIZ", prompt: "An và Bình cùng bấm giữ ghế A5. Cả hai đều giữ được?", quizId: "quiz-a5" },
    notes: 'Mở quiz "Ghế A5" từ tab Quiz. Chờ khoảng 60% lớp nộp rồi mới đóng.',
  },
  {
    content: {
      type: "CONTENT",
      title: "Tóm tắt",
      bullets: [
        "Trạng thái trên màn hình có thể đã cũ",
        "Dùng ràng buộc ở DB để chống trùng",
        "Hold có thời hạn để không khóa ghế mãi",
      ],
    },
    notes: "Chốt lại 3 ý, giao bài tập: thiết kế bảng Hold.",
  },
];

const slideId = (order: number) => `slide-${order + 1}`;

const QUIZZES: Quiz[] = [
  {
    id: "quiz-a5",
    deckId: TICKETBOX_DECK_ID,
    sourceSlideId: "slide-3",
    question: "An và Bình cùng bấm giữ ghế A5 trong cùng một giây. Cả hai đều giữ được ghế?",
    options: [
      { id: "a", text: "Có, vì cả hai đều thấy ghế trống" },
      { id: "b", text: "Không, chỉ một người giữ được" },
      { id: "c", text: "Tùy người nào có mạng nhanh hơn trên màn hình" },
    ],
    correctOptionId: "b",
    explanation: "Ràng buộc duy nhất ở DB chỉ cho một lượt giữ thành công; người còn lại nhận lỗi và phải chọn ghế khác.",
    status: "APPROVED",
    origin: "AI",
  },
  {
    id: "quiz-hold",
    deckId: TICKETBOX_DECK_ID,
    sourceSlideId: "slide-4",
    question: "Vì sao hold cần có thời hạn?",
    options: [
      { id: "a", text: "Để ghế không bị khóa mãi khi người dùng bỏ dở" },
      { id: "b", text: "Để giảm dung lượng cơ sở dữ liệu" },
    ],
    correctOptionId: "a",
    explanation: "Nếu người dùng bỏ dở thanh toán, ghế phải được trả lại cho người khác.",
    status: "APPROVED",
    origin: "MANUAL",
  },
  {
    id: "quiz-who",
    deckId: TICKETBOX_DECK_ID,
    sourceSlideId: "slide-3",
    question: "Ai quyết định cuối cùng một ghế thuộc về ai?",
    options: [
      { id: "a", text: "Trình duyệt của người dùng" },
      { id: "b", text: "Nhân viên rạp" },
      { id: "c", text: "Server và cơ sở dữ liệu" },
      { id: "d", text: "Người bấm trước trên màn hình" },
    ],
    correctOptionId: "c",
    explanation: "Chỉ server có trạng thái đúng và ràng buộc DB mới đảm bảo không trùng.",
    status: "APPROVED",
    origin: "AI",
  },
  {
    // Nháp AI chưa duyệt — KHÔNG được mở trong phiên.
    id: "quiz-draft",
    deckId: TICKETBOX_DECK_ID,
    sourceSlideId: "slide-2",
    question: "Rạp có bao nhiêu ghế mỗi suất?",
    options: [
      { id: "a", text: "Khoảng 200" },
      { id: "b", text: "Khoảng 2000" },
    ],
    correctOptionId: "a",
    explanation: "Theo slide Bối cảnh.",
    status: "DRAFT",
    origin: "AI",
  },
];

/** Xóa (nếu có) rồi tạo lại bài TicketBox: 6 slide + 4 quiz (3 APPROVED, 1 DRAFT). */
export async function seedTicketBox(db: Db): Promise<void> {
  await db.deck.deleteMany({ where: { id: TICKETBOX_DECK_ID } });
  await db.deck.create({
    data: {
      id: TICKETBOX_DECK_ID,
      title: "TicketBox — Đặt vé xem phim",
      source: "AI_IDEA",
      slides: {
        create: SLIDES.map((s, order) => ({
          id: slideId(order),
          order,
          type: s.content.type,
          content: toJson(s.content),
          notes: s.notes,
        })),
      },
    },
  });
  for (const q of QUIZZES) {
    await db.quiz.create({
      data: {
        id: q.id,
        deckId: q.deckId,
        sourceSlideId: q.sourceSlideId,
        question: q.question,
        options: toJson(q.options),
        correctOptionId: q.correctOptionId,
        explanation: q.explanation,
        status: q.status,
        origin: q.origin,
      },
    });
  }
}
