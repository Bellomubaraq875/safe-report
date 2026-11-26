import { z } from "zod";
import { CATEGORIES, PRIORITIES, type Category, type Priority, type ReportType } from "../constants.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/errors.js";

// ---------- low-level ----------

async function aiRequest(path: string, init: RequestInit, timeoutMs = env.AI_TIMEOUT_MS): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${env.AI_SERVICE_URL}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { ...(env.AI_SERVICE_KEY ? { "X-API-Key": env.AI_SERVICE_KEY } : {}), ...init.headers },
    });
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const detail = (body as { detail?: unknown } | null)?.detail;
      throw new AiError(res.status, typeof detail === "string" ? detail : `AI service returned ${res.status}`);
    }
    return body;
  } finally {
    clearTimeout(timer);
  }
}

const short = (err: unknown) => String((err as Error)?.message ?? err).replace(/\s+/g, " ").slice(0, 160);

class AiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// ---------- triage ----------

export interface TriageInput {
  type: ReportType;
  category: Category;
  title: string;
  description: string;
}

export interface TriageResult {
  score: number;
  priority: Priority;
  reasons: string[];
  suggestedCategory: Category | null;
  source: "ai-service" | "fallback";
}

const triageResponse = z.object({
  score: z.number().min(0).max(100),
  priority: z.enum(PRIORITIES),
  reasons: z.array(z.string().max(200)).max(20).default([]),
  suggested_category: z.enum(CATEGORIES).nullable().optional(),
});

/** Used when the Python service is down: reports must never be lost or blocked because triage is unavailable. */
export function fallbackTriage(input: Pick<TriageInput, "type">): TriageResult {
  const emergency = input.type === "EMERGENCY";
  return {
    score: emergency ? 60 : 15,
    priority: emergency ? "HIGH" : "LOW",
    reasons: ["Automatic analysis unavailable; priority set from the report type only."],
    suggestedCategory: null,
    source: "fallback",
  };
}

export async function triageReport(input: TriageInput): Promise<TriageResult> {
  try {
    const raw = await aiRequest("/triage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const parsed = triageResponse.parse(raw);
    return {
      score: parsed.score,
      priority: parsed.priority,
      reasons: parsed.reasons,
      suggestedCategory: parsed.suggested_category ?? null,
      source: "ai-service",
    };
  } catch (err) {
    console.warn(`[ai] triage unavailable, using fallback (${short(err)})`);
    return fallbackTriage(input);
  }
}

// ---------- hotspots ----------

export interface HotspotPoint {
  lat: number;
  lng: number;
  weight?: number;
  category?: string;
  type?: string;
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

const hotspotResponse = z.object({
  clusters: z.array(
    z.object({
      lat: z.number(),
      lng: z.number(),
      count: z.number(),
      weight: z.number(),
      radius_m: z.number(),
      emergencies: z.number().default(0),
      categories: z.record(z.number()).default({}),
    }),
  ),
});

/** Coarse grid clustering used only if the Python service can't be reached (~550 m cells). */
export function fallbackHotspots(points: HotspotPoint[], minPoints = 3): Hotspot[] {
  const cell = 0.005;
  const cells = new Map<string, { sumLat: number; sumLng: number; w: number; n: number; em: number; cats: Record<string, number> }>();
  for (const p of points) {
    const key = `${Math.round(p.lat / cell)}:${Math.round(p.lng / cell)}`;
    const c = cells.get(key) ?? { sumLat: 0, sumLng: 0, w: 0, n: 0, em: 0, cats: {} };
    const w = p.weight ?? 1;
    c.sumLat += p.lat * w;
    c.sumLng += p.lng * w;
    c.w += w;
    c.n += 1;
    if (p.type === "EMERGENCY") c.em += 1;
    if (p.category) c.cats[p.category] = (c.cats[p.category] ?? 0) + 1;
    cells.set(key, c);
  }
  return [...cells.values()]
    .filter((c) => c.n >= minPoints)
    .map((c) => ({
      lat: c.sumLat / c.w,
      lng: c.sumLng / c.w,
      count: c.n,
      weight: c.w,
      radiusMeters: 300,
      emergencies: c.em,
      categories: c.cats,
    }))
    .sort((a, b) => b.weight - a.weight);
}

export async function getHotspots(
  points: HotspotPoint[],
  opts: { radiusMeters: number; minPoints: number },
): Promise<{ clusters: Hotspot[]; source: "ai-service" | "fallback" }> {
  if (points.length === 0) return { clusters: [], source: "ai-service" };
  try {
    const raw = await aiRequest(
      "/hotspots",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ points, eps_m: opts.radiusMeters, min_points: opts.minPoints }),
      },
      15_000,
    );
    const parsed = hotspotResponse.parse(raw);
    return {
      source: "ai-service",
      clusters: parsed.clusters.map((c) => ({
        lat: c.lat,
        lng: c.lng,
        count: c.count,
        weight: c.weight,
        radiusMeters: c.radius_m,
        emergencies: c.emergencies,
        categories: c.categories,
      })),
    };
  } catch (err) {
    console.warn(`[ai] hotspots unavailable, using fallback (${short(err)})`);
    return { clusters: fallbackHotspots(points, opts.minPoints), source: "fallback" };
  }
}

// ---------- image analysis ----------

const imageResponse = z.object({
  title: z.string().max(200),
  category: z.enum(CATEGORIES),
  description: z.string().max(2000),
  looks_like_emergency: z.boolean().default(false),
});

export type ImageAnalysis = z.infer<typeof imageResponse>;

export async function analyzeImage(image: Buffer): Promise<ImageAnalysis> {
  const form = new FormData();
  form.append("image", new Blob([new Uint8Array(image)], { type: "image/webp" }), "photo.webp");
  try {
    return imageResponse.parse(await aiRequest("/analyze-image", { method: "POST", body: form }, 25_000));
  } catch (err) {
    if (err instanceof AiError && err.status === 503) {
      throw new HttpError(503, "Photo analysis is not enabled on this server. Please fill in the form manually.");
    }
    console.warn(`[ai] image analysis failed (${short(err)})`);
    throw new HttpError(503, "Photo analysis is unavailable right now. Please fill in the form manually.");
  }
}
