# Restraint & Anti-Over-Animation Rules (WebWeaver Taste Library)

> Distilled from Emil Kowalski's `remove-animations` and `find-animation-opportunities` skills (MIT).

---

## 1. The Subtraction Gate

Every animation must earn its place. "It looks cool" or "every section needs an effect" is not a defense.

1. **Keyboard-triggered action** (shortcut, command palette, focus jump, arrow-key nav)? → **DELETE.** Zero animation.
2. **Seen 100+ times/day** (app sidebar navigation, table row mounts, tab switches, inner route changes)? → **DELETE.** Any duration reads as lag.
3. **Functional data** (charts, tables, dashboards, KPI numbers)? → **DELETE** on initial mount/refresh. Only animate when reflecting a live value transition triggered by user action (marketing stat strips on landing pages are exempt).
4. **No clear purpose** and not a rare first-time moment? → **DELETE.**
5. **Frequent hover / toggle** (tens of times/day)? → **REDUCE** to color/opacity change `<= 150ms` (no scale/lift on non-primary cards).

---

## 2. Specific Anti-Patterns to Reject in Reviews

- **Scroll fade-in on every single landing section:** Visitors scrolling quickly hit blank gaps waiting for text to fade in. Pick **2–4 intentional focal beats** across a landing page and leave dense informational sections immediately visible.
- **Delayed tooltips in a toolbar:** Initial hover waits (`~300ms`); once a tooltip is open, adjacent tooltips open instantly (`transition-duration: 0ms`).
- **Spinners or skeletons on sub-300ms operations:** A brief flash reads as a visual glitch; delay loaders by ~200–300ms before showing.
- **Infinite ambient loops on persistent chrome:** No pulsing badges, glowing borders, or floating icons inside dashboards or navigation.
- **Orphaned hidden start states:** If you delete an entrance animation, also delete its `opacity: 0` / initial transform so elements never stay invisible.

---

## 3. Reduced Motion Philosophy (`prefers-reduced-motion: reduce`)

Reduced motion means **fewer and gentler**, not broken or invisible:
- **Remove** positional movement, scaling, parallax, pins, and marquee cloning (`gsap.matchMedia()` handles this across all 12 WebWeaver presets).
- **Keep** subtle opacity or color transitions (`<= 200ms ease`) that clarify state changes (hover focus, active tabs, toast visibility).
- **Always ensure immediate readability** (`opacity: 1`, `clip-path: none`, final formatted text on `CountUp`).
