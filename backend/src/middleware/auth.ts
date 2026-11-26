import type { Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import { COOKIE_NAME, type Role } from "../constants.js";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { asyncHandler, HttpError } from "../utils/errors.js";

export interface AuthUser {
  id: string;
  role: Role;
  name: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: { id: string; role: string }): string {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user.id,
    algorithm: "HS256",
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.isProd,
  path: "/",
});

export function setAuthCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: env.COOKIE_MAX_AGE_HOURS * 3_600_000 });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

function extractToken(req: Request): string | null {
  const cookie = (req.cookies as Record<string, string> | undefined)?.[COOKIE_NAME];
  if (cookie) return cookie;
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return null;
}

/** Verifies the token AND re-checks the account in the database, so revoking a user takes effect immediately. */
export const requireAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) throw new HttpError(401, "Sign in to continue.");

  let sub: string | undefined;
  try {
    sub = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }).sub as string | undefined;
  } catch {
    throw new HttpError(401, "Your session has expired. Please sign in again.");
  }

  const user = sub ? await User.findById(sub).lean() : null;
  if (!user || !user.approved) throw new HttpError(401, "Your session is no longer valid. Please sign in again.");

  req.user = { id: String(user._id), role: user.role as Role, name: user.name };
  next();
});

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new HttpError(403, "You do not have permission to do that."));
    }
    next();
  };
