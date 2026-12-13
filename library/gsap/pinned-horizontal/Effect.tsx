"use client";

import React, { useRef } from "react";
import {
  DESKTOP_MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export interface PinnedHorizontalProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  scrub?: number;
  endMultiplier?: number;
  trackSelector?: string;
}

export function PinnedHorizontal({
  as: Tag = "section",
  className,
  style,
  children,
  scrub = 1,
  endMultiplier = 1,
  trackSelector = "[data-gsap-track]",
}: PinnedHorizontalProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(DESKTOP_MOTION_OK_QUERY, () => {
        const track =
          (el.querySelector(trackSelector) as HTMLElement | null) ??
          (el.firstElementChild as HTMLElement | null);
        if (!track) return;

        const getDistance = () => Math.max(0, track.scrollWidth - el.clientWidth);
        if (getDistance() <= 0) return;

        const prevOverflowX = el.style.overflowX;
        el.style.overflowX = "hidden";

        gsap.to(track, {
          x: () => -getDistance(),
          ease: "none",
          scrollTrigger: {
            trigger: el,
            pin: true,
            scrub,
            start: "top top",
            end: () => `+=${Math.round(getDistance() * endMultiplier)}`,
            invalidateOnRefresh: true,
          },
        });

        return () => {
          el.style.overflowX = prevOverflowX;
        };
      });

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [scrub, endMultiplier, trackSelector],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag ref={containerRef} className={className} style={style}>
      {children}
    </Tag>
  );
}
