"use client";

import React, { useRef } from "react";
import {
  MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export interface FadeUpProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  y?: number;
  duration?: number;
  delay?: number;
  stagger?: number;
  ease?: string;
  start?: string;
}

export function FadeUp({
  as: Tag = "div",
  className,
  style,
  children,
  y = 32,
  duration = 0.75,
  delay = 0,
  stagger = 0,
  ease = "power3.out",
  start = "top 85%",
}: FadeUpProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK_QUERY, () => {
        const targets = stagger > 0 && el.children.length > 0 ? el.children : el;
        gsap.from(targets, {
          y,
          opacity: 0,
          duration,
          delay,
          stagger: stagger > 0 ? stagger : undefined,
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
      dependencies: [y, duration, delay, stagger, ease, start],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag ref={containerRef} className={className} style={style}>
      {children}
    </Tag>
  );
}
