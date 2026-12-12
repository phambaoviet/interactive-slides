import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deviceToken, startHarness, WEB_URL, type Harness, type TestClient } from "./harness.js";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(async () => {
  await h.stop();
});

const NOTES = [
  "Chào lớp, giới thiệu bài toán đặt vé",
  "Nhấn mạnh: thấy ghế ≠ giữ ghế",
  "Liên hệ với ràng buộc unique",
  "Chờ khoảng 60% lớp nộp rồi mới đóng",
  "Chốt lại 3 ý, giao bài tập",
];
/** Nội dung các slide host CHƯA chiếu tới (slide-4, slide-5, slide-6) và slide bị nhảy qua (slide-2). */
const UNPUBLISHED = ["Giữ ghế tạm thời", "Hold có thời hạn", "Bấm chọn → server tạo hold", "Tóm tắt", "Rạp có sơ đồ ghế", "Cả hai đều giữ được?"];

const dump = (c: TestClient) => c.views.map((v) => JSON.stringify(v)).join("\n");

describe("projection theo vai trò", () => {
  it("máy chiếu và sinh viên không bao giờ nhận dữ liệu riêng tư, kể cả khi quiz chưa công bố", async () => {
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    const proj = await h.connect(s.sessionId, "projector", s.projectorToken);
    const v1 = await h.connect(s.sessionId, "viewer", deviceToken(1));
    const v2 = await h.connect(s.sessionId, "viewer", deviceToken(2));

    // Host nhảy slide-1 → slide-3 (bỏ qua slide-2), mở quiz-a5, sinh viên nộp, đặt câu hỏi.
    expect(await host.emit("change_slide", { slideId: "slide-3" })).toMatchObject({ ok: true });
    expect(await host.emit("toggle_qr", { visible: true })).toMatchObject({ ok: true });
    expect(await host.emit("open_quiz", { quizId: "quiz-a5" })).toMatchObject({ ok: true });
    const runId = (await v1.waitFor((v) => v.activeQuiz?.status === "OPEN")).activeQuiz.runId;
    expect(await v1.emit("submit_answer", { runId, optionId: "b" })).toMatchObject({ ok: true });
    expect(await v2.emit("submit_answer", { runId, optionId: "a" })).toMatchObject({ ok: true });
    expect(await v1.emit("ask_question", { text: "Hold hết hạn thì sao?" })).toMatchObject({ ok: true });
    await host.waitFor((v) => v.activeQuizRun?.submittedCount === 2);
    expect(await host.emit("close_quiz")).toMatchObject({ ok: true });
    await v1.waitFor((v) => v.activeQuiz?.status === "CLOSED");

    for (const [name, client] of [["projector", proj], ["viewer", v1], ["viewer2", v2]] as const) {
      const text = dump(client);
      for (const secret of [...NOTES, ...UNPUBLISHED]) expect(text, `${name} lộ: ${secret}`).not.toContain(secret);
      for (const key of ["notes", "nextSlide", "hostToken", "deviceToken", "approvedQuizzes", "reactionsBySlide"]) {
        expect(text, `${name} lộ khóa ${key}`).not.toContain(`"${key}"`);
      }
      expect(text).not.toContain(s.hostToken);
      expect(text).not.toContain(deviceToken(1));
      expect(text).not.toContain(deviceToken(2));
      // Chưa REVEALED: không đáp án đúng, không phân bố, không giải thích, không số lượt nộp.
      for (const key of ["correctOptionId", "distribution", "explanation", "totalAnswers", "submittedCount"]) {
        expect(text, `${name} lộ ${key} khi chưa công bố`).not.toContain(`"${key}"`);
      }
    }
    expect(dump(proj)).not.toContain(s.projectorToken);
    expect(dump(v1)).not.toContain(s.projectorToken);

    // Máy chiếu chỉ có slide hiện tại + QR khi host bật.
    expect(proj.last.currentSlide).toMatchObject({ id: "slide-3" });
    expect(Object.keys(proj.last.currentSlide).sort()).toEqual(["content", "id", "order"]);
    expect(proj.last.join).toEqual({ code: s.joinCode, url: `${WEB_URL}/j/${s.joinCode}` });
    // Sinh viên chỉ thấy slide-1 và slide-3 (slide-2 bị nhảy qua).
    expect(v1.last.publishedSlides.map((x: { id: string }) => x.id)).toEqual(["slide-1", "slide-3"]);
    expect(v1.last.totalSlides).toBe(6);
    expect(v1.last.myAnswerOptionId).toBe("b");
    expect(v2.last.myAnswerOptionId).toBe("a");

    // Host thì thấy tất cả: ghi chú, slide kế tiếp, tiến độ và phân bố trực tiếp.
    const hv = host.last;
    expect(hv.currentSlide.notes).toContain("Nhấn mạnh: thấy ghế");
    expect(hv.nextSlide.id).toBe("slide-4");
    expect(hv.projectorToken).toBe(s.projectorToken);
    expect(hv.activeQuizRun.submittedCount).toBe(2);
    expect(hv.activeQuizRun.distribution).toEqual({ a: 1, b: 1, c: 0 });
    expect(hv.activeQuizRun.quiz.correctOptionId).toBe("b");
    expect(hv.approvedQuizzes.map((q: { id: string }) => q.id).sort()).toEqual(["quiz-a5", "quiz-hold", "quiz-who"]);
    expect(hv.onlineCount).toBe(2);
    expect(hv.questions).toHaveLength(1);
  });

  it("sau REVEALED máy chiếu và sinh viên mới thấy phân bố + đáp án đúng + giải thích", async () => {
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    const proj = await h.connect(s.sessionId, "projector", s.projectorToken);
    const v1 = await h.connect(s.sessionId, "viewer", deviceToken(11));
    await host.emit("open_quiz", { quizId: "quiz-a5" });
    const runId = (await v1.waitFor((v) => v.activeQuiz?.status === "OPEN")).activeQuiz.runId;
    await v1.emit("submit_answer", { runId, optionId: "b" });
    await host.emit("close_quiz");
    await host.emit("reveal_quiz");
    const pv = await proj.waitFor((v) => v.activeQuiz?.status === "REVEALED");
    const vv = await v1.waitFor((v) => v.activeQuiz?.status === "REVEALED");
    for (const q of [pv.activeQuiz, vv.activeQuiz]) {
      expect(q.correctOptionId).toBe("b");
      expect(q.distribution).toEqual({ a: 0, b: 1, c: 0 });
      expect(q.totalAnswers).toBe(1);
      expect(q.explanation).toContain("Ràng buộc duy nhất");
    }
  });

  it("câu hỏi được chiếu chỉ lộ nội dung, không lộ participantId", async () => {
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    const proj = await h.connect(s.sessionId, "projector", s.projectorToken);
    const v1 = await h.connect(s.sessionId, "viewer", deviceToken(21));
    await v1.emit("ask_question", { text: "Câu hỏi thử?" });
    const q = (await host.waitFor((v) => v.questions.length === 1)).questions[0];
    expect(q.status).toBe("PENDING");
    // Mặc định câu hỏi chỉ hiện trên laptop.
    expect(dump(proj)).not.toContain("Câu hỏi thử");
    expect(dump(v1)).not.toContain("Câu hỏi thử");
    await host.emit("show_question", { questionId: q.id });
    const shown = await proj.waitFor((v) => v.shownQuestion !== null);
    expect(shown.shownQuestion).toEqual({ id: q.id, text: "Câu hỏi thử?" });
    await v1.waitFor((v) => v.shownQuestion !== null);
    expect(dump(proj)).not.toContain("participantId");
  });
});
