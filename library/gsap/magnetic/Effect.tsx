"use client";

import React, { useRef } from "react";
import {
  HOVER_MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export interface MagneticProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  strength?: number;
  ease?: string;
  duration?: number;
}

export function Magnetic({
  as: Tag = "div",
  className,
  style,
  children,
  strength = 0.35,
  ease = "power3.out",
  duration = 0.45,
}: MagneticProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(HOVER_MOTION_OK_QUERY, () => {
        const xTo = gsap.quickTo(el, "x", { duration, ease });
        const yTo = gsap.quickTo(el, "y", { duration, ease });

        const onPointerMove = (e: PointerEvent) => {
          const rect = el.getBoundingClientRect();
          const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
          const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
          xTo(dx);
          yTo(dy);
        };

        const onPointerLeave = () => {
          xTo(0);
          yTo(0);
        };

        el.addEventListener("pointermove", onPointerMove);
        el.addEventListener("pointerleave", onPointerLeave);

        return () => {
          el.removeEventListener("pointermove", onPointerMove);
          el.removeEventListener("pointerleave", onPointerLeave);
          gsap.set(el, { clearProps: "transform" });
        };
      });

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [strength, ease, duration],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag ref={containerRef} className={className} style={style}>
      {children}
    </Tag>
  );
}
