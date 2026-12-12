import { MAX_PPTX_BYTES } from "@slides/shared";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTicketBox } from "../seed.js";
import { deviceToken, startHarness, type Harness } from "./harness.js";
import { buildPptx } from "./pptx-fixture.js";

let h: Harness;
const api = () => request(h.baseUrl);

beforeAll(async () => {
  h = await startHarness();
});
afterAll(async () => {
  await h.stop();
});
beforeEach(async () => {
  await h.db.session.updateMany({ data: { status: "ENDED" } });
  await seedTicketBox(h.db);
});

describe("bài giảng", () => {
  it("liệt kê kèm số slide, số quiz theo trạng thái và phiên LIVE", async () => {
    const res = await api().get("/api/decks").expect(200);
    const ticket = res.body.data.find((d: { id: string }) => d.id === "deck-ticketbox");
    expect(ticket).toMatchObject({ slideCount: 6, approvedQuizCount: 3, draftQuizCount: 1, liveSessionId: null, source: "AI_IDEA" });
    const s = await h.newSession();
    const after = (await api().get("/api/decks").expect(200)).body.data.find((d: { id: string }) => d.id === "deck-ticketbox");
    expect(after.liveSessionId).toBe(s.sessionId);
  });

  it("tạo bài trống, lấy chi tiết, xóa", async () => {
    const { body } = await api().post("/api/decks").send({}).expect(200);
    const id = body.data.id as string;
    const got = (await api().get(`/api/decks/${id}`).expect(200)).body.data;
    expect(got.deck.slides).toHaveLength(1);
    expect(got.deck.slides[0].content.type).toBe("TITLE");
    await api().delete(`/api/decks/${id}`).expect(200);
    expect((await api().get(`/api/decks/${id}`).expect(404)).body).toEqual({ ok: false, code: "NOT_FOUND" });
  });

  it("tạo từ bản nháp chỉ giữ các slide được chọn", async () => {
    const draft = {
      title: "Nháp",
      source: "AI_IDEA",
      slides: [
        { content: { type: "TITLE", title: "A" }, notes: "n0" },
        { content: { type: "CONTENT", title: "B", bullets: ["x"] }, notes: "n1" },
        { content: { type: "CONTENT", title: "C", bullets: [] }, notes: "n2" },
      ],
    };
    const { body } = await api().post("/api/decks").send({ draft, keptIndexes: [0, 2] }).expect(200);
    const deck = (await api().get(`/api/decks/${body.data.id}`)).body.data.deck;
    expect(deck.source).toBe("AI_IDEA");
    expect(deck.slides.map((s: { content: { title: string }; order: number }) => [s.content.title, s.order])).toEqual([["A", 0], ["C", 1]]);
    expect((await api().post("/api/decks").send({ draft, keptIndexes: [] }).expect(400)).body.code).toBe("VALIDATION_FAILED");
    expect((await api().post("/api/decks").send({ draft: { title: "" }, keptIndexes: [0] }).expect(400)).body.code).toBe("VALIDATION_FAILED");
  });

  it("lưu cả bài: đổi thứ tự, thêm slide, xóa slide kéo theo quiz căn cứ và gỡ quizId mồ côi", async () => {
    const deck = (await api().get("/api/decks/deck-ticketbox")).body.data.deck;
    const slides = deck.slides as Array<{ id: string; content: object; notes: string }>;
    // Xóa slide-3 (quiz-a5 và quiz-who lấy slide-3 làm căn cứ), thêm slide mới ở đầu.
    const kept = slides.filter((s) => s.id !== "slide-3");
    const body = {
      title: "TicketBox v2",
      slides: [{ id: "slide-new", content: { type: "CONTENT", title: "Mới", bullets: ["1"] }, notes: "" }, ...kept],
    };
    const saved = (await api().put("/api/decks/deck-ticketbox").send(body).expect(200)).body.data;
    expect(saved.title).toBe("TicketBox v2");
    expect(saved.slides.map((s: { id: string; order: number }) => `${s.order}:${s.id}`)).toEqual([
      "0:slide-new", "1:slide-1", "2:slide-2", "3:slide-4", "4:slide-5", "5:slide-6",
    ]);
    const quizzes = (await api().get("/api/decks/deck-ticketbox/quizzes")).body.data as Array<{ id: string }>;
    expect(quizzes.map((q) => q.id).sort()).toEqual(["quiz-draft", "quiz-hold"]);
    const quizSlide = saved.slides.find((s: { id: string }) => s.id === "slide-5");
    expect(quizSlide.content.quizId).toBeNull(); // quiz-a5 đã bị xóa
  });

  it("từ chối lưu dữ liệu sai: trùng id, rỗng, slide của bài khác", async () => {
    const s = { id: "dup", content: { type: "TITLE", title: "x" }, notes: "" };
    expect((await api().put("/api/decks/deck-ticketbox").send({ title: "t", slides: [s, s] }).expect(400)).body.code).toBe("VALIDATION_FAILED");
    expect((await api().put("/api/decks/deck-ticketbox").send({ title: "t", slides: [] }).expect(400)).body.code).toBe("VALIDATION_FAILED");
    const other = (await api().post("/api/decks").send({}).expect(200)).body.data.id as string;
    const otherSlide = (await api().get(`/api/decks/${other}`)).body.data.deck.slides[0].id as string;
    const steal = { title: "t", slides: [{ id: otherSlide, content: { type: "TITLE", title: "x" }, notes: "" }] };
    expect((await api().put("/api/decks/deck-ticketbox").send(steal).expect(400)).body.code).toBe("VALIDATION_FAILED");
    expect((await api().put("/api/decks/deck-ticketbox").send({ title: "t", slides: [{ id: "x", content: { type: "CONTENT", title: "t", bullets: ["1", "2", "3", "4", "5", "6", "7"] }, notes: "" }] }).expect(400)).body.code).toBe("VALIDATION_FAILED");
  });

  it("body JSON hỏng → VALIDATION_FAILED; route lạ → NOT_FOUND", async () => {
    const bad = await api().post("/api/decks").set("content-type", "application/json").send("{oops").expect(400);
    expect(bad.body).toEqual({ ok: false, code: "VALIDATION_FAILED" });
    expect((await api().get("/api/khong-co").expect(404)).body.code).toBe("NOT_FOUND");
  });
});

describe("slide", () => {
  it("thêm, sửa, đổi thứ tự, xóa và giữ order liên tục", async () => {
    const add = await api()
      .post("/api/decks/deck-ticketbox/slides")
      .send({ content: { type: "CONTENT", title: "Chèn", bullets: ["a"] }, notes: "ghi chú", index: 1 })
      .expect(200);
    const newId = add.body.data.id as string;
    let slides = (await api().get("/api/decks/deck-ticketbox")).body.data.deck.slides as Array<{ id: string; order: number }>;
    expect(slides.map((s) => s.id).slice(0, 3)).toEqual(["slide-1", newId, "slide-2"]);
    expect(slides.map((s) => s.order)).toEqual([0, 1, 2, 3, 4, 5, 6]);

    const patched = (await api().patch(`/api/slides/${newId}`).send({ notes: "mới", content: { type: "TITLE", title: "Đổi mẫu" } }).expect(200)).body.data;
    expect(patched).toMatchObject({ notes: "mới", content: { type: "TITLE", title: "Đổi mẫu" } });
    expect((await api().patch(`/api/slides/${newId}`).send({ content: { type: "TITLE", title: "" } }).expect(400)).body.code).toBe("VALIDATION_FAILED");

    const reversed = [...slides].reverse().map((s) => s.id);
    slides = (await api().post("/api/decks/deck-ticketbox/slides/reorder").send({ slideIds: reversed }).expect(200)).body.data;
    expect(slides.map((s) => s.id)).toEqual(reversed);
    expect((await api().post("/api/decks/deck-ticketbox/slides/reorder").send({ slideIds: reversed.slice(1) }).expect(400)).body.code).toBe("VALIDATION_FAILED");

    await api().delete(`/api/slides/${newId}`).expect(200);
    slides = (await api().get("/api/decks/deck-ticketbox")).body.data.deck.slides;
    expect(slides).toHaveLength(6);
    expect(slides.map((s) => s.order)).toEqual([0, 1, 2, 3, 4, 5]);
    expect((await api().delete("/api/slides/khong-co").expect(404)).body.code).toBe("NOT_FOUND");
  });

  it("không xóa slide cuối cùng của bài", async () => {
    const id = (await api().post("/api/decks").send({}).expect(200)).body.data.id as string;
    const only = (await api().get(`/api/decks/${id}`)).body.data.deck.slides[0].id as string;
    expect((await api().delete(`/api/slides/${only}`).expect(400)).body.code).toBe("VALIDATION_FAILED");
  });
});

describe("quiz", () => {
  it("tạo thủ công → sửa → duyệt; duyệt bản dở dang bị từ chối", async () => {
    const created = (await api().post("/api/decks/deck-ticketbox/quizzes").send({ sourceSlideId: "slide-2" }).expect(200)).body.data;
    expect(created).toMatchObject({ status: "DRAFT", origin: "MANUAL", sourceSlideId: "slide-2", question: "" });

    expect((await api().post(`/api/quizzes/${created.id}/approve`).send({}).expect(400)).body.code).toBe("VALIDATION_FAILED");

    const body = {
      question: "Hold hết hạn thì ghế thế nào?",
      options: [{ id: "a", text: "Trả lại" }, { id: "b", text: "Khóa mãi" }],
      correctOptionId: "a",
      explanation: "Hold có hạn.",
    };
    // Lưu nháp lỏng cho phép dở dang.
    await api().patch(`/api/quizzes/${created.id}`).send({ ...body, correctOptionId: "" }).expect(200);
    expect((await api().post(`/api/quizzes/${created.id}/approve`).send({}).expect(400)).body.code).toBe("VALIDATION_FAILED");
    const approved = (await api().post(`/api/quizzes/${created.id}/approve`).send(body).expect(200)).body.data;
    expect(approved.status).toBe("APPROVED");

    // Đã duyệt thì bản sửa vẫn phải hợp lệ đầy đủ.
    expect((await api().patch(`/api/quizzes/${created.id}`).send({ ...body, correctOptionId: "zzz" }).expect(400)).body.code).toBe("VALIDATION_FAILED");
    expect((await api().patch(`/api/quizzes/${created.id}`).send({ ...body, question: "Câu mới?" }).expect(200)).body.data).toMatchObject({ status: "APPROVED", question: "Câu mới?" });
    // sourceSlideId phải thuộc cùng bài.
    expect((await api().patch(`/api/quizzes/${created.id}`).send({ ...body, sourceSlideId: "slide-khong-co" }).expect(400)).body.code).toBe("VALIDATION_FAILED");

    // Quiz DRAFT chưa duyệt thì không mở được trong phiên.
    const draft = (await api().post("/api/decks/deck-ticketbox/quizzes").send({}).expect(200)).body.data;
    expect(draft.sourceSlideId).toBe("slide-1"); // mặc định slide đầu
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    expect(await host.emit("open_quiz", { quizId: draft.id })).toEqual({ ok: false, code: "QUIZ_NOT_APPROVED" });

    await h.db.session.updateMany({ data: { status: "ENDED" } });
    await api().delete(`/api/quizzes/${draft.id}`).expect(200);
    expect((await api().get("/api/decks/deck-ticketbox/quizzes")).body.data.map((q: { id: string }) => q.id)).not.toContain(draft.id);
  });

  it("quiz cần 2–4 lựa chọn và đáp án đúng nằm trong các lựa chọn", async () => {
    const q = (await api().post("/api/decks/deck-ticketbox/quizzes").send({}).expect(200)).body.data;
    const base = { question: "Q?", explanation: "", correctOptionId: "a" };
    const one = { ...base, options: [{ id: "a", text: "x" }] };
    const five = { ...base, options: ["a", "b", "c", "d", "e"].map((id) => ({ id, text: id })) };
    expect((await api().post(`/api/quizzes/${q.id}/approve`).send(one).expect(400)).body.code).toBe("VALIDATION_FAILED");
    expect((await api().patch(`/api/quizzes/${q.id}`).send(five).expect(400)).body.code).toBe("VALIDATION_FAILED");
  });
});

describe("khóa bài khi đang LIVE", () => {
  it("mọi thao tác ghi bị DECK_LOCKED_LIVE cho tới khi kết thúc phiên", async () => {
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    const locked = async (req: request.Test) => expect((await req.expect(409)).body).toEqual({ ok: false, code: "DECK_LOCKED_LIVE" });

    await locked(api().put("/api/decks/deck-ticketbox").send({ title: "x", slides: [{ id: "slide-1", content: { type: "TITLE", title: "x" }, notes: "" }] }));
    await locked(api().patch("/api/slides/slide-1").send({ notes: "x" }));
    await locked(api().delete("/api/slides/slide-1"));
    await locked(api().post("/api/decks/deck-ticketbox/slides").send({ content: { type: "TITLE", title: "x" } }));
    await locked(api().post("/api/decks/deck-ticketbox/slides/reorder").send({ slideIds: [] }));
    await locked(api().delete("/api/decks/deck-ticketbox"));
    await locked(api().post("/api/decks/deck-ticketbox/quizzes").send({}));
    await locked(api().patch("/api/quizzes/quiz-a5").send({ question: "x", options: [], correctOptionId: "", explanation: "" }));
    await locked(api().delete("/api/quizzes/quiz-a5"));
    await locked(api().post("/api/sessions").send({ deckId: "deck-ticketbox" })); // không phát lại hostToken

    await host.emit("end_session");
    await api().patch("/api/slides/slide-1").send({ notes: "đã mở khóa" }).expect(200);
  });
});

describe("phiên và mã tham gia", () => {
  it("POST /sessions trả token chỉ một lần; mã vào lớp chuẩn hóa chữ hoa/thường và khoảng trắng", async () => {
    const res = await api().post("/api/sessions").send({ deckId: "deck-ticketbox" }).expect(200);
    const { sessionId, hostToken, joinCode } = res.body.data;
    expect(hostToken.length).toBeGreaterThanOrEqual(24);
    expect(joinCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    const typed = `${joinCode.slice(0, 3).toLowerCase()} ${joinCode.slice(3)}`;
    expect((await api().get(`/api/join/${encodeURIComponent(typed)}`).expect(200)).body.data).toEqual({ sessionId });
    // Token host mở được socket host.
    expect((await h.connect(sessionId, "host", hostToken)).last.role).toBe("host");
  });

  it("mã sai → INVALID_JOIN_CODE; phiên đã kết thúc → SESSION_ENDED; bài rỗng/không có → lỗi rõ ràng", async () => {
    expect((await api().get("/api/join/ABC").expect(404)).body).toEqual({ ok: false, code: "INVALID_JOIN_CODE" });
    expect((await api().get("/api/join/AAAAAA").expect(404)).body.code).toBe("INVALID_JOIN_CODE");
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    await api().get(`/api/join/${s.joinCode}`).expect(200);
    await host.emit("end_session");
    expect((await api().get(`/api/join/${s.joinCode}`).expect(410)).body.code).toBe("SESSION_ENDED");
    expect((await api().post("/api/sessions").send({ deckId: "khong-co" }).expect(404)).body.code).toBe("NOT_FOUND");
    expect((await api().post("/api/sessions").send({}).expect(400)).body.code).toBe("VALIDATION_FAILED");
  });

  it("cho phép CORS từ thiết bị khác trong LAN", async () => {
    const res = await api().get("/api/health").set("Origin", "http://192.168.1.50:5173").expect(200);
    expect(res.headers["access-control-allow-origin"]).toBe("http://192.168.1.50:5173");
    const pre = await api()
      .options("/api/sessions")
      .set("Origin", "http://192.168.1.50:5173")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type,x-device-token")
      .expect(204);
    expect(pre.headers["access-control-allow-headers"]).toContain("x-device-token");
    // Socket.IO cũng nhận kết nối từ origin LAN.
    const s = await h.newSession();
    await h.connect(s.sessionId, "viewer", deviceToken(900));
  });
});

describe("nhập .pptx", () => {
  it("trích tiêu đề + văn bản thành bản nháp; slide đầu ít chữ → TITLE", async () => {
    const buf = await buildPptx([
      { title: "Giới thiệu TicketBox", body: ["Môn Nhập môn CNPM"], notes: "ghi chú 1" },
      { title: "Vì sao tranh chấp", body: ["Hai người cùng thấy ghế", "Chỉ server quyết định", "Dùng unique ở DB"] },
      { title: "", body: [] }, // slide trống bị bỏ
      { title: "Tổng kết", body: ["a", "b", "c", "d", "e", "f", "g", "h"] }, // > 6 ý bị cắt
    ]);
    const res = await api().post("/api/import/pptx").attach("file", buf, "bai-giang.pptx").expect(200);
    const draft = res.body.data;
    expect(draft.source).toBe("PPTX");
    expect(draft.title).toBe("Giới thiệu TicketBox");
    expect(draft.slides).toHaveLength(3);
    expect(draft.slides[0].content).toEqual({ type: "TITLE", title: "Giới thiệu TicketBox", subtitle: "Môn Nhập môn CNPM" });
    expect(draft.slides[1].content).toEqual({
      type: "CONTENT",
      title: "Vì sao tranh chấp",
      bullets: ["Hai người cùng thấy ghế", "Chỉ server quyết định", "Dùng unique ở DB"],
    });
    expect(draft.slides[2].content.bullets).toHaveLength(6);
    // Bản nháp đi tiếp được vào luồng tạo bài.
    await api().post("/api/decks").send({ draft, keptIndexes: [0, 1, 2] }).expect(200);
  });

  it("từ chối tệp sai: không phải zip, sai đuôi, hỏng, quá 10 MB, thiếu tệp", async () => {
    const buf = await buildPptx([{ title: "A", body: ["b"] }]);
    const code = async (r: request.Test, status: number) => (await r.expect(status)).body.code;
    expect(await code(api().post("/api/import/pptx").attach("file", Buffer.from("không phải pptx"), "x.pptx"), 400)).toBe("PPTX_INVALID");
    expect(await code(api().post("/api/import/pptx").attach("file", buf, "x.docx"), 400)).toBe("PPTX_INVALID");
    expect(await code(api().post("/api/import/pptx").attach("file", Buffer.concat([Buffer.from("PK"), Buffer.from("garbage-zip")]), "x.pptx"), 400)).toBe("PPTX_INVALID");
    expect(await code(api().post("/api/import/pptx").field("a", "b"), 400)).toBe("PPTX_INVALID");
    const big = Buffer.concat([Buffer.from("PK"), Buffer.alloc(MAX_PPTX_BYTES)]);
    expect(await code(api().post("/api/import/pptx").attach("file", big, "big.pptx"), 413)).toBe("PPTX_TOO_LARGE");
  });
});
