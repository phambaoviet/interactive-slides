import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db.js";
import { ApiException } from "../errors.js";
import type { SessionService } from "../session/service.js";
import { parseBody, param, route } from "./util.js";

export function sessionsRouter(deps: { db: Db; service: SessionService }): Router {
  const { db, service } = deps;
  const r = Router();

  r.post(
    "/sessions",
    route((req) => service.createSession(parseBody(z.object({ deckId: z.string().min(1).max(100) }), req.body).deckId)),
  );

  /** S1: mã 6 ký tự → sessionId. */
  r.get("/join/:code", route((req) => service.lookupJoinCode(param(req, "code"))));

  /**
   * Sinh viên lấy lại một slide đã công bố (header `x-device-token`).
   * Slide chưa chiếu bị chặn ngay tại server: SLIDE_NOT_PUBLISHED.
   */
  r.get(
    "/sessions/:id/slides/:slideId",
    route(async (req) => {
      const sessionId = param(req, "id");
      const token = req.header("x-device-token");
      if (!token) throw new ApiException("UNAUTHORIZED");
      const participant = await db.participant.findUnique({
        where: { sessionId_deviceToken: { sessionId, deviceToken: token } },
        select: { id: true },
      });
      if (!participant) throw new ApiException("UNAUTHORIZED");
      return service.getPublicSlide(sessionId, param(req, "slideId"));
    }),
  );

  return r;
}
