"use client";

import React, { useRef } from "react";
import {
  MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export interface ParallaxYProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  speed?: number;
  scrub?: number;
  start?: string;
  end?: string;
}

export function ParallaxY({
  as: Tag = "div",
  className,
  style,
  children,
  speed = -60,
  scrub = 0.6,
  start = "top bottom",
  end = "bottom top",
}: ParallaxYProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK_QUERY, () => {
        gsap.to(el, {
          y: speed,
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start,
            end,
            scrub,
          },
        });
      });

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [speed, scrub, start, end],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag ref={containerRef} className={className} style={style}>
      {children}
    </Tag>
  );
}
