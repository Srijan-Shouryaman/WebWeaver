# WebWeaver Paired GSAP Effects Library

A compounding, 100% free **GSAP `3.15.1`** (`gsap`, `ScrollTrigger`, `SplitText`) effect library shared by:
- **Phase 1 (Frappe Builder live previews)** via `frappe-builder-mcp` (`list_gsap_effects` + `sync_gsap`), and
- **Phase 2 (Production React / Next.js codegen)** via copied plain-React `"use client"` wrappers and `_shared/gsap-runtime.ts`.

---

## Effect Contract (3-File Paired Unit)

Every effect directory under `library/gsap/<effect-id>/` MUST ship three files in strict parity:

1. **`schema.json`** — Source of truth for:
   - `id`, `name`, `description`, `reactComponent`
   - `surface`: `["landing"]` or `["landing", "inner"]`
   - `lcpSafe`: boolean (see LCP rule below)
   - `mediaQuery`: CSS media query string passed to `gsap.matchMedia()`
   - `plugins`: optional array of extra GSAP plugins (e.g., `["SplitText"]`) so `sync_gsap` injects CDN scripts conditionally
   - `properties`: typed option map with explicit `default` values
2. **`preview.js`** — Classic-script vanilla IIFE (zero ESM `import`/`export`) declaring `var DEFAULTS = { ... };` and registering `{ mediaQuery, run }` on `window.__FBMCP_GSAP_EFFECTS["<effect-id>"]`.
   - Any effect that mutates DOM nodes, sets inline styles/CSS vars, or attaches event listeners **MUST return a teardown function** `function () { ... }` that restores original DOM/styles and removes listeners cleanly on `mm.revert()`.
3. **`Effect.tsx`** — Framework-agnostic `"use client"` plain-React wrapper:
   - Imports shared helpers from `../_shared/gsap-runtime` (zero `next/*` or `framer-motion` imports).
   - Uses `useGSAP(..., { scope, dependencies, revertOnUpdate: true })` + `gsap.matchMedia()`.
   - Destructured prop defaults MUST match `schema.json` `properties.*.default` and `preview.js` `DEFAULTS` 1-for-1.
   - Animates GPU-compositor properties only (`transform`, `opacity`, `clipPath`, or plain-JS state proxies driving CSS custom properties). Never animate `top`, `left`, `right`, `bottom`, `width`, `height`, `margin`, or `padding`.

---

## LCP / Above-the-Fold Hero Rule

Effects tagged `"lcpSafe": false` (`fade-up`, `scale-reveal`, `clip-reveal`, `stagger-children`, `split-text`) use initial hidden entrance states (`gsap.from` / `clipPath`). On SSR or deferred preview scripts, applying them to the hero's primary above-the-fold Largest Contentful Paint (LCP) element causes a visible flash or delayed LCP paint.

- **NEVER apply `lcpSafe: false` entrance effects to the hero's primary LCP headline or hero image.**
- Reserve `lcpSafe: false` effects for below-the-fold sections.
- On hero elements, stick to `lcpSafe: true` effects (`parallax-y`, `magnetic`, `bento-spotlight`, `count-up`, `marquee-loop`).

---

## Authoring & Promoting a New Custom Effect

Default to the 12 core effects listed in `catalog.json`. Author a new effect only when existing presets genuinely cannot express a design need:

1. Create `library/gsap/<new-effect-id>/{schema.json,preview.js,Effect.tsx}` following all rules above.
2. Export the new component in `library/gsap/index.ts`.
3. Add a demo section + assertions for the effect in `scripts/test_gsap_runtime.mjs`.
4. Run both automated gates before asking the user to approve promotion:
   ```powershell
   npm run validate:gsap:strict
   npm run test:gsap
   ```
5. Get explicit user approval before committing the promoted effect into `library/gsap/`.
