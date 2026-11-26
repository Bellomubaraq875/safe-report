import type { Category, Priority, ReportType } from "../constants.js";

/**
 * Optional escalation hook. Set ALERT_WEBHOOK_URL (Slack/Mattermost-style incoming webhook, or Discord with
 * "/slack" appended, or your own endpoint) to be pinged when a HIGH/CRITICAL emergency arrives.
 * Fire-and-forget: a failing webhook must never fail the report. Deliberately excludes the description,
 * coordinates and photos — staff open the dashboard for details.
 */
export interface AlertPayload {
  trackingId: string;
  type: ReportType;
  category: Category;
  priority: Priority;
  title: string;
  locationText?: string;
}

export function notifyStaff(report: AlertPayload): void {
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url) return;
  if (report.type !== "EMERGENCY" || (report.priority !== "HIGH" && report.priority !== "CRITICAL")) return;

  const text = `[${report.priority}] ${report.category.replace("_", " ").toLowerCase()} report: ${report.title}${
    report.locationText ? ` — ${report.locationText}` : ""
  } (${report.trackingId})`;
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, content: text, report }),
    signal: AbortSignal.timeout(5000),
  }).catch((err) => console.warn(`[alerts] webhook failed (${(err as Error).message})`));
}
