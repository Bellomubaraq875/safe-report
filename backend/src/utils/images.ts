import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { HttpError } from "./errors.js";

export interface CleanImage {
  data: Buffer;
  width: number;
  height: number;
}

/**
 * Re-encodes an uploaded image. This is a privacy feature, not just an optimisation:
 * camera photos carry EXIF metadata (GPS position, device model, timestamps) that could identify
 * the reporter. Sharp drops all metadata unless asked to keep it, and we never ask.
 * It also proves the file really is an image (the declared MIME type is untrusted).
 */
export async function sanitizeImage(input: Buffer): Promise<CleanImage> {
  try {
    const { data, info } = await sharp(input, { failOn: "error", limitInputPixels: 50_000_000 })
      .rotate() // bake in EXIF orientation before the metadata is discarded
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    throw new HttpError(400, "One of the files is not a valid image (JPEG, PNG or WebP).");
  }
}

export async function saveImage(dir: string, img: CleanImage): Promise<{ filename: string; size: number }> {
  const filename = `${randomBytes(16).toString("hex")}.webp`;
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, filename), img.data, { flag: "wx" });
  return { filename, size: img.data.length };
}

export async function removeFiles(dir: string, filenames: string[]): Promise<void> {
  await Promise.all(filenames.map((f) => fs.rm(path.join(dir, f), { force: true })));
}
