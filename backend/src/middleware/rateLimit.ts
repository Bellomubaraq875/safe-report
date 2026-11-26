import { rateLimit } from "express-rate-limit";

// Limits are deliberately generous for public reporting: many people in Nigeria share one mobile-network IP (CGNAT),
// and blocking a genuine emergency report is worse than letting a little spam through. Counters live in memory only.
const make = (windowMs: number, limit: number, error: string) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error },
  });

export const createReportLimiter = make(60 * 60_000, 40, "Too many reports from this network. Please try again later or call emergency services.");
export const trackLimiter = make(15 * 60_000, 60, "Too many lookups. Please wait a few minutes and try again.");
export const authLimiter = make(15 * 60_000, 20, "Too many attempts. Please wait a few minutes and try again.");
export const aiLimiter = make(60 * 60_000, 30, "Too many photo analyses. Please fill the form in manually.");
export const geoLimiter = make(60_000, 90, "Too many location lookups. Please slow down.");
export const apiLimiter = make(60_000, 600, "Too many requests. Please slow down.");
