"use client";

import Link from "next/link";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ reset }: GlobalErrorProps) {
  return (
    <html lang="en-PH">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FAF8F4",
          color: "#24221F",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "24px",
        }}
      >
        <div
          style={{
            maxWidth: "460px",
            textAlign: "center",
            border: "1px solid #E2D9CB",
            backgroundColor: "#FFFDF9",
            borderRadius: "8px",
            padding: "32px",
          }}
        >
          <p
            style={{
              fontSize: "12px",
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: "#937743",
              margin: 0,
            }}
          >
            KASÉRA — Fine Jewelry
          </p>
          <h1
            style={{
              fontFamily: "Georgia, serif",
              fontSize: "28px",
              fontWeight: 500,
              margin: "12px 0",
            }}
          >
            We Encountered a Brief Interruption
          </h1>
          <p
            style={{
              fontSize: "14px",
              lineHeight: 1.6,
              color: "#77736D",
              margin: "0 0 24px",
            }}
          >
            Please try refreshing this page or return to the homepage.
          </p>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
            <button
              type="button"
              onClick={reset}
              style={{
                backgroundColor: "#24221F",
                color: "#FAF8F4",
                border: "none",
                borderRadius: "6px",
                padding: "10px 18px",
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              Try Again
            </button>
            <Link
              href="/"
              style={{
                backgroundColor: "#FAF8F4",
                color: "#24221F",
                border: "1px solid #E2D9CB",
                borderRadius: "6px",
                padding: "10px 18px",
                fontSize: "13px",
                textDecoration: "none",
              }}
            >
              Return Home
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
