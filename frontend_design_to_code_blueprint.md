# Multi-Agent Frontend Design-to-Code Workflow Blueprint (v3 — Antigravity-Native)

> [!IMPORTANT]
> **Core Principle — High Taste, Low Token Burn:** Orchestration runs **natively inside Antigravity** (via the `frappe-builder` plugin and subagents that inherit your active UI model, with no separate `GEMINI_API_KEY` or CLI wrapper). About 95% of the assets (MCP server, GSAP/inspiration/taste libraries, React/Next.js templates) stay as plain, portable files across two clean repositories.

> [!NOTE]
> **What changed in v3:**
> 1. New optional **Phase 0: Catalog Gate**. Agents scrape reference sites, take screenshots, and build a browsable website catalog so you can pick a direction before Phase 1 starts.
> 2. New **Taste Library** (`library/taste/`), distilled from Emil Kowalski's MIT-licensed design-engineering skills, for the Designer and Reviewer agents.
> 3. New **Landing-only Art Direction step** using Nano Banana image generation through Antigravity's `image-generator` subagent.
> 4. GSAP library: **already built and verified, no changes** (see [gsap_library_implementation_plan.md](gsap_library_implementation_plan.md)).

---

## 1. Repository Split & System Topology

| Component | Location | Status | Responsibility |
| :--- | :--- | :--- | :--- |
| **1. MCP Server Repo** | `D:\projects\frappe-builder-mcp` | **Done & Live-Verified** | Standalone Python MCP stdio server (25 section-scoped tools, conflict detection, snapshots, token & GSAP sync, Design IR export) |
| **2. Antigravity Plugin** | `~/.gemini/config/plugins/frappe-builder` | **Done & Installed** | Thin harness bridge: launches `frappe-builder-mcp`, loads the `frontend-studio` skill, the Frappe canvas quirks reference, and `rules/AGENTS.md` |
| **3. Studio Repo** | `D:\projects\WebWeaver` | **GSAP library done; rest next** | `library/gsap/` (**done**), `library/inspirations/` + catalog tooling (**Phase 0, next**), `library/taste/` (**next**), `library/shadcn/allowlist.json`, `templates/`, 0-token gate scripts |

```mermaid
flowchart TD
    User["User in Antigravity"] --> Coord["Coordinator + frontend-studio Skill"]
    Coord --> Gate0{"Run Phase 0 Catalog Gate?"}
    Gate0 -->|"Yes"| Scout["0. Scout Subagent: discover + screenshot + extract tokens"]
    Scout --> Catalog["Local Website Catalog (screenshots, swatches, type, motion notes)"]
    Catalog --> Pick["Human Checkpoint: pick sites / facets / anti-picks"]
    Pick --> Direction["direction.json + cached Style Clusters"]
    Gate0 -->|"Skip"| Cached["Brief + cached Style Clusters only"]
    Direction --> Planner["1. Planner: sitemap, copy, SEO, set_theme_tokens"]
    Cached --> Planner
    Planner --> Hero["2. Designer: 3 lenses, hero + outline only (taste library loaded)"]
    Hero --> Art["Art Direction (landing only): Nano Banana hero plates via image-generator"]
    Art --> UserPick["Human Checkpoint: pick winning direction"]
    UserPick --> FullLanding["Designer: full landing page, section by section + sync_gsap"]
    FullLanding --> Review1["3. Reviewer: desktop/mobile/reduced motion + Before/After/Why table (1-2 rounds)"]
    Review1 --> BackForth["Two-way sync loop (manual Frappe edits + pull_and_diff + undo)"]
    BackForth --> Taste["Taste ledger: corrections become DESIGN.md rules"]
    Taste --> InnerPages["Designer: clean inner pages (locked theme, official shadcn tags)"]
    InnerPages --> SignOff["Final human sign-off"]
    SignOff --> Coder["4. Coder: export_page IR to shared plain-React sections"]
    Coder --> Gates["0-token build/bundle/AST gates, then 1-2 round localhost review"]
```

---

## 2. Dual-Surface Design Architecture

Both surfaces use the **same `shadcn/ui` CSS theme variables** (`--background`, `--foreground`, `--card`, `--primary`, `--secondary`, `--muted`, `--accent`, `--border`, `--radius`, `--font-sans`, `--font-display`), plus two shared motion tokens from the Taste Library (`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`):

| Dimension | Surface A: Flashy Marketing / Landing Pages | Surface B: Clean Inner / App Pages |
| :--- | :--- | :--- |
| **Visual Density & Layout** | Asymmetric grids, Bento showcases, dramatic whitespace, oversized display type | High clarity, consistent spacing, scannable hierarchy, functional density |
| **UI Components** | Official `shadcn/ui` + pre-vetted allowlisted landing blocks (`library/shadcn/allowlist.json`) | Strict official `shadcn/ui` primitives (`Table`, `Tabs`, `Card`, `Dialog`, `Sidebar`, `Form`) |
| **Motion & Effects** | GSAP preset wrappers (parallax, pinned scrub, split-text, stagger reveals), choreographed with Lead/Support/Decoration roles | CSS transitions only: 100–250ms, `ease-out`, `:active` press scale, no scroll scenes, no animation on keyboard actions |
| **Imagery** | Nano Banana hero/parallax plates (≤3 final assets per landing page) + code-native graphics | Code-native only (SVG, Lucide, coded mockups). No generated imagery |
| **Bundle Isolation** | Loads free GSAP + `ScrollTrigger` + landing effect wrappers | Code-split route chunks. Heavy GSAP landing effects are excluded |

---

## 3. Phase 0 (Optional): Catalog Gate — Pick a Direction Before Phase 1

> [!TIP]
> Phase 0 is **opt-in**. The coordinator asks once: *"Run the Catalog Gate, or go straight to Phase 1?"* Skip it when you already have a clear brief, a brand system, or a cached cluster you like.

### 3.1 Inputs
- **Seed URLs** you provide (best), and/or
- **A short brief** (industry, audience, 3–5 mood words). The `Scout` uses `search_web` to find 8–16 candidate live sites from public galleries and well-known brands in that space.
- **Optional cluster reuse:** existing `library/inspirations/<cluster>/` entries are shown first at zero scrape cost.

### 3.2 Scout Pipeline (per site, capped at 16 sites per run)
1. **Capture** with `scripts/extract_inspiration.py` (Playwright). Fall back to the `browser` subagent only for JS-heavy or interactive pages:
   - `hero-desktop.webp` (1440×900, above the fold), `full-desktop.webp` (full page, capped height), `hero-mobile.webp` (390×844).
   - Optional `scroll-frames/` (5–8 frames sampled during a scripted scroll) to capture motion cues without video.
2. **Extract** computed styles: palette (top background/foreground/accent colors), font families + type scale, radius, spacing rhythm, grid columns, and visible motion patterns (sticky/pinned sections, parallax, marquee, split text).
3. **Write** the cache to `library/inspirations/<style-cluster>/<site-slug>/`: screenshots, `tokens.json`, `layout-grammar.md`, `motion-notes.md`, `meta.json` (URL, capture date, viewport, cluster tags).
4. **Cluster:** the `Scout` labels each site with one primary style cluster (for example `dark-technical`, `editorial-serif`, `swiss-grid`, `atmospheric-gradient`, `playful-3d`) by reading only the small hero thumbnails, not full pages, to keep token cost low.

> [!WARNING]
> **Scraping guardrails:** Respect robots.txt and site terms. Never solve or bypass CAPTCHAs, bot checks, logins, or paywalls; skip and report those sites. Screenshots are **internal reference only**: never reuse their images, logos, illustrations, or copy in generated pages. Keep `library/inspirations/` out of any public deployment.

### 3.3 The Website Catalog (Human Checkpoint)
- `scripts/build_catalog.mjs` generates a static `projects/<slug>/catalog/index.html` from the cache: one card per site, grouped by cluster, showing the hero screenshot (click for full page + mobile), palette swatches, a type specimen, layout tags, and motion notes.
- `scripts/serve_catalog.mjs` serves it on `localhost` and writes your selections back to disk. The coordinator opens it via the `browser` subagent, or you open it directly.
- **Per card you can pick:**
  - **Whole site** ("go in this direction"), or **facets**: palette, typography, layout, motion, imagery style.
  - **Anti-pick** ("not like this"), which is just as useful as a pick.
  - A free-text note.
- **Fallback:** if you don't want the HTML catalog, the coordinator shows a carousel artifact of hero screenshots per cluster and asks you to choose with `ask_question`.

### 3.4 Output: `projects/<slug>/direction.json`
```json
{
  "mode": "facets",
  "picks": [
    { "site": "example-a", "cluster": "dark-technical", "facets": ["palette", "motion"] },
    { "site": "example-b", "cluster": "editorial-serif", "facets": ["typography", "layout"] }
  ],
  "anti_picks": [{ "site": "example-c", "reason": "too playful, rounded" }],
  "notes": "Keep it calm; one bold accent color.",
  "imagery": "abstract-3d-glass"
}
```
- **Planner** reads `direction.json` + the picked sites' `tokens.json` (not screenshots) to propose theme tokens and copy tone.
- **Designer** lenses are re-seeded from the picks: if you picked one coherent direction, the 3 lenses become 3 variations of it instead of 3 unrelated styles.

---

## 4. Compounding Libraries (Stored in Studio Repo)

### 4.1 Inspiration Library (`library/inspirations/<style-cluster>/<site-slug>/`)
Filled by Phase 0 (and reusable across projects). Later runs read cached `tokens.json`, `layout-grammar.md`, and `motion-notes.md` with `read_file` at near-zero token cost, and only re-scrape when a capture is older than 90 days or you ask.

### 4.2 Paired GSAP Preset Library (`library/gsap/<effect-id>/`) — **Done, no changes**
12 verified effects, each a `schema.json` + `preview.js` + `Effect.tsx` unit pinned to GSAP `3.15.1`, with a strict validator, Playwright preview harness, and React (Normal + StrictMode) lifecycle harness. See [gsap_library_implementation_plan.md](gsap_library_implementation_plan.md) and [library/gsap/README.md](library/gsap/README.md).

### 4.3 Taste Library (`library/taste/`) — distilled from Emil Kowalski's skills
Source: [emilkowalski/skills](https://github.com/emilkowalski/skills) (MIT). We **distill** instead of installing wholesale, because several rules assume `motion`/`framer-motion` (banned here), and the React Native/Swift skills are out of scope. Each file keeps an attribution + MIT notice.

| File | Distilled from | Used by | Key rules |
| :--- | :--- | :--- | :--- |
| `motion-rules.md` | `emil-design-eng`, `review-animations/STANDARDS.md` | Designer, Reviewer, Coder | **Animation decision framework:** should it animate at all (frequency), what's the purpose, easing, duration. **Easing:** `ease-out` for enter/exit, `ease-in-out` for on-screen movement, `linear` for marquees, **never `ease-in`** for UI. **Durations:** press 100–160ms, tooltips 125–200ms, dropdowns 150–250ms, modals/drawers ≤500ms, marketing can run longer. **Exit faster than enter.** Never animate from `scale(0)` (start at 0.9–0.97 + opacity). Popovers are origin-aware; modals stay centered. |
| `choreography.md` | `choreograph` | Designer | Cast each section's elements as **Lead** (moves first and furthest), **Support** (smaller, shorter), **Decoration** (fade only), **Static**. Stagger 30–80ms in product UI; **100–150ms steps on 0.5–0.6s entrances are fine on landing heroes**. Order follows importance, not DOM order; non-uniform delays read as organic. One entrance per container. |
| `polish-checklist.md` | `emil-design-eng`, `ui-cheatsheet.md`, `mobile-native` | Designer, Coder | `:active { transform: scale(0.97) }` on pressables; `tabular-nums` on changing numbers (pairs with `count-up`); `-0.02em` tracking on large headings; `max-width: 65ch` body text; semi-transparent shadows over solid borders; hover effects gated behind `(hover: hover) and (pointer: fine)`; no `transition: all`; eased gradients. |
| `restraint.md` | `remove-animations`, `find-animation-opportunities` | Designer, Reviewer | Don't fade in every section; don't animate keyboard-initiated actions; reduced motion means **fewer and gentler**, not zero (keep opacity, drop movement). |
| `review-format.md` | `emil-design-eng` review format, `fix-layout-shift` | Reviewer | Findings as **one Before / After / Why table**, one row per issue, with `section_id`/`ref` targets. Layout shift checks at mobile + desktop on load and after interaction. |
| `projects/<slug>/DESIGN.md` (per project) | `learn-taste` | All agents | **Taste ledger:** at the end of each review round and after your manual Frappe edits (detected via `pull_and_diff`), each correction becomes a rule with its reason. Promote rules that recur across projects into `library/taste/`, **with your approval**. |

**How the Taste Library maps onto the existing GSAP presets (no code changes):**
- Hero LCP element: Lead role, `lcpSafe: true` effects only (existing rule).
- Below-the-fold Lead: `split-text` or `clip-reveal`; Support: `fade-up` / `stagger-children`; Decoration: `marquee-loop`, or no motion at all.
- Designer passes `ease`, `duration`, and `stagger` via `data-gsap-opts` following `motion-rules.md`. The GSAP preset defaults already sit in the marketing range.
- Inner pages: CSS transitions using `--ease-out`, never GSAP scroll scenes.

### 4.4 Visual Assets Waterfall (revised)
1. **User assets first:** logos, product screenshots, and media in `./assets/`.
2. **Code-native graphics:** theme-reactive inline SVG, CSS lighting/gradients, Lucide icons (`{"icon": "sparkles"}`), coded HTML/`shadcn` mockups.
3. **Nano Banana Art Direction (landing pages only):** see §5.

---

## 5. Landing-Only Art Direction with Nano Banana

Runs inside the hero tournament and the full landing build, through Antigravity's `image-generator` subagent (Nano Banana; use Nano Banana 3 where your Antigravity build provides it). Inner pages never use generated imagery.

### 5.1 Where it adds the most value
| Use | When | Output |
| :--- | :--- | :--- |
| **Lens concept frame** | Hero tournament: one per lens, optional | One low-cost hero art concept per lens, so you compare art direction, not just layout |
| **Layered parallax plates** | Full landing build, when the winning hero uses depth | 2–3 separate plates (background / midground / foreground subject on transparent or solid background) driven by the existing `parallax-y` preset at different `speed` values |
| **Product scene from real screenshots** | You provide UI screenshots in `./assets/` | Your real screenshot composed into a device/scene (reference-image editing). The UI pixels come from your screenshot; **the model never invents UI text** |
| **On-brand edits** | Iteration rounds | Targeted edits (color to match `--primary`, crop, lighting) without regenerating the whole scene |

### 5.2 Rules
- **Budget:** ≤1 concept per lens + **≤3 final assets per landing page**. Prefer code-native graphics when they work just as well.
- **No baked-in text.** Headlines and CTAs stay live HTML (SEO, accessibility, LCP, localization).
- **Brand-locked prompts:** every prompt includes the locked theme palette (hex values from `set_theme_tokens`), the `direction.json` imagery style, and anti-picks. Prompts and seeds are saved to `assets/generated/<page>/prompts.json` so assets are reproducible.
- **Performance:** export `.webp` at 1× and 2×, always set `width`/`height` (no layout shift), preload only the hero LCP image, and lazy-load everything else. Never put `lcpSafe: false` entrance effects on the hero image.
- **Accessibility:** decorative plates get `alt=""`; meaningful images get real alt text written by the Planner.
- **Verify before relying on advanced features.** Capabilities reported for Nano Banana 3 (native layer decomposition, transparent output, very high resolution upscaling) must be confirmed in your Antigravity build before the Designer depends on them. The fallback is generating each plate separately on a flat background and masking in CSS.

### 5.3 Required MCP addition (not GSAP)
The MCP currently has no asset upload tool. Add an `upload_asset` tool to `frappe-builder-mcp` (wrapping Frappe's `upload_file` API) that returns a file URL for `img` blocks. Until then, the Designer uploads generated assets manually or references them by URL.

---

## 6. Verified Frappe Builder MCP & Frappe v16 Contract

Connected automatically via the **[Frappe Builder Studio](customization://frappe-builder)** plugin (`frappe-builder-mcp`):

- **Section-scoped compact I/O:** `list_sections`, `get_section`, `add_section`, `update_section(..., expected_hash)`, `patch_block(..., expected_hash)`, `move_section`, `remove_section`, `duplicate_section`.
- **Two-way manual edit protection:** canonical section hashes strip volatile editor `blockId`s. Any manual edit in Frappe Builder's UI makes stale agent writes fail with `CONFLICT` + a structural diff; `pull_and_diff` classifies `modified_by_user`, `added_by_user`, and `removed_by_user`. These diffs also feed the `DESIGN.md` taste ledger. Remind the user to reload open Frappe Builder editor tabs after agent edits.
- **Draft-first & native history:** writes target `draft_blocks` only and take a native `Builder Snapshot` before every mutation (`snapshot`, `list_snapshots`, `undo`). Live `publish` is disabled by default (`FBMCP_ALLOW_PUBLISH=false`); use `get_preview_url` and `publish_to_staging`.
- **UUID token mapping (`set_theme_tokens` / `get_theme_tokens`):** Frappe v16 uses UUIDs as `Builder Token` doc names (`css_var: "var(--<uuid>)"`) and stores the readable name in `token_name` (`shadcn_var: "--primary"`). Frappe blocks use `css_var`; `export_page` maps every `css_var` back to `shadcn_var` for Phase 2 `theme.css`.
- **GSAP sync:** `sync_gsap` bundles only the effects a page uses and injects `SplitText.min.js` only when needed (done).
- **Canvas safety guards:** visible text only on text tags (`h1`–`h6`, `p`, `span`, `a`, `button`, `li`, never bare `div`); `backgroundColor` instead of `background: var(...)`; no `/:slug` root catch-all routes; no Jinja tokens (`{{`, `{%`, `{#`, `.__`).

---

## 7. Antigravity Subagent Roster & Model Inheritance

The coordinator spawns subagents via `define_subagent` + `invoke_subagent(..., Model="inherit")`, so every turn runs on the model you selected in Antigravity:

| Subagent Role | Model & Tools | Responsibilities & Guardrails |
| :--- | :--- | :--- |
| **0. `Scout`** *(Phase 0 only)* | `inherit` + Read/Command tools + `browser` subagent | Discovers or accepts seed URLs, runs `extract_inspiration.py`, writes the inspiration cache, clusters sites from hero thumbnails, builds and serves the catalog, and writes `direction.json`. Capped at 16 sites per run. Follows the scraping guardrails. |
| **1. `Planner`** | `inherit` + Read/MCP tools | Reads `direction.json` (or the brief + cached clusters), outputs sitemap, real page copy, SEO metadata, and alt text, and pushes shared `shadcn/ui` theme tokens + motion tokens via `set_theme_tokens`. |
| **2. `Designer`** | `inherit` + `frappe-builder` MCP + `image-generator` subagent | Loads `library/taste/*.md` + `projects/<slug>/DESIGN.md` before building. **One subagent definition, 3 lens prompts** (*Kinetic Storyteller*, *Architectural Grid / Swiss Minimalist*, *Atmospheric Crafter*, re-seeded from `direction.json` when present):<br>1. Builds **hero + short outline only** for 2–3 draft pages, with optional Nano Banana concept frames.<br>2. Builds **only the chosen concept** in full, with choreographed GSAP roles + final art plates, then runs `sync_gsap`.<br>3. Builds clean, fast **inner pages** using locked theme tokens and CSS transitions only. |
| **3. `Reviewer`** | `inherit` + `browser` subagent / Chrome DevTools MCP | Inspects Desktop (`1400px`), Tablet (`800px`), Mobile (`420px`), and `prefers-reduced-motion: reduce`. Reports as a **Before / After / Why table** with `section_id`/`ref` targets, checked against `library/taste/`. **Hard-capped at 1–2 fix rounds.** Appends confirmed corrections to `DESIGN.md`. |
| **4. `Coder`** | `inherit` + Write/Command/MCP tools | Calls `export_page`, translates Frappe UUID `css_var`s to `shadcn_var`s, copies only the `Effect.tsx` wrappers used + `_shared/gsap-runtime.ts`, copies generated assets into `public/`, applies `polish-checklist.md`, and compiles sections into the target template (**Vite + React** default, **Next.js** optional). |

---

## 8. Phase 2 Studio Repo Layout, Code Contract & Gates

### 8.1 Studio Repo & Generated Project Structure
```text
WebWeaver/
├── library/
│   ├── gsap/<effect-id>/         # DONE: schema.json + preview.js + Effect.tsx ("use client") + catalog.json
│   ├── inspirations/<cluster>/   # Phase 0 cache: screenshots, tokens.json, layout-grammar.md, motion-notes.md, meta.json
│   ├── taste/                    # motion-rules.md, choreography.md, polish-checklist.md, restraint.md, review-format.md (+ MIT attribution)
│   └── shadcn/allowlist.json     # vetted landing copy-paste blocks (license + zero framer-motion)
├── templates/
│   ├── shared-base/              # framework-agnostic plain React base (ZERO `next/*` imports)
│   │   ├── styles/theme.css      # shadcn/ui CSS variables (:root + .dark) + --ease-out / --ease-in-out
│   │   ├── components/ui/        # official shadcn/ui primitives ("use client" on interactive files)
│   │   ├── effects/              # destination for copied Effect.tsx wrappers + _shared/gsap-runtime.ts
│   │   └── sections/             # 1 file per compiled Frappe section (HeroSection.tsx, ...)
│   ├── vite-react/               # DEFAULT shell: Vite + React Router lazy chunks + SEO head
│   └── next-app/                 # OPTIONAL shell: App Router `(marketing)` & `(app)` route groups
├── scripts/
│   ├── extract_inspiration.py    # Phase 0: Playwright screenshots + computed-style + scroll-frame capture
│   ├── build_catalog.mjs         # Phase 0: static catalog HTML from the inspiration cache
│   ├── serve_catalog.mjs         # Phase 0: localhost catalog server that writes direction.json
│   ├── validate_gsap_library.mjs # DONE
│   ├── test_gsap_runtime.mjs     # DONE
│   ├── test_gsap_react.mjs       # DONE
│   └── verify_phase2.py          # 0-token deterministic AST, import, build & chunk-isolation gate
└── projects/<slug>/              # one folder per website
    ├── catalog/                  # generated Phase 0 catalog (optional)
    ├── direction.json            # Phase 0 output (optional)
    ├── DESIGN.md                 # taste ledger (per project)
    ├── assets/generated/         # Nano Banana outputs + prompts.json
    └── design-lock.json          # section hash manifest for safe re-compiles
```

### 8.2 Strict Optimization Gates & Incremental Re-Compile
1. **0-token deterministic gate (`scripts/verify_phase2.py`, runs first):**
   - `tsc --noEmit` + production build (`vite build` / `next build`).
   - Static AST/import scan: fail on any `next/*` import inside `shared/`, any `framer-motion`/`motion` dependency or import, unapproved third-party UI packages, GSAP animating layout properties (`top`, `left`, `width`, `height`), **`transition: all`**, **`ease-in` on UI transitions**, and **hover styles not gated behind `(hover: hover)`** (the last three come from `library/taste/`).
   - Bundle chunk audit: inner-page route chunks never import landing-only GSAP effects.
   - Asset audit: every `<img>` has `width`/`height`, generated images are `.webp`, and only the hero image is preloaded.
2. **Live localhost `Reviewer` pass (1–2 rounds max):**
   - Renders `localhost` at Desktop, Mobile, and `prefers-reduced-motion: reduce`; verifies zero console/hydration errors, zero layout shift (CLS) on load and after interaction, and a visual match against the approved Frappe Builder stage.
3. **One-way section compiler with overwrite protection:**
   - Each compiled project tracks `frappe_section_hash` and `generated_file_hash` per section in `design-lock.json`, so you can add pages or re-compile one updated Frappe section without silently overwriting hand-edited React files.

---

## 9. Build Order for the v3 Additions

| Step | Deliverable | Verification |
| :--- | :--- | :--- |
| 1 | `library/taste/*.md` (distilled, MIT attribution) + `DESIGN.md` template | Manual review; spot-check against the GSAP preset defaults |
| 2 | `scripts/extract_inspiration.py` | Run on 2–3 known sites; check screenshots, `tokens.json`, and that blocked sites are skipped and reported |
| 3 | `scripts/build_catalog.mjs` + `serve_catalog.mjs` | Playwright test: catalog renders, picks/anti-picks write a valid `direction.json` |
| 4 | `Scout` role + Phase 0 section in `frontend-studio/SKILL.md`; Designer/Reviewer prompts load `library/taste/` | Dry run on a sample brief, end to end through Phase 0 |
| 5 | `upload_asset` MCP tool + Art Direction rules in `SKILL.md` | MCP unit/contract tests + one live upload to Frappe |
| 6 | Taste rules in `verify_phase2.py` | Negative tests (inject `transition: all`, `ease-in`, ungated hover) must fail |

---

## 10. Open Decisions

1. **Catalog UI:** local HTML catalog served on `localhost` (recommended, richer) vs. in-chat carousel + `ask_question` only (simpler).
2. **Site discovery:** only your seed URLs vs. also allowing `Scout` to search public galleries from a brief.
3. **Nano Banana scope in the hero tournament:** concept frames for all 3 lenses (better comparison, more generation calls) vs. only for the winning direction.
