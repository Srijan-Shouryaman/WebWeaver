# Reviewer Output Format & Layout-Shift Audit (WebWeaver Taste Library)

> Distilled from Emil Kowalski's `emil-design-eng` review format and `fix-layout-shift` skill (MIT).

---

## 1. Required Findings Format (Before / After / Why)

The `Reviewer` subagent must report all visual, motion, polish, and layout-shift findings in **one concise Markdown table** — one row per actionable fix, citing the exact `section_id` / block `ref` (Phase 1) or `file:line` (Phase 2):

| Target (`section_id` / `ref` / `file:line`) | Before | After | Why |
| :--- | :--- | :--- | :--- |
| `hero` / `blk_cta` | `transition: all 300ms ease-in` | `transition: transform 150ms var(--ease-out), background-color 150ms ease` | Avoid `transition: all`; `ease-in` feels sluggish on press/hover |
| `hero` / `blk_h1` | `data-gsap="fade-up"` on above-the-fold H1 | Remove `fade-up` (keep immediate paint) | `fade-up` is `lcpSafe: false` and causes LCP flash on hero |
| `metrics` / `PricingCard.tsx:42` | Proportional digits during `CountUp` | Add `tabular-nums` (`font-variant-numeric: tabular-nums`) | Stops horizontal jitter while counter updates |
| `pricing` / `blk_img` | `<img>` without `width`/`height` | Add explicit `width="640" height="400"` | Prevents CLS jump when image finishes loading |

---

## 2. Layout-Shift (CLS) Checks (Both Viewports)

Inspect at **Desktop (`1400px`)** and **Mobile (`390–420px`)**, plus `prefers-reduced-motion: reduce`:

1. **On initial load:**
   - Every `<img>` and generated `.webp` asset reserves space with explicit `width`/`height` or `aspect-ratio`.
   - Web fonts do not cause large multi-line reflow jumps.
   - Above-the-fold hero LCP elements render immediately at `opacity: 1` (zero `lcpSafe: false` effects).
   - Zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`) at Mobile `390px`.
2. **After interaction & scroll:**
   - Opening tabs, accordions, dialogs, or banners does not unexpectedly push unrelated primary buttons downward (mis-tap hazard).
   - `pinned-horizontal` is unpinned on Mobile (`< 768px`).
   - `clip-reveal` clears `clipPath` after reveal so focus rings, tooltips, and dropdowns are never clipped.

---

## 3. Hard Review Cap & Taste Ledger Handoff

- **Cap at 1–2 fix rounds max.** Return concrete, directly patchable rows — no vague prose.
- After the user confirms fixes or makes manual Frappe Builder UI edits (surfaced by `pull_and_diff`), propose candidate taste rules for `projects/<slug>/DESIGN.md` using [DESIGN-TEMPLATE.md](DESIGN-TEMPLATE.md) and write only what the user approves.
