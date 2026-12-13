"use client";

import React, { useRef } from "react";
import {
  MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export interface ScrollScaleScrubProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  fromScale?: number;
  toScale?: number;
  fromRotateX?: number;
  scrub?: number;
  start?: string;
  end?: string;
}

export function ScrollScaleScrub({
  as: Tag = "div",
  className,
  style,
  children,
  fromScale = 0.88,
  toScale = 1,
  fromRotateX = 8,
  scrub = 0.75,
  start = "top 90%",
  end = "top 30%",
}: ScrollScaleScrubProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK_QUERY, () => {
        gsap.fromTo(
          el,
          {
            scale: fromScale,
            rotationX: fromRotateX,
            transformPerspective: 1000,
          },
          {
            scale: toScale,
            rotationX: 0,
            transformPerspective: 1000,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start,
              end,
              scrub,
            },
          },
        );
      });

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [fromScale, toScale, fromRotateX, scrub, start, end],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag ref={containerRef} className={className} style={style}>
      {children}
    </Tag>
  );
}
