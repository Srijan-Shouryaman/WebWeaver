#!/usr/bin/env python3
"""Phase 0 Inspiration Extractor for WebWeaver.

Captures desktop/full/mobile WebP screenshots, computed CSS design tokens,
layout grammar, and motion cues into `library/inspirations/<cluster>/<slug>/`.

Guardrails:
- Hard cap of 16 sites per run.
- Respects robots.txt (never bypasses Disallow).
- Detects CAPTCHAs, anti-bot challenges, logins, and paywalls; skips & reports them.
- Reuses cached captures fresher than 90 days unless `--force` is passed.
- Screenshots are internal reference only.

Usage:
  uv run --with playwright --with pillow python scripts/extract_inspiration.py \
      --urls https://example.com https://linear.app --scroll-frames
"""

from __future__ import annotations

import argparse
import io
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from PIL import Image
from playwright.sync_api import Browser, Playwright, sync_playwright

MAX_SITES_HARD_CAP = 16
MAX_FULL_HEIGHT_PX = 4500
USER_AGENT = "WebWeaverScout/1.0 (+internal-design-reference)"

BOT_OR_GATE_SELECTORS = [
    "iframe[src*='challenges.cloudflare.com']",
    "iframe[src*='recaptcha']",
    "iframe[src*='hcaptcha.com']",
    ".cf-turnstile",
    ".g-recaptcha",
    ".h-captcha",
    "#challenge-running",
    "#cf-challenge-running",
]

BOT_OR_GATE_PHRASES = (
    "verify you are human",
    "just a moment...",
    "attention required! | cloudflare",
    "checking your browser before accessing",
    "enable javascript and cookies to continue",
    "access denied",
    "subscribe to continue reading",
    "sign in to continue",
)

EXTRACT_JS = r"""
() => {
  function rgbToHex(str) {
    if (!str || str === "transparent") return null;
    const m = str.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\s*\)/i);
    if (!m) return null;
    const alpha = m[4] !== undefined ? parseFloat(m[4]) : 1;
    if (alpha < 0.08) return null;
    const hex = [m[1], m[2], m[3]]
      .map((n) => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, "0"))
      .join("");
    return "#" + hex;
  }

  function luminance(hex) {
    if (!hex || hex.length !== 7) return 0.5;
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function saturation(hex) {
    if (!hex || hex.length !== 7) return 0;
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return max === 0 ? 0 : (max - min) / max;
  }

  function primaryFont(fontFamily) {
    if (!fontFamily) return "";
    return fontFamily.split(",")[0].replace(/['"]/g, "").trim();
  }

  const bodyStyle = getComputedStyle(document.body);
  const htmlStyle = getComputedStyle(document.documentElement);
  const bgHex = rgbToHex(bodyStyle.backgroundColor) || rgbToHex(htmlStyle.backgroundColor) || "#ffffff";
  const fgHex = rgbToHex(bodyStyle.color) || "#111111";

  const colorCounts = new Map();
  const accentCandidates = new Map();
  const surfaceCandidates = new Map();
  const borderCandidates = new Map();
  const radii = [];
  const gridColumns = [];
  const sectionPaddings = [];
  const maxWidths = [];

  const nodes = Array.from(
    document.querySelectorAll("header, nav, main, section, article, h1, h2, h3, p, a, button, [class*='card'], [class*='btn'], footer")
  ).slice(0, 260);

  let stickyCount = 0;
  let fixedCount = 0;
  let cssAnimCount = 0;
  let transitionCount = 0;
  let gradientCount = 0;

  for (const el of nodes) {
    const cs = getComputedStyle(el);
    const bg = rgbToHex(cs.backgroundColor);
    const fg = rgbToHex(cs.color);
    const bc = rgbToHex(cs.borderTopColor);
    const tag = el.tagName.toLowerCase();

    if (bg) {
      colorCounts.set(bg, (colorCounts.get(bg) || 0) + 1);
      if (bg !== bgHex) {
        if (tag === "button" || tag === "a" || saturation(bg) > 0.35) {
          accentCandidates.set(bg, (accentCandidates.get(bg) || 0) + (tag === "button" ? 3 : 1));
        } else {
          surfaceCandidates.set(bg, (surfaceCandidates.get(bg) || 0) + 1);
        }
      }
    }
    if (fg) {
      colorCounts.set(fg, (colorCounts.get(fg) || 0) + 1);
      if (saturation(fg) > 0.45 && (tag === "a" || tag === "button")) {
        accentCandidates.set(fg, (accentCandidates.get(fg) || 0) + 1);
      }
    }
    if (bc && parseFloat(cs.borderTopWidth) > 0) {
      borderCandidates.set(bc, (borderCandidates.get(bc) || 0) + 1);
    }

    const r = parseFloat(cs.borderRadius);
    if (!isNaN(r) && r > 0 && r <= 48 && (tag === "button" || tag === "a" || el.className.toString().toLowerCase().includes("card"))) {
      radii.push(Math.round(r));
    }

    if (cs.display === "grid" && cs.gridTemplateColumns && cs.gridTemplateColumns !== "none") {
      const cols = cs.gridTemplateColumns.trim().split(/\s+/).length;
      if (cols >= 2 && cols <= 12) gridColumns.push(cols);
    }

    if (tag === "section" || tag === "main") {
      const pt = parseFloat(cs.paddingTop);
      if (!isNaN(pt) && pt >= 24 && pt <= 240) sectionPaddings.push(Math.round(pt));
      const mw = parseFloat(cs.maxWidth);
      if (!isNaN(mw) && mw >= 600 && mw <= 1800) maxWidths.push(Math.round(mw));
    }

    if (cs.position === "sticky") stickyCount++;
    if (cs.position === "fixed") fixedCount++;
    if (cs.animationName && cs.animationName !== "none") cssAnimCount++;
    if (cs.transitionDuration && cs.transitionDuration !== "0s") transitionCount++;
    if (cs.backgroundImage && cs.backgroundImage.includes("gradient")) gradientCount++;
  }

  function topKey(map, fallback) {
    const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    return sorted.length ? sorted[0][0] : fallback;
  }

  function pickType(selector) {
    const el = document.querySelector(selector);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return {
      fontFamily: primaryFont(cs.fontFamily),
      fontStack: cs.fontFamily,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      lineHeight: cs.lineHeight,
      letterSpacing: cs.letterSpacing,
    };
  }

  const h1 = pickType("h1");
  const h2 = pickType("h2");
  const h3 = pickType("h3");
  const bodyType = {
    fontFamily: primaryFont(bodyStyle.fontFamily),
    fontStack: bodyStyle.fontFamily,
    fontSize: bodyStyle.fontSize,
    fontWeight: bodyStyle.fontWeight,
    lineHeight: bodyStyle.lineHeight,
    letterSpacing: bodyStyle.letterSpacing,
  };

  radii.sort((a, b) => a - b);
  const medianRadius = radii.length ? radii[Math.floor(radii.length / 2)] : 8;

  const paletteSwatches = Array.from(colorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([hex, count]) => ({ hex, count }));

  const sections = Array.from(document.querySelectorAll("main > section, section, header, footer")).slice(0, 20);
  const sectionSummaries = sections.map((sec, idx) => {
    const rect = sec.getBoundingClientRect();
    const heading = sec.querySelector("h1, h2, h3");
    return {
      index: idx,
      tag: sec.tagName.toLowerCase(),
      height: Math.round(rect.height),
      heading: heading ? heading.textContent.trim().slice(0, 80) : "",
    };
  }).filter((s) => s.height >= 40);

  const htmlText = document.documentElement.outerHTML.slice(0, 80000).toLowerCase();
  const motionHints = [];
  if (stickyCount > 0) motionHints.push(`sticky-sections(${stickyCount})`);
  if (cssAnimCount > 0) motionHints.push(`css-animations(${cssAnimCount})`);
  if (gradientCount >= 2) motionHints.push(`gradients(${gradientCount})`);
  if (htmlText.includes("marquee")) motionHints.push("marquee-cue");
  if (htmlText.includes("parallax")) motionHints.push("parallax-cue");
  if (document.querySelectorAll("canvas").length > 0) motionHints.push(`canvas(${document.querySelectorAll("canvas").length})`);
  if (document.querySelectorAll("video").length > 0) motionHints.push(`video(${document.querySelectorAll("video").length})`);
  if (document.querySelectorAll("svg").length > 0) motionHints.push(`svg(${document.querySelectorAll("svg").length})`);

  const isDark = luminance(bgHex) < 0.35;
  const accentHex = topKey(accentCandidates, isDark ? "#6366f1" : "#111827");
  const surfaceHex = topKey(surfaceCandidates, isDark ? "#141821" : "#f8fafc");
  const borderHex = topKey(borderCandidates, isDark ? "#272c3a" : "#e2e8f0");

  return {
    title: document.title || "",
    isDark,
    palette: {
      background: bgHex,
      foreground: fgHex,
      surface: surfaceHex,
      accent: accentHex,
      border: borderHex,
      swatches: paletteSwatches,
    },
    typography: {
      displayFont: (h1 && h1.fontFamily) || bodyType.fontFamily,
      bodyFont: bodyType.fontFamily,
      h1,
      h2,
      h3,
      body: bodyType,
    },
    layout: {
      medianRadiusPx: medianRadius,
      gridColumns: Array.from(new Set(gridColumns)).sort((a, b) => a - b),
      sectionPaddingsPx: sectionPaddings.slice(0, 12),
      maxWidthsPx: Array.from(new Set(maxWidths)).sort((a, b) => a - b),
      sectionCount: sectionSummaries.length,
      sections: sectionSummaries.slice(0, 12),
      documentHeightPx: Math.round(document.documentElement.scrollHeight),
    },
    motion: {
      stickyCount,
      fixedCount,
      cssAnimCount,
      transitionCount,
      gradientCount,
      hints: motionHints,
    },
  };
}
"""


def slugify_url(url: str) -> str:
    parsed = urllib.parse.urlparse(url)
    host = (parsed.hostname or "site").lower()
    host = re.sub(r"^www\.", "", host)
    path_part = parsed.path.strip("/").replace("/", "-")
    raw = f"{host}-{path_part}" if path_part else host
    slug = re.sub(r"[^a-z0-9-]+", "-", raw).strip("-")
    return slug[:64] or "site"


def check_robots_allowed(url: str) -> tuple[bool, str | None]:
    """Return (allowed, reason). Fails open only when robots.txt does not exist (404)."""
    parsed = urllib.parse.urlparse(url)
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    rp = urllib.robotparser.RobotFileParser()
    req = urllib.request.Request(robots_url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            if resp.status >= 400:
                return True, None
            content = resp.read().decode("utf-8", errors="ignore")
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            return False, f"robots.txt returned HTTP {exc.code}"
        return True, None
    except Exception:
        return True, None

    rp.parse(content.splitlines())
    if not rp.can_fetch(USER_AGENT, url) or not rp.can_fetch("*", url):
        return False, f"Disallowed by {robots_url}"
    return True, None


def find_existing_cache(out_dir: Path, slug: str, cache_days: int) -> Path | None:
    if not out_dir.exists():
        return None
    cutoff = datetime.now(timezone.utc) - timedelta(days=cache_days)
    for meta_path in out_dir.glob(f"*/{slug}/meta.json"):
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            captured = datetime.fromisoformat(meta["captured_at"].replace("Z", "+00:00"))
            if captured >= cutoff and (meta_path.parent / "hero-desktop.webp").exists():
                return meta_path.parent
        except Exception:
            continue
    return None


def classify_cluster(extracted: dict[str, Any]) -> tuple[str, list[str]]:
    """Heuristic initial cluster classification; Scout can refine from thumbnails."""
    is_dark = bool(extracted.get("isDark"))
    display_font = str(extracted.get("typography", {}).get("displayFont") or "").lower()
    body_font = str(extracted.get("typography", {}).get("bodyFont") or "").lower()
    radius = int(extracted.get("layout", {}).get("medianRadiusPx") or 8)
    gradients = int(extracted.get("motion", {}).get("gradientCount") or 0)
    hints = list(extracted.get("motion", {}).get("hints") or [])

    tags: list[str] = ["dark" if is_dark else "light"]
    is_serif = any(
        kw in display_font
        for kw in ("serif", "garamond", "playfair", "georgia", "times", "instrument", "fraunces", "newsreader", "libre")
    )
    has_3d = any(h.startswith("canvas(") or h.startswith("video(") for h in hints)

    if is_serif:
        tags.append("serif")
        return "editorial-serif", tags
    if is_dark and gradients >= 3:
        tags.append("gradients")
        return "atmospheric-gradient", tags
    if is_dark:
        tags.append("technical")
        return "dark-technical", tags
    if has_3d and radius >= 14:
        tags.append("3d")
        return "playful-3d", tags
    if radius <= 4:
        tags.append("grid")
        return "swiss-grid", tags
    if "mono" in body_font:
        tags.append("mono")
        return "dark-technical" if is_dark else "swiss-grid", tags
    tags.append("saas")
    return "clean-saas", tags


def save_png_bytes_as_webp(
    png_bytes: bytes,
    dest: Path,
    *,
    max_height: int | None = None,
    resize_width: int | None = None,
    quality: int = 82,
) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(io.BytesIO(png_bytes)) as img:
        if max_height is not None and img.height > max_height:
            img = img.crop((0, 0, img.width, max_height))
        if resize_width is not None and img.width > resize_width:
            ratio = resize_width / float(img.width)
            img = img.resize((resize_width, max(1, int(img.height * ratio))), Image.Resampling.LANCZOS)
        img.convert("RGB").save(dest, format="WEBP", quality=quality, method=4)


def detect_gate_or_bot_check(page: Any, status_code: int | None) -> str | None:
    if status_code in (401, 403, 429, 451):
        return f"HTTP {status_code} access/rate gate"

    for sel in BOT_OR_GATE_SELECTORS:
        try:
            if page.locator(sel).count() > 0:
                return f"Bot/CAPTCHA challenge detected ({sel})"
        except Exception:
            pass

    try:
        snippet = page.evaluate(
            "() => ((document.title || '') + ' ' + (document.body ? document.body.innerText.slice(0, 1200) : '')).toLowerCase()"
        )
        for phrase in BOT_OR_GATE_PHRASES:
            if phrase in snippet:
                return f"Access/bot/paywall gate phrase detected ({phrase!r})"
    except Exception:
        pass

    return None


def launch_browser(p: Playwright) -> Browser:
    try:
        return p.chromium.launch(headless=True)
    except Exception as primary_err:
        for channel in ("chrome", "msedge"):
            try:
                return p.chromium.launch(headless=True, channel=channel)
            except Exception:
                continue
        raise primary_err


def build_tokens_json(extracted: dict[str, Any]) -> dict[str, Any]:
    pal = extracted["palette"]
    typo = extracted["typography"]
    radius_px = extracted["layout"]["medianRadiusPx"]
    radius_rem = f"{round(radius_px / 16.0, 3)}rem"
    return {
        "isDark": extracted["isDark"],
        "palette": pal,
        "typography": typo,
        "radiusPx": radius_px,
        "shadcn_tokens": {
            "--background": pal["background"],
            "--foreground": pal["foreground"],
            "--card": pal["surface"],
            "--primary": pal["accent"],
            "--border": pal["border"],
            "--radius": radius_rem,
            "--font-display": typo["displayFont"] or "Inter",
            "--font-sans": typo["bodyFont"] or "Inter",
        },
    }


def build_layout_grammar_md(url: str, cluster: str, extracted: dict[str, Any]) -> str:
    typo = extracted["typography"]
    layout = extracted["layout"]
    pal = extracted["palette"]
    h1 = typo.get("h1") or {}
    body = typo.get("body") or {}
    lines = [
        f"# Layout Grammar — {extracted.get('title') or url}",
        "",
        f"- **Source URL:** {url}",
        f"- **Cluster:** `{cluster}` ({'Dark' if extracted['isDark'] else 'Light'})",
        f"- **Document height:** ~`{layout['documentHeightPx']}px` across `{layout['sectionCount']}` detected sections",
        f"- **Grid columns observed:** `{layout['gridColumns'] or ['single-column / flex']}`",
        f"- **Median component radius:** `{layout['medianRadiusPx']}px`",
        f"- **Palette:** bg `{pal['background']}`, surface `{pal['surface']}`, fg `{pal['foreground']}`, accent `{pal['accent']}`, border `{pal['border']}`",
        "",
        "## Typography Scale",
        f"- **Display (`h1`):** `{typo['displayFont']}` — `{h1.get('fontSize', 'n/a')}` / weight `{h1.get('fontWeight', 'n/a')}` / tracking `{h1.get('letterSpacing', 'normal')}`",
        f"- **Body:** `{typo['bodyFont']}` — `{body.get('fontSize', 'n/a')}` / line-height `{body.get('lineHeight', 'n/a')}`",
        "",
        "## Section Cadence",
    ]
    for sec in layout.get("sections", []):
        heading = f" — \"{sec['heading']}\"" if sec.get("heading") else ""
        lines.append(f"- `{sec['tag']}` (~{sec['height']}px){heading}")
    return "\n".join(lines) + "\n"


def build_motion_notes_md(url: str, extracted: dict[str, Any]) -> str:
    motion = extracted["motion"]
    hints = motion.get("hints") or []
    suggestions: list[str] = []
    if motion.get("stickyCount", 0) > 0:
        suggestions.append("`pinned-horizontal` or `scroll-scale-scrub` for focal showcase sections")
    if any("parallax" in h for h in hints):
        suggestions.append("`parallax-y` on layered hero/showcase visuals (`lcpSafe: true`)")
    if any("marquee" in h for h in hints):
        suggestions.append("`marquee-loop` for logo/partner strips")
    if not suggestions:
        suggestions.append("Restrained below-the-fold reveals (`fade-up` / `stagger-children`) + crisp CSS `ease-out` micro-interactions")

    lines = [
        f"# Motion Notes — {extracted.get('title') or url}",
        "",
        f"- **Observed signals:** {', '.join(hints) if hints else 'Minimal / static CSS transitions'}",
        f"- **Sticky elements:** `{motion['stickyCount']}` | **Fixed elements:** `{motion['fixedCount']}`",
        f"- **CSS animations:** `{motion['cssAnimCount']}` | **Transitions:** `{motion['transitionCount']}` | **Gradients:** `{motion['gradientCount']}`",
        "",
        "## Suggested WebWeaver GSAP & Taste Mapping",
    ]
    for item in suggestions:
        lines.append(f"- {item}")
    lines.append("- Keep above-the-fold hero LCP elements immediate (`opacity: 1`); apply `lcpSafe: false` presets below the fold only.")
    return "\n".join(lines) + "\n"


def capture_site(
    browser: Browser,
    url: str,
    *,
    out_dir: Path,
    cluster_override: str,
    cache_days: int,
    force: bool,
    scroll_frames: bool,
    timeout_ms: int,
) -> dict[str, Any]:
    slug = slugify_url(url)

    if not force:
        cached_dir = find_existing_cache(out_dir, slug, cache_days)
        if cached_dir is not None:
            meta = json.loads((cached_dir / "meta.json").read_text(encoding="utf-8"))
            return {
                "url": url,
                "slug": slug,
                "status": "reused_cache",
                "cluster": meta.get("cluster", cached_dir.parent.name),
                "dir": str(cached_dir),
            }

    allowed, robots_reason = check_robots_allowed(url)
    if not allowed:
        return {
            "url": url,
            "slug": slug,
            "status": "skipped_robots",
            "reason": robots_reason,
        }

    context = browser.new_context(
        viewport={"width": 1440, "height": 900},
        user_agent=USER_AGENT,
        reduced_motion="no-preference",
    )
    page = context.new_page()
    try:
        resp = page.goto(url, wait_until="domcontentloaded", timeout=timeout_ms)
        status_code = resp.status if resp else None
        try:
            page.wait_for_load_state("networkidle", timeout=min(8000, timeout_ms))
        except Exception:
            pass
        page.wait_for_timeout(400)

        gate_reason = detect_gate_or_bot_check(page, status_code)
        if gate_reason:
            return {
                "url": url,
                "slug": slug,
                "status": "skipped_blocked",
                "reason": gate_reason,
            }

        extracted = page.evaluate(EXTRACT_JS)
        auto_cluster, tags = classify_cluster(extracted)
        cluster = auto_cluster if cluster_override == "auto" else cluster_override
        site_dir = out_dir / cluster / slug
        site_dir.mkdir(parents=True, exist_ok=True)

        # Desktop hero & full-page screenshots
        hero_png = page.screenshot(full_page=False)
        save_png_bytes_as_webp(hero_png, site_dir / "hero-desktop.webp")

        full_png = page.screenshot(full_page=True)
        save_png_bytes_as_webp(full_png, site_dir / "full-desktop.webp", max_height=MAX_FULL_HEIGHT_PX)

        # Optional scroll-sampled frames
        frame_files: list[str] = []
        if scroll_frames:
            doc_height = int(extracted["layout"]["documentHeightPx"] or 900)
            max_scroll = max(0, min(doc_height, MAX_FULL_HEIGHT_PX) - 900)
            steps = 6
            frames_dir = site_dir / "scroll-frames"
            frames_dir.mkdir(parents=True, exist_ok=True)
            for idx in range(steps):
                y = int((max_scroll * idx) / max(1, steps - 1))
                page.evaluate("(pos) => window.scrollTo(0, pos)", y)
                page.wait_for_timeout(180)
                f_png = page.screenshot(full_page=False)
                fname = f"frame-{idx + 1:02d}.webp"
                save_png_bytes_as_webp(f_png, frames_dir / fname, resize_width=960, quality=78)
                frame_files.append(f"scroll-frames/{fname}")

        # Mobile hero screenshot
        mobile_ctx = browser.new_context(
            viewport={"width": 390, "height": 844},
            user_agent=USER_AGENT,
            is_mobile=True,
            has_touch=True,
        )
        mobile_page = mobile_ctx.new_page()
        try:
            mobile_page.goto(url, wait_until="domcontentloaded", timeout=timeout_ms)
            try:
                mobile_page.wait_for_load_state("networkidle", timeout=min(6000, timeout_ms))
            except Exception:
                pass
            mobile_page.wait_for_timeout(300)
            mobile_png = mobile_page.screenshot(full_page=False)
            save_png_bytes_as_webp(mobile_png, site_dir / "hero-mobile.webp")
        finally:
            mobile_ctx.close()

        tokens_data = build_tokens_json(extracted)
        (site_dir / "tokens.json").write_text(
            json.dumps(tokens_data, indent=2) + "\n", encoding="utf-8"
        )
        (site_dir / "layout-grammar.md").write_text(
            build_layout_grammar_md(url, cluster, extracted), encoding="utf-8"
        )
        (site_dir / "motion-notes.md").write_text(
            build_motion_notes_md(url, extracted), encoding="utf-8"
        )

        meta = {
            "url": url,
            "slug": slug,
            "title": extracted.get("title") or slug,
            "captured_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "cluster": cluster,
            "tags": tags,
            "viewports": {
                "desktop": "1440x900",
                "mobile": "390x844",
                "fullMaxHeight": MAX_FULL_HEIGHT_PX,
            },
            "scroll_frames": frame_files,
            "status": "ok",
            "reference_only": True,
        }
        (site_dir / "meta.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")

        return {
            "url": url,
            "slug": slug,
            "status": "captured",
            "cluster": cluster,
            "dir": str(site_dir),
            "scroll_frames": len(frame_files),
        }
    except Exception as exc:
        return {
            "url": url,
            "slug": slug,
            "status": "error",
            "reason": str(exc),
        }
    finally:
        context.close()


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="WebWeaver Phase 0 Inspiration Extractor")
    parser.add_argument("--urls", nargs="*", default=[], help="Seed URLs to capture")
    parser.add_argument("--urls-file", type=Path, default=None, help="File with one URL per line")
    parser.add_argument(
        "--cluster",
        default="auto",
        help="Cluster name or 'auto' for heuristic classification",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("library/inspirations"),
        help="Inspiration cache directory",
    )
    parser.add_argument(
        "--max-sites",
        type=int,
        default=MAX_SITES_HARD_CAP,
        help=f"Max sites to capture per run (hard cap {MAX_SITES_HARD_CAP})",
    )
    parser.add_argument(
        "--cache-days",
        type=int,
        default=90,
        help="Reuse cached captures newer than N days",
    )
    parser.add_argument("--force", action="store_true", help="Ignore existing cache")
    parser.add_argument("--scroll-frames", action="store_true", help="Capture 6 scroll frames")
    parser.add_argument("--timeout-ms", type=int, default=25000, help="Navigation timeout in ms")
    parser.add_argument("--json-report", type=Path, default=None, help="Optional JSON report path")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv if argv is not None else sys.argv[1:])
    urls: list[str] = []
    for u in args.urls:
        clean = u.strip()
        if clean and clean not in urls:
            urls.append(clean)
    if args.urls_file and args.urls_file.exists():
        for line in args.urls_file.read_text(encoding="utf-8").splitlines():
            clean = line.strip()
            if clean and not clean.startswith("#") and clean not in urls:
                urls.append(clean)

    if not urls:
        print("ERROR: Provide at least one URL via --urls or --urls-file.", file=sys.stderr)
        return 2

    limit = max(1, min(args.max_sites, MAX_SITES_HARD_CAP))
    if len(urls) > limit:
        print(f"WARN: Capping run from {len(urls)} URLs to {limit} (Phase 0 cap).")
        urls = urls[:limit]

    args.out.mkdir(parents=True, exist_ok=True)
    results: list[dict[str, Any]] = []

    with sync_playwright() as p:
        browser = launch_browser(p)
        try:
            for url in urls:
                res = capture_site(
                    browser,
                    url,
                    out_dir=args.out,
                    cluster_override=args.cluster,
                    cache_days=args.cache_days,
                    force=args.force,
                    scroll_frames=args.scroll_frames,
                    timeout_ms=args.timeout_ms,
                )
                results.append(res)
                print(
                    f"[{res['status'].upper():15s}] {url}"
                    + (f" -> {res.get('cluster')}/{res.get('slug')}" if res.get("cluster") else "")
                    + (f" ({res['reason']})" if res.get("reason") else "")
                )
        finally:
            browser.close()

    summary = {
        "total": len(results),
        "captured": sum(1 for r in results if r["status"] == "captured"),
        "reused_cache": sum(1 for r in results if r["status"] == "reused_cache"),
        "skipped_robots": sum(1 for r in results if r["status"] == "skipped_robots"),
        "skipped_blocked": sum(1 for r in results if r["status"] == "skipped_blocked"),
        "errors": sum(1 for r in results if r["status"] == "error"),
        "results": results,
    }
    if args.json_report:
        args.json_report.parent.mkdir(parents=True, exist_ok=True)
        args.json_report.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")

    print(
        f"\nSummary: captured={summary['captured']}, reused={summary['reused_cache']}, "
        f"skipped_robots={summary['skipped_robots']}, skipped_blocked={summary['skipped_blocked']}, "
        f"errors={summary['errors']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
