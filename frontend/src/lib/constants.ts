// Mirrors backend/src/constants.ts — keep the two in sync.
export const REPORT_TYPES = ["EMERGENCY", "NON_EMERGENCY"] as const;
export const REPORT_STATUSES = ["PENDING", "IN_PROGRESS", "RESOLVED", "DISMISSED"] as const;
export const CATEGORIES = ["THEFT", "ROBBERY", "VIOLENCE", "FRAUD", "VANDALISM", "FIRE", "MEDICAL", "NATURAL_DISASTER", "OTHER"] as const;
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

export type ReportType = (typeof REPORT_TYPES)[number];
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type Category = (typeof CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  THEFT: "Theft",
  ROBBERY: "Robbery",
  VIOLENCE: "Violence or assault",
  FRAUD: "Fraud or scam",
  VANDALISM: "Vandalism",
  FIRE: "Fire",
  MEDICAL: "Medical emergency",
  NATURAL_DISASTER: "Flood or natural disaster",
  OTHER: "Something else",
};

/** Wording shown to the public (reporters). */
export const PUBLIC_STATUS_LABEL: Record<ReportStatus, string> = {
  PENDING: "Received",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  DISMISSED: "Closed without action",
};

export const STATUS_STYLE: Record<ReportStatus, string> = {
  PENDING: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  IN_PROGRESS: "bg-sky-500/10 text-sky-400 border-sky-500/20",
  RESOLVED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  DISMISSED: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20",
};

export const PRIORITY_STYLE: Record<Priority, string> = {
  LOW: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20",
  MEDIUM: "bg-sky-500/10 text-sky-400 border-sky-500/20",
  HIGH: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  CRITICAL: "bg-red-500/15 text-red-400 border-red-500/30",
};

export const EMERGENCY_NUMBER = process.env.NEXT_PUBLIC_EMERGENCY_NUMBER || "112";
