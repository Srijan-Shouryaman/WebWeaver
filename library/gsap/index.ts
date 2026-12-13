"use client";

export {
  ensureGsapPlugins,
  gsap,
  ScrollTrigger,
  SplitText,
  useGSAP,
  MOTION_OK_QUERY,
  DESKTOP_MOTION_OK_QUERY,
  HOVER_MOTION_OK_QUERY,
  SR_ONLY_STYLE,
} from "./_shared/gsap-runtime";

export { FadeUp, type FadeUpProps } from "./fade-up/Effect";
export { ScaleReveal, type ScaleRevealProps } from "./scale-reveal/Effect";
export {
  ClipReveal,
  type ClipRevealProps,
  type ClipRevealDirection,
} from "./clip-reveal/Effect";
export { StaggerChildren, type StaggerChildrenProps } from "./stagger-children/Effect";
export {
  SplitTextReveal,
  type SplitTextRevealProps,
  type SplitTextMode,
} from "./split-text/Effect";
export { ParallaxY, type ParallaxYProps } from "./parallax-y/Effect";
export { ScrollScaleScrub, type ScrollScaleScrubProps } from "./scroll-scale-scrub/Effect";
export { PinnedHorizontal, type PinnedHorizontalProps } from "./pinned-horizontal/Effect";
export {
  MarqueeLoop,
  type MarqueeLoopProps,
  type MarqueeDirection,
} from "./marquee-loop/Effect";
export { CountUp, type CountUpProps } from "./count-up/Effect";
export { Magnetic, type MagneticProps } from "./magnetic/Effect";
export { BentoSpotlight, type BentoSpotlightProps } from "./bento-spotlight/Effect";
