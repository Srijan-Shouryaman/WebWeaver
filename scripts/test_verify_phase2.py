#!/usr/bin/env python3
"""Automated positive + negative verification suite for Phase 2 templates and `verify_phase2.py`."""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT_DIR / "scripts"))

from verify_phase2 import verify_project  # noqa: E402


def scaffold(slug: str, template: str, effects: list[str], out_dir: Path) -> None:
    cmd = [
        "node",
        str(ROOT_DIR / "scripts" / "scaffold_project.mjs"),
        "--slug",
        slug,
        "--template",
        template,
        "--out",
        str(out_dir),
    ]
    if effects:
        cmd.extend(["--effects", ",".join(effects)])
    res = subprocess.run(cmd, cwd=ROOT_DIR, capture_output=True, text=True, check=False)
    assert res.returncode == 0, f"scaffold_project failed:\n{res.stdout}\n{res.stderr}"


def assert_fails_with(project_dir: Path, expected_substring: str, label: str) -> None:
    res = verify_project(project_dir, skip_build=True)
    assert not res["ok"], f"[{label}] Expected verify_project to FAIL, but it passed!"
    joined = "\n".join(res["errors"])
    assert expected_substring in joined, (
        f"[{label}] Expected error containing {expected_substring!r}, got:\n{joined}"
    )
    print(f"PASS  Negative check caught: {label}")


def run_negative_suite(base_tmp: Path) -> None:
    def make_clean_copy(name: str) -> Path:
        dest = base_tmp / f"neg-{name}"
        scaffold(f"neg-{name}", "vite-react", ["fade-up", "parallax-y"], dest)
        clean = verify_project(dest, skip_build=True)
        assert clean["ok"], f"Clean scaffold should pass static checks: {clean['errors']}"
        return dest

    # 1. next/* import inside shared/
    p1 = make_clean_copy("next-in-shared")
    hero = p1 / "src" / "shared" / "sections" / "LandingHeroSection.tsx"
    hero.write_text('import Link from "next/link";\n' + hero.read_text(encoding="utf-8"), encoding="utf-8")
    assert_fails_with(p1, "Forbidden `next/*` import inside `shared/`", "next/* inside shared/")

    # 2. framer-motion dependency + import
    p2 = make_clean_copy("framer-motion")
    pkg = json.loads((p2 / "package.json").read_text(encoding="utf-8"))
    pkg["dependencies"]["framer-motion"] = "^11.0.0"
    (p2 / "package.json").write_text(json.dumps(pkg, indent=2), encoding="utf-8")
    assert_fails_with(p2, "framer-motion", "framer-motion package banned")

    # 3. Unapproved runtime dependency
    p3 = make_clean_copy("unapproved-dep")
    pkg = json.loads((p3 / "package.json").read_text(encoding="utf-8"))
    pkg["dependencies"]["@chakra-ui/react"] = "^3.0.0"
    (p3 / "package.json").write_text(json.dumps(pkg, indent=2), encoding="utf-8")
    assert_fails_with(p3, "Unapproved runtime dependency", "unapproved UI package")

    # 4. transition: all
    p4 = make_clean_copy("transition-all")
    css = p4 / "src" / "shared" / "styles" / "theme.css"
    css.write_text(css.read_text(encoding="utf-8") + "\n.bad { transition: all 200ms ease-out; }\n", encoding="utf-8")
    assert_fails_with(p4, "`transition: all` is forbidden", "transition: all")

    # 5. ease-in on UI transition
    p5 = make_clean_copy("ease-in")
    css = p5 / "src" / "shared" / "styles" / "theme.css"
    css.write_text(css.read_text(encoding="utf-8") + "\n.bad { transition: opacity 200ms ease-in; }\n", encoding="utf-8")
    assert_fails_with(p5, "`ease-in` on UI transitions is forbidden", "ease-in on UI")

    # 6. Ungated :hover outside @media (hover: hover)
    p6 = make_clean_copy("ungated-hover")
    css = p6 / "src" / "shared" / "styles" / "theme.css"
    css.write_text(css.read_text(encoding="utf-8") + "\n.card:hover { opacity: 0.85; }\n", encoding="utf-8")
    assert_fails_with(p6, "ungated `:hover` rule", "ungated :hover")

    # 7. GSAP layout-thrashing tween + quickTo
    p7 = make_clean_copy("gsap-layout")
    bad_ts = p7 / "src" / "routes" / "LandingPage.tsx"
    bad_ts.write_text(
        bad_ts.read_text(encoding="utf-8")
        + '\n// test\nconst fake = (gsap: any, el: any) => { gsap.to(el, { width: 320 }); gsap.quickTo(el, "left", { duration: 0.3 }); };\n',
        encoding="utf-8",
    )
    assert_fails_with(p7, "Forbidden GSAP tween layout-thrashing property 'width'", "GSAP layout prop width")
    assert_fails_with(p7, "Forbidden GSAP quickTo layout-thrashing property 'left'", "GSAP quickTo left")

    # 8. <img> missing width/height
    p8 = make_clean_copy("img-cls")
    lp = p8 / "src" / "routes" / "LandingPage.tsx"
    lp.write_text(
        lp.read_text(encoding="utf-8").replace("</main>", '<img src="/hero.webp" alt="Hero" /></main>'),
        encoding="utf-8",
    )
    assert_fails_with(p8, "<img> must declare explicit `width` and `height`", "<img> missing width/height")

    # 9. Non-webp generated asset + >1 image preload
    p9 = make_clean_copy("asset-rules")
    gen_dir = p9 / "public" / "generated"
    gen_dir.mkdir(parents=True, exist_ok=True)
    (gen_dir / "hero.png").write_bytes(b"fake-png")
    html = p9 / "index.html"
    html.write_text(
        html.read_text(encoding="utf-8").replace(
            "</head>",
            '<link rel="preload" as="image" href="/a.webp" /><link rel="preload" as="image" href="/b.webp" /></head>',
        ),
        encoding="utf-8",
    )
    assert_fails_with(p9, "generated image must be `.webp`", "non-.webp generated asset")
    assert_fails_with(p9, "Preload gate", ">1 image preload")

    # 10. Inner route importing GSAP effect
    p10 = make_clean_copy("inner-gsap")
    app_page = p10 / "src" / "routes" / "AppDashboardPage.tsx"
    app_page.write_text(
        'import { ParallaxY } from "../shared/effects/parallax-y/Effect";\n'
        + app_page.read_text(encoding="utf-8"),
        encoding="utf-8",
    )
    assert_fails_with(p10, "Surface B isolation violation", "inner route importing GSAP")


def run_positive_vite_build_and_next_static_suite(base_tmp: Path) -> None:
    # 1. Verify Next.js template passes static checks cleanly
    next_dir = base_tmp / "pos-next"
    scaffold("pos-next", "next-app", ["fade-up", "parallax-y"], next_dir)
    next_res = verify_project(next_dir, skip_build=True)
    assert next_res["ok"], f"Next.js template failed static checks:\n{next_res['errors']}"
    print("PASS  Next.js App Router template static + taste + isolation checks")

    # 2. Scaffold Vite+React project, wire real GSAP landing effects on LandingPage ONLY, build & verify chunks!
    vite_dir = base_tmp / "pos-vite"
    scaffold("pos-vite", "vite-react", ["fade-up", "parallax-y", "magnetic"], vite_dir)

    landing_page = vite_dir / "src" / "routes" / "LandingPage.tsx"
    landing_page.write_text(
        """import { useNavigate } from "react-router-dom";
import { SeoHead } from "../components/SeoHead";
import { FadeUp } from "../shared/effects/fade-up/Effect";
import { Magnetic } from "../shared/effects/magnetic/Effect";
import { ParallaxY } from "../shared/effects/parallax-y/Effect";
import { LandingHeroSection } from "../shared/sections/LandingHeroSection";

export default function LandingPage() {
  const navigate = useNavigate();
  return (
    <main>
      <SeoHead
        title="WebWeaver — Marketing Landing"
        description="Flashy marketing surface compiled from Frappe Builder Design IR."
      />
      <LandingHeroSection onPrimaryCta={() => navigate("/app")}>
        <ParallaxY speed={-40}>
          <Magnetic>
            <img src="/generated/hero-plate.webp" width={1200} height={720} alt="Hero visual" />
          </Magnetic>
        </ParallaxY>
      </LandingHeroSection>
      <FadeUp style={{ padding: "64px 24px", maxWidth: "1120px", margin: "0 auto" }}>
        <h2>Below-the-fold Feature Showcase</h2>
      </FadeUp>
    </main>
  );
}
""",
        encoding="utf-8",
    )
    gen_dir = vite_dir / "public" / "generated"
    gen_dir.mkdir(parents=True, exist_ok=True)
    (gen_dir / "hero-plate.webp").write_bytes(b"RIFF\x00\x00\x00\x00WEBPVP8 ")

    npm_cmd = shutil.which("npm.cmd") if sys.platform == "win32" else shutil.which("npm")
    npm_cmd = npm_cmd or "npm"
    npm_cache = base_tmp / ".npm-cache"
    install = subprocess.run(
        [npm_cmd, "install", "--cache", str(npm_cache)],
        cwd=vite_dir,
        capture_output=True,
        text=True,
        check=False,
    )
    assert install.returncode == 0, f"Vite template npm install failed:\n{install.stdout}\n{install.stderr}"

    full_res = verify_project(vite_dir, skip_build=False)
    assert full_res["ok"], f"Vite full build + verify_phase2 FAILED:\n{full_res['errors']}"

    assets_dir = vite_dir / "dist" / "assets"
    js_files = [p.name for p in assets_dir.glob("*.js")]
    assert any("landing-gsap-vendor" in n for n in js_files), f"Expected landing-gsap-vendor chunk in {js_files}"
    assert any(n.startswith("AppDashboardPage") for n in js_files), f"Expected AppDashboardPage chunk in {js_files}"
    print(f"PASS  Vite+React full tsc + vite build + chunk isolation ({len(js_files)} JS chunks verified)")


def main() -> int:
    # Put temporary workspace on D: (same drive as WebWeaver) to avoid tight C: temp space
    tmp_parent = ROOT_DIR / ".tmp-phase2-test"
    tmp_parent.mkdir(parents=True, exist_ok=True)
    base_tmp = Path(tempfile.mkdtemp(dir=tmp_parent))
    try:
        run_negative_suite(base_tmp)
        run_positive_vite_build_and_next_static_suite(base_tmp)
        print("\nALL Phase 2 verification gate tests PASSED.")
        return 0
    finally:
        shutil.rmtree(tmp_parent, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
