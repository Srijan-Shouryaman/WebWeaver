"use client";

import React, { useRef } from "react";
import {
  MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export type MarqueeDirection = "left" | "right";

export interface MarqueeLoopProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  duration?: number;
  direction?: MarqueeDirection;
  pauseOnHover?: boolean;
}

export function MarqueeLoop({
  as: Tag = "div",
  className,
  style,
  children,
  duration = 24,
  direction = "left",
  pauseOnHover = true,
}: MarqueeLoopProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cloneRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      const track = trackRef.current;
      const clone = cloneRef.current;
      if (!el || !track || !clone) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK_QUERY, () => {
        gsap.set(clone, { display: "flex" });

        const fromX = direction === "right" ? -100 : 0;
        const toX = direction === "right" ? 0 : -100;

        const tween = gsap.fromTo(
          [track, clone],
          { xPercent: fromX },
          {
            xPercent: toX,
            duration: duration > 0 ? duration : 24,
            ease: "none",
            repeat: -1,
          },
        );

        const onEnter = () => {
          tween.pause();
        };
        const onLeave = () => {
          tween.play();
        };

        if (pauseOnHover) {
          el.addEventListener("mouseenter", onEnter);
          el.addEventListener("mouseleave", onLeave);
        }

        return () => {
          if (pauseOnHover) {
            el.removeEventListener("mouseenter", onEnter);
            el.removeEventListener("mouseleave", onLeave);
          }
        };
      });

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [duration, direction, pauseOnHover],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag
      ref={containerRef}
      className={className}
      style={{ display: "flex", flexWrap: "nowrap", overflow: "hidden", ...style }}
    >
      <div
        ref={trackRef}
        data-gsap-marquee-track="true"
        style={{ display: "flex", flexShrink: 0, alignItems: "center" }}
      >
        {children}
      </div>
      <div
        ref={cloneRef}
        aria-hidden="true"
        data-gsap-marquee-clone="true"
        style={{ display: "none", flexShrink: 0, alignItems: "center" }}
      >
        {children}
      </div>
    </Tag>
  );
}
