#!/usr/bin/env python3
"""0-Token Deterministic Phase 2 Verification Gate for WebWeaver.

Checks a compiled Phase 2 Vite+React or Next.js project for:
1. Package allowlist & zero banned motion libraries (framer-motion / motion).
2. TypeScript (`tsc --noEmit`) + production build (`npm run build`).
3. Static source scans:
   - Zero `next/*` imports inside `shared/` (`src/shared/`).
   - Zero `framer-motion` / `motion` imports anywhere.
   - Zero GSAP animations on layout-thrashing properties (`top`, `left`, `right`,
     `bottom`, `width`, `height`, `margin`, `padding`).
   - Taste Library rules:
     * Zero `transition: all` / `transition-all`.
     * Zero `ease-in` (non-`ease-in-out`) on UI transitions.
     * All CSS `:hover` rules gated inside `@media (hover: hover)`.
4. Inner-page GSAP chunk isolation (source scan + built chunk audit).
5. Asset & CLS hygiene:
   - Every `<img>` tag declares explicit `width` and `height`.
   - Every generated image in `assets/generated/` or `public/generated/` is `.webp`.
   - At most 1 `<link rel="preload" as="image">` (hero LCP image only).

Usage:
  python scripts/verify_phase2.py --project projects/my-site
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parents[1]
DEFAULT_ALLOWLIST = ROOT_DIR / "library" / "shadcn" / "allowlist.json"

FORBIDDEN_LAYOUT_PROPS = {
    "top",
    "left",
    "right",
    "bottom",
    "width",
    "height",
    "margin",
    "padding",
}

IGNORED_DIRS = {"node_modules", ".git", "dist", ".next", "build", ".cache", "catalog"}
CODE_EXTS = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"}
CSS_EXTS = {".css", ".scss"}

IMPORT_NEXT_RE = re.compile(
    r"""(?:from\s+["']next(?:/[^"']*)?["']|import\(\s*["']next(?:/[^"']*)?["']\s*\)|require\(\s*["']next(?:/[^"']*)?["']\s*\))"""
)
IMPORT_FORBIDDEN_MOTION_RE = re.compile(
    r"""(?:from\s+["'](?:framer-motion|motion(?:/[^"']*)?)["']|import\(\s*["'](?:framer-motion|motion(?:/[^"']*)?)["']\s*\)|require\(\s*["'](?:framer-motion|motion(?:/[^"']*)?)["']\s*\))"""
)
IMPORT_GSAP_OR_EFFECTS_RE = re.compile(
    r"""from\s+["'](?:gsap(?:/[^"']*)?|@gsap/react|[^"']*shared/effects/[^"']*)["']"""
)
TRANSITION_ALL_CSS_RE = re.compile(r"\btransition\s*:\s*all\b", re.IGNORECASE)
TRANSITION_ALL_JSX_RE = re.compile(
    r"""(?:transition\s*:\s*["']all\b|\btransition-all\b)"""
)
EASE_IN_CSS_RE = re.compile(
    r"(?:transition(?:-timing-function)?\s*:[^;\n]*\bease-in\b(?!-out))",
    re.IGNORECASE,
)
EASE_IN_JSX_RE = re.compile(
    r"""(?:transition\s*:\s*["'][^"']*\bease-in\b(?!-out)|className\s*=\s*["'`][^"'`]*\bease-in\b(?!-out))"""
)
IMG_TAG_RE = re.compile(r"<img\b([^>]*?)/?>", re.DOTALL | re.IGNORECASE)
PRELOAD_IMG_RE = re.compile(
    r"""<link\b[^>]*rel=["']preload["'][^>]*as=["']image["'][^>]*>|<link\b[^>]*as=["']image["'][^>]*rel=["']preload["'][^>]*>""",
    re.IGNORECASE,
)
GSAP_QUICKTO_RE = re.compile(
    r"""\.quickTo\(\s*[^,]+,\s*["']([a-zA-Z0-9_-]+)["']"""
)
GSAP_TWEEN_START_RE = re.compile(r"""\.(to|from|fromTo|set)\s*\(""")


def strip_css_comments(text: str) -> str:
    return re.sub(r"/\*[\s\S]*?\*/", lambda m: "\n" * m.group(0).count("\n"), text)


def strip_js_comments(text: str) -> str:
    text = re.sub(r"/\*[\s\S]*?\*/", lambda m: "\n" * m.group(0).count("\n"), text)
    text = re.sub(r"(?m)(^|[^:\\])//[^\n]*$", r"\1", text)
    return text


def iter_project_files(project_dir: Path) -> list[Path]:
    files: list[Path] = []
    for root, dirs, filenames in os.walk(project_dir):
        dirs[:] = [d for d in dirs if d not in IGNORED_DIRS]
        for fname in filenames:
            files.append(Path(root) / fname)
    return sorted(files)


def rel_str(path: Path, base: Path) -> str:
    return path.relative_to(base).as_posix()


def is_in_shared(rel_path: str) -> bool:
    parts = rel_path.split("/")
    return "shared" in parts


def is_inner_route_file(rel_path: str) -> bool:
    lower = rel_path.lower()
    if "/(app)/" in lower:
        return True
    name = Path(rel_path).name.lower()
    if "/routes/" in lower and (
        name.startswith("app")
        or name.startswith("dashboard")
        or name.startswith("settings")
        or name.startswith("account")
    ):
        return True
    if "/sections/" in lower and name.startswith("app"):
        return True
    return False


def check_package_json(project_dir: Path, allowlist: dict[str, Any], errors: list[str]) -> None:
    pkg_path = project_dir / "package.json"
    if not pkg_path.exists():
        errors.append("[package.json] Missing package.json in project root.")
        return

    pkg = json.loads(pkg_path.read_text(encoding="utf-8"))
    forbidden = set(allowlist.get("forbiddenPackages") or [])
    allowed_deps = set(allowlist.get("allowedUiPackages") or [])

    all_deps: dict[str, str] = {}
    all_deps.update(pkg.get("dependencies") or {})
    all_deps.update(pkg.get("devDependencies") or {})

    for dep in sorted(all_deps.keys()):
        if dep in forbidden:
            errors.append(f"[package.json] Forbidden motion/UI package installed: {dep!r}.")

    for dep in sorted((pkg.get("dependencies") or {}).keys()):
        if allowed_deps and dep not in allowed_deps:
            errors.append(
                f"[package.json] Unapproved runtime dependency {dep!r} (not in library/shadcn/allowlist.json)."
            )


def extract_top_level_object_keys(src: str, start_brace_idx: int) -> list[tuple[str, int]]:
    """Extract top-level property keys of a JS object literal starting at `{`."""
    keys: list[tuple[str, int]] = []
    n = len(src)
    i = start_brace_idx + 1
    depth = 1
    in_str: str | None = None
    expect_key = True

    while i < n and depth > 0:
        ch = src[i]
        if in_str:
            if ch == "\\" and i + 1 < n:
                i += 2
                continue
            if ch == in_str:
                in_str = None
            i += 1
            continue

        if ch in ("'", '"', "`"):
            if depth == 1 and expect_key:
                end_q = i + 1
                while end_q < n and src[end_q] != ch:
                    if src[end_q] == "\\":
                        end_q += 2
                    else:
                        end_q += 1
                key = src[i + 1 : end_q]
                after = end_q + 1
                while after < n and src[after].isspace():
                    after += 1
                if after < n and src[after] == ":":
                    keys.append((key, i))
                    expect_key = False
                    i = after + 1
                    continue
            in_str = ch
            i += 1
            continue

        if ch == "{":
            depth += 1
            i += 1
            continue
        if ch == "}":
            depth -= 1
            i += 1
            continue
        if depth == 1:
            if ch == ",":
                expect_key = True
                i += 1
                continue
            if expect_key and (ch.isalpha() or ch in ("_", "$")):
                m = re.match(r"[A-Za-z_$][A-Za-z0-9_$-]*", src[i:])
                if m:
                    key = m.group(0)
                    after = i + len(key)
                    while after < n and src[after].isspace():
                        after += 1
                    if after < n and src[after] in (":", ",", "}"):
                        keys.append((key, i))
                        expect_key = src[after] == ","
                        i = after + 1 if src[after] in (":", ",") else after
                        continue
        i += 1

    return keys


def find_call_arg_object_starts(src: str, open_paren_idx: int) -> list[int]:
    """Find starting `{` indices of top-level object literal arguments to a call."""
    starts: list[int] = []
    n = len(src)
    i = open_paren_idx + 1
    paren_depth = 1
    brace_depth = 0
    in_str: str | None = None
    arg_idx = 0
    seen_non_ws_in_arg = False

    while i < n and paren_depth > 0:
        ch = src[i]
        if in_str:
            if ch == "\\" and i + 1 < n:
                i += 2
                continue
            if ch == in_str:
                in_str = None
            i += 1
            continue
        if ch in ("'", '"', "`"):
            in_str = ch
            seen_non_ws_in_arg = True
            i += 1
            continue
        if ch == "(":
            paren_depth += 1
        elif ch == ")":
            paren_depth -= 1
        elif ch == "{":
            if paren_depth == 1 and brace_depth == 0 and not seen_non_ws_in_arg and arg_idx >= 1:
                starts.append(i)
            brace_depth += 1
            seen_non_ws_in_arg = True
        elif ch == "}":
            brace_depth = max(0, brace_depth - 1)
        elif ch == "," and paren_depth == 1 and brace_depth == 0:
            arg_idx += 1
            seen_non_ws_in_arg = False
        elif not ch.isspace():
            seen_non_ws_in_arg = True
        i += 1
    return starts


def scan_gsap_layout_props(rel: str, raw_text: str, errors: list[str]) -> None:
    cleaned = strip_js_comments(raw_text)
    for m in GSAP_QUICKTO_RE.finditer(cleaned):
        prop = m.group(1)
        if prop in FORBIDDEN_LAYOUT_PROPS:
            line = cleaned[: m.start()].count("\n") + 1
            errors.append(
                f"[{rel}:{line}] Forbidden GSAP quickTo layout-thrashing property {prop!r}."
            )

    for m in GSAP_TWEEN_START_RE.finditer(cleaned):
        method = m.group(1)
        # Only inspect if preceded by gsap or timeline identifier (avoid Set.from / Array.from)
        prefix = cleaned[max(0, m.start() - 24) : m.start()]
        if re.search(r"\b(?:Array|Buffer|Set|Object|Promise)\s*$", prefix):
            continue
        obj_starts = find_call_arg_object_starts(cleaned, m.end() - 1)
        target_objs = obj_starts[:2] if method == "fromTo" else obj_starts[:1]
        for brace_idx in target_objs:
            for key, key_pos in extract_top_level_object_keys(cleaned, brace_idx):
                if key == "scrollTrigger":
                    continue
                if key in FORBIDDEN_LAYOUT_PROPS:
                    line = cleaned[:key_pos].count("\n") + 1
                    errors.append(
                        f"[{rel}:{line}] Forbidden GSAP tween layout-thrashing property {key!r}."
                    )


def scan_css_file(rel: str, raw_text: str, errors: list[str]) -> None:
    cleaned = strip_css_comments(raw_text)

    for m in TRANSITION_ALL_CSS_RE.finditer(cleaned):
        line = cleaned[: m.start()].count("\n") + 1
        errors.append(f"[{rel}:{line}] Taste gate: `transition: all` is forbidden; list explicit properties.")

    for m in EASE_IN_CSS_RE.finditer(cleaned):
        line = cleaned[: m.start()].count("\n") + 1
        errors.append(f"[{rel}:{line}] Taste gate: `ease-in` on UI transitions is forbidden; use `var(--ease-out)` or `ease-out`.")

    # Track @media nesting so every `:hover` selector must live inside `@media (... hover: hover ...)`
    block_stack: list[tuple[str, bool]] = []
    buf = ""
    buf_start = 0

    for idx, ch in enumerate(cleaned):
        if ch == "{":
            header = buf.strip()
            is_hover_media = bool(
                header.lower().startswith("@media") and re.search(r"hover\s*:\s*hover", header, re.IGNORECASE)
            )
            parent_hover_gated = any(flag for _, flag in block_stack)
            if ":hover" in header and not (is_hover_media or parent_hover_gated):
                line = cleaned[:buf_start].count("\n") + 1
                errors.append(
                    f"[{rel}:{line}] Taste gate: ungated `:hover` rule ({header!r}); wrap in `@media (hover: hover) and (pointer: fine)`."
                )
            block_stack.append((header, is_hover_media))
            buf = ""
            buf_start = idx + 1
        elif ch == "}":
            if block_stack:
                block_stack.pop()
            buf = ""
            buf_start = idx + 1
        elif ch == ";":
            buf = ""
            buf_start = idx + 1
        else:
            if not buf and ch.isspace():
                buf_start = idx + 1
            else:
                buf += ch


def scan_code_file(rel: str, raw_text: str, errors: list[str]) -> int:
    """Scan TS/TSX/JS/JSX file and return count of `<link rel='preload' as='image'>`."""
    cleaned = strip_js_comments(raw_text)

    if is_in_shared(rel) and IMPORT_NEXT_RE.search(cleaned):
        errors.append(f"[{rel}] Forbidden `next/*` import inside `shared/`. Keep `shared/` framework-agnostic.")

    if IMPORT_FORBIDDEN_MOTION_RE.search(cleaned):
        errors.append(f"[{rel}] Forbidden `framer-motion`/`motion` import. Use GSAP 3.15.1 or CSS transitions.")

    if is_inner_route_file(rel) and IMPORT_GSAP_OR_EFFECTS_RE.search(cleaned):
        errors.append(
            f"[{rel}] Surface B isolation violation: inner app route/section imports GSAP or landing effects."
        )

    scan_gsap_layout_props(rel, raw_text, errors)

    for m in TRANSITION_ALL_JSX_RE.finditer(cleaned):
        line = cleaned[: m.start()].count("\n") + 1
        errors.append(f"[{rel}:{line}] Taste gate: `transition: all` / `transition-all` is forbidden.")

    for m in EASE_IN_JSX_RE.finditer(cleaned):
        line = cleaned[: m.start()].count("\n") + 1
        errors.append(f"[{rel}:{line}] Taste gate: `ease-in` on UI transitions is forbidden; use `ease-out`.")

    for m in IMG_TAG_RE.finditer(cleaned):
        attrs = m.group(1)
        has_w = bool(re.search(r"\bwidth\s*=", attrs))
        has_h = bool(re.search(r"\bheight\s*=", attrs))
        if not (has_w and has_h):
            line = cleaned[: m.start()].count("\n") + 1
            errors.append(
                f"[{rel}:{line}] Asset/CLS gate: <img> must declare explicit `width` and `height` attributes."
            )

    return len(PRELOAD_IMG_RE.findall(cleaned))


def check_generated_assets(project_dir: Path, errors: list[str]) -> None:
    allowed_meta = {".json", ".md", ".txt", ".gitkeep"}
    for candidate in (project_dir / "assets" / "generated", project_dir / "public" / "generated"):
        if not candidate.exists():
            continue
        for p in sorted(candidate.rglob("*")):
            if p.is_dir():
                continue
            ext = p.suffix.lower()
            if ext in allowed_meta:
                continue
            if ext != ".webp":
                errors.append(
                    f"[{rel_str(p, project_dir)}] Asset gate: generated image must be `.webp`, found {ext!r}."
                )


def run_build_gate(project_dir: Path, errors: list[str]) -> None:
    npm_cmd = shutil.which("npm.cmd") if sys.platform == "win32" else shutil.which("npm")
    npm_cmd = npm_cmd or "npm"
    pkg = json.loads((project_dir / "package.json").read_text(encoding="utf-8"))
    scripts = pkg.get("scripts") or {}

    if "typecheck" in scripts:
        tc = subprocess.run(
            [npm_cmd, "run", "typecheck"],
            cwd=project_dir,
            capture_output=True,
            text=True,
            check=False,
        )
        if tc.returncode != 0:
            errors.append(f"[typecheck] `npm run typecheck` failed:\n{(tc.stdout + tc.stderr).strip()}")

    if "build" in scripts:
        bld = subprocess.run(
            [npm_cmd, "run", "build"],
            cwd=project_dir,
            capture_output=True,
            text=True,
            check=False,
        )
        if bld.returncode != 0:
            errors.append(f"[build] `npm run build` failed:\n{(bld.stdout + bld.stderr).strip()}")


def check_built_bundle_isolation(project_dir: Path, errors: list[str]) -> None:
    chunk_dirs = [
        project_dir / "dist" / "assets",
        project_dir / ".next" / "static" / "chunks" / "app" / "(app)",
    ]
    gsap_signatures = (
        "landing-gsap-vendor",
        "landing-effects",
        "ScrollTrigger",
        "SplitText",
        "gsap.registerPlugin",
    )
    for cdir in chunk_dirs:
        if not cdir.exists():
            continue
        for js_file in sorted(cdir.rglob("*.js")):
            name_lower = js_file.name.lower()
            is_inner_chunk = (
                "(app)" in rel_str(js_file, project_dir).lower()
                or name_lower.startswith("app")
                or name_lower.startswith("dashboard")
                or name_lower.startswith("settings")
            )
            if not is_inner_chunk:
                continue
            content = js_file.read_text(encoding="utf-8", errors="ignore")
            hits = [sig for sig in gsap_signatures if sig in content]
            if hits:
                errors.append(
                    f"[{rel_str(js_file, project_dir)}] Bundle chunk isolation failed: inner route chunk references GSAP/landing effects ({', '.join(hits)})."
                )


def verify_project(
    project_dir: Path,
    *,
    allowlist_path: Path = DEFAULT_ALLOWLIST,
    skip_build: bool = False,
) -> dict[str, Any]:
    errors: list[str] = []
    allowlist = (
        json.loads(allowlist_path.read_text(encoding="utf-8"))
        if allowlist_path.exists()
        else {}
    )

    check_package_json(project_dir, allowlist, errors)

    preload_count = 0
    for fpath in iter_project_files(project_dir):
        rel = rel_str(fpath, project_dir)
        ext = fpath.suffix.lower()
        try:
            text = fpath.read_text(encoding="utf-8")
        except Exception:
            continue

        if ext in CSS_EXTS:
            scan_css_file(rel, text, errors)
        elif ext in CODE_EXTS:
            preload_count += scan_code_file(rel, text, errors)
        elif ext == ".html":
            preload_count += len(PRELOAD_IMG_RE.findall(text))
            for m in IMG_TAG_RE.finditer(text):
                attrs = m.group(1)
                if not (re.search(r"\bwidth\s*=", attrs) and re.search(r"\bheight\s*=", attrs)):
                    line = text[: m.start()].count("\n") + 1
                    errors.append(
                        f"[{rel}:{line}] Asset/CLS gate: <img> must declare explicit `width` and `height`."
                    )

    if preload_count > 1:
        errors.append(
            f"[assets] Preload gate: found {preload_count} `<link rel='preload' as='image'>` tags; preload only the hero LCP image (max 1)."
        )

    check_generated_assets(project_dir, errors)

    if not skip_build:
        run_build_gate(project_dir, errors)
    check_built_bundle_isolation(project_dir, errors)

    return {
        "project": str(project_dir),
        "ok": len(errors) == 0,
        "error_count": len(errors),
        "errors": errors,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="WebWeaver Phase 2 Deterministic Gate")
    parser.add_argument("--project", type=Path, required=True, help="Compiled project root")
    parser.add_argument("--allowlist", type=Path, default=DEFAULT_ALLOWLIST)
    parser.add_argument("--skip-build", action="store_true", help="Run static/asset/chunk checks without invoking tsc/build")
    parser.add_argument("--json", action="store_true", help="Emit JSON result")
    args = parser.parse_args(argv)

    result = verify_project(
        args.project.resolve(),
        allowlist_path=args.allowlist.resolve(),
        skip_build=args.skip_build,
    )
    if args.json:
        print(json.dumps(result, indent=2))
    elif result["ok"]:
        print(f"OK  Phase 2 verification PASSED for {result['project']}")
    else:
        print(f"Phase 2 verification FAILED ({result['error_count']} error(s)):", file=sys.stderr)
        for err in result["errors"]:
            print(f"  - {err}", file=sys.stderr)
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
