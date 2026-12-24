import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
function demoCSP() {
  const html = existsSync("public/simulation.html")
    ? readFileSync("public/simulation.html", "utf8")
    : "";
  const hashes = Array.from(
    html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),
    (m) =>
      "'sha256-" + createHash("sha256").update(m[1]).digest("base64") + "'",
  );
  return (
    "default-src 'none'; script-src 'self' " +
    hashes.join(" ") +
    "; style-src 'unsafe-inline'; img-src data: blob: 'self'; font-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; connect-src 'none'"
  );
}
const security = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy":
    "camera=(self), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};
export default {
  poweredByHeader: false,
  devIndicators: false,
  experimental: { cpus: 2 },
  async redirects() {
    return [{ source: "/demo.html", destination: "/demo", permanent: false }];
  },
  async rewrites() {
    return [{ source: "/demo", destination: "/simulation.html" }];
  },
  async headers() {
    return [
      ...["/demo", "/simulation.html"].map((source) => ({
        source,
        headers: [{ key: "Content-Security-Policy", value: demoCSP() }],
      })),
      {
        source: "/qs-assets/:file*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/:path*",
        headers: Object.entries(security).map(([key, value]) => ({
          key,
          value,
        })),
      },
    ];
  },
};
