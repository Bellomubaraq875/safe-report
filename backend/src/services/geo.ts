import { env } from "../config/env.js";
import { HttpError } from "../utils/errors.js";

/**
 * Server-side proxy for OpenStreetMap Nominatim. Doing this on the server (instead of in the browser) means:
 *  - the reporter's IP address is never sent to a third-party geocoder,
 *  - we can send the identifying User-Agent Nominatim's policy requires (browsers won't let pages set it),
 *  - results are cached and calls are limited to ~1 per second, which is the public instance's hard limit.
 * For heavy traffic, point NOMINATIM_URL at your own instance or a paid geocoder.
 */

export interface Place {
  label: string;
  lat: number;
  lng: number;
}

const TTL_MS = 24 * 3_600_000;
const MAX_CACHE = 500;
const MAX_QUEUE = 15;
const cache = new Map<string, { at: number; value: unknown }>();

let chain: Promise<unknown> = Promise.resolve();
let queued = 0;
let lastCall = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function throttled<T>(fn: () => Promise<T>): Promise<T> {
  if (queued >= MAX_QUEUE) return Promise.reject(new HttpError(503, "Location search is busy. Please try again in a moment."));
  queued += 1;
  const run = chain.then(async () => {
    try {
      const wait = Math.max(0, 1100 - (Date.now() - lastCall));
      if (wait) await sleep(wait);
      lastCall = Date.now();
      return await fn();
    } finally {
      queued -= 1;
    }
  });
  chain = run.catch(() => undefined);
  return run;
}

async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  const value = await throttled(fn);
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function nominatim(path: string): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(`${env.NOMINATIM_URL}${path}`, {
      signal: ctrl.signal,
      headers: { "User-Agent": env.NOMINATIM_USER_AGENT, "Accept-Language": "en" },
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn(`[geo] lookup failed (${(err as Error).message})`);
    throw new HttpError(502, "Location lookup is unavailable right now. You can still type the address.");
  } finally {
    clearTimeout(timer);
  }
}

export function searchPlaces(query: string): Promise<Place[]> {
  const q = query.trim().toLowerCase();
  return cached(`s:${q}`, async () => {
    const data = (await nominatim(
      `/search?format=jsonv2&limit=5&countrycodes=${encodeURIComponent(env.GEO_COUNTRY_CODES)}&q=${encodeURIComponent(q)}`,
    )) as Array<{ display_name?: string; lat?: string; lon?: string }>;
    return (Array.isArray(data) ? data : [])
      .filter((p) => p.display_name && p.lat && p.lon)
      .map((p) => ({ label: p.display_name!, lat: Number(p.lat), lng: Number(p.lon) }));
  });
}

export function reversePlace(lat: number, lng: number): Promise<{ label: string | null }> {
  const la = lat.toFixed(4);
  const ln = lng.toFixed(4);
  return cached(`r:${la},${ln}`, async () => {
    const data = (await nominatim(`/reverse?format=jsonv2&zoom=18&lat=${la}&lon=${ln}`)) as { display_name?: string };
    return { label: data?.display_name ?? null };
  });
}
