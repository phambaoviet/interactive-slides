import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { io as connectSocket } from "socket.io-client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { originFromHeaders } from "../http/web.js";
import { startHarness, TestClient, type Harness } from "./harness.js";

const INDEX = "<!doctype html><html><body><div id=root>SPA-SHELL</div></body></html>";
let dist: string;

/** Kết nối socket giả lập đi qua reverse proxy (thêm x-forwarded-*). */
async function viaProxy(h: Harness, sessionId: string, role: "host" | "projector", token: string, headers: Record<string, string>) {
  const socket = connectSocket(h.baseUrl, {
    auth: { sessionId, role, token },
    transports: ["websocket"],
    forceNew: true,
    reconnection: false,
    extraHeaders: headers,
  });
  const client = new TestClient(socket);
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", reject);
  });
  await client.waitFor(() => true);
  return client;
}
const emit = (c: TestClient, event: string, payload: object) => new Promise<void>((resolve) => c.socket.emit(event, payload, () => resolve()));

beforeAll(() => {
  dist = mkdtempSync(join(tmpdir(), "slides-dist-"));
  mkdirSync(join(dist, "assets"));
  writeFileSync(join(dist, "index.html"), INDEX);
  writeFileSync(join(dist, "assets", "app-abc123.js"), "console.log('app')");
  writeFileSync(join(dist, "favicon.svg"), "<svg xmlns='http://www.w3.org/2000/svg'/>");
});
afterAll(() => rmSync(dist, { recursive: true, force: true }));

describe("production: một server phục vụ cả /api, /socket.io và giao diện build", () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness({ config: { serveWeb: true, webDistDir: dist, publicWebUrlExplicit: false } });
  });
  afterAll(() => h.stop());

  it("route của React Router (/join, /s/:id/live) trả index.html để reload không 404", async () => {
    for (const path of ["/", "/join", "/j/ABC123", "/s/some-id/live", "/p/x/edit"]) {
      const res = await request(h.baseUrl).get(path);
      expect(res.status, path).toBe(200);
      expect(res.text, path).toContain("SPA-SHELL");
      expect(res.headers["cache-control"], path).toBe("no-cache");
    }
  });

  it("tệp tĩnh được phục vụ đúng; assets có hash cache lâu dài", async () => {
    const js = await request(h.baseUrl).get("/assets/app-abc123.js");
    expect(js.status).toBe(200);
    expect(js.headers["cache-control"]).toContain("immutable");
    const ico = await request(h.baseUrl).get("/favicon.svg");
    expect(ico.status).toBe(200);
    expect(ico.headers["content-type"]).toContain("svg");
  });

  it("/api không bị fallback: có route thì trả JSON, không có thì 404 JSON (không phải HTML)", async () => {
    const ok = await request(h.baseUrl).get("/api/health");
    expect(ok.body).toEqual({ ok: true, data: { status: "up" } });
    const miss = await request(h.baseUrl).get("/api/khong-ton-tai");
    expect(miss.status).toBe(404);
    expect(miss.body).toEqual({ ok: false, code: "NOT_FOUND" });
  });

  it("chỉ GET/HEAD mới fallback: POST lên đường dẫn lạ không bị trả index.html", async () => {
    const res = await request(h.baseUrl).post("/join").send({});
    expect(res.status).toBe(404);
    expect(res.text).not.toContain("SPA-SHELL");
  });

  it("Socket.IO vẫn chạy trên cùng cổng (handshake qua polling không bị index.html che)", async () => {
    const res = await request(h.baseUrl).get("/socket.io/?EIO=4&transport=polling");
    expect(res.status).toBe(200);
    expect(res.text).toContain("sid");
  });

  it("không cấu hình PUBLIC_WEB_URL: QR dùng origin thật của máy chiếu (x-forwarded-host/proto của proxy)", async () => {
    const s = await h.newSession();
    const proxy = { "x-forwarded-host": "slides.example.com", "x-forwarded-proto": "https" };
    const projector = await viaProxy(h, s.sessionId, "projector", s.projectorToken, proxy);
    const host = await viaProxy(h, s.sessionId, "host", s.hostToken, proxy);
    await emit(host, "toggle_qr", { visible: true });
    const view = await projector.waitFor((v) => Boolean(v.join));
    expect(view.join.url).toBe(`https://slides.example.com/j/${s.joinCode}`);
    projector.socket.close();
    host.socket.close();
  });
});

describe("PUBLIC_WEB_URL cấu hình rõ ràng thì luôn thắng Host của request", () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness({ config: { serveWeb: true, webDistDir: dist, publicWebUrl: "https://lop.example.org", publicWebUrlExplicit: true } });
  });
  afterAll(() => h.stop());

  it("QR trỏ về PUBLIC_WEB_URL dù header Host khác", async () => {
    const s = await h.newSession();
    const other = { "x-forwarded-host": "evil.example.net", "x-forwarded-proto": "https" };
    const projector = await viaProxy(h, s.sessionId, "projector", s.projectorToken, other);
    const host = await viaProxy(h, s.sessionId, "host", s.hostToken, other);
    await emit(host, "toggle_qr", { visible: true });
    const view = await projector.waitFor((v) => Boolean(v.join));
    expect(view.join.url).toBe(`https://lop.example.org/j/${s.joinCode}`);
    projector.socket.close();
    host.socket.close();
  });
});

describe("originFromHeaders", () => {
  it("ưu tiên x-forwarded-*, rồi Host; từ chối giá trị lạ", () => {
    expect(originFromHeaders({ "x-forwarded-host": "a.onrender.com", "x-forwarded-proto": "https" })).toBe("https://a.onrender.com");
    expect(originFromHeaders({ host: "192.168.1.5:3001" })).toBe("http://192.168.1.5:3001");
    expect(originFromHeaders({ host: "192.168.1.5:3001" }, true)).toBe("https://192.168.1.5:3001");
    expect(originFromHeaders({ "x-forwarded-host": "a.com, b.com", "x-forwarded-proto": "https, http" })).toBe("https://a.com");
    expect(originFromHeaders({ host: "evil.com/<script>" })).toBeNull();
    expect(originFromHeaders({ host: "a.com", "x-forwarded-proto": "javascript" })).toBeNull();
    expect(originFromHeaders({})).toBeNull();
  });
});
