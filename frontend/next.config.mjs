// The browser only ever talks to this Next.js server. /api/* is proxied to the Express backend, so:
//  - the staff session cookie is first-party (no CORS / SameSite=None headaches),
//  - the backend URL is never exposed to the browser.
// NOTE: rewrites are evaluated at BUILD time — set BACKEND_URL before `next build`.
const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:4000";

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // The app doesn't use next/image; turning the optimizer off removes /_next/image from the attack surface.
  images: { unoptimized: true },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backend}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
