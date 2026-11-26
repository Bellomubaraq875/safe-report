import os from "node:os";
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 120_000, // first run of mongodb-memory-server downloads a mongod binary
    env: {
      NODE_ENV: "test",
      JWT_SECRET: "test-secret-test-secret-test-secret-1234",
      UPLOAD_DIR: path.join(os.tmpdir(), "safe-report-test-uploads"),
      AI_SERVICE_URL: "http://127.0.0.1:9", // nothing listens here -> exercises the graceful-fallback paths
      AI_TIMEOUT_MS: "800",
    },
  },
});
