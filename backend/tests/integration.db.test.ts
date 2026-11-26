/**
 * Full-flow tests against a real (in-memory) MongoDB.
 *
 *   RUN_DB_TESTS=1 npm test
 *
 * mongodb-memory-server downloads a mongod binary the first time (needs internet + ~100 MB).
 * Skipped by default so `npm test` stays fast and offline-friendly.
 */
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { MongoMemoryServer } from "mongodb-memory-server";
import sharp from "sharp";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { connectDb, disconnectDb } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import { Report } from "../src/models/Report.js";
import { User } from "../src/models/User.js";

const maybe = process.env.RUN_DB_TESTS ? describe : describe.skip;

maybe("full flow against MongoDB", () => {
  const app = createApp();
  let mongod: MongoMemoryServer;
  let png: Buffer;

  const admin = request.agent(app);
  const mod = request.agent(app);
  let reportId = "";
  let trackingId = "";
  let evidenceUrl = "";
  let modUserId = "";

  const base = { type: "EMERGENCY", category: "ROBBERY", title: "Armed robbery at the junction", description: "Two gunmen are robbing people right now at the junction." };

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await connectDb(mongod.getUri("safe_report_test"));
    png = await sharp({ create: { width: 120, height: 80, channels: 3, background: "#369" } }).png().toBuffer();
    await User.create({
      name: "Ada Admin",
      email: "admin@test.dev",
      passwordHash: await bcrypt.hash("correct-horse-battery", 4),
      role: "ADMIN",
      approved: true,
    });
  });

  afterAll(async () => {
    await disconnectDb();
    await mongod?.stop();
    fs.rmSync(path.resolve(env.UPLOAD_DIR), { recursive: true, force: true });
  });

  it("accepts a report with a photo and coordinates", async () => {
    const res = await request(app)
      .post("/api/reports")
      .field({ ...base, locationText: "Ikeja, Lagos", latitude: "6.6018", longitude: "3.3515" })
      .attach("evidence", png, { filename: "scene.png", contentType: "image/png" });
    expect(res.status).toBe(201);
    expect(res.body.trackingId).toMatch(/^SR-/);
    expect(res.body).not.toHaveProperty("priority");
    trackingId = res.body.trackingId;

    const doc = await Report.findOne({ trackingId }).lean();
    expect(doc?.geo?.coordinates).toEqual([3.3515, 6.6018]);
    expect(doc?.evidence).toHaveLength(1);
    expect(doc?.triage?.source).toBe("fallback"); // AI service is intentionally unreachable in tests
    expect(doc?.priority).toBe("HIGH");
    expect(doc?.priorityRank).toBe(2);
    expect(fs.existsSync(path.resolve(env.UPLOAD_DIR, doc!.evidence[0]!.filename))).toBe(true);
    reportId = String(doc!._id);
  });

  it("accepts a report with no photo and no location (2dsphere index must tolerate it)", async () => {
    const res = await request(app).post("/api/reports").field({ type: "NON_EMERGENCY", category: "FRAUD", title: "Fake seller online", description: "Paid for a phone and the seller vanished." });
    expect(res.status).toBe(201);
    const doc = await Report.findOne({ trackingId: res.body.trackingId }).lean();
    expect(doc?.geo).toBeUndefined();
    expect(doc?.priority).toBe("LOW");
  });

  it("lets the reporter track status without exposing details", async () => {
    const res = await request(app).post("/api/reports/track").send({ trackingId: trackingId.toLowerCase().replace(/-/g, "") });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ trackingId, status: "PENDING", title: base.title });
    expect(res.body.timeline).toHaveLength(1);
    for (const hidden of ["description", "geo", "location", "evidence", "assignedTo", "priority", "triage", "events"]) {
      expect(res.body).not.toHaveProperty(hidden);
    }
    expect((await request(app).post("/api/reports/track").send({ trackingId: "SR-0000-0000-0000-0000" })).status).toBe(404);
  });

  it("signs staff in (and rejects bad passwords)", async () => {
    expect((await admin.post("/api/auth/login").send({ email: "admin@test.dev", password: "wrong-password-1" })).status).toBe(401);
    const ok = await admin.post("/api/auth/login").send({ email: "admin@test.dev", password: "correct-horse-battery" });
    expect(ok.status).toBe(200);
    expect(ok.body.user).toMatchObject({ role: "ADMIN", email: "admin@test.dev" });
    expect(ok.body.user).not.toHaveProperty("passwordHash");
    expect(ok.headers["set-cookie"]?.[0]).toMatch(/HttpOnly/i);
    expect((await admin.get("/api/auth/me")).body.user.name).toBe("Ada Admin");
  });

  it("lists, filters, searches and paginates reports for staff", async () => {
    const all = await admin.get("/api/reports");
    expect(all.status).toBe(200);
    expect(all.body).toMatchObject({ total: 2, page: 1, pages: 1 });

    const emergencies = await admin.get("/api/reports?type=EMERGENCY");
    expect(emergencies.body.items).toHaveLength(1);

    const search = await admin.get("/api/reports?q=junction");
    expect(search.body.items).toHaveLength(1);
    expect((await admin.get("/api/reports?q=.*")).body.total).toBe(0); // regex characters are escaped

    const byPriority = await admin.get("/api/reports?sort=priority");
    expect(byPriority.body.items[0].priority).toBe("HIGH");

    expect((await admin.get("/api/reports?limit=1&page=2")).body.items).toHaveLength(1);
    expect((await admin.get("/api/reports?status=BOGUS")).status).toBe(400);
  });

  it("shows full details and streams evidence only to staff", async () => {
    const res = await admin.get(`/api/reports/${reportId}`);
    expect(res.status).toBe(200);
    expect(res.body.location).toEqual({ lat: 6.6018, lng: 3.3515 });
    expect(res.body.evidence).toHaveLength(1);
    evidenceUrl = res.body.evidence[0].url;

    const img = await admin.get(evidenceUrl);
    expect(img.status).toBe(200);
    expect(img.headers["content-type"]).toMatch(/image\/webp/);
    expect((await request(app).get(evidenceUrl)).status).toBe(401);
    expect((await admin.get(`/api/reports/${reportId}/evidence/${"0".repeat(32)}.webp`)).status).toBe(404);
    expect((await admin.get(`/api/reports/${reportId}/evidence/..%2F..%2Fetc%2Fpasswd`)).status).toBe(400);
  });

  it("updates status/priority/assignee and keeps internal history private", async () => {
    const me = (await admin.get("/api/auth/me")).body.user.id as string;
    const res = await admin.patch(`/api/reports/${reportId}`).send({ status: "IN_PROGRESS", priority: "CRITICAL", assignedTo: me, message: "Officers are on their way." });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "IN_PROGRESS", priority: "CRITICAL", assignedTo: { id: me, name: "Ada Admin" } });
    expect(res.body.events.map((e: { kind: string }) => e.kind)).toEqual(expect.arrayContaining(["CREATED", "STATUS", "PRIORITY", "ASSIGNED"]));

    const pub = await request(app).post("/api/reports/track").send({ trackingId });
    expect(pub.body.status).toBe("IN_PROGRESS");
    expect(pub.body.timeline.map((t: { message: string }) => t.message)).toContain("Officers are on their way.");
    expect(JSON.stringify(pub.body)).not.toMatch(/Assigned to|Priority set/);

    expect((await admin.patch(`/api/reports/${reportId}`).send({})).status).toBe(400);
    expect((await admin.patch(`/api/reports/${reportId}`).send({ assignedTo: "64b64c4f9f1b2c0012345678" })).status).toBe(400);
    expect((await Report.findById(reportId).lean())?.priorityRank).toBe(3);
  });

  it("supports public and internal notes", async () => {
    await admin.post(`/api/reports/${reportId}/notes`).send({ message: "Witness statement taken.", isPublic: false }).expect(201);
    await admin.post(`/api/reports/${reportId}/notes`).send({ message: "Please stay clear of the area.", isPublic: true }).expect(201);
    const pub = await request(app).post("/api/reports/track").send({ trackingId });
    const msgs = pub.body.timeline.map((t: { message: string }) => t.message);
    expect(msgs).toContain("Please stay clear of the area.");
    expect(msgs).not.toContain("Witness statement taken.");
  });

  it("records resolution time and feeds analytics", async () => {
    await admin.patch(`/api/reports/${reportId}`).send({ status: "RESOLVED" }).expect(200);
    expect((await Report.findById(reportId).lean())?.resolvedAt).toBeInstanceOf(Date);

    const s = await admin.get("/api/analytics/summary");
    expect(s.status).toBe(200);
    expect(s.body).toMatchObject({ total: 2, openEmergencies: 0 });
    expect(s.body.byStatus).toMatchObject({ RESOLVED: 1, PENDING: 1, IN_PROGRESS: 0, DISMISSED: 0 });
    expect(s.body.daily).toHaveLength(30);
    expect(s.body.avgResolutionHours).not.toBeNull();
  });

  it("finds hotspots (grid fallback when the AI service is down)", async () => {
    for (let i = 0; i < 3; i++) {
      await request(app).post("/api/reports").field({ ...base, latitude: String(6.6018 + i * 0.0002), longitude: "3.3515" }).expect(201);
    }
    const res = await admin.get("/api/analytics/hotspots?minPoints=3");
    expect(res.status).toBe(200);
    expect(res.body.source).toBe("fallback");
    expect(res.body.clusters.length).toBeGreaterThanOrEqual(1);
    expect(res.body.clusters[0].count).toBeGreaterThanOrEqual(3);
  });

  it("runs the staff approval workflow with proper privilege separation", async () => {
    const reg = { name: "Mo Derator", email: "Mo@Test.dev", password: "a-long-password-1" };
    expect((await request(app).post("/api/auth/register").send({ ...reg, role: "ADMIN" })).status).toBe(202);
    expect((await request(app).post("/api/auth/register").send(reg)).status).toBe(202); // duplicate: same answer
    const created = await User.findOne({ email: "mo@test.dev" }).lean();
    expect(created).toMatchObject({ role: "MODERATOR", approved: false }); // role from the client is ignored
    modUserId = String(created!._id);

    expect((await mod.post("/api/auth/login").send({ email: "mo@test.dev", password: reg.password })).status).toBe(403);

    const list = await admin.get("/api/users");
    expect(list.body.items.some((u: { email: string }) => u.email === "mo@test.dev")).toBe(true);
    await admin.patch(`/api/users/${modUserId}`).send({ approved: true }).expect(200);
    await mod.post("/api/auth/login").send({ email: "mo@test.dev", password: reg.password }).expect(200);

    // moderator can work reports…
    expect((await mod.get("/api/reports")).status).toBe(200);
    // …but cannot administer
    expect((await mod.patch(`/api/users/${modUserId}`).send({ role: "ADMIN" })).status).toBe(403);
    expect((await mod.delete(`/api/reports/${reportId}`)).status).toBe(403);
    const roster = await mod.get("/api/users");
    expect(roster.body.items[0]).not.toHaveProperty("email");
  });

  it("protects admin accounts from self-lockout", async () => {
    const me = (await admin.get("/api/auth/me")).body.user.id as string;
    expect((await admin.patch(`/api/users/${me}`).send({ role: "MODERATOR" })).status).toBe(400);
    expect((await admin.delete(`/api/users/${me}`)).status).toBe(400);
  });

  it("revokes access immediately when a user is un-approved", async () => {
    await admin.patch(`/api/users/${modUserId}`).send({ approved: false }).expect(200);
    expect((await mod.get("/api/reports")).status).toBe(401);
  });

  it("deletes a report and its evidence files (admin only)", async () => {
    const filename = (await Report.findById(reportId).lean())!.evidence[0]!.filename;
    expect(fs.existsSync(path.resolve(env.UPLOAD_DIR, filename))).toBe(true);
    await admin.delete(`/api/reports/${reportId}`).expect(204);
    expect(fs.existsSync(path.resolve(env.UPLOAD_DIR, filename))).toBe(false);
    expect((await request(app).post("/api/reports/track").send({ trackingId })).status).toBe(404);
  });
});
