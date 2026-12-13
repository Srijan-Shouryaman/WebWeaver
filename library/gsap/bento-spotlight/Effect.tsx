"use client";

import React, { useRef } from "react";
import {
  HOVER_MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export interface BentoSpotlightProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  radius?: number;
  color?: string;
}

export function BentoSpotlight({
  as: Tag = "div",
  className,
  style,
  children,
  radius = 320,
  color = "rgba(255,255,255,0.10)",
}: BentoSpotlightProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(HOVER_MOTION_OK_QUERY, () => {
        const state = { x: 0, y: 0, opacity: 0 };

        const applyVars = () => {
          el.style.setProperty("--spot-x", `${state.x.toFixed(1)}px`);
          el.style.setProperty("--spot-y", `${state.y.toFixed(1)}px`);
          el.style.setProperty("--spot-opacity", state.opacity.toFixed(3));
        };

        el.style.setProperty("--spot-radius", `${radius}px`);
        el.style.setProperty("--spot-color", color);
        applyVars();

        const xTo = gsap.quickTo(state, "x", {
          duration: 0.25,
          ease: "power2.out",
          onUpdate: applyVars,
        });
        const yTo = gsap.quickTo(state, "y", {
          duration: 0.25,
          ease: "power2.out",
          onUpdate: applyVars,
        });
        const opacityTo = gsap.quickTo(state, "opacity", {
          duration: 0.25,
          ease: "power2.out",
          onUpdate: applyVars,
        });

        const onPointerMove = (e: PointerEvent) => {
          const rect = el.getBoundingClientRect();
          xTo(e.clientX - rect.left);
          yTo(e.clientY - rect.top);
          opacityTo(1);
        };

        const onPointerLeave = () => {
          opacityTo(0);
        };

        el.addEventListener("pointermove", onPointerMove);
        el.addEventListener("pointerleave", onPointerLeave);

        return () => {
          el.removeEventListener("pointermove", onPointerMove);
          el.removeEventListener("pointerleave", onPointerLeave);
          gsap.killTweensOf(state);
          el.style.removeProperty("--spot-x");
          el.style.removeProperty("--spot-y");
          el.style.removeProperty("--spot-opacity");
          el.style.removeProperty("--spot-radius");
          el.style.removeProperty("--spot-color");
        };
      });

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [radius, color],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag ref={containerRef} className={className} style={style}>
      {children}
    </Tag>
  );
}
