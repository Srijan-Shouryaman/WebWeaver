# Motion Rules (WebWeaver Taste Library)

> Distilled from Emil Kowalski's `emil-design-eng` and `review-animations/STANDARDS.md` (MIT) and adapted for WebWeaver's GSAP `3.15.1` + CSS transition stack (`framer-motion` / `motion` are banned).

---

## 1. The Animation Decision Framework

Before adding any motion to a component or section, answer in order:

1. **Frequency — should it animate at all?**
   | Frequency | Decision |
   | :--- | :--- |
   | **100+ times/day** (keyboard shortcuts, command palette toggle, core tab/row navigation) | **No animation. Ever.** |
   | **Tens of times/day** (card hovers, list expansion, frequent toggles) | Remove or reduce to near-imperceptible (`<= 150ms` color/opacity) |
   | **Occasional** (modals, drawers, toasts, popovers) | Standard crisp CSS transition (`150–400ms`) |
   | **Rare / first-time** (landing hero moments, onboarding, milestone success) | Delight budget — allowed to be expressive |

2. **Purpose — why does it move?**
   Valid purposes: **spatial consistency**, **state indication**, **explanation**, **tactile feedback**, **preventing jarring pop-in**. "It looks cool" on a high-frequency surface fails.

---

## 2. Easing Curves

Choose easing in this order:
- **Entering or exiting** → **`ease-out`** (starts fast, feels immediately responsive)
- **Moving / morphing while already on screen** → **`ease-in-out`**
- **Hover color / subtle opacity change** → **`ease`**
- **Constant loops (marquee, progress)** → **`linear`**
- **Default** → **`ease-out`**

**Never use `ease-in` on UI transitions.** `ease-in` delays the first frames — the exact moment the user is watching — so `ease-in` at 200ms feels slower than `ease-out` at 200ms.

Always use strong custom curves from `theme.css` instead of weak browser defaults:

```css
:root {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
}
```

---

## 3. Durations & Asymmetric Timing

| Surface / Element | Duration Budget |
| :--- | :--- |
| Button press feedback (`:active`) | `100–160ms` |
| Tooltips, small popovers | `125–200ms` |
| Dropdowns, selects, menus | `150–250ms` |
| Modals, drawers, sheets, toasts *(documented UI exceptions)* | `200–500ms` (toasts ~`400ms`) |
| Landing / marketing GSAP scenes | `500–900ms` (scroll-scrubbed or once-per-visit) |

- **UI rule:** Keep product UI transitions under **`300ms`** outside the modal/drawer/sheet/toast exceptions.
- **Asymmetric enter/exit:** Make **exit faster than enter** (e.g., enter `220ms`, exit `160ms`), and deliberate press-and-hold actions slow while release snaps back fast (`200ms var(--ease-out)`).
- **Interruptibility:** Use CSS transitions (or WAAPI / GSAP `quickTo`) for dynamic UI that users can re-trigger mid-flight; avoid `@keyframes` on rapidly toggled states because keyframes restart from zero.

---

## 4. Physicality & Transform Rules

- **Never animate from `scale(0)`.** Start from `scale(0.9)`–`scale(0.97)` paired with `opacity: 0`.
- **Origin-aware popovers:** Anchor popovers, dropdowns, and tooltips to their trigger (`transform-origin: var(--radix-popover-content-transform-origin)` or explicit edge). **Modals stay centered** (`transform-origin: center`).
- **Prefer percentage translates:** `translateY(100%)` adapts automatically to element height across drawers and toasts.
- **Mask awkward crossfades:** When swapping two distinct states feels jarring, a brief `filter: blur(2px)` (strictly `< 20px`) bridges the swap cleanly.
- **Compositor-only properties:** Animate `transform`, `opacity`, and `clip-path` only. Never animate `top`, `left`, `right`, `bottom`, `width`, `height`, `margin`, or `padding`.
- **Avoid animating parent CSS variables on large subtrees:** Updating a CSS custom property on a container forces style recalc on every child; set `transform` directly on the target element unless the card is small/isolated (like `bento-spotlight`).

---

## 5. Mapping to WebWeaver's 12 GSAP Presets (No Preset Changes Needed)

| Surface | Allowed Motion Engine | Concrete Guidance |
| :--- | :--- | :--- |
| **Landing Hero (Above the Fold)** | `lcpSafe: true` GSAP presets (`parallax-y`, `magnetic`, `bento-spotlight`, `count-up`, `marquee-loop`) + CSS transitions | Never attach `lcpSafe: false` entrance effects to hero LCP text/images. |
| **Landing Below-the-Fold** | Paired GSAP presets (`split-text`, `clip-reveal`, `fade-up`, `scale-reveal`, `stagger-children`, `scroll-scale-scrub`, `pinned-horizontal`) | Tune `ease` (`power3.out`, `power2.out`, `power3.inOut` for clip curtains), `duration`, and `stagger` via `data-gsap-opts`. |
| **Inner / App Pages** | CSS transitions (`var(--ease-out)`, `100–250ms`) | Zero scroll scenes; if any preset is ever used, restrict to `"inner"` surface effects (`magnetic` on primary CTA, `count-up` only on real value changes). |
