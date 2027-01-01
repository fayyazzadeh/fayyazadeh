import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [
      {
        source: "/management",
        destination: "/mgmt",
        statusCode: 301,
      },
      {
        source: "/management/:path+",
        destination: "/mgmt/:path+",
        statusCode: 301,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/mgmt",
        destination: "/management",
      },
      {
        source: "/mgmt/:path+",
        destination: "/management/:path+",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
    ];
  },
};

export default nextConfig;
