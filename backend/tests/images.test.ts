import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { sanitizeImage } from "../src/utils/images.js";

describe("sanitizeImage", () => {
  it("removes EXIF metadata (privacy) and re-encodes to webp", async () => {
    const withExif = await sharp({ create: { width: 64, height: 40, channels: 3, background: "#c00" } })
      .jpeg()
      .withExif({ IFD0: { Copyright: "identifying-text", Artist: "Jane Reporter" } })
      .toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined(); // sanity: input really had EXIF

    const out = await sanitizeImage(withExif);
    const meta = await sharp(out.data).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    expect(out.data.toString("latin1")).not.toContain("identifying-text");
    expect(out.data.toString("latin1")).not.toContain("Jane Reporter");
  });

  it("applies EXIF orientation before discarding it", async () => {
    const rotated = await sharp({ create: { width: 60, height: 30, channels: 3, background: "#0a0" } })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const out = await sanitizeImage(rotated);
    expect(out.width).toBe(30);
    expect(out.height).toBe(60);
  });

  it("downsizes very large images", async () => {
    const big = await sharp({ create: { width: 4000, height: 1000, channels: 3, background: "#222" } }).png().toBuffer();
    const out = await sanitizeImage(big);
    expect(Math.max(out.width, out.height)).toBeLessThanOrEqual(2000);
  });

  it("rejects files that are not images even if the MIME type lied", async () => {
    await expect(sanitizeImage(Buffer.from("<?php echo 'hi'; ?>"))).rejects.toMatchObject({ status: 400 });
  });
});
