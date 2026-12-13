import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { startCatalogServer } from "./serve_catalog.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const DARK_TECH_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Obsidian Compute</title>
  <style>
    body { margin: 0; background: #0b0d12; color: #f3f5fa; font-family: "Inter", system-ui, sans-serif; }
    header { position: sticky; top: 0; padding: 20px 40px; background: #111521; border-bottom: 1px solid #242b3d; }
    section { padding: 96px 40px; min-height: 700px; }
    h1 { font-size: 64px; letter-spacing: -0.02em; margin: 0 0 16px; }
    .btn { display: inline-block; padding: 12px 24px; background: #6366f1; color: #fff; border-radius: 10px; text-decoration: none; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
    .card { background: #151a27; border: 1px solid #262e42; border-radius: 12px; padding: 24px; }
  </style>
</head>
<body>
  <header>Obsidian Compute</header>
  <main>
    <section>
      <h1>Precision Cloud Infrastructure</h1>
      <p>Built for low-latency global deployments.</p>
      <a class="btn" href="#features">Start Deploying</a>
    </section>
    <section id="features">
      <h2>Bento Architecture</h2>
      <div class="grid">
        <div class="card">Edge Routing</div>
        <div class="card">Zero Cold Starts</div>
        <div class="card">Live Telemetry</div>
      </div>
    </section>
  </main>
</body>
</html>`;

const EDITORIAL_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Atelier Journal</title>
  <style>
    body { margin: 0; background: #faf7f2; color: #1c1917; font-family: "Inter", system-ui, sans-serif; }
    section { padding: 88px 48px; min-height: 680px; }
    h1 { font-family: Georgia, serif; font-size: 58px; margin: 0 0 16px; }
    .btn { display: inline-block; padding: 12px 24px; background: #9a3412; color: #fff; border-radius: 4px; text-decoration: none; }
  </style>
</head>
<body>
  <main>
    <section>
      <h1>Crafted Editorial Systems</h1>
      <p>Long-form digital publishing with generous whitespace.</p>
      <a class="btn" href="#issues">Read Latest Issue</a>
    </section>
    <section id="issues">
      <h2>Archive</h2>
      <p>Quarterly monographs on typography and grids.</p>
    </section>
  </main>
</body>
</html>`;

const BLOCKED_BOT_HTML = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>Just a moment...</title></head>
<body>
  <div class="cf-turnstile"></div>
  <h1>Verify you are human</h1>
</body>
</html>`;

function startFixtureSitesServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const p = (req.url || "/").split("?")[0];
      if (p === "/robots.txt") {
        res.writeHead(200, { "content-type": "text/plain" });
        res.end("User-agent: *\nDisallow: /disallowed\n");
        return;
      }
      if (p === "/dark-tech") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(DARK_TECH_HTML);
        return;
      }
      if (p === "/editorial") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(EDITORIAL_HTML);
        return;
      }
      if (p === "/blocked-bot") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(BLOCKED_BOT_HTML);
        return;
      }
      if (p === "/disallowed") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end("<html><body>Should never be scraped</body></html>");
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

function runCommandAsync(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { ...opts, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => { stdout += d.toString(); });
    child.stderr.on("data", (d) => { stderr += d.toString(); });
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, stdout, stderr }));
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
        // next
      }
    }
    throw primaryErr;
  }
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "webweaver-phase0-"));
  const inspirationsDir = path.join(tmpDir, "inspirations");
  const report1Path = path.join(tmpDir, "report1.json");
  const report2Path = path.join(tmpDir, "report2.json");

  const { server: fixtureServer, baseUrl } = await startFixtureSitesServer();
  let catalogServer = null;
  let browser = null;

  try {
    const urls = [
      `${baseUrl}/dark-tech`,
      `${baseUrl}/editorial`,
      `${baseUrl}/blocked-bot`,
      `${baseUrl}/disallowed`,
    ];

    // 1. Run extract_inspiration.py (first pass: capture + guardrail skips)
    const run1 = await runCommandAsync(
      "uv",
      [
        "run",
        "--with",
        "playwright",
        "--with",
        "pillow",
        "python",
        path.join(ROOT_DIR, "scripts", "extract_inspiration.py"),
        "--urls",
        ...urls,
        "--out",
        inspirationsDir,
        "--scroll-frames",
        "--json-report",
        report1Path,
      ],
      { cwd: ROOT_DIR },
    );
    if (run1.status !== 0) {
      throw new Error(`extract_inspiration.py failed:\n${run1.stdout}\n${run1.stderr}`);
    }

    const report1 = JSON.parse(fs.readFileSync(report1Path, "utf-8"));
    assert.equal(report1.captured, 2, `Expected 2 captured sites, got ${JSON.stringify(report1)}`);
    assert.equal(report1.skipped_blocked, 1, "Expected 1 CAPTCHA/bot-gated site skipped");
    assert.equal(report1.skipped_robots, 1, "Expected 1 robots.txt disallowed site skipped");
    assert.equal(report1.errors, 0, "Expected 0 errors");

    const capturedEntries = report1.results.filter((r) => r.status === "captured");
    for (const entry of capturedEntries) {
      assert(fs.existsSync(path.join(entry.dir, "hero-desktop.webp")), "Missing hero-desktop.webp");
      assert(fs.existsSync(path.join(entry.dir, "full-desktop.webp")), "Missing full-desktop.webp");
      assert(fs.existsSync(path.join(entry.dir, "hero-mobile.webp")), "Missing hero-mobile.webp");
      assert(fs.existsSync(path.join(entry.dir, "tokens.json")), "Missing tokens.json");
      assert(fs.existsSync(path.join(entry.dir, "layout-grammar.md")), "Missing layout-grammar.md");
      assert(fs.existsSync(path.join(entry.dir, "motion-notes.md")), "Missing motion-notes.md");
      assert(fs.existsSync(path.join(entry.dir, "meta.json")), "Missing meta.json");
      assert.equal(entry.scroll_frames, 6, "Expected 6 scroll frames");
    }
    console.log("PASS  extract_inspiration.py capture, WebP output, tokens, robots.txt & bot-gate skip");

    // 2. Run extract_inspiration.py again -> verify 90-day cache reuse
    const run2 = await runCommandAsync(
      "uv",
      [
        "run",
        "--with",
        "playwright",
        "--with",
        "pillow",
        "python",
        path.join(ROOT_DIR, "scripts", "extract_inspiration.py"),
        "--urls",
        `${baseUrl}/dark-tech`,
        `${baseUrl}/editorial`,
        "--out",
        inspirationsDir,
        "--json-report",
        report2Path,
      ],
      { cwd: ROOT_DIR },
    );
    assert.equal(run2.status, 0, `Second run failed:\n${run2.stderr}`);
    const report2 = JSON.parse(fs.readFileSync(report2Path, "utf-8"));
    assert.equal(report2.reused_cache, 2, "Expected both sites reused from cache");
    assert.equal(report2.captured, 0, "Expected 0 re-captures when cached");
    console.log("PASS  extract_inspiration.py cache reuse (< 90 days)");

    // 3. Build + Serve Phase 0 Catalog and test UI selection -> direction.json
    const started = await startCatalogServer({
      projectSlug: "e2e-demo",
      port: 0,
      rootDir: tmpDir,
      inspirationsDir,
      autoBuild: true,
    });
    catalogServer = started.server;

    browser = await launchBrowser();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`console.error: ${m.text()}`);
    });

    await page.goto(started.url, { waitUntil: "networkidle" });
    const cardCount = await page.locator(".site-card").count();
    assert.equal(cardCount, 2, `Expected 2 cards in catalog, got ${cardCount}`);

    // Verify all hero thumbnails loaded cleanly
    const loadedImgs = await page.evaluate(() =>
      Array.from(document.querySelectorAll(".site-card img")).every(
        (img) => img.complete && img.naturalWidth > 0,
      ),
    );
    assert.equal(loadedImgs, true, "All catalog thumbnail images must load");

    // Open lightbox, inspect Full Page & Scroll Frames, close
    await page.locator(".site-card .thumb-btn").first().click();
    await page.waitForTimeout(150);
    await page.locator("#lb-tabs button", { hasText: "Scroll Frames" }).click();
    await page.waitForTimeout(150);
    const frameImgs = await page.locator("#lb-body img").count();
    assert.equal(frameImgs, 6, "Lightbox Scroll Frames tab must display 6 frames");
    await page.click("#lb-close");

    // Pick facets on dark-tech card, anti-pick editorial card
    const darkCard = page.locator(".site-card", { hasText: "Obsidian Compute" });
    await darkCard.locator(".facet-pill[data-facet='palette']").click();
    await darkCard.locator(".facet-pill[data-facet='motion']").click();

    const edCard = page.locator(".site-card", { hasText: "Atelier Journal" });
    await edCard.locator("button[data-action='anti-pick']").click();
    await edCard.locator(".antipick-reason").fill("too warm and editorial");

    await page.selectOption("#imagery-select", "abstract-3d-glass");
    await page.fill("#direction-notes", "Keep it calm; one bold accent color.");
    await page.click("#btn-save-direction");
    await page.waitForTimeout(250);

    const statusText = await page.locator("#save-status").textContent();
    assert(statusText.includes("Saved to"), `Expected Saved status, got "${statusText}"`);

    const direction = JSON.parse(fs.readFileSync(started.directionPath, "utf-8"));
    assert.equal(direction.mode, "facets");
    assert.equal(direction.picks.length, 1);
    assert.deepEqual(direction.picks[0].facets, ["palette", "motion"]);
    assert.equal(direction.picks[0].cluster, "dark-technical");
    assert.equal(direction.anti_picks.length, 1);
    assert.equal(direction.anti_picks[0].reason, "too warm and editorial");
    assert.equal(direction.imagery, "abstract-3d-glass");
    assert.equal(direction.notes, "Keep it calm; one bold accent color.");

    // Reload and verify state hydrates cleanly from GET /api/direction
    await page.reload({ waitUntil: "networkidle" });
    const summaryAfterReload = await page.locator("#summary-count").textContent();
    assert.equal(summaryAfterReload, "1 picks · 1 anti-picks");
    assert.deepEqual(errors, [], `Catalog UI had runtime errors: ${errors.join("; ")}`);
    console.log("PASS  build_catalog.mjs + serve_catalog.mjs E2E selection, lightbox, persistence & reload");
  } finally {
    if (browser) await browser.close();
    if (catalogServer) catalogServer.close();
    fixtureServer.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("Phase 0 Catalog E2E FAILED:");
  console.error(err);
  process.exit(1);
});
