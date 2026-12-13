"use client";

import type React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

let registered = false;

export function ensureGsapPlugins(): typeof gsap {
  if (typeof window !== "undefined" && !registered) {
    gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);
    registered = true;
  }
  return gsap;
}

export const MOTION_OK_QUERY = "(prefers-reduced-motion: no-preference)";
export const DESKTOP_MOTION_OK_QUERY =
  "(min-width: 768px) and (prefers-reduced-motion: no-preference)";
export const HOVER_MOTION_OK_QUERY =
  "(hover: hover) and (prefers-reduced-motion: no-preference)";

export const SR_ONLY_STYLE: React.CSSProperties = {
  position: "absolute",
  width: "1px",
  height: "1px",
  padding: 0,
  margin: "-1px",
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
};

export { gsap, ScrollTrigger, SplitText, useGSAP };
