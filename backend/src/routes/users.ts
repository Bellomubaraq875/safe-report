import { Router } from "express";
import { z } from "zod";
import { ROLES } from "../constants.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { Report } from "../models/Report.js";
import { publicUser, User } from "../models/User.js";
import { asyncHandler, HttpError } from "../utils/errors.js";

const router = Router();
const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

// Any signed-in staff member can see the roster (needed for the "assign to" menu); only admins can change it.
router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const filter = req.user!.role === "ADMIN" ? {} : { approved: true };
    const users = await User.find(filter).sort({ approved: 1, createdAt: -1 });
    const full = req.user!.role === "ADMIN";
    res.json({
      items: users.map((u) => (full ? publicUser(u) : { id: u.id, name: u.name, role: u.role })),
    });
  }),
);

const patchSchema = z
  .object({ approved: z.boolean().optional(), role: z.enum(ROLES).optional() })
  .refine((v) => v.approved !== undefined || v.role !== undefined, { message: "Nothing to update." });

async function assertNotLastAdmin(id: string) {
  const target = await User.findById(id).lean();
  if (target?.role === "ADMIN" && target.approved) {
    const admins = await User.countDocuments({ role: "ADMIN", approved: true });
    if (admins <= 1) throw new HttpError(400, "You can't remove or demote the last administrator.");
  }
}

router.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    const id = objectId.parse(req.params.id);
    const body = patchSchema.parse(req.body);
    if (id === req.user!.id) throw new HttpError(400, "You can't change your own role or approval.");

    const user = await User.findById(id);
    if (!user) throw new HttpError(404, "User not found.");

    const demoting = (body.role && body.role !== "ADMIN") || body.approved === false;
    if (demoting) await assertNotLastAdmin(id);

    if (body.approved !== undefined) user.approved = body.approved;
    if (body.role) user.role = body.role;
    await user.save();
    res.json({ user: publicUser(user) });
  }),
);

router.delete(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    const id = objectId.parse(req.params.id);
    if (id === req.user!.id) throw new HttpError(400, "You can't delete your own account.");
    const user = await User.findById(id);
    if (!user) throw new HttpError(404, "User not found.");
    await assertNotLastAdmin(id);
    // Keep history intact: reports assigned to this person become unassigned.
    await Report.updateMany({ assignedTo: user._id }, { $set: { assignedTo: null } });
    await user.deleteOne();
    res.status(204).end();
  }),
);

export default router;
