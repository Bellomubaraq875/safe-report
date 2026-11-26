import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";
import {
  CATEGORIES,
  EVENT_KINDS,
  PRIORITIES,
  PRIORITY_RANK,
  REPORT_STATUSES,
  REPORT_TYPES,
  type Priority,
} from "../constants.js";

const evidenceSchema = new Schema(
  {
    filename: { type: String, required: true, match: /^[a-f0-9]{32}\.webp$/ },
    mimeType: { type: String, default: "image/webp" },
    size: { type: Number, required: true },
    width: Number,
    height: Number,
  },
  { _id: false },
);

const eventSchema = new Schema({
  kind: { type: String, enum: EVENT_KINDS, required: true },
  status: { type: String, enum: REPORT_STATUSES },
  message: { type: String, required: true, maxlength: 1000 },
  /** Public events are shown to the reporter on the tracking page. Everything else is staff-only. */
  isPublic: { type: Boolean, default: false },
  by: { type: Schema.Types.ObjectId, ref: "User" },
  byName: { type: String, maxlength: 100 },
  at: { type: Date, default: Date.now },
});

// GeoJSON point. `default: undefined` matters: without it Mongoose stores an empty
// coordinates array for reports with no location, which breaks the 2dsphere index.
const pointSchema = new Schema(
  {
    type: { type: String, enum: ["Point"], required: true, default: "Point" },
    coordinates: {
      type: [Number],
      required: true,
      default: undefined,
      validate: {
        validator: (v: number[]) =>
          Array.isArray(v) && v.length === 2 && v[0]! >= -180 && v[0]! <= 180 && v[1]! >= -90 && v[1]! <= 90,
        message: "coordinates must be [longitude, latitude]",
      },
    },
  },
  { _id: false },
);

const triageSchema = new Schema(
  {
    score: { type: Number, min: 0, max: 100 },
    reasons: { type: [String], default: [] },
    suggestedCategory: { type: String, enum: CATEGORIES },
    source: { type: String, enum: ["ai-service", "fallback"], required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const reportSchema = new Schema(
  {
    /** Public, unguessable code (80 bits) the reporter uses to follow up. The only link between reporter and report. */
    trackingId: { type: String, required: true, unique: true, match: /^SR-[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/ },
    type: { type: String, enum: REPORT_TYPES, required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 4000 },
    locationText: { type: String, trim: true, maxlength: 300 },
    geo: { type: pointSchema, default: undefined },
    evidence: { type: [evidenceSchema], default: [] },

    status: { type: String, enum: REPORT_STATUSES, default: "PENDING", required: true },
    priority: { type: String, enum: PRIORITIES, default: "MEDIUM", required: true },
    /** Numeric mirror of `priority` so the dashboard can sort by urgency (enum strings sort alphabetically). */
    priorityRank: { type: Number, default: 1 },
    triage: { type: triageSchema, default: undefined },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", default: null },
    events: { type: [eventSchema], default: [] },
    resolvedAt: { type: Date },
  },
  { timestamps: true },
);

reportSchema.pre("validate", function (next) {
  this.priorityRank = PRIORITY_RANK[this.priority as Priority] ?? 1;
  next();
});

// Dashboard: filter by status/type, newest or most urgent first.
reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ status: 1, priorityRank: -1, createdAt: -1 });
reportSchema.index({ type: 1, status: 1, createdAt: -1 });
reportSchema.index({ category: 1, createdAt: -1 });
reportSchema.index({ assignedTo: 1, status: 1 });
// Hotspot queries ($geoWithin / $near). 2dsphere indexes skip documents without `geo`.
reportSchema.index({ geo: "2dsphere" });

export type ReportAttrs = InferSchemaType<typeof reportSchema>;
export type ReportDoc = HydratedDocument<ReportAttrs>;
export const Report = model("Report", reportSchema);
