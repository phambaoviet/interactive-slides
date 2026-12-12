import { MAX_PPTX_BYTES } from "@slides/shared";
import { Router } from "express";
import multer from "multer";
import { ApiException } from "../errors.js";
import { parsePptx } from "../pptx/parse.js";
import { route } from "./util.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PPTX_BYTES, files: 1 },
});

/** H5: nhập .pptx → bản nháp (chỉ tiêu đề + văn bản). */
export function importRouter(): Router {
  const r = Router();
  r.post(
    "/import/pptx",
    upload.single("file"),
    route(async (req) => {
      const file = req.file;
      if (!file) throw new ApiException("PPTX_INVALID");
      if (!/\.pptx$/i.test(file.originalname)) throw new ApiException("PPTX_INVALID");
      // .pptx là tệp ZIP: phải mở đầu bằng "PK".
      if (file.buffer.length < 4 || file.buffer[0] !== 0x50 || file.buffer[1] !== 0x4b) throw new ApiException("PPTX_INVALID");
      return parsePptx(file.buffer, file.originalname);
    }),
  );
  return r;
}
