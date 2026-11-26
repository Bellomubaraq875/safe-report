import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { User } from "../models/User.js";

export const BCRYPT_ROUNDS = 12;

/** Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when the database has none. Returns true if created. */
export async function ensureAdmin(): Promise<boolean> {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) return false;
  if (await User.exists({ role: "ADMIN" })) return false;

  await User.create({
    name: env.ADMIN_NAME,
    email: env.ADMIN_EMAIL,
    passwordHash: await bcrypt.hash(env.ADMIN_PASSWORD, BCRYPT_ROUNDS),
    role: "ADMIN",
    approved: true,
  });
  console.log(`[bootstrap] created admin account for ${env.ADMIN_EMAIL}`);
  return true;
}
