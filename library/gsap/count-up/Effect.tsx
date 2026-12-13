"use client";

import React, { useRef } from "react";
import {
  MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

function formatNumber(
  value: number,
  decimals: number,
  separator: string,
  prefix: string,
  suffix: string,
): string {
  const safeDecimals = Math.max(0, Math.floor(decimals));
  const fixed = Number(value).toFixed(safeDecimals);
  const parts = fixed.split(".");
  const intPart = separator
    ? parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, separator)
    : parts[0];
  const formatted = parts.length > 1 ? `${intPart}.${parts[1]}` : intPart;
  return `${prefix}${formatted}${suffix}`;
}

export interface CountUpProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  target?: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  separator?: string;
  start?: string;
}

export function CountUp({
  as: Tag = "span",
  className,
  style,
  children,
  target = 0,
  duration = 1.6,
  decimals = 0,
  prefix = "",
  suffix = "",
  separator = ",",
  start = "top 88%",
}: CountUpProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK_QUERY, () => {
        let endValue = target;
        if (endValue === 0) {
          const raw = (el.textContent || "").replace(/[^0-9.-]/g, "");
          const parsed = Number.parseFloat(raw);
          if (!Number.isNaN(parsed)) {
            endValue = parsed;
          }
        }

        const finalFormatted = formatNumber(endValue, decimals, separator, prefix, suffix);
        const counter = { val: 0 };

        gsap.to(counter, {
          val: endValue,
          duration,
          ease: "power2.out",
          scrollTrigger: {
            trigger: el,
            start,
            once: true,
          },
          onUpdate: () => {
            el.textContent = formatNumber(counter.val, decimals, separator, prefix, suffix);
          },
          onComplete: () => {
            el.textContent = finalFormatted;
          },
        });

        return () => {
          el.textContent = finalFormatted;
        };
      });

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [target, duration, decimals, prefix, suffix, separator, start],
      revertOnUpdate: true,
    },
  );

  const initialDisplay =
    target !== 0 ? formatNumber(target, decimals, separator, prefix, suffix) : children;

  return (
    <Tag ref={containerRef} className={className} style={style}>
      {initialDisplay}
    </Tag>
  );
}
