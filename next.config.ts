import type { NextConfig } from "next";

const securityHeaders = [
  // The back office must never be framed (clickjacking) or indexed.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // These pages read their files at request time; make sure they ship with the function.
  outputFileTracingIncludes: {
    "/bo/journeys": ["./src/content/journeys.html"],
    "/bo/countries-categories": ["./src/content/post-forms/*.md"],
    "/bo/countries-categories/[slug]": ["./src/content/post-forms/*.md"],
  },
  // Old name of Countries & Categories; keeps bookmarks and shared links working.
  async redirects() {
    return [
      { source: "/bo/post-forms", destination: "/bo/countries-categories", permanent: false },
      { source: "/bo/post-forms/:slug", destination: "/bo/countries-categories/:slug", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Pages full of user data: never keep a copy in a shared or browser cache.
      { source: "/bo/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
};

export default nextConfig;
