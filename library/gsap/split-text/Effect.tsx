"use client";

import React, { useRef } from "react";
import {
  MOTION_OK_QUERY,
  SR_ONLY_STYLE,
  SplitText,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export type SplitTextMode = "words" | "chars" | "lines";

export interface SplitTextRevealProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  mode?: SplitTextMode;
  yPercent?: number;
  stagger?: number;
  duration?: number;
  delay?: number;
  ease?: string;
  start?: string;
}

export function SplitTextReveal({
  as: Tag = "div",
  className,
  style,
  children,
  mode = "words",
  yPercent = 110,
  stagger = 0.035,
  duration = 0.7,
  delay = 0,
  ease = "power3.out",
  start = "top 88%",
}: SplitTextRevealProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const visualRef = useRef<HTMLSpanElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      const visual = visualRef.current;
      if (!el || !visual) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK_QUERY, () => {
        const split = SplitText.create(visual, {
          type: mode,
          mask: mode,
          aria: "none",
        });

        const targets = split[mode];
        if (targets && targets.length > 0) {
          gsap.from(targets, {
            yPercent,
            opacity: 0,
            stagger,
            duration,
            delay,
            ease,
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: el,
              start,
              once: true,
            },
          });
        }

        return () => {
          split.revert();
        };
      });

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [mode, yPercent, stagger, duration, delay, ease, start],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag ref={containerRef} className={className} style={style}>
      <span style={SR_ONLY_STYLE} data-gsap-sr-only="true">
        {children}
      </span>
      <span
        ref={visualRef}
        aria-hidden="true"
        data-gsap-split-visual="true"
        style={{ display: "block" }}
      >
        {children}
      </span>
    </Tag>
  );
}
