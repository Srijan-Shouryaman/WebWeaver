"use client";

import React, { useRef } from "react";
import {
  MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export type ClipRevealDirection = "up" | "down" | "left" | "right";

const CLIP_INSETS: Record<ClipRevealDirection, string> = {
  up: "inset(100% 0% 0% 0%)",
  down: "inset(0% 0% 100% 0%)",
  left: "inset(0% 0% 0% 100%)",
  right: "inset(0% 100% 0% 0%)",
};

export interface ClipRevealProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  direction?: ClipRevealDirection;
  duration?: number;
  delay?: number;
  ease?: string;
  start?: string;
}

export function ClipReveal({
  as: Tag = "div",
  className,
  style,
  children,
  direction = "up",
  duration = 0.9,
  delay = 0,
  ease = "power3.inOut",
  start = "top 85%",
}: ClipRevealProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK_QUERY, () => {
        const fromClip = CLIP_INSETS[direction] ?? CLIP_INSETS.up;
        gsap.fromTo(
          el,
          {
            clipPath: fromClip,
            opacity: 0.01,
          },
          {
            clipPath: "inset(0% 0% 0% 0%)",
            opacity: 1,
            duration,
            delay,
            ease,
            clearProps: "clipPath,opacity",
            scrollTrigger: {
              trigger: el,
              start,
              once: true,
            },
          },
        );
      });

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [direction, duration, delay, ease, start],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag ref={containerRef} className={className} style={style}>
      {children}
    </Tag>
  );
}
