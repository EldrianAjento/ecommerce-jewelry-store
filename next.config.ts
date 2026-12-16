import type { NextConfig } from "next";

function parseOrigin(raw: string | undefined): URL | null {
  if (!raw?.trim()) return null;
  try {
    return new URL(raw.trim());
  } catch {
    return null;
  }
}

const supabaseParsed = parseOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
const mediaPipeParsed = parseOrigin(process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_URL);
const sentryParsed = parseOrigin(process.env.NEXT_PUBLIC_SENTRY_DSN);

const isProduction = process.env.NODE_ENV === "production";

const connectSources = [
  "'self'",
  supabaseParsed?.origin,
  mediaPipeParsed?.origin,
  sentryParsed?.origin,
  "https://cdn.jsdelivr.net",
  "https://storage.googleapis.com",
]
  .filter((v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx)
  .join(" ");

const scriptSources = [
  "'self'",
  "'unsafe-inline'",
  "'wasm-unsafe-eval'",
  isProduction ? null : "'unsafe-eval'",
  "https://cdn.jsdelivr.net/npm/@mediapipe/",
  mediaPipeParsed && mediaPipeParsed.origin !== "https://cdn.jsdelivr.net"
    ? mediaPipeParsed.origin
    : null,
]
  .filter((v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx)
  .join(" ");

const imgSources = ["'self'", "blob:", "data:", supabaseParsed?.origin]
  .filter((v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx)
  .join(" ");

const cspDirectives = [
  "default-src 'self'",
  `script-src ${scriptSources}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src ${imgSources}`,
  "font-src 'self' data:",
  `connect-src ${connectSources}`,
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(), payment=()",
  },
  { key: "Content-Security-Policy", value: cspDirectives },
  ...(isProduction
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: supabaseParsed
      ? [
          {
            protocol: supabaseParsed.protocol === "http:" ? "http" : "https",
            hostname: supabaseParsed.hostname,
            port: supabaseParsed.port,
            pathname: "/storage/v1/object/public/**",
          },
        ]
      : [],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
