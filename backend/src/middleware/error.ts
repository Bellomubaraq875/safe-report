import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";
import multer from "multer";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { HttpError } from "../utils/errors.js";

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: "Not found" });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
  }
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) fields[issue.path.join(".") || "_"] ??= issue.message;
    return res.status(400).json({ error: "Please check the highlighted fields.", fields });
  }
  if (err instanceof multer.MulterError) {
    const map: Record<string, [number, string]> = {
      LIMIT_FILE_SIZE: [413, `Each photo must be smaller than ${env.MAX_UPLOAD_MB} MB.`],
      LIMIT_FILE_COUNT: [400, `You can attach up to ${env.MAX_EVIDENCE_FILES} photos.`],
      LIMIT_UNEXPECTED_FILE: [400, "Unexpected file field."],
    };
    const [status, message] = map[err.code] ?? [400, "The upload could not be processed."];
    return res.status(status).json({ error: message });
  }
  if (err?.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large." });
  if (err instanceof SyntaxError && "body" in err) return res.status(400).json({ error: "Invalid JSON body." });
  if (err instanceof mongoose.Error.CastError) return res.status(400).json({ error: "Invalid identifier." });
  if (err instanceof mongoose.Error.ValidationError) {
    const fields = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    return res.status(400).json({ error: "Validation failed.", fields });
  }

  // Never echo internals to the client; log message + stack only (no request body, no IP).
  console.error(`[error] ${err?.name ?? "Error"}: ${err?.message ?? err}\n${err?.stack ?? ""}`);
  res.status(500).json({ error: "Something went wrong on our side. Please try again." });
};

export function isDuplicateKey(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}
