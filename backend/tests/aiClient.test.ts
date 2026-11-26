import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { env } from "../src/config/env.js";
import { fallbackHotspots, fallbackTriage, getHotspots, triageReport } from "../src/services/aiClient.js";

const input = { type: "EMERGENCY", category: "FIRE", title: "House fire", description: "Flames visible from the road" } as const;

let server: http.Server;
let mode: "good" | "bad-shape" | "error" = "good";
const original = env.AI_SERVICE_URL;

beforeAll(async () => {
  server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (mode === "error") {
      res.statusCode = 500;
      return res.end(JSON.stringify({ detail: "boom" }));
    }
    if (req.url === "/triage") {
      return res.end(
        JSON.stringify(
          mode === "good"
            ? { score: 91, priority: "CRITICAL", reasons: ["fire"], suggested_category: "FIRE" }
            : { score: "high", priority: "URGENT" },
        ),
      );
    }
    if (req.url === "/hotspots") {
      return res.end(JSON.stringify({ clusters: [{ lat: 6.5, lng: 3.3, count: 4, weight: 9, radius_m: 220, emergencies: 2, categories: { FIRE: 4 } }] }));
    }
    res.statusCode = 404;
    res.end("{}");
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  (env as { AI_SERVICE_URL: string }).AI_SERVICE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  (env as { AI_SERVICE_URL: string }).AI_SERVICE_URL = original;
  server.close();
});

describe("triageReport", () => {
  it("uses the AI service result when it is healthy", async () => {
    mode = "good";
    const r = await triageReport(input);
    expect(r).toMatchObject({ source: "ai-service", priority: "CRITICAL", score: 91, suggestedCategory: "FIRE" });
  });

  it("falls back when the service returns an error", async () => {
    mode = "error";
    expect((await triageReport(input)).source).toBe("fallback");
  });

  it("falls back when the service returns data in an unexpected shape (never trusts it blindly)", async () => {
    mode = "bad-shape";
    expect((await triageReport(input)).source).toBe("fallback");
  });

  it("falls back when the service is unreachable", async () => {
    const prev = env.AI_SERVICE_URL;
    (env as { AI_SERVICE_URL: string }).AI_SERVICE_URL = "http://127.0.0.1:9";
    try {
      expect((await triageReport(input)).source).toBe("fallback");
    } finally {
      (env as { AI_SERVICE_URL: string }).AI_SERVICE_URL = prev;
    }
  });

  it("fallback priority follows the report type", () => {
    expect(fallbackTriage({ type: "EMERGENCY" }).priority).toBe("HIGH");
    expect(fallbackTriage({ type: "NON_EMERGENCY" }).priority).toBe("LOW");
  });
});

describe("hotspots", () => {
  it("maps the service response", async () => {
    mode = "good";
    const r = await getHotspots([{ lat: 6.5, lng: 3.3 }], { radiusMeters: 500, minPoints: 3 });
    expect(r.source).toBe("ai-service");
    expect(r.clusters[0]).toMatchObject({ count: 4, radiusMeters: 220, emergencies: 2 });
  });

  it("falls back to grid clustering on failure", async () => {
    mode = "error";
    const pts = Array.from({ length: 5 }, (_, i) => ({ lat: 6.5 + i * 0.0001, lng: 3.3, category: "THEFT" }));
    const r = await getHotspots(pts, { radiusMeters: 500, minPoints: 3 });
    expect(r.source).toBe("fallback");
    expect(r.clusters).toHaveLength(1);
    expect(r.clusters[0]!.count).toBe(5);
  });

  it("fallback ignores sparse points", () => {
    expect(fallbackHotspots([{ lat: 6.5, lng: 3.3 }, { lat: 7.4, lng: 3.9 }], 2)).toEqual([]);
  });
});
