// Single source of truth for enums. The frontend keeps a mirrored copy in
// frontend/src/lib/constants.ts — update both together.
export const REPORT_TYPES = ["EMERGENCY", "NON_EMERGENCY"] as const;
export const REPORT_STATUSES = ["PENDING", "IN_PROGRESS", "RESOLVED", "DISMISSED"] as const;
export const CATEGORIES = [
  "THEFT",
  "ROBBERY",
  "VIOLENCE",
  "FRAUD",
  "VANDALISM",
  "FIRE",
  "MEDICAL",
  "NATURAL_DISASTER",
  "OTHER",
] as const;
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export const ROLES = ["ADMIN", "MODERATOR"] as const;
export const EVENT_KINDS = ["CREATED", "STATUS", "NOTE", "PRIORITY", "ASSIGNED"] as const;

export type ReportType = (typeof REPORT_TYPES)[number];
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type Category = (typeof CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Role = (typeof ROLES)[number];
export type EventKind = (typeof EVENT_KINDS)[number];

export const PRIORITY_RANK: Record<Priority, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };

export const STATUS_LABEL: Record<ReportStatus, string> = {
  PENDING: "Received",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  DISMISSED: "Closed without action",
};

export const COOKIE_NAME = "sr_token";
