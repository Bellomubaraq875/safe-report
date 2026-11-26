import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { clearAuthCookie, requireAuth, setAuthCookie, signToken } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { publicUser, User } from "../models/User.js";
import { BCRYPT_ROUNDS } from "../services/bootstrap.js";
import { asyncHandler, HttpError } from "../utils/errors.js";
import { isDuplicateKey } from "../middleware/error.js";

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
  password: z.string().min(10, "Use at least 10 characters").max(128),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

// Compared against when the email doesn't exist, so response time doesn't reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_ROUNDS);

/**
 * Staff request access. The role is NOT client-controlled (the original code let anyone sign up as ADMIN):
 * new accounts are moderators and cannot sign in until an admin approves them.
 */
router.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
    try {
      await User.create({
        name: body.name,
        email: body.email,
        passwordHash: await bcrypt.hash(body.password, BCRYPT_ROUNDS),
        role: "MODERATOR",
        approved: false,
      });
    } catch (err) {
      if (!isDuplicateKey(err)) throw err;
      // Same response either way so the form can't be used to discover registered emails.
    }
    res.status(202).json({ message: "Request received. An administrator needs to approve your account before you can sign in." });
  }),
);

router.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const user = await User.findOne({ email: body.email }).select("+passwordHash");
    const ok = await bcrypt.compare(body.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new HttpError(401, "Incorrect email or password.");
    if (!user.approved) throw new HttpError(403, "Your account is waiting for administrator approval.");

    user.lastLoginAt = new Date();
    await user.save();
    setAuthCookie(res, signToken({ id: user.id, role: user.role }));
    res.json({ user: publicUser(user) });
  }),
);

router.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id);
    if (!user) throw new HttpError(401, "Sign in to continue.");
    res.json({ user: publicUser(user) });
  }),
);

export default router;
