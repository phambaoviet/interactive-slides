import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deviceToken, startHarness, type Harness } from "./harness.js";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(async () => {
  await h.stop();
});

const HOST_EVENTS: Array<[string, object]> = [
  ["change_slide", { slideId: "slide-3" }],
  ["toggle_qr", { visible: true }],
  ["open_quiz", { quizId: "quiz-a5" }],
  ["close_quiz", {}],
  ["reveal_quiz", {}],
  ["dismiss_quiz", {}],
  ["show_question", { questionId: "x" }],
  ["hide_question", { questionId: "x" }],
  ["answer_question", { questionId: "x" }],
  ["end_session", {}],
];

describe("xác thực khi kết nối", () => {
  it("từ chối token sai và phiên không tồn tại", async () => {
    const s = await h.newSession();
    expect(await h.connectError(s.sessionId, "host", "token-sai-hoan-toan")).toBe("UNAUTHORIZED");
    expect(await h.connectError(s.sessionId, "projector", "token-sai-hoan-toan")).toBe("UNAUTHORIZED");
    expect(await h.connectError("khong-ton-tai", "host", s.hostToken)).toBe("SESSION_NOT_FOUND");
    expect(await h.connectError(s.sessionId, "admin", s.hostToken)).toBe("UNAUTHORIZED");
    expect(await h.connectError(s.sessionId, "host", "")).toBe("UNAUTHORIZED");
  });

  it("projectorToken không dùng được để làm host và ngược lại", async () => {
    const s = await h.newSession();
    expect(await h.connectError(s.sessionId, "host", s.projectorToken)).toBe("UNAUTHORIZED");
    expect(await h.connectError(s.sessionId, "projector", s.hostToken)).toBe("UNAUTHORIZED");
  });

  it("hostToken của phiên khác không mở được phiên này", async () => {
    const a = await h.newSession();
    const other = await h.db.deck.create({
      data: { title: "Bài khác", slides: { create: [{ order: 0, type: "TITLE", content: { type: "TITLE", title: "X" } }] } },
    });
    const b = await h.newSession(other.id);
    expect(await h.connectError(b.sessionId, "host", a.hostToken)).toBe("UNAUTHORIZED");
    expect(await h.connectError(a.sessionId, "host", b.hostToken)).toBe("UNAUTHORIZED");
    expect(await h.connectError(b.sessionId, "projector", a.projectorToken)).toBe("UNAUTHORIZED");
  });

  it("khai role=viewer bằng hostToken chỉ nhận view sinh viên, không có quyền host", async () => {
    const s = await h.newSession();
    const impostor = await h.connect(s.sessionId, "viewer", s.hostToken);
    expect(impostor.last.role).toBe("viewer");
    expect(JSON.stringify(impostor.last)).not.toContain(s.hostToken);
    expect(await impostor.emit("change_slide", { slideId: "slide-3" })).toEqual({ ok: false, code: "FORBIDDEN" });
  });
});

describe("chỉ host mới được gửi lệnh điều khiển", () => {
  it.each(["viewer", "projector"] as const)("%s bị FORBIDDEN ở mọi lệnh host và dữ liệu không đổi", async (role) => {
    const s = await h.newSession();
    const client = await h.connect(s.sessionId, role, role === "viewer" ? deviceToken(1) : s.projectorToken);

    for (const [event, payload] of HOST_EVENTS) {
      expect(await client.emit(event, payload), event).toEqual({ ok: false, code: "FORBIDDEN" });
    }
    // Giả mạo vai trò trong payload cũng vô dụng: vai trò lấy từ token lúc kết nối.
    expect(await client.emit("change_slide", { slideId: "slide-3", role: "host", hostToken: s.hostToken })).toEqual({
      ok: false,
      code: "FORBIDDEN",
    });

    const row = await h.db.session.findUniqueOrThrow({ where: { id: s.sessionId } });
    expect(row.status).toBe("LIVE");
    expect(row.currentSlideIndex).toBe(0);
    expect(row.maxRevealedIndex).toBe(0);
    expect(row.qrVisible).toBe(false);
    expect(row.activeQuizRunId).toBeNull();
  });

  it("máy chiếu không gửi được lệnh của sinh viên", async () => {
    const s = await h.newSession();
    const p = await h.connect(s.sessionId, "projector", s.projectorToken);
    for (const [event, payload] of [
      ["submit_answer", { runId: "r", optionId: "a" }],
      ["ask_question", { text: "hi" }],
      ["react", { slideId: "slide-1", kind: "CONFUSED" }],
      ["get_slide", { slideId: "slide-1" }],
    ] as const) {
      expect(await p.emit(event, payload), event).toEqual({ ok: false, code: "FORBIDDEN" });
    }
  });

  it("host gửi payload sai thì bị VALIDATION_FAILED, lệnh hợp lệ chạy được", async () => {
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    expect(await host.emit("change_slide", { slideId: 123 })).toEqual({ ok: false, code: "VALIDATION_FAILED" });
    expect(await host.emit("change_slide", { slideId: "slide-nope" })).toEqual({ ok: false, code: "NOT_FOUND" });
    expect(await host.emit("change_slide", { slideId: "slide-2" })).toEqual({ ok: true, data: null });
    expect(host.last.currentSlide.id).toBe("slide-2");
  });
});

describe("REST", () => {
  it("lấy slide cần deviceToken của người đã tham gia phiên", async () => {
    const s = await h.newSession();
    const url = `${h.baseUrl}/api/sessions/${s.sessionId}/slides/slide-1`;
    expect((await fetch(url)).status).toBe(401);
    expect((await fetch(url, { headers: { "x-device-token": "chua-tham-gia-phien" } })).status).toBe(401);
    await h.connect(s.sessionId, "viewer", deviceToken(7));
    const ok = await fetch(url, { headers: { "x-device-token": deviceToken(7) } });
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { data: Record<string, unknown> };
    expect(Object.keys(body.data).sort()).toEqual(["content", "id", "order"]); // không có notes/deckId
  });
});
