# Project Design & Taste Ledger (`DESIGN.md`)

> Per-project taste ledger adapted from Emil Kowalski's `learn-taste` skill (MIT).
> **Before building or modifying any section or component in this project, read this file.**

## How Rules Enter This File

1. **Only user-expressed taste:** Every rule traces back to an explicit user correction, a manual Frappe Builder UI edit surfaced by `pull_and_diff`, a Phase 0 catalog pick/anti-pick, or a confirmed rejection. Never invent rules on the user's behalf.
2. **Propose before writing:** Collect corrections after review rounds, generalize to the component class level (not a single card, not overly universal), mark any inferred *Why* explicitly, and write only approved entries.
3. **Prefer deterministic checks:** When a rule can be verified mechanically (e.g., forbidden CSS property, raw hex instead of token), add a check in `scripts/verify_phase2.py` alongside a one-line summary here.
4. **Cross-project promotion:** Rules that recur across 2+ projects may be proposed for promotion into `library/taste/`, **strictly with explicit user approval**.

---

## Direction Summary (from `direction.json`, if Phase 0 ran)
- **Selected clusters / picks:** *(none yet)*
- **Anti-picks:** *(none yet)*
- **Imagery direction:** *(none yet)*

---

## Surfaces
<!-- Example:
- **Raised cards and popovers use `shadow-raised`, never a solid 1px border.**
  Why: Solid borders read heavy on dark surfaces; semi-transparent shadows adapt across themes.
  2026-12-13: "no, semi-transparent shadow, not a border"
-->

## Color

## Typography

## Spacing & Layout

## Motion

## Interaction

## Copy
