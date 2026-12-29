import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

const contentSecurityPolicy = (extraImages = "") => [
  "default-src 'self'",
  // Next.js needs inline scripts on prerendered pages.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data:${extraImages}`,
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Only lets the browser load code and files from our own site.
          { key: "Content-Security-Policy", value: contentSecurityPolicy() },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // No legitimate reason for this site to be framed by another
          // page — blocks clickjacking attempts on the sign-up/payment flow.
          { key: "X-Frame-Options", value: "DENY" },
          // Stops browsers from guessing a response's content type in a
          // way that could turn an upload into executable content.
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Sends the full URL only to our own pages; other sites just
          // get the origin.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // This site never needs camera/mic/location access.
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // The address holds a private token: never share or index it.
        source: "/billing/manage",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        // Same: this link opens a family's form.
        source: "/family",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          // Email previews load the logo from the live site and photos from storage.
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(
              ` https://www.joinsoccercubs.com ${process.env.SUPABASE_URL ?? ""}`
            ),
          },
        ],
      },
      {
        // The address identifies a parent: never share or index it.
        source: "/unsubscribe/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
