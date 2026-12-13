import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "../shared/styles/theme.css";

export const metadata: Metadata = {
  title: "WebWeaver Site",
  description: "Dual-surface React site compiled from Frappe Builder Design IR.",
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header
          style={{
            borderBottom: "1px solid var(--border)",
            padding: "14px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Link
            href="/"
            style={{
              color: "var(--foreground)",
              textDecoration: "none",
              fontWeight: 600,
              letterSpacing: "-0.02em",
            }}
          >
            WebWeaver
          </Link>
          <nav style={{ display: "flex", gap: "16px", fontSize: "14px" }}>
            <Link href="/" style={{ color: "var(--muted-foreground)", textDecoration: "none" }}>
              Landing
            </Link>
            <Link
              href="/dashboard"
              style={{ color: "var(--muted-foreground)", textDecoration: "none" }}
            >
              App
            </Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
