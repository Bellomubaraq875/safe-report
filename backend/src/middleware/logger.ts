import type { RequestHandler } from "express";
import { env } from "../config/env.js";

/**
 * Minimal access log. It deliberately records neither IP addresses nor query strings, and logs the
 * route *pattern* instead of the raw URL, so nothing that could link a reporter to a report ends up in logs.
 */
export const requestLogger: RequestHandler = (req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    if (env.NODE_ENV === "test") return;
    const route = req.route?.path ? `${req.baseUrl}${req.route.path}` : "(unmatched)";
    console.log(`${req.method} ${route} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
};
