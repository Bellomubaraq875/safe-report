import multer from "multer";
import { env } from "../config/env.js";
import { HttpError } from "../utils/errors.js";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

const make = (maxFiles: number) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: maxFiles, fields: 20, fieldSize: 20_000 },
    fileFilter: (_req, file, cb) =>
      ALLOWED.has(file.mimetype) ? cb(null, true) : cb(new HttpError(400, "Only JPEG, PNG or WebP photos are accepted.")),
  });

export const evidenceUpload = make(env.MAX_EVIDENCE_FILES).array("evidence", env.MAX_EVIDENCE_FILES);
export const singleImageUpload = make(1).single("image");
