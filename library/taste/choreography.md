# Motion Choreography (WebWeaver Taste Library)

> Distilled from Emil Kowalski's `choreograph` skill (MIT) and mapped onto WebWeaver's paired GSAP `3.15.1` presets.

---

## 1. Cast Every Section into 4 Roles

Before attaching `data-gsap` attributes to a section, assign each element exactly one role:

| Role | What It Is | Motion Treatment | Typical GSAP / CSS Mapping |
| :--- | :--- | :--- | :--- |
| **Lead** | The one focal point: section headline, primary showcase frame, or hero visual | Moves first, travels furthest, carries the main beat | Above-the-fold hero: `parallax-y` / `bento-spotlight` (`lcpSafe: true`). Below-the-fold: `split-text`, `clip-reveal`, or `scroll-scale-scrub`. |
| **Support** | Subtitle, CTA row, card grid, secondary metrics | Follows the Lead with shorter, subtler motion | `fade-up` (`y: 20–32`), `scale-reveal` (`scale: 0.94`), `stagger-children` (`y: 20–28`), `count-up` |
| **Decoration** | Eyebrow pills, badges, dividers, logo strips, background accents | Opacity fade only, subtle ambient loop, or nothing at all | `marquee-loop` for logo strips, or static |
| **Static** | Containers whose children already animate, nav bars, footers, legal copy | **Does not animate** | None |

---

## 2. Hard Choreography Rules

1. **One entrance per container.** Never put `fade-up` on a parent `<section>` AND `stagger-children` on its inner grid — double-nesting causes compound delays and muddy timing.
2. **Order follows visual importance, not DOM order.** Group tightly coupled elements (e.g., eyebrow + headline, or title + short subtitle) on the same beat when they read as one unit.
3. **Share one easing family per section.** Do not mix an `ease-in-out` child inside a snappy `ease-out` section unless a curtain (`clip-reveal`) is deliberately contrasting a text reveal.
4. **Never block interaction during a stagger.** Stagger is decorative; buttons and links must remain clickable immediately.
5. **Exiting elements leave layout immediately.** When removing items or swapping views in React, avoid waiting for an exit before siblings slide into place.

---

## 3. Stagger Budgets (Product UI vs. Landing Pages)

| Context | Per-Item Step | Total Ceiling | Notes |
| :--- | :--- | :--- | :--- |
| **Inner / Product UI** | `30–80ms` | `<= 300ms` total | For lists > 5 items, stagger only the first 4–5 and let the rest land together. |
| **Landing / Marketing** | `60–150ms` (or `25–45ms` for `split-text` words) | `~600ms` wave | Seen once per visit; non-uniform or easing-weighted steps read more organically than mechanical grids. |

---

## 4. Coordinating Hero & Section Beats

- **Hero (LCP-Safe):** Keep the primary H1 and hero visual immediately visible (`opacity: 1`). Add depth with layered `parallax-y` plates (different `speed` values like `-30`, `-60`, `-90`) and tactile `magnetic` CTA / `bento-spotlight` cards.
- **Below-the-Fold Feature Showcase:** Lead media frame uses `clip-reveal` (`direction: "up"`) or `scroll-scale-scrub`; Support cards use `stagger-children` (`stagger: 0.08`, `y: 24`); Decorative dividers stay static.
- **Metrics Band:** Numbers use `count-up` with `font-variant-numeric: tabular-nums` so digits never jitter horizontally while counting.
