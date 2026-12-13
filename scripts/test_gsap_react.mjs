import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const APP_SOURCE = `
import React, { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  FadeUp,
  ScaleReveal,
  ClipReveal,
  StaggerChildren,
  SplitTextReveal,
  ParallaxY,
  ScrollScaleScrub,
  PinnedHorizontal,
  MarqueeLoop,
  CountUp,
  Magnetic,
  BentoSpotlight,
  ScrollTrigger,
} from "./library/gsap/index";

(window as unknown as Record<string, unknown>).__GSAP_SCROLL_TRIGGER = ScrollTrigger;

function EffectsHarness() {
  const [mounted, setMounted] = useState(true);
  const [variant, setVariant] = useState(0);

  return (
    <div>
      <div style={{ position: "fixed", top: 8, right: 8, zIndex: 9999, display: "flex", gap: 8 }}>
        <button id="btn-mutate-props" onClick={() => setVariant((v) => v + 1)}>
          Mutate Props ({variant})
        </button>
        <button id="btn-unmount" onClick={() => setMounted(false)}>
          Unmount All
        </button>
      </div>

      <div id="effects-host">
        {mounted && (
          <>
            <section className="demo-block" id="sec-hero">
              <h1>React Effect.tsx Harness Hero</h1>
              <Magnetic
                className="magnetic-btn"
                strength={variant === 0 ? 0.4 : 0.55}
                duration={0.15}
              >
                <span id="fx-magnetic-label">Magnetic CTA</span>
              </Magnetic>
              <BentoSpotlight
                className="spotlight-card"
                radius={variant === 0 ? 280 : 360}
                color={variant === 0 ? "rgba(255,255,255,0.10)" : "rgba(120,180,255,0.16)"}
              >
                <span id="fx-spotlight-label">Bento Spotlight Card</span>
              </BentoSpotlight>
            </section>

            <section className="demo-block" id="sec-fade-up">
              <FadeUp className="box fx-fade-up" y={variant === 0 ? 30 : 48} duration={0.2}>
                Fade Up Content
              </FadeUp>
            </section>

            <section className="demo-block" id="sec-scale-reveal">
              <ScaleReveal className="box fx-scale-reveal" scale={variant === 0 ? 0.92 : 0.88} duration={0.2}>
                Scale Reveal Content
              </ScaleReveal>
            </section>

            <section className="demo-block" id="sec-clip-reveal">
              <ClipReveal
                className="box fx-clip-reveal"
                direction={variant === 0 ? "up" : "left"}
                duration={0.2}
              >
                Clip Reveal Content
              </ClipReveal>
            </section>

            <section className="demo-block" id="sec-stagger">
              <StaggerChildren
                className="grid fx-stagger"
                stagger={variant === 0 ? 0.04 : 0.06}
                duration={0.2}
              >
                <div className="box stagger-item">Card 1</div>
                <div className="box stagger-item">Card 2</div>
                <div className="box stagger-item">Card 3</div>
              </StaggerChildren>
            </section>

            <section className="demo-block" id="sec-split-text">
              <SplitTextReveal
                as="h2"
                className="fx-split-text"
                mode={variant === 0 ? "words" : "chars"}
                duration={0.2}
                stagger={0.015}
              >
                Precision Typography Built For Speed
              </SplitTextReveal>
            </section>

            <section className="demo-block" id="sec-parallax">
              <ParallaxY className="box fx-parallax" speed={variant === 0 ? -80 : -110} scrub={0.1}>
                Parallax Layer
              </ParallaxY>
            </section>

            <section className="demo-block" id="sec-scale-scrub">
              <ScrollScaleScrub
                className="box fx-scale-scrub"
                fromScale={variant === 0 ? 0.85 : 0.8}
                toScale={1}
                scrub={0.1}
              >
                Scroll Scale Scrub Showcase
              </ScrollScaleScrub>
            </section>

            <PinnedHorizontal
              className="demo-block fx-pinned"
              scrub={0.1}
              endMultiplier={variant === 0 ? 0.5 : 0.6}
            >
              <div className="pin-track" data-gsap-track="true">
                <div className="pin-card">Slide 1</div>
                <div className="pin-card">Slide 2</div>
                <div className="pin-card">Slide 3</div>
                <div className="pin-card">Slide 4</div>
                <div className="pin-card">Slide 5</div>
              </div>
            </PinnedHorizontal>

            <section className="demo-block" id="sec-marquee">
              <MarqueeLoop
                className="fx-marquee"
                duration={variant === 0 ? 10 : 14}
                direction={variant === 0 ? "left" : "right"}
                pauseOnHover={true}
              >
                <span className="marquee-pill">GSAP 3.15.1</span>
                <span className="marquee-pill">ScrollTrigger</span>
                <span className="marquee-pill">SplitText</span>
                <span className="marquee-pill">WebWeaver</span>
              </MarqueeLoop>
            </section>

            <section className="demo-block" id="sec-count-up">
              <CountUp
                as="div"
                className="box fx-count-up"
                target={variant === 0 ? 12450 : 25000}
                duration={0.25}
                prefix="$"
                suffix="+"
              />
            </section>

            <section className="demo-block" id="sec-footer">
              <p>End of React harness</p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

const params = new URLSearchParams(window.location.search);
const useStrict = params.get("strict") === "1";
const rootEl = document.getElementById("root")!;
const root = createRoot(rootEl);
root.render(useStrict ? <StrictMode><EffectsHarness /></StrictMode> : <EffectsHarness />);
`;

async function bundleReactHarness() {
  const result = await build({
    stdin: {
      contents: APP_SOURCE,
      resolveDir: ROOT_DIR,
      sourcefile: "react-harness.tsx",
      loader: "tsx",
    },
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    target: ["es2022"],
    define: {
      "process.env.NODE_ENV": '"development"',
    },
  });
  return result.outputFiles[0].text;
}

function buildHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WebWeaver React Effect.tsx Browser Harness</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, sans-serif;
      background: #0b0d12;
      color: #f4f6fb;
    }
    section.demo-block, .demo-block {
      min-height: 520px;
      padding: 64px 32px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 16px;
    }
    section#sec-hero {
      min-height: 980px;
    }
    .box {
      padding: 32px;
      border-radius: 16px;
      background: #171c28;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
    .pin-track {
      display: flex;
      gap: 24px;
      width: max-content;
    }
    .pin-card {
      width: 480px;
      height: 260px;
      border-radius: 16px;
      background: #1e2638;
      padding: 24px;
      flex-shrink: 0;
    }
    .marquee-pill {
      padding: 12px 24px;
      margin-right: 24px;
      border-radius: 999px;
      background: #1d2436;
      white-space: nowrap;
    }
    .magnetic-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 220px;
      height: 60px;
      border-radius: 999px;
      background: #4f46e5;
      color: #fff;
      font-weight: 600;
      cursor: pointer;
    }
    .spotlight-card {
      position: relative;
      height: 220px;
      border-radius: 20px;
      background: #151a26;
      padding: 32px;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
  </style>
</head>
<body>
  <div id="root"></div>
  <script src="/app.js"></script>
</body>
</html>`;
}

function startServer(bundleJs, html) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      if (urlPath === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }
      if (urlPath === "/") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }
      if (urlPath === "/app.js") {
        res.writeHead(200, { "content-type": "application/javascript; charset=utf-8" });
        res.end(bundleJs);
        return;
      }
      res.writeHead(404);
      res.end("Not found");
    });

    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true });
  } catch (primaryErr) {
    for (const channel of ["chrome", "msedge"]) {
      try {
        return await chromium.launch({ headless: true, channel });
      } catch {
        // try next channel
      }
    }
    throw primaryErr;
  }
}

async function scrollEntirePage(page) {
  const totalHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = 380;
  for (let y = 0; y <= totalHeight; y += step) {
    await page.evaluate((pos) => window.scrollTo(0, pos), y);
    await page.waitForTimeout(70);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(450);
}

async function runLifecycleSuite(browser, baseUrl, { strictMode }) {
  const modeLabel = strictMode ? "React StrictMode" : "React Normal Mode";
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "no-preference",
    hasTouch: false,
  });
  const page = await context.newPage();
  const runtimeErrors = [];
  page.on("pageerror", (err) => runtimeErrors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      runtimeErrors.push(`console.error: ${msg.text()}`);
    }
  });

  await page.goto(`${baseUrl}${strictMode ? "/?strict=1" : "/"}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(250);

  // 1. Pre-animation assertions (at scrollY = 0)
  const pre = await page.evaluate(() => {
    const ST = window.__GSAP_SCROLL_TRIGGER;
    const opacityOf = (sel) => parseFloat(getComputedStyle(document.querySelector(sel)).opacity);
    const clipComputed = getComputedStyle(document.querySelector(".fx-clip-reveal")).clipPath;
    const splitVisual = document.querySelector(".fx-split-text [data-gsap-split-visual='true']");
    const splitTokens = splitVisual
      ? Array.from(splitVisual.querySelectorAll("div, span")).filter((n) => n.style.opacity !== "")
      : [];
    const spotEl = document.querySelector(".spotlight-card");
    const cloneEl = document.querySelector(".fx-marquee [data-gsap-marquee-clone='true']");
    return {
      triggerCount: ST.getAll().length,
      fadeUpOpacity: opacityOf(".fx-fade-up"),
      scaleRevealOpacity: opacityOf(".fx-scale-reveal"),
      clipComputed,
      staggerOpacities: Array.from(document.querySelectorAll(".fx-stagger .stagger-item")).map((n) =>
        parseFloat(getComputedStyle(n).opacity),
      ),
      splitSrCount: document.querySelectorAll(".fx-split-text [data-gsap-sr-only='true']").length,
      splitTokenOpacities: splitTokens.map((n) => parseFloat(getComputedStyle(n).opacity)),
      pinSpacers: document.querySelectorAll(".pin-spacer").length,
      marqueeCloneDisplay: cloneEl ? getComputedStyle(cloneEl).display : null,
      spotRadius: spotEl.style.getPropertyValue("--spot-radius"),
      spotOpacity: parseFloat(spotEl.style.getPropertyValue("--spot-opacity") || "NaN"),
    };
  });

  assert.equal(pre.triggerCount, 9, `[${modeLabel}] PRE: expected exactly 9 ScrollTriggers, got ${pre.triggerCount}`);
  assert.equal(pre.fadeUpOpacity, 0, `[${modeLabel}] PRE: FadeUp must start at opacity 0`);
  assert.equal(pre.scaleRevealOpacity, 0, `[${modeLabel}] PRE: ScaleReveal must start at opacity 0`);
  assert(pre.clipComputed.includes("inset("), `[${modeLabel}] PRE: ClipReveal must start clipped`);
  assert.deepEqual(pre.staggerOpacities, [0, 0, 0], `[${modeLabel}] PRE: StaggerChildren items must start at opacity 0`);
  assert.equal(pre.splitSrCount, 1, `[${modeLabel}] PRE: SplitTextReveal must have 1 SR-only span`);
  assert(
    pre.splitTokenOpacities.length > 0 && pre.splitTokenOpacities.every((o) => o === 0),
    `[${modeLabel}] PRE: SplitTextReveal tokens must start at opacity 0`,
  );
  assert.equal(pre.pinSpacers, 1, `[${modeLabel}] PRE: PinnedHorizontal must have exactly 1 pin-spacer`);
  assert.equal(pre.marqueeCloneDisplay, "flex", `[${modeLabel}] PRE: MarqueeLoop clone must be active (display: flex)`);
  assert.equal(pre.spotRadius, "280px", `[${modeLabel}] PRE: BentoSpotlight must initialize --spot-radius=280px`);
  assert.equal(pre.spotOpacity, 0, `[${modeLabel}] PRE: BentoSpotlight must initialize --spot-opacity=0`);

  // 2. Hover hero effects + scroll through entire page
  const magBox = await page.locator(".magnetic-btn").boundingBox();
  await page.mouse.move(magBox.x + magBox.width * 0.85, magBox.y + magBox.height * 0.85);
  await page.waitForTimeout(200);
  const magTransform = await page.evaluate(() => getComputedStyle(document.querySelector(".magnetic-btn")).transform);
  assert.notEqual(magTransform, "none", `[${modeLabel}] Magnetic must respond to pointermove`);

  const spotBox = await page.locator(".spotlight-card").boundingBox();
  await page.mouse.move(spotBox.x + 110, spotBox.y + 70);
  await page.waitForTimeout(250);
  const spotOpacityActive = await page.evaluate(() =>
    parseFloat(document.querySelector(".spotlight-card").style.getPropertyValue("--spot-opacity") || "0"),
  );
  assert(spotOpacityActive > 0.5, `[${modeLabel}] BentoSpotlight --spot-opacity must rise on hover`);

  await scrollEntirePage(page);

  const postScroll = await page.evaluate(() => ({
    fadeUpOpacity: parseFloat(getComputedStyle(document.querySelector(".fx-fade-up")).opacity),
    scaleRevealOpacity: parseFloat(getComputedStyle(document.querySelector(".fx-scale-reveal")).opacity),
    clipComputed: getComputedStyle(document.querySelector(".fx-clip-reveal")).clipPath,
    countText: document.querySelector(".fx-count-up").textContent.trim(),
  }));
  assert.equal(postScroll.fadeUpOpacity, 1, `[${modeLabel}] POST: FadeUp must reach opacity 1`);
  assert.equal(postScroll.scaleRevealOpacity, 1, `[${modeLabel}] POST: ScaleReveal must reach opacity 1`);
  assert.equal(postScroll.clipComputed, "none", `[${modeLabel}] POST: ClipReveal must clear clipPath`);
  assert.equal(postScroll.countText, "$12,450+", `[${modeLabel}] POST: CountUp must reach $12,450+`);

  // 3. Mutate props on all 12 components (tests revertOnUpdate: true — zero stacked ScrollTriggers)
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
  await page.click("#btn-mutate-props");
  await page.waitForTimeout(300);

  const afterPropChange = await page.evaluate(() => {
    const ST = window.__GSAP_SCROLL_TRIGGER;
    const spotEl = document.querySelector(".spotlight-card");
    const splitVisual = document.querySelector(".fx-split-text [data-gsap-split-visual='true']");
    return {
      triggerCount: ST.getAll().length,
      pinSpacers: document.querySelectorAll(".pin-spacer").length,
      splitSrCount: document.querySelectorAll(".fx-split-text [data-gsap-sr-only='true']").length,
      splitVisualDescendantCount: splitVisual ? splitVisual.querySelectorAll("*").length : 0,
      spotRadius: spotEl.style.getPropertyValue("--spot-radius"),
    };
  });

  assert.equal(
    afterPropChange.triggerCount,
    9,
    `[${modeLabel}] PROP CHANGE: revertOnUpdate must prevent stacked ScrollTriggers (expected 9, got ${afterPropChange.triggerCount})`,
  );
  assert.equal(
    afterPropChange.pinSpacers,
    1,
    `[${modeLabel}] PROP CHANGE: must keep exactly 1 pin-spacer (got ${afterPropChange.pinSpacers})`,
  );
  assert.equal(afterPropChange.splitSrCount, 1, `[${modeLabel}] PROP CHANGE: SplitTextReveal must keep 1 SR-only span`);
  assert(
    afterPropChange.splitVisualDescendantCount > 10,
    `[${modeLabel}] PROP CHANGE: SplitTextReveal mode="chars" should split characters cleanly`,
  );
  assert.equal(
    afterPropChange.spotRadius,
    "360px",
    `[${modeLabel}] PROP CHANGE: BentoSpotlight must apply updated --spot-radius=360px`,
  );

  await scrollEntirePage(page);
  const afterPropScrollCount = await page.evaluate(() => document.querySelector(".fx-count-up").textContent.trim());
  assert.equal(afterPropScrollCount, "$25,000+", `[${modeLabel}] PROP CHANGE: CountUp must reach updated $25,000+`);

  // 4. Unmount all 12 components and verify zero leaks
  await page.click("#btn-unmount");
  await page.waitForTimeout(200);

  const afterUnmount = await page.evaluate(() => {
    const ST = window.__GSAP_SCROLL_TRIGGER;
    const host = document.querySelector("#effects-host");
    return {
      triggerCount: ST.getAll().length,
      hostChildCount: host ? host.children.length : -1,
      pinSpacers: document.querySelectorAll(".pin-spacer").length,
      srOnlyNodes: document.querySelectorAll("[data-gsap-sr-only]").length,
      splitVisualNodes: document.querySelectorAll("[data-gsap-split-visual]").length,
      marqueeClones: document.querySelectorAll("[data-gsap-marquee-clone]").length,
    };
  });

  assert.equal(
    afterUnmount.triggerCount,
    0,
    `[${modeLabel}] UNMOUNT: expected 0 leftover ScrollTriggers, got ${afterUnmount.triggerCount}`,
  );
  assert.equal(
    afterUnmount.hostChildCount,
    0,
    `[${modeLabel}] UNMOUNT: expected 0 leftover DOM nodes in #effects-host, got ${afterUnmount.hostChildCount}`,
  );
  assert.equal(afterUnmount.pinSpacers, 0, `[${modeLabel}] UNMOUNT: expected 0 leftover .pin-spacer nodes`);
  assert.equal(afterUnmount.srOnlyNodes, 0, `[${modeLabel}] UNMOUNT: expected 0 leftover SR-only nodes`);
  assert.equal(afterUnmount.splitVisualNodes, 0, `[${modeLabel}] UNMOUNT: expected 0 leftover split visual nodes`);
  assert.equal(afterUnmount.marqueeClones, 0, `[${modeLabel}] UNMOUNT: expected 0 leftover marquee clones`);
  assert.deepEqual(
    runtimeErrors,
    [],
    `[${modeLabel}] had runtime console/page errors: ${runtimeErrors.join("; ")}`,
  );

  await context.close();
  console.log(`PASS  ${modeLabel} (mount -> pre-state -> scroll -> prop change -> unmount, 0 leaks)`);
}

async function main() {
  const bundleJs = await bundleReactHarness();
  const html = buildHtml();
  const { server, baseUrl } = await startServer(bundleJs, html);

  let browser;
  try {
    browser = await launchBrowser();
    await runLifecycleSuite(browser, baseUrl, { strictMode: false });
    await runLifecycleSuite(browser, baseUrl, { strictMode: true });
    console.log("\nALL React Effect.tsx browser lifecycle tests PASSED.");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("\nReact Effect.tsx browser tests FAILED:");
  console.error(err);
  process.exit(1);
});
