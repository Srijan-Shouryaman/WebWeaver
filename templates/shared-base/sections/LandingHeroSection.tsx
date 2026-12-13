"use client";

import * as React from "react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";

export interface LandingHeroSectionProps {
  eyebrow?: string;
  headline?: string;
  subheadline?: string;
  primaryCtaLabel?: string;
  onPrimaryCta?: () => void;
  children?: React.ReactNode;
}

/**
 * Surface A (Landing) Hero shell — framework-agnostic plain React (zero `next/*` imports).
 * LCP rule: primary headline renders immediately at opacity 1 (never wrap with `lcpSafe: false`).
 */
export function LandingHeroSection({
  eyebrow = "WebWeaver Studio",
  headline = "Design systems compiled with craft and speed.",
  subheadline = "Dual-surface architecture pairing expressive landing motion with fast, minimal inner product views.",
  primaryCtaLabel = "Open Workspace",
  onPrimaryCta,
  children,
}: LandingHeroSectionProps) {
  return (
    <section
      data-section-id="hero"
      style={{
        minHeight: "min(760px, 100svh)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "88px 24px",
        maxWidth: "1120px",
        margin: "0 auto",
        gap: "24px",
      }}
    >
      <div>
        <Badge variant="outline">{eyebrow}</Badge>
      </div>
      <h1 style={{ margin: 0, fontSize: "clamp(2.5rem, 6vw, 4.5rem)", lineHeight: 1.04 }}>
        {headline}
      </h1>
      <p
        className="ww-prose"
        style={{ margin: 0, fontSize: "18px", color: "var(--muted-foreground)" }}
      >
        {subheadline}
      </p>
      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
        <Button size="lg" onClick={onPrimaryCta}>
          {primaryCtaLabel}
        </Button>
      </div>
      {children}
    </section>
  );
}
