import jwt from "jsonwebtoken";
import sharp from "sharp";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp();

const validReport = {
  type: "EMERGENCY",
  category: "FIRE",
  title: "Market stall fire",
  description: "A stall is on fire and spreading to the next one",
};

// These tests run without MongoDB: they cover everything that is decided *before* the database is touched.
describe("API (no database needed)", () => {
  it("health reports degraded when the database is down, and sets security headers", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: "degraded", db: "down" });
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("unknown routes return JSON 404", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.error).toBeDefined();
  });

  describe("staff routes require authentication", () => {
    for (const [method, url] of [
      ["get", "/api/reports"],
      ["get", "/api/reports/64b64c4f9f1b2c0012345678"],
      ["patch", "/api/reports/64b64c4f9f1b2c0012345678"],
      ["delete", "/api/reports/64b64c4f9f1b2c0012345678"],
      ["get", "/api/users"],
      ["patch", "/api/users/64b64c4f9f1b2c0012345678"],
      ["get", "/api/analytics/summary"],
      ["get", "/api/analytics/hotspots"],
      ["get", "/api/auth/me"],
    ] as const) {
      it(`${method.toUpperCase()} ${url} -> 401`, async () => {
        const res = await request(app)[method](url);
        expect(res.status).toBe(401);
      });
    }

    it("rejects a garbage bearer token", async () => {
      const res = await request(app).get("/api/reports").set("Authorization", "Bearer not-a-jwt");
      expect(res.status).toBe(401);
    });

    it("rejects a token signed with a different secret", async () => {
      const forged = jwt.sign({ role: "ADMIN" }, "attacker-secret-attacker-secret-1234", { subject: "64b64c4f9f1b2c0012345678" });
      const res = await request(app).get("/api/reports").set("Cookie", `sr_token=${forged}`);
      expect(res.status).toBe(401);
    });

    it("rejects an unsigned (alg=none) token", async () => {
      const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
      const none = `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: "64b64c4f9f1b2c0012345678", role: "ADMIN" })}.`;
      const res = await request(app).get("/api/reports").set("Authorization", `Bearer ${none}`);
      expect(res.status).toBe(401);
    });
  });

  describe("auth validation", () => {
    it("register ignores/cannot set role and validates input", async () => {
      const res = await request(app).post("/api/auth/register").send({ name: "A", email: "nope", password: "short", role: "ADMIN" });
      expect(res.status).toBe(400);
      expect(Object.keys(res.body.fields)).toEqual(expect.arrayContaining(["name", "email", "password"]));
    });

    it("login validates input", async () => {
      const res = await request(app).post("/api/auth/login").send({ email: "x" });
      expect(res.status).toBe(400);
    });

    it("logout clears the cookie", async () => {
      const res = await request(app).post("/api/auth/logout");
      expect(res.status).toBe(204);
      expect(res.headers["set-cookie"]?.[0]).toMatch(/sr_token=;/);
    });
  });

  describe("public report submission validation", () => {
    it("requires the core fields", async () => {
      const res = await request(app).post("/api/reports").field("type", "EMERGENCY");
      expect(res.status).toBe(400);
      expect(res.body.fields).toHaveProperty("category");
      expect(res.body.fields).toHaveProperty("title");
    });

    it("rejects unknown enum values", async () => {
      const res = await request(app).post("/api/reports").field({ ...validReport, type: "SUPER_URGENT" });
      expect(res.status).toBe(400);
      expect(res.body.fields).toHaveProperty("type");
    });

    it("rejects out-of-range or half-supplied coordinates", async () => {
      const bad = await request(app).post("/api/reports").field({ ...validReport, latitude: "123", longitude: "3.4" });
      expect(bad.status).toBe(400);
      const half = await request(app).post("/api/reports").field({ ...validReport, latitude: "6.5" });
      expect(half.status).toBe(400);
    });

    it("rejects non-image uploads by MIME type", async () => {
      const res = await request(app)
        .post("/api/reports")
        .field(validReport)
        .attach("evidence", Buffer.from("MZ...exe"), { filename: "x.exe", contentType: "application/x-msdownload" });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/JPEG, PNG or WebP/);
    });

    it("rejects a file that claims to be an image but isn't", async () => {
      const res = await request(app)
        .post("/api/reports")
        .field(validReport)
        .attach("evidence", Buffer.from("not really a png"), { filename: "x.png", contentType: "image/png" });
      expect(res.status).toBe(400);
    });

    it("limits the number of attachments", async () => {
      const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#fff" } }).png().toBuffer();
      let req = request(app).post("/api/reports").field(validReport);
      for (let i = 0; i < 7; i++) req = req.attach("evidence", png, { filename: `p${i}.png`, contentType: "image/png" });
      const res = await req;
      expect(res.status).toBe(400);
    });

    it("silently swallows honeypot submissions without touching the database", async () => {
      const res = await request(app).post("/api/reports").field({ ...validReport, website: "http://spam.example" });
      expect(res.status).toBe(201);
      expect(res.body.trackingId).toMatch(/^SR-/);
    });
  });

  describe("tracking", () => {
    it("returns the same 404 for malformed ids (no information leak, no DB hit)", async () => {
      for (const trackingId of ["", "abc", "SR-1234", 123, undefined]) {
        const res = await request(app).post("/api/reports/track").send({ trackingId });
        expect(res.status).toBe(404);
        expect(res.body.error).toMatch(/couldn't find/);
      }
    });

    it("does not expose a GET variant that would put the id in the URL", async () => {
      const res = await request(app).get("/api/reports/track/SR-0000-0000-0000-0000");
      expect(res.status).toBe(404); // no such route: lookups are POST-only
    });
  });

  describe("photo analysis helper", () => {
    it("requires a file", async () => {
      const res = await request(app).post("/api/ai/analyze-image");
      expect(res.status).toBe(400);
    });

    it("degrades to a clear 503 when the AI service is unreachable", async () => {
      const png = await sharp({ create: { width: 16, height: 16, channels: 3, background: "#888" } }).png().toBuffer();
      const res = await request(app).post("/api/ai/analyze-image").attach("image", png, { filename: "a.png", contentType: "image/png" });
      expect(res.status).toBe(503);
      expect(res.body.error).toMatch(/fill in the form manually/i);
    });
  });

  describe("geocoding proxy validation", () => {
    it("requires a search query of at least 3 chars", async () => {
      expect((await request(app).get("/api/geo/search?q=ab")).status).toBe(400);
    });
    it("validates coordinates", async () => {
      expect((await request(app).get("/api/geo/reverse?lat=999&lng=3")).status).toBe(400);
    });
  });

  it("rejects malformed JSON cleanly", async () => {
    const res = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/JSON/);
  });
});
