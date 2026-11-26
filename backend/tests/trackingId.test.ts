import { describe, expect, it } from "vitest";
import { generateTrackingId, normalizeTrackingId } from "../src/utils/trackingId.js";

describe("tracking ids", () => {
  it("generates well-formed, unique codes", () => {
    const ids = new Set(Array.from({ length: 2000 }, generateTrackingId));
    expect(ids.size).toBe(2000);
    for (const id of ids) expect(id).toMatch(/^SR-[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);
  });

  it("normalises sloppy input", () => {
    const id = generateTrackingId();
    const body = id.slice(3).replace(/-/g, "");
    expect(normalizeTrackingId(id.toLowerCase())).toBe(id);
    expect(normalizeTrackingId(`  ${id}  `)).toBe(id);
    expect(normalizeTrackingId(body)).toBe(id); // no prefix, no hyphens
    expect(normalizeTrackingId(`SR ${body.slice(0, 8)} ${body.slice(8)}`)).toBe(id);
  });

  it("forgives look-alike characters", () => {
    expect(normalizeTrackingId("SR-O1L0-0000-0000-0000")).toBe("SR-0110-0000-0000-0000");
  });

  it("rejects things that can't be codes", () => {
    for (const bad of ["", "SR-1234", "hello world", "SR-UUUU-UUUU-UUUU-UUUU", null, undefined, 42, {}, "A".repeat(100)]) {
      expect(normalizeTrackingId(bad)).toBeNull();
    }
  });
});
