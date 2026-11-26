import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";
import { ROLES } from "../constants.js";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: "MODERATOR", required: true },
    /** Staff sign-ups stay inactive until an admin approves them. */
    approved: { type: Boolean, default: false, index: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

export type UserAttrs = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserAttrs>;
export const User = model("User", userSchema);

export function publicUser(u: {
  _id: unknown;
  name: string;
  email: string;
  role: string;
  approved: boolean;
  createdAt?: Date;
  lastLoginAt?: Date | null;
}) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    role: u.role,
    approved: u.approved,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt ?? null,
  };
}
