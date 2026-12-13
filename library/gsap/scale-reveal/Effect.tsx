"use client";

import React, { useRef } from "react";
import {
  MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export interface ScaleRevealProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  scale?: number;
  y?: number;
  duration?: number;
  delay?: number;
  ease?: string;
  start?: string;
}

export function ScaleReveal({
  as: Tag = "div",
  className,
  style,
  children,
  scale = 0.94,
  y = 24,
  duration = 0.8,
  delay = 0,
  ease = "power2.out",
  start = "top 85%",
}: ScaleRevealProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK_QUERY, () => {
        gsap.from(el, {
          scale,
          y,
          opacity: 0,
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
      });

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [scale, y, duration, delay, ease, start],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag ref={containerRef} className={className} style={style}>
      {children}
    </Tag>
  );
}
