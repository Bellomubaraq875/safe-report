import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { connectDb } from "./config/db.js";
import { env } from "./config/env.js";
import { ensureAdmin } from "./services/bootstrap.js";

async function main() {
  await fs.mkdir(path.resolve(env.UPLOAD_DIR), { recursive: true });
  await connectDb();
  await ensureAdmin();

  const server = createApp().listen(env.PORT, () => {
    console.log(`Safe Report API listening on :${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  console.error("Failed to start:", err);
  process.exit(1);
});
