import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/safe_report"),

  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("8h"),
  COOKIE_MAX_AGE_HOURS: z.coerce.number().positive().default(8),

  /** Comma separated list of allowed browser origins (only needed if you call the API cross-origin). */
  CORS_ORIGINS: z.string().default("http://localhost:3000"),
  /** Number of reverse proxies in front of the API (Render/Railway/Nginx = 1). Needed for correct rate limiting. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  AI_SERVICE_URL: z.string().url().default("http://127.0.0.1:8000"),
  AI_SERVICE_KEY: z.string().optional(),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),

  UPLOAD_DIR: z.string().default("uploads"),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(8),
  MAX_EVIDENCE_FILES: z.coerce.number().int().positive().default(5),

  NOMINATIM_URL: z.string().url().default("https://nominatim.openstreetmap.org"),
  /** Nominatim's usage policy requires an identifying User-Agent with a way to contact you. */
  NOMINATIM_USER_AGENT: z.string().default("SafeReport/1.0 (set-NOMINATIM_USER_AGENT-in-env)"),
  GEO_COUNTRY_CODES: z.string().default("ng"),

  /** If both are set and no admin exists yet, one is created on startup. */
  ADMIN_NAME: z.string().default("Administrator"),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(10).optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === "production",
  corsOrigins: parsed.data.CORS_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean),
};
