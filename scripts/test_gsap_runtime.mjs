import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const LIBRARY_DIR = path.join(ROOT_DIR, "library", "gsap");
const GSAP_DIST_DIR = path.join(ROOT_DIR, "node_modules", "gsap", "dist");
const DEFAULT_MCP_GSAP_PY = path.resolve(
  ROOT_DIR,
  "..",
  "frappe-builder-mcp",
  "src",
  "frappe_builder_mcp",
  "gsap.py",
);

const FALLBACK_RUNTIME_JS = `(function () {
  var DEFAULT_MQ = "(prefers-reduced-motion: no-preference)";

  function bootFbmcpGsap() {
    if (typeof window.gsap === "undefined") {
      return;
    }
    var gsap = window.gsap;
    if (typeof window.ScrollTrigger !== "undefined") {
      gsap.registerPlugin(window.ScrollTrigger);
    }
    if (typeof window.SplitText !== "undefined") {
      gsap.registerPlugin(window.SplitText);
    }
    var registry = window.__FBMCP_GSAP_EFFECTS || {};
    var nodes = document.querySelectorAll("[data-gsap]");
    if (!nodes.length) {
      return;
    }

    if (window.__FBMCP_GSAP_MM && typeof window.__FBMCP_GSAP_MM.revert === "function") {
      window.__FBMCP_GSAP_MM.revert();
    }

    var mm = gsap.matchMedia();
    window.__FBMCP_GSAP_MM = mm;

    var groups = {};
    var groupOrder = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var effectId = (el.getAttribute("data-gsap") || "").trim();
      var entry = registry[effectId];
      var runner = null;
      var mq = DEFAULT_MQ;
      if (typeof entry === "function") {
        runner = entry;
      } else if (entry && typeof entry.run === "function") {
        runner = entry.run;
        if (typeof entry.mediaQuery === "string" && entry.mediaQuery.trim()) {
          mq = entry.mediaQuery.trim();
        }
      }
      if (!runner) {
        continue;
      }
      if (!groups[mq]) {
        groups[mq] = [];
        groupOrder.push(mq);
      }
      groups[mq].push({ el: el, runner: runner });
    }

    for (var g = 0; g < groupOrder.length; g++) {
      (function (query, items) {
        mm.add(query, function () {
          var cleanups = [];
          for (var j = 0; j < items.length; j++) {
            var item = items[j];
            var opts = {};
            var rawOpts = item.el.getAttribute("data-gsap-opts");
            if (rawOpts) {
              try {
                var parsed = JSON.parse(rawOpts);
                if (parsed && typeof parsed === "object") {
                  opts = parsed;
                }
              } catch (_err) {
                opts = {};
              }
            }
            var teardown = item.runner(item.el, opts, gsap);
            if (typeof teardown === "function") {
              cleanups.push(teardown);
            }
          }
          return function () {
            for (var k = cleanups.length - 1; k >= 0; k--) {
              try {
                cleanups[k]();
              } catch (_err) {
                /* ignore teardown errors */
              }
            }
          };
        });
      })(groupOrder[g], groups[groupOrder[g]]);
    }

    if (window.ScrollTrigger && typeof window.ScrollTrigger.refresh === "function") {
      window.ScrollTrigger.refresh();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootFbmcpGsap, { once: true });
  } else {
    bootFbmcpGsap();
  }
})();`;

function loadRuntimeJs() {
  const mcpGsapPy = process.env.FBMCP_GSAP_PY || DEFAULT_MCP_GSAP_PY;
  if (fs.existsSync(mcpGsapPy)) {
    const content = fs.readFileSync(mcpGsapPy, "utf-8");
    const match = content.match(/GSAP_RUNTIME_JS\s*=\s*"""([\s\S]*?)"""/);
    if (match && match[1]) {
      return { source: mcpGsapPy, code: match[1] };
    }
  }
  return { source: "embedded-fallback", code: FALLBACK_RUNTIME_JS };
}

function buildDemoBundle() {
  const effectDirs = fs
    .readdirSync(LIBRARY_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
    .map((d) => d.name)
    .sort();

  const parts = [];
  for (const id of effectDirs) {
    const previewPath = path.join(LIBRARY_DIR, id, "preview.js");
    parts.push(`/* effect: ${id} */\n${fs.readFileSync(previewPath, "utf-8")}`);
  }
  const runtime = loadRuntimeJs();
  parts.push(`/* runtime: ${runtime.source} */\n${runtime.code}`);
  return { bundleJs: parts.join("\n\n"), effectIds: effectDirs, runtimeSource: runtime.source };
}

function buildDemoHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WebWeaver GSAP 3.15.1 Runtime Verification</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, sans-serif;
      background: #0b0d12;
      color: #f4f6fb;
    }
    section.demo-block {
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
    @media (max-width: 767px) {
      .pin-track {
        flex-direction: column;
        width: 100%;
      }
      .pin-card {
        width: 100%;
      }
    }
    .marquee-track {
      display: flex;
      gap: 24px;
      padding-right: 24px;
    }
    .marquee-pill {
      padding: 12px 24px;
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
      background:
        radial-gradient(
          var(--spot-radius, 320px) circle at var(--spot-x, 0px) var(--spot-y, 0px),
          var(--spot-color, rgba(255,255,255,0.10)),
          transparent 65%
        ),
        #151a26;
      padding: 32px;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
  </style>
  <script src="/gsap/gsap.min.js" defer></script>
  <script src="/gsap/ScrollTrigger.min.js" defer></script>
  <script src="/gsap/SplitText.min.js" defer></script>
  <script src="/bundle.js" defer></script>
</head>
<body>
  <section class="demo-block" id="sec-hero">
    <h1>WebWeaver GSAP Harness Hero (LCP Safe)</h1>
    <div id="fx-magnetic" class="magnetic-btn" data-gsap="magnetic" data-gsap-opts='{"strength": 0.4, "duration": 0.15}'>
      Magnetic CTA
    </div>
    <div id="fx-bento-spotlight" class="spotlight-card" data-gsap="bento-spotlight" data-gsap-opts='{"radius": 280}'>
      Bento Spotlight Interactive Card
    </div>
  </section>

  <section class="demo-block" id="sec-fade-up">
    <div id="fx-fade-up" class="box" data-gsap="fade-up" data-gsap-opts='{"y": 30, "duration": 0.25}'>
      Fade Up Content
    </div>
  </section>

  <section class="demo-block" id="sec-scale-reveal">
    <div id="fx-scale-reveal" class="box" data-gsap="scale-reveal" data-gsap-opts='{"scale": 0.92, "duration": 0.25}'>
      Scale Reveal Content
    </div>
  </section>

  <section class="demo-block" id="sec-clip-reveal">
    <div id="fx-clip-reveal" class="box" data-gsap="clip-reveal" data-gsap-opts='{"direction": "up", "duration": 0.25}'>
      Clip Reveal Content
    </div>
  </section>

  <section class="demo-block" id="sec-stagger">
    <div id="fx-stagger" class="grid" data-gsap="stagger-children" data-gsap-opts='{"stagger": 0.04, "duration": 0.2}'>
      <div class="box stagger-item">Card 1</div>
      <div class="box stagger-item">Card 2</div>
      <div class="box stagger-item">Card 3</div>
    </div>
  </section>

  <section class="demo-block" id="sec-split-text">
    <h2 id="fx-split-text" data-gsap="split-text" data-gsap-opts='{"mode": "words", "duration": 0.2, "stagger": 0.02}'>
      Precision Typography Built For Speed
    </h2>
  </section>

  <section class="demo-block" id="sec-parallax">
    <div id="fx-parallax" class="box" data-gsap="parallax-y" data-gsap-opts='{"speed": -80, "scrub": 0.1}'>
      Parallax Layer
    </div>
  </section>

  <section class="demo-block" id="sec-scale-scrub">
    <div id="fx-scale-scrub" class="box" data-gsap="scroll-scale-scrub" data-gsap-opts='{"fromScale": 0.85, "toScale": 1, "scrub": 0.1}'>
      Scroll Scale Scrub Showcase
    </div>
  </section>

  <section class="demo-block" id="sec-pinned" data-gsap="pinned-horizontal" data-gsap-opts='{"scrub": 0.1, "endMultiplier": 0.5}'>
    <div class="pin-track" data-gsap-track="true">
      <div class="pin-card">Slide 1</div>
      <div class="pin-card">Slide 2</div>
      <div class="pin-card">Slide 3</div>
      <div class="pin-card">Slide 4</div>
      <div class="pin-card">Slide 5</div>
    </div>
  </section>

  <section class="demo-block" id="sec-marquee">
    <div id="fx-marquee" data-gsap="marquee-loop" data-gsap-opts='{"duration": 10, "direction": "left", "pauseOnHover": true}'>
      <div class="marquee-track" data-gsap-marquee-track="true">
        <span class="marquee-pill">GSAP 3.15.1</span>
        <span class="marquee-pill">ScrollTrigger</span>
        <span class="marquee-pill">SplitText</span>
        <span class="marquee-pill">WebWeaver</span>
      </div>
    </div>
  </section>

  <section class="demo-block" id="sec-count-up">
    <div id="fx-count-up" class="box" data-gsap="count-up" data-gsap-opts='{"target": 12450, "duration": 0.3, "prefix": "$", "suffix": "+"}'>
      $12,450+
    </div>
  </section>

  <section class="demo-block" id="sec-footer">
    <p>End of demo page</p>
  </section>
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
      if (urlPath === "/bundle.js") {
        res.writeHead(200, { "content-type": "application/javascript; charset=utf-8" });
        res.end(bundleJs);
        return;
      }
      if (urlPath.startsWith("/gsap/")) {
        const filename = path.basename(urlPath);
        const filePath = path.join(GSAP_DIST_DIR, filename);
        if (fs.existsSync(filePath)) {
          res.writeHead(200, { "content-type": "application/javascript; charset=utf-8" });
          res.end(fs.readFileSync(filePath));
          return;
        }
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

async function scrollEntirePage(page) {
  const totalHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = 360;
  for (let y = 0; y <= totalHeight; y += step) {
    await page.evaluate((pos) => window.scrollTo(0, pos), y);
    await page.waitForTimeout(75);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(600);
}

async function runDesktopAndTeardownSuite(browser, baseUrl) {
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

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.waitForTimeout(200);

  // 1. Assert PRE-ANIMATION state at scrollY = 0 (before pointer moves or scrolling)
  const preState = await page.evaluate(() => {
    const opacityOf = (sel) => parseFloat(getComputedStyle(document.querySelector(sel)).opacity);
    const transformOf = (sel) => getComputedStyle(document.querySelector(sel)).transform;
    const triggers = window.ScrollTrigger ? window.ScrollTrigger.getAll() : [];
    const hasTriggerFor = (sel) => {
      const target = document.querySelector(sel);
      return triggers.some((st) => st.trigger === target);
    };
    const splitVisual = document.querySelector("#fx-split-text [data-gsap-split-visual='true']");
    const splitTokens = splitVisual
      ? Array.from(splitVisual.querySelectorAll("div, span")).filter((n) => n.style.opacity !== "")
      : [];
    const spotEl = document.querySelector("#fx-bento-spotlight");

    // Track count-up intermediate text updates during scroll
    window.__COUNT_UP_UPDATES = [];
    const countEl = document.querySelector("#fx-count-up");
    const obs = new MutationObserver(() => {
      window.__COUNT_UP_UPDATES.push(countEl.textContent.trim());
    });
    obs.observe(countEl, { childList: true, characterData: true, subtree: true });
    window.__COUNT_UP_OBS = obs;

    return {
      scrollY: window.scrollY,
      triggerCount: triggers.length,
      fadeUpOpacity: opacityOf("#fx-fade-up"),
      fadeUpTransform: transformOf("#fx-fade-up"),
      scaleRevealOpacity: opacityOf("#fx-scale-reveal"),
      scaleRevealTransform: transformOf("#fx-scale-reveal"),
      clipOpacity: opacityOf("#fx-clip-reveal"),
      clipComputed: getComputedStyle(document.querySelector("#fx-clip-reveal")).clipPath,
      staggerOpacities: Array.from(document.querySelectorAll("#fx-stagger .stagger-item")).map((n) =>
        parseFloat(getComputedStyle(n).opacity),
      ),
      splitSrCount: document.querySelectorAll("#fx-split-text [data-gsap-sr-only='true']").length,
      splitTokenOpacities: splitTokens.map((n) => parseFloat(getComputedStyle(n).opacity)),
      parallaxHasTrigger: hasTriggerFor("#fx-parallax"),
      scaleScrubHasTrigger: hasTriggerFor("#fx-scale-scrub"),
      scaleScrubTransform: transformOf("#fx-scale-scrub"),
      pinnedHasTrigger: hasTriggerFor("#sec-pinned"),
      pinSpacers: document.querySelectorAll(".pin-spacer").length,
      marqueeClones: document.querySelectorAll("#fx-marquee [data-gsap-marquee-clone='true']").length,
      countUpHasTrigger: hasTriggerFor("#fx-count-up"),
      magneticTransform: transformOf("#fx-magnetic"),
      spotRadiusVar: spotEl.style.getPropertyValue("--spot-radius"),
      spotOpacityVar: parseFloat(spotEl.style.getPropertyValue("--spot-opacity") || "NaN"),
    };
  });

  assert.equal(preState.scrollY, 0, "Pre-animation check must run at scrollY = 0");
  assert(preState.triggerCount >= 9, `Expected >= 9 active ScrollTriggers, got ${preState.triggerCount}`);
  assert.equal(preState.fadeUpOpacity, 0, "PRE: fade-up must start hidden (opacity 0) below the fold");
  assert.notEqual(preState.fadeUpTransform, "none", "PRE: fade-up must start offset via transform");
  assert.equal(preState.scaleRevealOpacity, 0, "PRE: scale-reveal must start hidden (opacity 0)");
  assert.notEqual(preState.scaleRevealTransform, "none", "PRE: scale-reveal must start scaled/offset");
  assert(preState.clipOpacity < 1, `PRE: clip-reveal must start at opacity < 1, got ${preState.clipOpacity}`);
  assert(
    preState.clipComputed.includes("inset("),
    `PRE: clip-reveal must start clipped with inset(), got "${preState.clipComputed}"`,
  );
  assert.deepEqual(
    preState.staggerOpacities,
    [0, 0, 0],
    "PRE: stagger-children items must start hidden (opacity 0)",
  );
  assert.equal(preState.splitSrCount, 1, "PRE: split-text must mount SR-only sibling before scroll");
  assert(
    preState.splitTokenOpacities.length > 0 && preState.splitTokenOpacities.every((o) => o === 0),
    `PRE: split-text visual tokens must start at opacity 0, got ${JSON.stringify(preState.splitTokenOpacities)}`,
  );
  assert.equal(preState.parallaxHasTrigger, true, "PRE: parallax-y must register a ScrollTrigger");
  assert.equal(preState.scaleScrubHasTrigger, true, "PRE: scroll-scale-scrub must register a ScrollTrigger");
  assert.notEqual(
    preState.scaleScrubTransform,
    "none",
    "PRE: scroll-scale-scrub must start transformed (fromScale/fromRotateX)",
  );
  assert.equal(preState.pinnedHasTrigger, true, "PRE: pinned-horizontal must register a ScrollTrigger");
  assert(preState.pinSpacers >= 1, "PRE: pinned-horizontal must create pin-spacer on desktop");
  assert.equal(preState.marqueeClones, 1, "PRE: marquee-loop must clone track immediately on boot");
  assert.equal(preState.countUpHasTrigger, true, "PRE: count-up must register a ScrollTrigger");
  assert.equal(preState.magneticTransform, "none", "PRE: magnetic must start with no transform before hover");
  assert.equal(preState.spotRadiusVar, "280px", "PRE: bento-spotlight must initialize --spot-radius");
  assert.equal(preState.spotOpacityVar, 0, "PRE: bento-spotlight must initialize --spot-opacity to 0");

  // 2. Test pointer interactions in hero before scrolling away
  const magBox = await page.locator("#fx-magnetic").boundingBox();
  assert(magBox, "Magnetic element must have bounding box");
  await page.mouse.move(magBox.x + magBox.width * 0.85, magBox.y + magBox.height * 0.85);
  await page.waitForTimeout(250);
  const magTransform = await page.evaluate(() => getComputedStyle(document.querySelector("#fx-magnetic")).transform);
  assert.notEqual(magTransform, "none", "Magnetic CTA should respond to pointermove with a transform");

  const spotBox = await page.locator("#fx-bento-spotlight").boundingBox();
  assert(spotBox, "Spotlight element must have bounding box");
  await page.mouse.move(spotBox.x + 120, spotBox.y + 80);
  await page.waitForTimeout(300);
  const spotVars = await page.evaluate(() => {
    const el = document.querySelector("#fx-bento-spotlight");
    return {
      x: el.style.getPropertyValue("--spot-x"),
      y: el.style.getPropertyValue("--spot-y"),
      opacity: parseFloat(el.style.getPropertyValue("--spot-opacity") || "0"),
    };
  });
  assert(spotVars.x.endsWith("px"), `Expected --spot-x in px, got "${spotVars.x}"`);
  assert(spotVars.y.endsWith("px"), `Expected --spot-y in px, got "${spotVars.y}"`);
  assert(spotVars.opacity > 0.5, `Expected --spot-opacity > 0.5, got ${spotVars.opacity}`);

  // 3. Scroll top-to-bottom through all 12 demo sections
  await scrollEntirePage(page);

  const desktopState = await page.evaluate(() => {
    if (window.__COUNT_UP_OBS) window.__COUNT_UP_OBS.disconnect();
    const opacityOf = (sel) => parseFloat(getComputedStyle(document.querySelector(sel)).opacity);
    const transformOf = (sel) => getComputedStyle(document.querySelector(sel)).transform;
    const clipEl = document.querySelector("#fx-clip-reveal");
    const staggerOpacities = Array.from(document.querySelectorAll("#fx-stagger .stagger-item")).map((n) =>
      parseFloat(getComputedStyle(n).opacity),
    );
    const splitEl = document.querySelector("#fx-split-text");
    const srOnly = splitEl.querySelector("[data-gsap-sr-only='true']");
    const visual = splitEl.querySelector("[data-gsap-split-visual='true']");
    const pinSpacers = document.querySelectorAll(".pin-spacer").length;
    const marqueeClones = document.querySelectorAll("#fx-marquee [data-gsap-marquee-clone='true']").length;
    const countText = document.querySelector("#fx-count-up").textContent.trim();

    return {
      fadeUpOpacity: opacityOf("#fx-fade-up"),
      scaleRevealOpacity: opacityOf("#fx-scale-reveal"),
      clipOpacity: opacityOf("#fx-clip-reveal"),
      clipInline: clipEl.style.clipPath,
      clipComputed: getComputedStyle(clipEl).clipPath,
      staggerOpacities,
      splitSrText: srOnly ? srOnly.textContent.trim() : null,
      splitVisualAriaHidden: visual ? visual.getAttribute("aria-hidden") : null,
      splitVisualChildren: visual ? visual.children.length : 0,
      parallaxTransform: transformOf("#fx-parallax"),
      scaleScrubTransform: transformOf("#fx-scale-scrub"),
      pinnedTrackTransform: transformOf("#sec-pinned [data-gsap-track]"),
      pinSpacers,
      marqueeClones,
      countText,
      countUpdates: window.__COUNT_UP_UPDATES || [],
    };
  });

  assert.equal(desktopState.fadeUpOpacity, 1, "POST: fade-up must reach opacity 1");
  assert.equal(desktopState.scaleRevealOpacity, 1, "POST: scale-reveal must reach opacity 1");
  assert.equal(desktopState.clipOpacity, 1, "POST: clip-reveal must reach opacity 1");
  assert.equal(desktopState.clipInline, "", "POST: clip-reveal must clear inline clipPath");
  assert.equal(desktopState.clipComputed, "none", "POST: clip-reveal computed clipPath must be none");
  assert.deepEqual(desktopState.staggerOpacities, [1, 1, 1], "POST: stagger-children items must reach opacity 1");
  assert.equal(
    desktopState.splitSrText,
    "Precision Typography Built For Speed",
    "POST: split-text must create accessible SR-only sibling with original text",
  );
  assert.equal(desktopState.splitVisualAriaHidden, "true", "POST: split-text visual copy must be aria-hidden='true'");
  assert(desktopState.splitVisualChildren > 0, "POST: split-text visual copy must contain SplitText wrappers");
  assert.notEqual(desktopState.parallaxTransform, "none", "POST: parallax-y must apply scrubbed Y transform");
  assert.notEqual(
    desktopState.scaleScrubTransform,
    preState.scaleScrubTransform,
    "POST: scroll-scale-scrub transform must advance after scrolling",
  );
  assert.notEqual(
    desktopState.pinnedTrackTransform,
    "none",
    "POST: pinned-horizontal track must translate along X after scrolling",
  );
  assert(desktopState.pinSpacers >= 1, "POST: pinned-horizontal must create a pin-spacer on desktop 1440px");
  assert.equal(desktopState.marqueeClones, 1, "POST: marquee-loop must create 1 aria-hidden cloned track");
  assert.equal(desktopState.countText, "$12,450+", "POST: count-up must reach exact formatted target");
  assert(
    desktopState.countUpdates.length > 0,
    "POST: count-up must actively animate text updates rather than remaining static",
  );

  // 4. Teardown / Revert check
  await page.evaluate(() => {
    window.__FBMCP_GSAP_MM.revert();
  });
  await page.waitForTimeout(100);

  const revertedState = await page.evaluate(() => {
    const splitEl = document.querySelector("#fx-split-text");
    const spotEl = document.querySelector("#fx-bento-spotlight");
    return {
      splitText: splitEl.textContent.trim(),
      splitSrCount: splitEl.querySelectorAll("[data-gsap-sr-only]").length,
      splitVisualCount: splitEl.querySelectorAll("[data-gsap-split-visual]").length,
      marqueeClones: document.querySelectorAll("#fx-marquee [data-gsap-marquee-clone]").length,
      pinSpacers: document.querySelectorAll(".pin-spacer").length,
      remainingTriggers: window.ScrollTrigger ? window.ScrollTrigger.getAll().length : 0,
      spotOpacityVar: spotEl.style.getPropertyValue("--spot-opacity"),
      spotXVar: spotEl.style.getPropertyValue("--spot-x"),
      countText: document.querySelector("#fx-count-up").textContent.trim(),
    };
  });

  assert.equal(revertedState.splitText, "Precision Typography Built For Speed");
  assert.equal(revertedState.splitSrCount, 0, "REVERT: split-text teardown must remove SR-only span");
  assert.equal(revertedState.splitVisualCount, 0, "REVERT: split-text teardown must remove visual split wrapper");
  assert.equal(revertedState.marqueeClones, 0, "REVERT: marquee-loop teardown must remove cloned track");
  assert.equal(revertedState.pinSpacers, 0, "REVERT: pinned-horizontal teardown must remove pin-spacer");
  assert.equal(revertedState.remainingTriggers, 0, "REVERT: zero ScrollTriggers may remain after revert");
  assert.equal(revertedState.spotOpacityVar, "", "REVERT: bento-spotlight teardown must clear --spot-opacity");
  assert.equal(revertedState.spotXVar, "", "REVERT: bento-spotlight teardown must clear --spot-x");
  assert.equal(revertedState.countText, "$12,450+", "REVERT: count-up teardown must retain final formatted text");
  assert.deepEqual(runtimeErrors, [], `Desktop suite had runtime errors: ${runtimeErrors.join("; ")}`);

  await context.close();
  console.log("PASS  Desktop (1440x900) + Teardown/Revert suite");
}

async function runReducedMotionSuite(browser, baseUrl) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const runtimeErrors = [];
  page.on("pageerror", (err) => runtimeErrors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      runtimeErrors.push(`console.error: ${msg.text()}`);
    }
  });

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.waitForTimeout(200);

  const state = await page.evaluate(() => {
    const selectors = ["#fx-fade-up", "#fx-scale-reveal", "#fx-clip-reveal", "#fx-split-text"];
    const opacities = selectors.map((sel) => parseFloat(getComputedStyle(document.querySelector(sel)).opacity));
    return {
      opacities,
      splitSrCount: document.querySelectorAll("[data-gsap-sr-only]").length,
      splitVisualCount: document.querySelectorAll("[data-gsap-split-visual]").length,
      marqueeClones: document.querySelectorAll("[data-gsap-marquee-clone]").length,
      pinSpacers: document.querySelectorAll(".pin-spacer").length,
      spotOpacityVar: document.querySelector("#fx-bento-spotlight").style.getPropertyValue("--spot-opacity"),
    };
  });

  assert.deepEqual(state.opacities, [1, 1, 1, 1], "All elements must be immediately visible under reduced motion");
  assert.equal(state.splitSrCount, 0, "split-text must stay untouched under reduced motion");
  assert.equal(state.splitVisualCount, 0, "split-text must not split under reduced motion");
  assert.equal(state.marqueeClones, 0, "marquee-loop must stay uncloned under reduced motion");
  assert.equal(state.pinSpacers, 0, "pinned-horizontal must stay unpinned under reduced motion");
  assert.equal(state.spotOpacityVar, "", "bento-spotlight must stay inactive under reduced motion");
  assert.deepEqual(runtimeErrors, [], `Reduced motion suite had runtime errors: ${runtimeErrors.join("; ")}`);

  await context.close();
  console.log("PASS  Reduced Motion (prefers-reduced-motion: reduce) suite");
}

async function runMobileSuite(browser, baseUrl) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "no-preference",
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const runtimeErrors = [];
  page.on("pageerror", (err) => runtimeErrors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      runtimeErrors.push(`console.error: ${msg.text()}`);
    }
  });

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await scrollEntirePage(page);

  const state = await page.evaluate(() => ({
    pinSpacers: document.querySelectorAll(".pin-spacer").length,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));

  assert.equal(state.pinSpacers, 0, "pinned-horizontal must NOT create a pin-spacer on Mobile 390px");
  assert(
    state.scrollWidth <= state.innerWidth,
    `Mobile viewport must have zero horizontal overflow (scrollWidth=${state.scrollWidth}, innerWidth=${state.innerWidth})`,
  );
  assert.deepEqual(runtimeErrors, [], `Mobile suite had runtime errors: ${runtimeErrors.join("; ")}`);

  await context.close();
  console.log("PASS  Mobile (390x844) suite");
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

async function main() {
  const { bundleJs, effectIds, runtimeSource } = buildDemoBundle();
  console.log(`Testing ${effectIds.length} GSAP effects with runtime from: ${runtimeSource}`);
  const html = buildDemoHtml();
  const { server, baseUrl } = await startServer(bundleJs, html);

  let browser;
  try {
    browser = await launchBrowser();
    await runDesktopAndTeardownSuite(browser, baseUrl);
    await runReducedMotionSuite(browser, baseUrl);
    await runMobileSuite(browser, baseUrl);
    console.log("\nALL Playwright GSAP runtime tests PASSED.");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("\nPlaywright GSAP runtime tests FAILED:");
  console.error(err);
  process.exit(1);
});
