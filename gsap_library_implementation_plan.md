# WebWeaver Paired GSAP Effects Library — Implementation Plan (v3)

## Goal Description

Build the compounding **Paired GSAP Effects Library** inside [d:\projects\WebWeaver](file:///D:/projects/WebWeaver), and wire it cleanly into `frappe-builder-mcp` and the **[Frappe Builder Studio](customization://frappe-builder)** Antigravity plugin.

Every GSAP effect ships as a **verified 3-file paired unit** pinned to **GSAP `3.15.1`** (100% free, including `ScrollTrigger` and `SplitText`) across both CDN previews and npm:
1. **`schema.json`** — Canonical option names, types, defaults, `surface` tags (`landing` / `inner`), `lcpSafe` flag, `mediaQuery`, and optional `plugins` (`["SplitText"]`).
2. **`preview.js`** — Classic-script vanilla runner declaring `var DEFAULTS = { ... };` and registering `{ mediaQuery, run }` on `window.__FBMCP_GSAP_EFFECTS`, returning a teardown function whenever it mutates DOM or attaches event listeners.
3. **`Effect.tsx`** — Framework-agnostic `"use client"` plain-React component using `@gsap/react` (`useGSAP` with **`revertOnUpdate: true`**) + `gsap.matchMedia()`, zero `next/*` imports, matching `schema.json` option names and defaults 1-for-1.

---

## User Review Required

> [!IMPORTANT]
> **Studio Root Migration (`frappe-builder-mcp` → `WebWeaver`):** Approving this plan will:
> 1. Pin `GSAP_LIBRARY_DIR` explicitly in `frappe-builder-mcp`'s unit/contract tests so they always test against the MCP repo's own 2 seed effects regardless of `.env`.
> 2. Set `GSAP_LIBRARY_DIR=D:\projects\WebWeaver\library\gsap` and pin CDN GSAP `3.15.1` (`gsap`, `ScrollTrigger`, conditional `SplitText`) in `D:\projects\frappe-builder-mcp\.env`.
> 3. Update [SKILL.md](file:///C:/Users/RAJIV%20RANJAN/.gemini/config/plugins/frappe-builder/skills/frontend-studio/SKILL.md) to point at `D:\projects\WebWeaver`, instruct `Coder` to copy `_shared/gsap-runtime.ts` + install pinned `gsap@3.15.1` and `@gsap/react@^2.1.2`, and document the GSAP effect promotion flow.

> [!NOTE]
> **Deferred Scope (`library/components/`):** Reusable UI component promotion (`library/components/` and its contract/validator) is deferred to a later plan once real Phase 2 templates/builds exist. When added, **every component promotion will require explicit user approval**, since automated validators cannot judge whether a component is genuinely reusable or still carries client-specific design and copy.

> [!WARNING]
> **LCP / Entrance Flash Rule (No Entrance Animations on Above-the-Fold Hero LCP):**
> Because `gsap.from()` on SSR or late-loaded scripts can briefly paint, drop to `opacity: 0`, and then animate in, `fade-up`, `scale-reveal`, `clip-reveal`, `stagger-children`, and `split-text` are tagged `"lcpSafe": false` in `schema.json` and `catalog.json`. **Never apply `lcpSafe: false` entrance effects to the hero's primary above-the-fold LCP element** — reserve them for below-the-fold sections (or non-opacity effects like `parallax-y`, `magnetic`, `bento-spotlight` on the hero).

---

## Architecture & Safeguards

```mermaid
flowchart LR
    Schema["library/gsap/<id>/schema.json (source of truth: defaults + mediaQuery + plugins)"] --> Parity["validate_gsap_library.mjs (3-way option/default parity + AST tween-vars scan + vm.Script + Python jsmin + tsc)"]
    Preview["library/gsap/<id>/preview.js (DEFAULTS + {mediaQuery, run -> cleanup})"] --> Parity
    ReactFx["library/gsap/<id>/Effect.tsx ('use client' + revertOnUpdate: true)"] --> Parity
    Parity -->|"generates"| Catalog["library/gsap/catalog.json (effects + runtime sharedFiles + npmDependencies + cdn)"]
    Preview -->|"Playwright harness"| PW["test_gsap_runtime.mjs (Desktop 1440px, Reduced Motion, Mobile 390px, Revert/Teardown)"]
    Schema --> MCP["frappe-builder-mcp (sync_gsap loads SplitText CDN only when needed)"]
    Preview --> MCP
    ReactFx --> Coder["Phase 2 Coder copies _shared/ + used Effect.tsx"]
```

### Summary of Technical Fixes Baked Into v2
1. **`revertOnUpdate: true` on Every `useGSAP`:** Prevents stacked `matchMedia` instances and orphaned `ScrollTrigger`s whenever React props update.
2. **Per-Effect `mediaQuery` + Cleanup Teardowns in `GSAP_RUNTIME_JS`:**
   - Registry entries declare `{ mediaQuery?: string, run: (el, opts, gsap) => void | (() => void) }` (still backward-compatible with plain function entries).
   - `GSAP_RUNTIME_JS` groups page nodes by `mediaQuery` (default `"(prefers-reduced-motion: no-preference)"`) and calls a single `mm.add(query, ...)` per distinct query — **zero nested `matchMedia` calls** — collecting and executing every returned teardown callback on revert.
   - `split-text` teardown calls `split.revert()` and removes the visually-hidden SR sibling to restore original DOM cleanly.
   - `marquee-loop` teardown removes cloned track DOM nodes and hover listeners.
   - `magnetic` and `bento-spotlight` teardowns remove pointer listeners and clear inline CSS vars.
3. **Official Free GSAP `3.15.1` `SplitText` + Accessible SR-Only Sibling:**
   - Uses official `SplitText` (`gsap/SplitText` in npm, conditional `SplitText.min.js` on CDN only when a page actually uses an effect declaring `"plugins": ["SplitText"]`).
   - Renders a visually-hidden `.sr-only` copy (with inline visually-hidden CSS so it works in Frappe Builder without Tailwind) alongside an `aria-hidden="true"` visual wrapper split by `SplitText` (`mask: mode`), avoiding unreliable `aria-label` on `p`/`div`/`span`.
4. **Classic-Script Parsing (`vm.Script`) & Real Python `jsmin` Check:**
   - Parses `preview.js` with `new vm.Script(source, { filename })` (not `node --check`, which treats `.js` as ESM under `"type": "module"`).
   - Verifies Frappe minifier safety using real Python `jsmin` (via `uv run --with jsmin python ...`) followed by `new vm.Script(minified)`. If Python `jsmin` is unavailable, reports an explicit `SKIPPED` warning (or fails when `--strict-jsmin` is passed) — never fakes it with a JS minifier.
5. **TypeScript AST Tween-Vars Layout Scan (Zero False Positives):**
   - Uses `typescript`'s AST (`ts.createSourceFile`) to inspect **only the tween vars object literal** passed to `gsap.to`/`from`/`fromTo`/`set`/`quickTo` (and timeline `.to`/`.from`/`.fromTo`), skipping nested `scrollTrigger: { start: "top 85%" }` and non-tween code like `rect.width` or `direction: "left"`.
6. **Strict 3-Way Option & Default Parity Check (`schema.json` ≡ `preview.js` ≡ `Effect.tsx`):**
   - Extracts `properties` + `default` from `schema.json`, `var DEFAULTS = { ... }` from `preview.js` (via TS AST), and component prop defaults from `Effect.tsx` (via TS AST), failing immediately if any option key or default value drifts across the three files.
7. **`clip-reveal` Clears `clipPath`:** Sets `clearProps: "clipPath"` on completion so focus rings, dropdowns, and tooltips are never clipped after reveal.

---

## Proposed Changes

### Component 1: WebWeaver Workspace, Tooling & Catalog Structure (`D:\projects\WebWeaver`)

#### [NEW] [package.json](file:///D:/projects/WebWeaver/package.json)
```json
{
  "name": "webweaver-studio",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "validate:gsap": "node scripts/validate_gsap_library.mjs",
    "validate:gsap:strict": "node scripts/validate_gsap_library.mjs --strict-jsmin",
    "typecheck:gsap": "tsc -p tsconfig.gsap.json --noEmit",
    "test:gsap": "node scripts/test_gsap_runtime.mjs"
  },
  "devDependencies": {
    "@gsap/react": "2.1.2",
    "@types/react": "^19.0.0",
    "gsap": "3.15.1",
    "playwright": "^1.51.0",
    "react": "^19.0.0",
    "typescript": "^5.7.0"
  }
}
```

#### [NEW] [tsconfig.gsap.json](file:///D:/projects/WebWeaver/tsconfig.gsap.json)
Strict TS config (`strict: true`, `jsx: "react-jsx"`, `moduleResolution: "bundler"`, `noUnusedLocals: true`) covering `library/gsap/**/*.ts` and `library/gsap/**/*.tsx`.

#### [NEW] [.gitignore](file:///D:/projects/WebWeaver/.gitignore)
Ignores `node_modules/`, `.DS_Store`, `*.tsbuildinfo`, `test-results/`.

---

### Component 2: Shared React GSAP Runtime Helper (`library/gsap/_shared/`)

#### [NEW] [gsap-runtime.ts](file:///D:/projects/WebWeaver/library/gsap/_shared/gsap-runtime.ts)
Registers `ScrollTrigger`, `SplitText`, and `useGSAP` once on the client, and exports shared media-query constants and visually-hidden SR-only styles:
```tsx
"use client";

import type React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

let registered = false;

export function ensureGsapPlugins(): typeof gsap {
  if (typeof window !== "undefined" && !registered) {
    gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);
    registered = true;
  }
  return gsap;
}

export const MOTION_OK_QUERY = "(prefers-reduced-motion: no-preference)";
export const DESKTOP_MOTION_OK_QUERY =
  "(min-width: 768px) and (prefers-reduced-motion: no-preference)";
export const HOVER_MOTION_OK_QUERY =
  "(hover: hover) and (prefers-reduced-motion: no-preference)";

export const SR_ONLY_STYLE: React.CSSProperties = {
  position: "absolute",
  width: "1px",
  height: "1px",
  padding: 0,
  margin: "-1px",
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
};

export { gsap, ScrollTrigger, SplitText, useGSAP };
```

---

### Component 3: The 12 Core Paired GSAP Presets (`library/gsap/<effect-id>/`)

Each folder contains `schema.json` + `preview.js` + `Effect.tsx`:

| Folder (`[NEW]`) | React Export | `lcpSafe` | `mediaQuery` | `plugins` | Options & Teardown Notes |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `fade-up/` | `FadeUp` | `false` | `MOTION_OK` | `[]` | `y` (`32`), `duration` (`0.75`), `delay` (`0`), `stagger` (`0`), `ease` (`"power3.out"`), `start` (`"top 85%"`) |
| `scale-reveal/` | `ScaleReveal` | `false` | `MOTION_OK` | `[]` | `scale` (`0.94`), `y` (`24`), `duration` (`0.8`), `delay` (`0`), `ease` (`"power2.out"`), `start` (`"top 85%"`) |
| `clip-reveal/` | `ClipReveal` | `false` | `MOTION_OK` | `[]` | `direction` (`"up"`\|`"down"`\|`"left"`\|`"right"`), `duration` (`0.9`), `delay` (`0`), `ease` (`"power3.inOut"`), `start` (`"top 85%"`) — **`clearProps: "clipPath"`** |
| `stagger-children/` | `StaggerChildren` | `false` | `MOTION_OK` | `[]` | `y` (`28`), `x` (`0`), `scale` (`1`), `stagger` (`0.08`), `duration` (`0.65`), `ease` (`"power3.out"`), `start` (`"top 85%"`), `selector` (`":scope > *"`) |
| `split-text/` | `SplitTextReveal` | `false` | `MOTION_OK` | `["SplitText"]` | `mode` (`"words"`\|`"chars"`\|`"lines"`), `yPercent` (`110`), `stagger` (`0.035`), `duration` (`0.7`), `delay` (`0`), `ease` (`"power3.out"`), `start` (`"top 88%"`) — official GSAP 3.15 `SplitText` (`mask: mode`), visually-hidden SR copy + `aria-hidden="true"` visual wrapper, **full DOM teardown on revert** |
| `parallax-y/` | `ParallaxY` | `true` | `MOTION_OK` | `[]` | `speed` (`-60`), `scrub` (`0.6`), `start` (`"top bottom"`), `end` (`"bottom top"`) |
| `scroll-scale-scrub/` | `ScrollScaleScrub` | `true` | `MOTION_OK` | `[]` | `fromScale` (`0.88`), `toScale` (`1`), `fromRotateX` (`8`), `scrub` (`0.75`), `start` (`"top 90%"`), `end` (`"top 30%"`) |
| `pinned-horizontal/` | `PinnedHorizontal` | `true` | `DESKTOP_MOTION_OK` | `[]` | `scrub` (`1`), `endMultiplier` (`1`), `trackSelector` (`"[data-gsap-track]"`) — desktop-only pin (`min-width: 768px`) using `x` transform |
| `marquee-loop/` | `MarqueeLoop` | `true` | `MOTION_OK` | `[]` | `duration` (`24`), `direction` (`"left"`\|`"right"`), `pauseOnHover` (`true`) — seamless GPU `xPercent` loop, **removes cloned track + listeners on teardown** |
| `count-up/` | `CountUp` | `true` | `MOTION_OK` | `[]` | `target` (`0`, uses parsed element text when `0`), `duration` (`1.6`), `decimals` (`0`), `prefix` (`""`), `suffix` (`""`), `separator` (`","`), `start` (`"top 88%"`) — restores final formatted text on teardown |
| `magnetic/` | `Magnetic` | `true` | `HOVER_MOTION_OK` | `[]` | `strength` (`0.35`), `ease` (`"power3.out"`), `duration` (`0.45`) — `gsap.quickTo`, **removes pointer listeners on teardown** |
| `bento-spotlight/` | `BentoSpotlight` | `true` | `HOVER_MOTION_OK` | `[]` | `radius` (`320`), `color` (`"rgba(255,255,255,0.10)"`) — `gsap.quickTo` updating `--spot-x`/`--spot-y`/`--spot-opacity`, **removes listeners & clears CSS vars on teardown** |

#### Representative Paired Pattern (`fade-up/Effect.tsx` & `fade-up/preview.js`)
```tsx
// library/gsap/fade-up/Effect.tsx
"use client";

import React, { useRef } from "react";
import {
  MOTION_OK_QUERY,
  ensureGsapPlugins,
  gsap,
  useGSAP,
} from "../_shared/gsap-runtime";

export interface FadeUpProps {
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  y?: number;
  duration?: number;
  delay?: number;
  stagger?: number;
  ease?: string;
  start?: string;
}

export function FadeUp({
  as: Tag = "div",
  className,
  style,
  children,
  y = 32,
  duration = 0.75,
  delay = 0,
  stagger = 0,
  ease = "power3.out",
  start = "top 85%",
}: FadeUpProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      ensureGsapPlugins();
      const el = containerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK_QUERY, () => {
        const targets = stagger > 0 && el.children.length > 0 ? el.children : el;
        gsap.from(targets, {
          y,
          opacity: 0,
          duration,
          delay,
          stagger: stagger > 0 ? stagger : undefined,
          ease,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: el,
            start,
            once: true,
          },
        });
      });

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [y, duration, delay, stagger, ease, start],
      revertOnUpdate: true,
    },
  );

  return (
    <Tag ref={containerRef} className={className} style={style}>
      {children}
    </Tag>
  );
}
```

```js
// library/gsap/fade-up/preview.js
(function (registry) {
  var DEFAULTS = {
    y: 32,
    duration: 0.75,
    delay: 0,
    stagger: 0,
    ease: "power3.out",
    start: "top 85%",
  };

  registry["fade-up"] = {
    mediaQuery: "(prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var y = typeof opts.y === "number" ? opts.y : DEFAULTS.y;
      var duration = typeof opts.duration === "number" ? opts.duration : DEFAULTS.duration;
      var delay = typeof opts.delay === "number" ? opts.delay : DEFAULTS.delay;
      var stagger = typeof opts.stagger === "number" ? opts.stagger : DEFAULTS.stagger;
      var ease = typeof opts.ease === "string" ? opts.ease : DEFAULTS.ease;
      var start = typeof opts.start === "string" ? opts.start : DEFAULTS.start;

      var targets = stagger > 0 && el.children.length > 0 ? el.children : el;
      gsap.from(targets, {
        y: y,
        opacity: 0,
        duration: duration,
        delay: delay,
        stagger: stagger > 0 ? stagger : undefined,
        ease: ease,
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: el,
          start: start,
          once: true,
        },
      });
    },
  };
})(window.__FBMCP_GSAP_EFFECTS = window.__FBMCP_GSAP_EFFECTS || {});
```

#### [NEW] [index.ts](file:///D:/projects/WebWeaver/library/gsap/index.ts) & [README.md](file:///D:/projects/WebWeaver/library/gsap/README.md)
Barrel exports + authoring & promotion guide (explicitly documenting the LCP rule, `revertOnUpdate: true`, `DEFAULTS` parity, and teardown contract).

---

### Component 4: 0-Token GSAP Validator & Playwright Runtime Test Harness (`D:\projects\WebWeaver\scripts\`)

#### [NEW] [scripts/validate_gsap_library.mjs](file:///D:/projects/WebWeaver/scripts/validate_gsap_library.mjs)
Deterministic verifier covering all checks:
1. **3-file completeness:** Every non-underscore folder has `schema.json`, `preview.js`, and `Effect.tsx`.
2. **Classic-script parse:** `new vm.Script(previewSource, { filename })` catches any stray `import`/`export` or syntax errors.
3. **Real Python `jsmin` check:** Runs `uv run --with jsmin python -c ...` on every `preview.js`, then parses the minified output with `new vm.Script(...)`. If Python `jsmin` is unavailable, logs `SKIPPED` clearly (or exits non-zero with `--strict-jsmin`).
4. **TypeScript AST tween-vars layout scan:** Parses `preview.js` and `Effect.tsx` via `ts.createSourceFile`, locates `gsap.to`/`from`/`fromTo`/`set`/`quickTo` (and timeline equivalents), inspects **only the animated vars object literal** (ignoring `scrollTrigger` sub-objects), and rejects `top`, `left`, `right`, `bottom`, `width`, `height`, `margin`, `padding`.
5. **Exact 3-way option/default parity:** Compares `schema.json` `properties` (keys + `default` values) against `preview.js` `DEFAULTS` object AND `Effect.tsx` destructured prop defaults; fails on any mismatch.
6. **React contract checks:** `"use client";` directive on line 1, zero `next/*` / `framer-motion` imports, `revertOnUpdate: true` present in every `useGSAP` call, `gsap.matchMedia` present, and `npx tsc -p tsconfig.gsap.json --noEmit` clean.
7. **Catalog generation:** Writes `library/gsap/catalog.json` including `runtime.sharedFiles`, `runtime.npmDependencies`, `runtime.cdn`, and every effect's metadata (`id`, `reactComponent`, `importPath`, `surface`, `lcpSafe`, `mediaQuery`, `plugins`, `properties`).

#### [NEW] [scripts/test_gsap_runtime.mjs](file:///D:/projects/WebWeaver/scripts/test_gsap_runtime.mjs)
Automated Playwright test harness serving local GSAP `3.15.1` files directly from `node_modules/gsap/dist/` + all 12 `preview.js` bundles + `GSAP_RUNTIME_JS`:
1. **Desktop (`1440x900`, standard motion):** Scrolls top-to-bottom through all 12 demo sections; asserts zero console errors/pageerrors, all revealed elements reach `opacity: 1`, `clip-reveal` clears `clipPath`, `count-up` reaches target value, `split-text` creates SR-only text + `aria-hidden` split copy, `magnetic` and `bento-spotlight` respond to pointer moves.
2. **Reduced Motion (`prefers-reduced-motion: reduce`):** Asserts zero errors, all elements immediately visible (`opacity: 1`), `split-text` untouched, `marquee-loop` uncloned, `pinned-horizontal` unpinned.
3. **Mobile (`390x844`):** Asserts `pinned-horizontal` does not create a pin spacer and causes zero horizontal overflow.
4. **Teardown / Revert check:** Calls `window.__FBMCP_GSAP_MM.revert()` and verifies `split-text` restores clean original text and `marquee-loop` removes cloned DOM nodes.

---

### Component 5: `frappe-builder-mcp` Runtime Upgrade, Test Isolation & Plugin Wiring

#### [MODIFY] [config.py](file:///D:/projects/frappe-builder-mcp/src/frappe_builder_mcp/config.py) & [.env.example](file:///D:/projects/frappe-builder-mcp/.env.example)
- Pin default CDN version to **`3.15.1`** (`gsap.min.js`, `ScrollTrigger.min.js`) and add `GSAP_SPLITTEXT_SRC=https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/SplitText.min.js`.

#### [MODIFY] [gsap.py](file:///D:/projects/frappe-builder-mcp/src/frappe_builder_mcp/gsap.py) & [service.py](file:///D:/projects/frappe-builder-mcp/src/frappe_builder_mcp/service.py)
- Support optional `"plugins": ["SplitText"]` and `"lcpSafe"` / `"mediaQuery"` metadata on `GsapEffectSpec`.
- Inject `SplitText.min.js` into `head_html` **only when** the page uses an effect declaring `"SplitText"` in `plugins`.
- Upgrade `GSAP_RUNTIME_JS` to register `window.SplitText` when present, group nodes by each effect's declared `mediaQuery` (default `"(prefers-reduced-motion: no-preference)"`), run one `mm.add(query, ...)` per distinct query, and collect/invoke returned `cleanup()` teardowns on revert (remaining backward-compatible with plain function registry entries).

#### [MODIFY] [test_gsap_and_tokens.py](file:///D:/projects/frappe-builder-mcp/tests/unit/test_gsap_and_tokens.py), [test_mcp_flows.py](file:///D:/projects/frappe-builder-mcp/tests/contract/test_mcp_flows.py), [test_server_mcp.py](file:///D:/projects/frappe-builder-mcp/tests/contract/test_server_mcp.py), [test_live_frappe.py](file:///D:/projects/frappe-builder-mcp/tests/integration/test_live_frappe.py)
- Explicitly pass `GSAP_LIBRARY_DIR=SEED_LIBRARY_DIR` (or explicit `Settings`) in tests that assert the 2 local seed effects so pointing `D:\projects\frappe-builder-mcp\.env` at `D:\projects\WebWeaver\library\gsap` never breaks MCP unit/contract tests. Add a unit test verifying per-effect `mediaQuery` grouping, teardown collection, and conditional `SplitText.min.js` injection.

#### [MODIFY] `D:\projects\frappe-builder-mcp\.env`
Set `GSAP_LIBRARY_DIR=D:\projects\WebWeaver\library\gsap` and GSAP `3.15.1` CDN URLs.

#### [MODIFY] [SKILL.md](file:///C:/Users/RAJIV%20RANJAN/.gemini/config/plugins/frappe-builder/skills/frontend-studio/SKILL.md)
Update Studio root to `D:\projects\WebWeaver`, explicitly require copying `library/gsap/_shared/gsap-runtime.ts` + installing `gsap@3.15.1` & `@gsap/react@^2.1.2` in Phase 2, enforce the LCP hero entrance rule (`lcpSafe: false`), and document the GSAP effect promotion workflow (requiring `npm run validate:gsap:strict` + `npm run test:gsap` + user approval before adding a new effect to `library/gsap/`).

---

## Verification Plan

### Automated Tests
1. **Install dependencies & run 0-token GSAP validator (`D:\projects\WebWeaver`):**
   ```powershell
   Set-Location 'd:\projects\WebWeaver'
   npm install
   npm run validate:gsap:strict
   ```
   Verifies all 12 effects pass: 3-file completeness, `vm.Script` classic-script parsing, real Python `jsmin` minification + post-minify `vm.Script`, TypeScript AST tween-vars layout scan, 3-way option/default parity (`schema.json` ≡ `preview.js` ≡ `Effect.tsx`), `revertOnUpdate: true`, strict `tsc --noEmit`, and `catalog.json` generation.

2. **Playwright Runtime Verification (`D:\projects\WebWeaver`):**
   ```powershell
   Set-Location 'd:\projects\WebWeaver'
   npm run test:gsap
   ```
   Exercises all 12 `preview.js` effects + `GSAP_RUNTIME_JS` against real GSAP `3.15.1` in headless Chromium across Desktop (`1440px`), Reduced Motion (`prefers-reduced-motion: reduce`), Mobile (`390px`), and `mm.revert()` DOM teardown assertions.

3. **MCP Regression & Live Frappe Integration Tests (`D:\projects\frappe-builder-mcp`):**
   ```powershell
   Set-Location 'd:\projects\frappe-builder-mcp'
   uv run ruff check src tests scripts
   $env:FBMCP_LIVE = '1'
   uv run pytest -v
   ```
   Confirms all MCP unit, contract, and live Frappe tests pass with `.env` pointing to `D:\projects\WebWeaver\library\gsap`, plus a live 12-effect `sync_gsap` + `get_page_preview_html` check verifying `SplitText.min.js` conditional loading and compiled `page_scripts/*.js` validity on `http://localhost:8000`.

### Manual Verification
- Optional: Load the generated Playwright demo page (or a live Frappe Builder draft page with `split-text`, `parallax-y`, `magnetic`, `bento-spotlight`, and `pinned-horizontal`) in your browser to inspect motion feel and toggle OS Reduced Motion / mobile DevTools widths.
