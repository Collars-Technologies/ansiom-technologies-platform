import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

if (process.env.SITE_INDEXABLE === "true" && !process.env.LEGAL_NAME) {
  throw new Error("Set LEGAL_NAME before building the public website. The legal pages need it.");
}
for (const name of ["NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_API_URL"]) {
  if (process.env.SITE_INDEXABLE === "true" && !process.env[name]?.startsWith("https://")) {
    throw new Error(`Set ${name} to an https address before building the public website.`);
  }
}

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Browsers ignore this one without https.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // The full tests build a second copy next to the normal one.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Plain static pages with timed refresh. Streaming would answer "200 OK" before it knows that a
  // page is missing, and search engines would then index wrong addresses.
  cacheComponents: false,
  poweredByHeader: false,
  // Longer than one waiting time for the API, see src/lib/api.ts.
  staticPageGenerationTimeout: 180,
  experimental: { globalNotFound: true },
  images: {
    // Photos are stored in three sizes. The website itself never resizes anything.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    deviceSizes: [480, 960, 2000],
    imageSizes: [],
  },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  headers: async () => [
    { source: "/(.*)", headers: securityHeaders },
    { source: "/models/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
  ],
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
