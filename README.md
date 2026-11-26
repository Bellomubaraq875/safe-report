# Safe Report

Anonymous incident reporting: a public report form with photo evidence and location, a private tracking code for the reporter, and a staff dashboard to triage, assign and resolve reports.

```
 Browser ──► Next.js 15 (React 19)  ── /api/* proxy ──►  Express API (Node 22, TypeScript) ──► MongoDB
 frontend/   pages, dashboard                            backend/   auth, reports, uploads,    (Mongoose)
                                                                    analytics, geocoding
                                                              │
                                                              └──► FastAPI service (Python 3.12)
                                                                   ai-service/  triage · hotspots · photo analysis (Gemini, optional)
```

The browser only talks to Next.js. It proxies `/api/*` to Express, so the staff cookie is first-party and the API URL is never exposed.

## Run it

### Option A: Docker
```bash
cp .env.example .env      # fill in JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
docker compose up --build
```
Open http://localhost:3000, then sign in at `/auth/signin` with the admin email/password from `.env`.

### Option B: by hand (4 terminals)
```bash
# 1. MongoDB (any 6+/7 instance, or Atlas) — e.g.  docker run -p 27017:27017 mongo:7

# 2. Python service
cd ai-service && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt && uvicorn app.main:app --port 8000

# 3. API
cd backend && cp .env.example .env     # set JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install && npm run dev             # http://localhost:4000
npm run seed:demo                      # optional: ~60 demo reports so the dashboard isn't empty

# 4. Frontend
cd frontend && cp .env.example .env.local
npm install && npm run dev             # http://localhost:3000
```

## What's where

| Area | Highlights |
|---|---|
| `frontend/` | Report form (type, category, photos, location search / "use mine"), success screen with copy/save of the tracking code, tracking page with progress + public updates, staff sign-in / access request, dashboard (stats, filters, search, pagination, detail drawer, notes, assignment, hotspots, team approval), static pages (how it works, privacy, resources, contact) |
| `backend/` | Express + Mongoose. Models: `Report` (GeoJSON `geo` with 2dsphere index, evidence, status/priority, triage, event timeline) and `User`. Zod validation, JWT in an httpOnly cookie, role checks, rate limits, upload sanitising, staff-only evidence streaming, analytics aggregation |
| `ai-service/` | FastAPI. `/triage` (explainable rule-based priority), `/hotspots` (DBSCAN-style clustering), `/analyze-image` (Gemini, off unless `GEMINI_API_KEY` is set) |

If the Python service is down, reports still work: the API falls back to a basic priority from the report type and a coarse grid for hotspots.

## Database design

**Report**: `trackingId` (unique, 80-bit random code) · `type` · `category` · `title` · `description` · `locationText` · `geo` (GeoJSON Point, optional) · `evidence[]` · `status` · `priority` + `priorityRank` (numeric, for sorting) · `triage{score, reasons, suggestedCategory, source}` · `assignedTo` · `events[]` (CREATED / STATUS / NOTE / PRIORITY / ASSIGNED, each flagged public or staff-only) · `resolvedAt` · timestamps.
Indexes: `trackingId` (unique); `status+createdAt`; `status+priorityRank+createdAt`; `type+status+createdAt`; `category+createdAt`; `assignedTo+status`; `geo` (2dsphere).

**User** (staff only): `name`, unique lowercase `email`, `passwordHash` (never selected by default), `role` (ADMIN | MODERATOR), `approved`, `lastLoginAt`.

Reporters have no record at all. The tracking code is the only link between a person and a report.

## Privacy & security decisions

- **No IP addresses stored**: not in documents, and the access log records route patterns only (no IP, no query string, no tracking codes). Rate-limit counters are in memory.
- **Photos**: re-encoded server-side (EXIF/GPS removed, orientation baked in, resized, converted to WebP, random filenames) and also downscaled in the browser. Stored privately; only signed-in staff can fetch them, via an authenticated route.
- **Tracking lookups are `POST`**, so codes never land in URLs, history or proxy logs. The response excludes description, coordinates, photos, assignee and internal notes.
- **Geocoding goes through the API**, so OpenStreetMap never sees the reporter's IP, and the Nominatim usage policy (identifying User-Agent, ≤1 req/s, caching) is respected.
- **Staff accounts**: sign-up creates an *unapproved moderator*; an admin approves. (The original sign-up endpoint accepted a `role` from the client, so anyone could register as ADMIN.) Access is re-checked in the database on every request, so revoking someone takes effect immediately. The last admin can't be demoted or deleted.
- bcrypt (cost 12), constant-time-ish login, generic error messages, JWT pinned to HS256, helmet, strict CORS, body-size limits, honeypot field, rate limits tuned generously because many users share one mobile-network IP.
- The AI triage only **orders** the queue and explains why; it never rejects or hides a report.

### Rate limiting & proxies
Rate limits key on the client IP. `TRUST_PROXY` must equal the number of proxies between the user and the API, **including the Next.js server**. With Docker/compose on a bare host that's `1`; behind a platform load balancer (Render, Railway, Vercel…) it's usually `2`. If it's too low, everyone shares one limit; too high lets clients spoof `X-Forwarded-For`. Check by hitting the API from two networks.

## Configuration
See `.env.example` (compose), `backend/.env.example`, `ai-service/.env.example`, `frontend/.env.example`. Note `BACKEND_URL` for the frontend is read at **build** time.

- `NEXT_PUBLIC_EMERGENCY_NUMBER` defaults to **112** (Nigeria's national emergency number). The original code showed "809", which doesn't look like a valid emergency line. Confirm the right number for your deployment.
- `GEMINI_MODEL`: Google retires model names often. Check AI Studio for a current one.
- `ALERT_WEBHOOK_URL`: optional Slack-style webhook pinged for HIGH/CRITICAL emergencies (title, category, place and code only).

## Tests
```bash
cd backend    && npm test                  # 47 tests, no database needed
cd backend    && RUN_DB_TESTS=1 npm test   # +14 full-flow tests on an in-memory MongoDB (downloads mongod on first run)
cd ai-service && pip install -r requirements-dev.txt && pytest
cd frontend   && npm run typecheck && npm run lint && npm run build
```

## Before you go live
- Uploads are stored on local disk (`UPLOAD_DIR`). On platforms with ephemeral disks (Render free tier, etc.) mount a persistent volume or move evidence to object storage.
- On Vercel, request bodies through rewrites/functions can be size-limited. If photo uploads fail there, host the frontend and API together (compose, a VPS) or upload straight to the API with CORS enabled (`CORS_ORIGINS`).
- Add a retention policy and have the privacy page reviewed against local data-protection law (e.g. NDPA in Nigeria). The page describes what the software does, not your organisation's policy.
- There is no email/SMS notification beyond the optional webhook, no two-factor auth for staff, and no automatic scrubbing of identifying details inside report *text*.
