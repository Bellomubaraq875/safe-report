import path from "node:path";
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import {
  CATEGORIES,
  PRIORITIES,
  REPORT_STATUSES,
  REPORT_TYPES,
  STATUS_LABEL,
  type EventKind,
} from "../constants.js";
import { env } from "../config/env.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { isDuplicateKey } from "../middleware/error.js";
import { createReportLimiter, trackLimiter } from "../middleware/rateLimit.js";
import { evidenceUpload } from "../middleware/upload.js";
import { Report } from "../models/Report.js";
import { User } from "../models/User.js";
import { notifyStaff } from "../services/alerts.js";
import { triageReport } from "../services/aiClient.js";
import { asyncHandler, HttpError } from "../utils/errors.js";
import { removeFiles, sanitizeImage, saveImage } from "../utils/images.js";
import { generateTrackingId, normalizeTrackingId } from "../utils/trackingId.js";

const router = Router();
const uploadDir = path.resolve(env.UPLOAD_DIR);

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

// multipart form values arrive as strings; '' means "not provided".
const optionalCoord = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().min(min).max(max).optional());

const createSchema = z
  .object({
    type: z.enum(REPORT_TYPES),
    category: z.enum(CATEGORIES),
    title: z.string().trim().min(5, "Give the report a short title (at least 5 characters)").max(120),
    description: z.string().trim().min(10, "Describe what happened (at least 10 characters)").max(4000),
    locationText: z
      .string()
      .trim()
      .max(300)
      .optional()
      .transform((v) => v || undefined),
    latitude: optionalCoord(-90, 90),
    longitude: optionalCoord(-180, 180),
    website: z.string().optional(), // honeypot: real users never see or fill this field
  })
  .refine((v) => (v.latitude === undefined) === (v.longitude === undefined), {
    message: "Provide both latitude and longitude, or neither.",
    path: ["latitude"],
  });

// ---------------------------------------------------------------------------
// PUBLIC
// ---------------------------------------------------------------------------

router.post(
  "/",
  createReportLimiter,
  evidenceUpload,
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);

    if (body.website) {
      // Bot trap: pretend it worked, store nothing.
      return res.status(201).json({ trackingId: generateTrackingId(), status: "PENDING", createdAt: new Date().toISOString() });
    }

    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const cleaned = await Promise.all(files.map((f) => sanitizeImage(f.buffer)));
    const saved: { filename: string; size: number; width: number; height: number }[] = [];

    try {
      for (const img of cleaned) {
        const s = await saveImage(uploadDir, img);
        saved.push({ ...s, width: img.width, height: img.height });
      }

      const triage = await triageReport(body);
      const hasGeo = body.latitude !== undefined && body.longitude !== undefined;

      let report;
      for (let attempt = 0; ; attempt++) {
        try {
          report = await Report.create({
            trackingId: generateTrackingId(),
            type: body.type,
            category: body.category,
            title: body.title,
            description: body.description,
            locationText: body.locationText,
            geo: hasGeo ? { type: "Point", coordinates: [body.longitude!, body.latitude!] } : undefined,
            evidence: saved,
            priority: triage.priority,
            triage: {
              score: triage.score,
              reasons: triage.reasons,
              suggestedCategory: triage.suggestedCategory ?? undefined,
              source: triage.source,
            },
            events: [{ kind: "CREATED", message: "Report received", isPublic: true }],
          });
          break;
        } catch (err) {
          if (isDuplicateKey(err) && attempt < 2) continue; // astronomically unlikely tracking-id collision
          throw err;
        }
      }

      notifyStaff({
        trackingId: report.trackingId,
        type: report.type,
        category: report.category,
        priority: report.priority,
        title: report.title,
        locationText: report.locationText ?? undefined,
      });

      // The tracking ID is the reporter's only handle on this report. Priority/triage stay internal.
      res.status(201).json({ trackingId: report.trackingId, status: report.status, createdAt: report.createdAt });
    } catch (err) {
      await removeFiles(uploadDir, saved.map((s) => s.filename));
      throw err;
    }
  }),
);

/**
 * Public status lookup. POST (not GET) so the tracking code never appears in URLs, proxy logs or browser history.
 * Returns the minimum the reporter needs: no description, coordinates, photos, assignee or internal notes.
 */
router.post(
  "/track",
  trackLimiter,
  asyncHandler(async (req, res) => {
    const trackingId = normalizeTrackingId(req.body?.trackingId);
    if (!trackingId) throw new HttpError(404, "We couldn't find a report with that ID.");

    const r = await Report.findOne({ trackingId }).lean();
    if (!r) throw new HttpError(404, "We couldn't find a report with that ID.");

    res.json({
      trackingId: r.trackingId,
      type: r.type,
      category: r.category,
      title: r.title,
      locationText: r.locationText ?? null,
      status: r.status,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      timeline: r.events
        .filter((e) => e.isPublic)
        .map((e) => ({ kind: e.kind, status: e.status ?? null, message: e.message, at: e.at })),
    });
  }),
);

// ---------------------------------------------------------------------------
// STAFF
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Lean = Record<string, any>;

function toStaff(r: Lean, detail = false) {
  const id = String(r._id);
  const assigned = r.assignedTo && typeof r.assignedTo === "object" && "name" in r.assignedTo ? r.assignedTo : null;
  const base = {
    id,
    trackingId: r.trackingId as string,
    type: r.type as string,
    category: r.category as string,
    title: r.title as string,
    description: r.description as string,
    locationText: (r.locationText as string | undefined) ?? null,
    hasLocation: Boolean(r.geo),
    evidenceCount: (r.evidence?.length as number | undefined) ?? 0,
    status: r.status as string,
    priority: r.priority as string,
    triageScore: (r.triage?.score as number | undefined) ?? null,
    assignedTo: assigned ? { id: String(assigned._id), name: assigned.name as string } : null,
    createdAt: r.createdAt as Date,
    updatedAt: r.updatedAt as Date,
    resolvedAt: (r.resolvedAt as Date | undefined) ?? null,
  };
  if (!detail) return base;
  return {
    ...base,
    location: r.geo ? { lat: r.geo.coordinates[1] as number, lng: r.geo.coordinates[0] as number } : null,
    evidence: (r.evidence ?? []).map((e: Lean) => ({
      filename: e.filename as string,
      url: `/api/reports/${id}/evidence/${e.filename}`,
      width: e.width ?? null,
      height: e.height ?? null,
      size: e.size as number,
    })),
    triage: r.triage
      ? {
          score: r.triage.score ?? null,
          reasons: r.triage.reasons ?? [],
          suggestedCategory: r.triage.suggestedCategory ?? null,
          source: r.triage.source as string,
        }
      : null,
    events: (r.events ?? []).map((e: Lean) => ({
      id: String(e._id),
      kind: e.kind as string,
      status: e.status ?? null,
      message: e.message as string,
      isPublic: Boolean(e.isPublic),
      byName: e.byName ?? null,
      at: e.at as Date,
    })),
  };
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(REPORT_STATUSES).optional(),
  type: z.enum(REPORT_TYPES).optional(),
  category: z.enum(CATEGORIES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  assigned: z.enum(["me", "unassigned"]).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["newest", "oldest", "priority"]).default("newest"),
});

router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const q = listQuery.parse(req.query);
    const filter: Record<string, unknown> = {};
    if (q.status) filter.status = q.status;
    if (q.type) filter.type = q.type;
    if (q.category) filter.category = q.category;
    if (q.priority) filter.priority = q.priority;
    if (q.assigned === "me") filter.assignedTo = new mongoose.Types.ObjectId(req.user!.id);
    if (q.assigned === "unassigned") filter.assignedTo = null;
    if (q.q) {
      const rx = new RegExp(escapeRegex(q.q), "i");
      filter.$or = [{ title: rx }, { description: rx }, { locationText: rx }, { trackingId: rx }];
    }

    const sort: Record<string, 1 | -1> =
      q.sort === "priority" ? { priorityRank: -1, createdAt: -1 } : q.sort === "oldest" ? { createdAt: 1 } : { createdAt: -1 };

    const [items, total] = await Promise.all([
      Report.find(filter)
        .sort(sort)
        .skip((q.page - 1) * q.limit)
        .limit(q.limit)
        .select("-events")
        .populate("assignedTo", "name")
        .lean(),
      Report.countDocuments(filter),
    ]);

    res.json({ items: items.map((r) => toStaff(r)), total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
  }),
);

router.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await Report.findById(objectId.parse(req.params.id)).populate("assignedTo", "name").lean();
    if (!r) throw new HttpError(404, "Report not found.");
    res.json(toStaff(r, true));
  }),
);

/** Evidence is staff-only and streamed through the API (never served as public static files). */
router.get(
  "/:id/evidence/:filename",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = objectId.parse(req.params.id);
    const filename = z.string().regex(/^[a-f0-9]{32}\.webp$/).parse(req.params.filename);
    const owns = await Report.exists({ _id: id, "evidence.filename": filename });
    if (!owns) throw new HttpError(404, "File not found.");
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.type("image/webp");
    res.sendFile(filename, { root: uploadDir, dotfiles: "deny" }, (err) => {
      if (err && !res.headersSent) res.status(404).json({ error: "File not found." });
    });
  }),
);

const patchSchema = z
  .object({
    status: z.enum(REPORT_STATUSES).optional(),
    priority: z.enum(PRIORITIES).optional(),
    assignedTo: objectId.nullable().optional(),
    /** Optional public message shown to the reporter alongside a status change. */
    message: z.string().trim().min(1).max(1000).optional(),
  })
  .refine((v) => v.status || v.priority || v.assignedTo !== undefined, { message: "Nothing to update." });

router.patch(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = objectId.parse(req.params.id);
    const body = patchSchema.parse(req.body);
    const report = await Report.findById(id);
    if (!report) throw new HttpError(404, "Report not found.");

    const actor = req.user!;
    const actorId = new mongoose.Types.ObjectId(actor.id);
    const log = (kind: EventKind, message: string, isPublic: boolean, status?: (typeof REPORT_STATUSES)[number]) =>
      report.events.push({ kind, message, isPublic, status, by: actorId, byName: actor.name, at: new Date() });

    let changed = false;

    if (body.status && body.status !== report.status) {
      report.status = body.status;
      const closed = body.status === "RESOLVED" || body.status === "DISMISSED";
      report.resolvedAt = closed ? new Date() : undefined;
      log("STATUS", body.message ?? `Status updated: ${STATUS_LABEL[body.status]}`, true, body.status);
      changed = true;
    }

    if (body.priority && body.priority !== report.priority) {
      report.priority = body.priority; // priorityRank is refreshed by the pre-validate hook
      log("PRIORITY", `Priority set to ${body.priority.toLowerCase()}`, false);
      changed = true;
    }

    if (body.assignedTo !== undefined) {
      const current = report.assignedTo ? String(report.assignedTo) : null;
      if (body.assignedTo !== current) {
        if (body.assignedTo === null) {
          report.assignedTo = null;
          log("ASSIGNED", "Unassigned", false);
        } else {
          const assignee = await User.findOne({ _id: body.assignedTo, approved: true }).lean();
          if (!assignee) throw new HttpError(400, "That staff member doesn't exist or isn't approved.");
          report.assignedTo = assignee._id;
          log("ASSIGNED", `Assigned to ${assignee.name}`, false);
        }
        changed = true;
      }
    }

    if (changed) await report.save();
    const fresh = await Report.findById(id).populate("assignedTo", "name").lean();
    res.json(toStaff(fresh!, true));
  }),
);

const noteSchema = z.object({
  message: z.string().trim().min(1, "Write a note first").max(1000),
  isPublic: z.boolean().default(false),
});

router.post(
  "/:id/notes",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = objectId.parse(req.params.id);
    const body = noteSchema.parse(req.body);
    const report = await Report.findById(id);
    if (!report) throw new HttpError(404, "Report not found.");

    report.events.push({
      kind: "NOTE",
      message: body.message,
      isPublic: body.isPublic,
      by: new mongoose.Types.ObjectId(req.user!.id),
      byName: req.user!.name,
      at: new Date(),
    });
    await report.save();

    const fresh = await Report.findById(id).populate("assignedTo", "name").lean();
    res.status(201).json(toStaff(fresh!, true));
  }),
);

router.delete(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    const report = await Report.findById(objectId.parse(req.params.id));
    if (!report) throw new HttpError(404, "Report not found.");
    await removeFiles(uploadDir, report.evidence.map((e) => e.filename));
    await report.deleteOne();
    res.status(204).end();
  }),
);

export default router;
