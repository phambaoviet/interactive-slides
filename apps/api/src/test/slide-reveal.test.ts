import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deviceToken, startHarness, type Harness, type View } from "./harness.js";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(async () => {
  await h.stop();
});

const ids = (v: View) => (v.publishedSlides as Array<{ id: string }>).map((s) => s.id);

describe("giới hạn xem slide (maxRevealedIndex + publishedSlideIds)", () => {
  it("sinh viên vào muộn thấy đúng slide đang chiếu và chỉ các slide đã công bố", async () => {
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    const early = await h.connect(s.sessionId, "viewer", deviceToken(1));
    expect(early.last.currentSlideId).toBe("slide-1");
    expect(ids(early.last)).toEqual(["slide-1"]);

    await host.emit("change_slide", { slideId: "slide-2" });
    await host.emit("change_slide", { slideId: "slide-4" }); // nhảy qua slide-3
    const late = await h.connect(s.sessionId, "viewer", deviceToken(2));
    expect(late.last.currentSlideId).toBe("slide-4");
    expect(ids(late.last)).toEqual(["slide-1", "slide-2", "slide-4"]);
    // Người đang xem được cập nhật ngay, không cần tải lại.
    const updated = await early.waitFor((v) => v.currentSlideId === "slide-4");
    expect(ids(updated)).toEqual(["slide-1", "slide-2", "slide-4"]);
  });

  it("maxRevealedIndex chỉ tăng; quay lại slide cũ không thu hẹp quyền xem", async () => {
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    const viewer = await h.connect(s.sessionId, "viewer", deviceToken(3));
    const max = async () => (await h.db.session.findUniqueOrThrow({ where: { id: s.sessionId } })).maxRevealedIndex;

    expect(await max()).toBe(0);
    await host.emit("change_slide", { slideId: "slide-4" });
    expect(await max()).toBe(3);
    await host.emit("change_slide", { slideId: "slide-2" });
    expect(await max()).toBe(3);
    const v = await viewer.waitFor((x) => x.currentSlideId === "slide-2");
    expect(ids(v)).toEqual(["slide-1", "slide-2", "slide-4"]);
  });

  it("get_slide: slide chưa chiếu hoặc bị nhảy qua → SLIDE_NOT_PUBLISHED", async () => {
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    const viewer = await h.connect(s.sessionId, "viewer", deviceToken(4));
    await host.emit("change_slide", { slideId: "slide-2" });
    await host.emit("change_slide", { slideId: "slide-4" });

    const ok = await viewer.emit<{ id: string }>("get_slide", { slideId: "slide-2" });
    expect(ok).toMatchObject({ ok: true, data: { id: "slide-2" } });
    expect(JSON.stringify(ok)).not.toContain("notes");
    for (const slideId of ["slide-3", "slide-5", "slide-6", "slide-khong-co"]) {
      expect(await viewer.emit("get_slide", { slideId }), slideId).toEqual({ ok: false, code: "SLIDE_NOT_PUBLISHED" });
    }
  });

  it("REST cũng chặn slide chưa chiếu", async () => {
    const s = await h.newSession();
    const host = await h.connect(s.sessionId, "host", s.hostToken);
    await h.connect(s.sessionId, "viewer", deviceToken(5));
    await host.emit("change_slide", { slideId: "slide-2" });
    const get = (slideId: string) =>
      fetch(`${h.baseUrl}/api/sessions/${s.sessionId}/slides/${slideId}`, { headers: { "x-device-token": deviceToken(5) } });
    expect((await get("slide-2")).status).toBe(200);
    const blocked = await get("slide-3");
    expect(blocked.status).toBe(403);
    expect(await blocked.json()).toEqual({ ok: false, code: "SLIDE_NOT_PUBLISHED" });
  });

  it("biểu cảm trên slide chưa công bố bị chặn", async () => {
    const s = await h.newSession();
    const viewer = await h.connect(s.sessionId, "viewer", deviceToken(6));
    expect(await viewer.emit("react", { slideId: "slide-5", kind: "CONFUSED" })).toEqual({
      ok: false,
      code: "SLIDE_NOT_PUBLISHED",
    });
    expect(await viewer.emit("react", { slideId: "slide-1", kind: "CONFUSED" })).toMatchObject({ ok: true });
  });

  it("phòng thủ nhiều lớp: slide nằm trong publishedSlideIds nhưng order > maxRevealedIndex vẫn bị chặn", async () => {
    const s = await h.newSession();
    const viewer = await h.connect(s.sessionId, "viewer", deviceToken(8));
    await h.db.session.update({
      where: { id: s.sessionId },
      data: { publishedSlideIds: ["slide-1", "slide-3"], maxRevealedIndex: 0 },
    });
    expect(await viewer.emit("get_slide", { slideId: "slide-3" })).toEqual({ ok: false, code: "SLIDE_NOT_PUBLISHED" });
  });
});
