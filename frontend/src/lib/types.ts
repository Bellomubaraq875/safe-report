import type { Category, Priority, ReportStatus, ReportType } from "./constants";

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MODERATOR";
  approved: boolean;
  createdAt?: string;
  lastLoginAt?: string | null;
}

export interface ReportSummary {
  id: string;
  trackingId: string;
  type: ReportType;
  category: Category;
  title: string;
  description: string;
  locationText: string | null;
  hasLocation: boolean;
  evidenceCount: number;
  status: ReportStatus;
  priority: Priority;
  triageScore: number | null;
  assignedTo: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface ReportEvent {
  id: string;
  kind: "CREATED" | "STATUS" | "NOTE" | "PRIORITY" | "ASSIGNED";
  status: ReportStatus | null;
  message: string;
  isPublic: boolean;
  byName: string | null;
  at: string;
}

export interface ReportDetail extends ReportSummary {
  location: { lat: number; lng: number } | null;
  evidence: { filename: string; url: string; width: number | null; height: number | null; size: number }[];
  triage: { score: number | null; reasons: string[]; suggestedCategory: Category | null; source: "ai-service" | "fallback" } | null;
  events: ReportEvent[];
}

export interface ReportList {
  items: ReportSummary[];
  total: number;
  page: number;
  pages: number;
}

export interface TrackResult {
  trackingId: string;
  type: ReportType;
  category: Category;
  title: string;
  locationText: string | null;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
  timeline: { kind: string; status: ReportStatus | null; message: string; at: string }[];
}

export interface Summary {
  total: number;
  openEmergencies: number;
  unassignedOpen: number;
  avgResolutionHours: number | null;
  byStatus: Record<ReportStatus, number>;
  byType: Record<ReportType, number>;
  byCategory: Record<Category, number>;
  byPriority: Record<Priority, number>;
  daily: { date: string; count: number }[];
}

export interface Hotspot {
  lat: number;
  lng: number;
  count: number;
  weight: number;
  radiusMeters: number;
  emergencies: number;
  categories: Record<string, number>;
}
