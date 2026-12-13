"use client";

import React, { useRef } from "react";
import {
  MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export interface StaggerChildrenProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  y?: number;
  x?: number;
  scale?: number;
  stagger?: number;
  duration?: number;
  ease?: string;
  start?: string;
  selector?: string;
}

export function StaggerChildren({
  as: Tag = "div",
  className,
  style,
  children,
  y = 28,
  x = 0,
  scale = 1,
  stagger = 0.08,
  duration = 0.65,
  ease = "power3.out",
  start = "top 85%",
  selector = ":scope > *",
}: StaggerChildrenProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK_QUERY, () => {
        let targets: NodeListOf<Element> | HTMLCollection;
        try {
          targets = el.querySelectorAll(selector);
        } catch {
          targets = el.children;
        }
        if (!targets || targets.length === 0) return;

        gsap.from(targets, {
          y,
          x,
          scale,
          opacity: 0,
          stagger,
          duration,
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
      dependencies: [y, x, scale, stagger, duration, ease, start, selector],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag ref={containerRef} className={className} style={style}>
      {children}
    </Tag>
  );
}
