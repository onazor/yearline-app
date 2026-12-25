import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // other sites cannot show this app inside a frame, and links do not tell them its address
  headers: async () => [{ source: "/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "same-origin" }] }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
