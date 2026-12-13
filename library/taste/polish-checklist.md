# UI Polish & Mobile-Native Checklist (WebWeaver Taste Library)

> Distilled from Emil Kowalski's `emil-design-eng`, `ui-cheatsheet.md`, `performance-cheatsheet.md`, and `mobile-native` skills (MIT).

---

## 1. Visual & Typographic Micro-Details

| Detail | Rule | Why |
| :--- | :--- | :--- |
| **Large display headings** | `letter-spacing: -0.02em` (to `-0.03em` on oversized hero display) | Large type looks loose without optical tightening |
| **Body copy measure** | `max-width: 65ch` on paragraphs and long-form prose | Prevents tiring eye-tracking across wide viewports |
| **Changing numbers / metrics** | `font-variant-numeric: tabular-nums` (mandatory on `CountUp`, prices, timers, tables) | Prevents horizontal layout jitter as digits change |
| **Raised surfaces** | Semi-transparent ring/shadow (`0 0 0 1px rgba(..., 0.08), 0 8px 24px -8px rgba(..., 0.16)`) over harsh solid borders where appropriate | Adapts cleanly across light and dark themes |
| **Avatars & icons in flex rows** | `flex-shrink: 0` | Prevents ovals / squished icons when sibling text wraps |
| **Gradient fades** | Use eased multi-stop gradients (3–5 intermediate alpha stops) | Eliminates visible banding / hard cutoff lines |
| **Counts & timestamps** | Use `Intl.PluralRules` (never `"1 members"`) and switch relative dates to absolute dates after 7 days | Removes rough copy tells |

---

## 2. Interaction & CSS Hygiene (Enforced by `verify_phase2.py`)

- **Tactile press state:** Every pressable element (`button`, CTA `a`, interactive card) includes `:active { transform: scale(0.97); }` with `transition: transform 140ms var(--ease-out)`.
- **No `transition: all`:** Always list explicit properties (`transition: transform 160ms var(--ease-out), background-color 160ms ease`).
- **No `ease-in` on UI:** Use `var(--ease-out)` or `ease-out` / `ease` / `ease-in-out`.
- **Capability-gated hover:** Wrap all CSS `:hover` rules in `@media (hover: hover) and (pointer: fine)` (or Tailwind v4 hover-only-when-supported) so touch taps never leave sticky hover states behind.
- **No `will-change` spam:** Apply `will-change: transform` only when a 1px shift or stutter is actually observed, never globally.
- **Never drive frame-by-frame motion via React `useState`:** Mutate refs (`ref.current.style` or GSAP `quickTo`).

---

## 3. Mobile-Native Baseline

| Problem | Fix |
| :--- | :--- |
| Gray/blue tap flash | `html { -webkit-tap-highlight-color: transparent; }` (paired with explicit `:active` feedback) |
| Wrong mobile viewport height | `min-height: 100svh` for heroes (stable, never overflows); `height: 100dvh` for app shells/drawers |
| iOS Safari input auto-zoom | `input, textarea, select { font-size: 16px; }` on coarse pointers — **never** disable zoom with `maximum-scale=1` or `user-scalable=no` |
| 300ms tap delay | `button, a, [role="button"] { touch-action: manipulation; }` |
| Long-press selects button labels | `user-select: none; -webkit-user-select: none;` on controls only (never on `body`) |
| Safe areas / notch | `viewport-fit=cover` + `env(safe-area-inset-top / bottom, 0px)` on fixed bars and bottom sheets |
| Pull-to-refresh in app shells | `overscroll-behavior: contain` on inner scroll containers (drawers, sidebars) |
| Horizontal carousels | `touch-action: pan-y` (or native CSS `scroll-snap-type: x mandatory`) |
| Status bar mismatch | Per-scheme `<meta name="theme-color" media="(prefers-color-scheme: ...)">` matching the header background |
