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
