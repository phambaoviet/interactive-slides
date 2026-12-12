import { MAX_QUESTION_CHARS, QUESTION_COOLDOWN_MS } from "@slides/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deviceToken, startHarness, type Harness } from "./harness.js";
import { RateLimiter } from "../session/rate-limit.js";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(async () => {
  await h.stop();
});

describe("RateLimiter", () => {
  it("kiểm-và-đặt đồng bộ, khóa độc lập theo từng người", () => {
    let now = 1000;
    const rl = new RateLimiter(() => now);
    expect(rl.tryAcquire("a", 500)).toBe(true);
    expect(rl.tryAcquire("a", 500)).toBe(false);
    expect(rl.tryAcquire("b", 500)).toBe(true);
    now += 499;
    expect(rl.tryAcquire("a", 500)).toBe(false);
    now += 1;
    expect(rl.tryAcquire("a", 500)).toBe(true);
    expect(rl.tryAcquire("seeded", 500, now - 100)).toBe(false); // lần cuối biết từ DB
  });
});

describe("giới hạn câu hỏi 20s / biểu cảm 0,5s theo thiết bị", () => {
  it("câu hỏi: chặn trong 20s, cho phép sau 20s, mỗi thiết bị tính riêng", async () => {
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    const a = await h.connect(s.sessionId, "viewer", deviceToken(1));
    const b = await h.connect(s.sessionId, "viewer", deviceToken(2));

    expect(await a.emit("ask_question", { text: "Câu 1" })).toEqual({ ok: true, data: null });
    expect(await a.emit("ask_question", { text: "Câu 2" })).toEqual({ ok: false, code: "QUESTION_RATE_LIMITED" });
    expect(await b.emit("ask_question", { text: "Của B" })).toEqual({ ok: true, data: null });

    // View của người hỏi cho biết khi nào được hỏi tiếp.
    const cooling = await a.waitFor((v) => typeof v.questionCooldownUntil === "number");
    expect(cooling.questionCooldownUntil).toBeGreaterThan(h.clock.now);

    h.clock.advance(QUESTION_COOLDOWN_MS - 1);
    expect(await a.emit("ask_question", { text: "Câu 2" })).toEqual({ ok: false, code: "QUESTION_RATE_LIMITED" });
    h.clock.advance(1);
    expect(await a.emit("ask_question", { text: "Câu 2" })).toEqual({ ok: true, data: null });

    // Câu bị chặn không được lưu.
    const hv = await host.waitFor((v) => v.questions.length === 3);
    expect(hv.questions.map((q: { text: string }) => q.text).sort()).toEqual(["Câu 1", "Câu 2", "Của B"]);
    expect(hv.questions.every((q: { status: string }) => q.status === "PENDING")).toBe(true);
  });

  it("câu hỏi gửi song song chỉ lọt một câu", async () => {
    const s = await h.newSession();
    const a = await h.connect(s.sessionId, "viewer", deviceToken(3));
    const results = await Promise.all(Array.from({ length: 5 }, (_, i) => a.emit("ask_question", { text: `Song song ${i}` })));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await h.db.question.count({ where: { sessionId: s.sessionId } })).toBe(1);
  });

  it("cooldown lấy từ DB nên không bị lách bằng cách khởi động lại bộ đếm", async () => {
    const s = await h.newSession();
    const a = await h.connect(s.sessionId, "viewer", deviceToken(4));
    await a.emit("ask_question", { text: "Trước khi restart" });
    h.server.service.limiter.clear(`${s.sessionId}:`); // mô phỏng server khởi động lại
    expect(await a.emit("ask_question", { text: "Ngay sau restart" })).toEqual({ ok: false, code: "QUESTION_RATE_LIMITED" });
  });

  it("kiểm tra độ dài và nội dung rỗng (không tốn lượt)", async () => {
    const s = await h.newSession();
    const a = await h.connect(s.sessionId, "viewer", deviceToken(5));
    expect(await a.emit("ask_question", { text: "x".repeat(MAX_QUESTION_CHARS + 1) })).toEqual({ ok: false, code: "QUESTION_TOO_LONG" });
    expect(await a.emit("ask_question", { text: "   " })).toEqual({ ok: false, code: "VALIDATION_FAILED" });
    expect(await a.emit("ask_question", { text: "x".repeat(MAX_QUESTION_CHARS) })).toEqual({ ok: true, data: null });
  });

  it("biểu cảm: chặn trong 0,5s, bật/tắt, chỉ giữ trạng thái mới nhất mỗi slide", async () => {
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    const a = await h.connect(s.sessionId, "viewer", deviceToken(6));
    const b = await h.connect(s.sessionId, "viewer", deviceToken(7));

    expect(await a.emit("react", { slideId: "slide-1", kind: "CONFUSED" })).toEqual({ ok: true, data: null });
    expect(await a.emit("react", { slideId: "slide-1", kind: "UNDERSTOOD" })).toEqual({ ok: false, code: "REACTION_RATE_LIMITED" });
    expect(await b.emit("react", { slideId: "slide-1", kind: "CONFUSED" })).toEqual({ ok: true, data: null });
    h.clock.advance(499);
    expect(await a.emit("react", { slideId: "slide-1", kind: "UNDERSTOOD" })).toEqual({ ok: false, code: "REACTION_RATE_LIMITED" });
    h.clock.advance(1);
    expect(await a.emit("react", { slideId: "slide-1", kind: "UNDERSTOOD" })).toEqual({ ok: true, data: null });

    const hv = await host.waitFor((v) => v.reactionsBySlide["slide-1"]?.understood === 1);
    expect(hv.reactionsBySlide["slide-1"]).toEqual({ understood: 1, confused: 1 });
    expect(await h.db.reaction.count({ where: { sessionId: s.sessionId } })).toBe(2);

    h.clock.advance(600);
    expect(await a.emit("react", { slideId: "slide-1", kind: null })).toEqual({ ok: true, data: null });
    const cleared = await host.waitFor((v) => v.reactionsBySlide["slide-1"]?.understood === 0);
    expect(cleared.reactionsBySlide["slide-1"]).toEqual({ understood: 0, confused: 1 });
    // Sinh viên chỉ thấy biểu cảm của chính mình.
    expect((await b.waitFor((v) => v.myReactions["slide-1"] === "CONFUSED")).myReactions).toEqual({ "slide-1": "CONFUSED" });
    await a.waitFor((v) => Object.keys(v.myReactions).length === 0);
  });
});
