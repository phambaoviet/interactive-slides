import type { ApiResult } from "@slides/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isUniqueViolation } from "../errors.js";
import { deviceToken, startHarness, type Harness, type TestClient } from "./harness.js";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(async () => {
  await h.stop();
});

async function setup(viewerCount = 2) {
  const s = await h.newSession();
  const host = await h.connect(s.sessionId, "host", s.hostToken);
  const proj = await h.connect(s.sessionId, "projector", s.projectorToken);
  const viewers: TestClient[] = [];
  for (let i = 0; i < viewerCount; i++) viewers.push(await h.connect(s.sessionId, "viewer", deviceToken(100 + i)));
  return { s, host, proj, viewers };
}

const openRun = async (host: TestClient, viewer: TestClient, quizId = "quiz-a5") => {
  expect(await host.emit("open_quiz", { quizId })).toEqual({ ok: true, data: null });
  return (await viewer.waitFor((v) => v.activeQuiz?.status === "OPEN")).activeQuiz.runId as string;
};

describe("vòng đời quiz OPEN → CLOSED → REVEALED", () => {
  it("đi đúng từng bước và từ chối nhảy bước", async () => {
    const { host, proj, viewers } = await setup(1);
    const [v1] = viewers as [TestClient];

    expect(await host.emit("close_quiz")).toEqual({ ok: false, code: "NOT_FOUND" }); // chưa có run
    await openRun(host, v1);
    expect(await host.emit("reveal_quiz")).toEqual({ ok: false, code: "INVALID_TRANSITION" }); // OPEN → REVEALED
    expect(await host.emit("dismiss_quiz")).toEqual({ ok: false, code: "INVALID_TRANSITION" });

    expect(await host.emit("close_quiz")).toEqual({ ok: true, data: null });
    expect((await v1.waitFor((v) => v.activeQuiz?.status === "CLOSED")).activeQuiz.status).toBe("CLOSED");
    await proj.waitFor((v) => v.activeQuiz?.status === "CLOSED");
    expect(await host.emit("close_quiz")).toEqual({ ok: false, code: "INVALID_TRANSITION" }); // đóng lại lần 2

    expect(await host.emit("reveal_quiz")).toEqual({ ok: true, data: null });
    await v1.waitFor((v) => v.activeQuiz?.status === "REVEALED");
    expect(await host.emit("reveal_quiz")).toEqual({ ok: false, code: "INVALID_TRANSITION" });
    expect(await host.emit("close_quiz")).toEqual({ ok: false, code: "INVALID_TRANSITION" });

    // Gỡ kết quả → máy chiếu/điện thoại quay lại slide đang giảng.
    expect(await host.emit("dismiss_quiz")).toEqual({ ok: true, data: null });
    await proj.waitFor((v) => v.activeQuiz === null);
    await v1.waitFor((v) => v.activeQuiz === null);
  });

  it("chỉ mở được quiz đã duyệt; mỗi lúc chỉ 1 quiz đang chạy", async () => {
    const { host, viewers } = await setup(1);
    const [v1] = viewers as [TestClient];
    expect(await host.emit("open_quiz", { quizId: "quiz-draft" })).toEqual({ ok: false, code: "QUIZ_NOT_APPROVED" });
    expect(await host.emit("open_quiz", { quizId: "quiz-khong-co" })).toEqual({ ok: false, code: "NOT_FOUND" });
    await openRun(host, v1);
    expect(await host.emit("open_quiz", { quizId: "quiz-hold" })).toEqual({ ok: false, code: "QUIZ_RUN_ALREADY_ACTIVE" });
    await host.emit("close_quiz");
    expect(await host.emit("open_quiz", { quizId: "quiz-hold" })).toEqual({ ok: false, code: "QUIZ_RUN_ALREADY_ACTIVE" }); // CLOSED vẫn chiếm chỗ
    await host.emit("reveal_quiz");
    // Sau REVEALED mở được quiz tiếp theo (hoặc chạy lại chính quiz đó).
    expect(await host.emit("open_quiz", { quizId: "quiz-a5" })).toEqual({ ok: true, data: null });
  });

  it("chuyển slide sau khi công bố thì kết quả được gỡ (§6.8)", async () => {
    const { host, proj, viewers } = await setup(1);
    const [v1] = viewers as [TestClient];
    await openRun(host, v1);
    await host.emit("close_quiz");
    await host.emit("reveal_quiz");
    await proj.waitFor((v) => v.activeQuiz?.status === "REVEALED");
    await host.emit("change_slide", { slideId: "slide-2" });
    await proj.waitFor((v) => v.activeQuiz === null);
  });

  it("DB tự chặn 2 run chưa REVEALED trong cùng phiên (partial unique index)", async () => {
    const { s, host, viewers } = await setup(1);
    await openRun(host, viewers[0] as TestClient);
    const err = await h.db.quizRun.create({ data: { sessionId: s.sessionId, quizId: "quiz-hold" } }).catch((e: unknown) => e);
    expect(isUniqueViolation(err)).toBe(true);
    expect(await h.db.quizRun.count({ where: { sessionId: s.sessionId } })).toBe(1);
  });

  it("kết thúc phiên đóng quiz đang mở và từ chối mọi lệnh sau đó", async () => {
    const { s, host, viewers } = await setup(1);
    const [v1] = viewers as [TestClient];
    const runId = await openRun(host, v1);
    expect(await host.emit("end_session")).toEqual({ ok: true, data: null });
    const ended = await v1.waitFor((v) => v.status === "ENDED");
    expect(ended.activeQuiz.status).toBe("CLOSED");
    expect(await v1.emit("submit_answer", { runId, optionId: "a" })).toEqual({ ok: false, code: "SESSION_ENDED" });
    expect(await host.emit("change_slide", { slideId: "slide-2" })).toEqual({ ok: false, code: "SESSION_ENDED" });
    expect(await host.emit("end_session")).toEqual({ ok: false, code: "SESSION_ENDED" });
    expect((await h.db.session.findUniqueOrThrow({ where: { id: s.sessionId } })).status).toBe("ENDED");
  });
});

describe("nộp đáp án", () => {
  it("không tính trùng: lần 2 bị QUIZ_ALREADY_ANSWERED và đáp án đầu được giữ", async () => {
    const { host, viewers } = await setup(2);
    const [v1, v2] = viewers as [TestClient, TestClient];
    const runId = await openRun(host, v1);

    expect(await v1.emit("submit_answer", { runId, optionId: "b" })).toEqual({ ok: true, data: null });
    expect(await v1.emit("submit_answer", { runId, optionId: "a" })).toEqual({ ok: false, code: "QUIZ_ALREADY_ANSWERED" });
    expect(await v1.emit("submit_answer", { runId, optionId: "b" })).toEqual({ ok: false, code: "QUIZ_ALREADY_ANSWERED" });
    expect(await v2.emit("submit_answer", { runId, optionId: "zzz" })).toEqual({ ok: false, code: "VALIDATION_FAILED" });
    expect(await v2.emit("submit_answer", { runId: "run-khong-co", optionId: "a" })).toEqual({ ok: false, code: "QUIZ_NOT_OPEN" });
    expect(await v2.emit("submit_answer", { runId, optionId: "a" })).toEqual({ ok: true, data: null });

    const hv = await host.waitFor((v) => v.activeQuizRun?.submittedCount === 2);
    expect(hv.activeQuizRun.distribution).toEqual({ a: 1, b: 1, c: 0 });
    expect((await v1.waitFor((v) => v.myAnswerOptionId === "b")).myAnswerOptionId).toBe("b");
    expect(await h.db.answer.count({ where: { quizRunId: runId } })).toBe(2);
  });

  it("10 lần nộp song song của cùng một người chỉ ghi đúng 1 dòng", async () => {
    const { host, viewers } = await setup(1);
    const [v1] = viewers as [TestClient];
    const runId = await openRun(host, v1);
    const results = await Promise.all(Array.from({ length: 10 }, () => v1.emit("submit_answer", { runId, optionId: "b" })));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.code === "QUIZ_ALREADY_ANSWERED")).toHaveLength(9);
    expect(await h.db.answer.count({ where: { quizRunId: runId } })).toBe(1);
  });

  it("ràng buộc @@unique([quizRunId, participantId]) có hiệu lực ngay ở DB", async () => {
    const { host, viewers } = await setup(1);
    const [v1] = viewers as [TestClient];
    const runId = await openRun(host, v1);
    await v1.emit("submit_answer", { runId, optionId: "b" });
    const participantId = (v1.last as { participantId: string }).participantId;
    const err = await h.db.answer.create({ data: { quizRunId: runId, participantId, optionId: "a" } }).catch((e: unknown) => e);
    expect(isUniqueViolation(err)).toBe(true);
  });

  it("từ chối nộp sau khi đóng (QUIZ_NOT_OPEN) và sau khi công bố", async () => {
    const { host, viewers } = await setup(2);
    const [v1, v2] = viewers as [TestClient, TestClient];
    const runId = await openRun(host, v1);
    await v1.emit("submit_answer", { runId, optionId: "b" });
    await host.emit("close_quiz");
    expect(await v2.emit("submit_answer", { runId, optionId: "a" })).toEqual({ ok: false, code: "QUIZ_NOT_OPEN" });
    await host.emit("reveal_quiz");
    expect(await v2.emit("submit_answer", { runId, optionId: "a" })).toEqual({ ok: false, code: "QUIZ_NOT_OPEN" });
    expect(await h.db.answer.count({ where: { quizRunId: runId } })).toBe(1);
  });

  it("nộp bài phải chờ lượt đóng quiz đang dở rồi bị từ chối (khóa FOR SHARE, tất định)", async () => {
    const s = await h.newSession();
    await h.server.service.openQuiz(s.sessionId, "quiz-a5");
    const run = await h.db.quizRun.findFirstOrThrow({ where: { sessionId: s.sessionId } });
    const pid = await h.server.service.joinParticipant(s.sessionId, deviceToken(600));

    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let began!: () => void;
    const beganP = new Promise<void>((r) => (began = r));
    // Giữ một giao dịch đã UPDATE sang CLOSED nhưng chưa commit.
    const closer = h.db.$transaction(async (tx) => {
      await tx.quizRun.update({ where: { id: run.id }, data: { status: "CLOSED", closedAt: new Date() } });
      began();
      await gate;
    });
    await beganP;

    let settled = false;
    const submit = h.server.service.submitAnswer(s.sessionId, pid, run.id, "a").then(
      () => "ok",
      (e: { code: string }) => e.code,
    );
    void submit.then(() => (settled = true));
    await new Promise((r) => setTimeout(r, 200));
    expect(settled, "lượt nộp phải bị chặn chờ khóa chứ không đọc trạng thái OPEN cũ").toBe(false);

    release();
    await closer;
    expect(await submit).toBe("QUIZ_NOT_OPEN");
    expect(await h.db.answer.count({ where: { quizRunId: run.id } })).toBe(0);
  });

  it("đóng quiz và nộp bài chạy đua: kết quả ack khớp DB, lượt bị từ chối đều vì quiz đã đóng", async () => {
    const s = await h.newSession();
    await h.server.service.openQuiz(s.sessionId, "quiz-a5");
    const run = await h.db.quizRun.findFirstOrThrow({ where: { sessionId: s.sessionId } });
    const participants = await Promise.all(
      Array.from({ length: 25 }, (_, i) => h.server.service.joinParticipant(s.sessionId, deviceToken(500 + i))),
    );

    const submit = (pid: string): Promise<ApiResult<null>> =>
      h.server.service.submitAnswer(s.sessionId, pid, run.id, "a").then(
        () => ({ ok: true as const, data: null }),
        (e: { code: never }) => ({ ok: false as const, code: e.code }),
      );
    const [results] = await Promise.all([
      Promise.all(participants.map(submit)),
      h.server.service.advanceQuiz(s.sessionId, "OPEN"),
    ]);

    expect((await h.db.quizRun.findUniqueOrThrow({ where: { id: run.id } })).status).toBe("CLOSED");
    // Số đáp án trong DB đúng bằng số lượt được báo "ok"; không còn lượt nào lọt vào sau đó.
    expect(await h.db.answer.count({ where: { quizRunId: run.id } })).toBe(results.filter((r) => r.ok).length);
    for (const r of results) if (!r.ok) expect(r.code).toBe("QUIZ_NOT_OPEN");
    const late = await submit(await h.server.service.joinParticipant(s.sessionId, deviceToken(999)));
    expect(late).toEqual({ ok: false, code: "QUIZ_NOT_OPEN" });
  });
});
