import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

function parseArgs(argv) {
  const args = {
    project: "default",
    inspirations: path.join(ROOT_DIR, "library", "inspirations"),
    out: null,
    clusters: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === "--project" && argv[i + 1]) args.project = argv[++i];
    else if (token === "--inspirations" && argv[i + 1]) args.inspirations = path.resolve(argv[++i]);
    else if (token === "--out" && argv[i + 1]) args.out = path.resolve(argv[++i]);
    else if (token === "--clusters" && argv[i + 1]) {
      args.clusters = new Set(argv[++i].split(",").map((s) => s.trim()).filter(Boolean));
    }
  }
  if (!args.out) {
    args.out = path.join(ROOT_DIR, "projects", args.project, "catalog");
  }
  return args;
}

function copyIfExists(src, dest) {
  if (!fs.existsSync(src)) return false;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return true;
}

export function collectInspirationSites(inspirationsDir, clusterFilter = null) {
  if (!fs.existsSync(inspirationsDir)) return [];
  const sites = [];
  const clusterDirs = fs
    .readdirSync(inspirationsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const cluster of clusterDirs) {
    if (clusterFilter && !clusterFilter.has(cluster)) continue;
    const clusterPath = path.join(inspirationsDir, cluster);
    const siteDirs = fs
      .readdirSync(clusterPath, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    for (const slug of siteDirs) {
      const siteDir = path.join(clusterPath, slug);
      const metaPath = path.join(siteDir, "meta.json");
      const tokensPath = path.join(siteDir, "tokens.json");
      if (!fs.existsSync(metaPath) || !fs.existsSync(tokensPath)) continue;

      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
        const tokens = JSON.parse(fs.readFileSync(tokensPath, "utf-8"));
        const layoutMd = fs.existsSync(path.join(siteDir, "layout-grammar.md"))
          ? fs.readFileSync(path.join(siteDir, "layout-grammar.md"), "utf-8")
          : "";
        const motionMd = fs.existsSync(path.join(siteDir, "motion-notes.md"))
          ? fs.readFileSync(path.join(siteDir, "motion-notes.md"), "utf-8")
          : "";
        sites.push({
          cluster,
          slug,
          siteDir,
          meta,
          tokens,
          layoutMd,
          motionMd,
        });
      } catch (err) {
        console.warn(`WARN: Skipping malformed inspiration entry ${cluster}/${slug}: ${err.message}`);
      }
    }
  }
  return sites;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderCatalogHtml(projectSlug, catalogEntries) {
  const safeDataJson = JSON.stringify(catalogEntries).replace(/</g, "\\u003c");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WebWeaver Phase 0 Catalog — ${escapeHtml(projectSlug)}</title>
  <style>
    :root {
      --bg: #0b0d12;
      --surface: #131722;
      --surface-2: #1a2030;
      --fg: #f3f5fa;
      --muted: #98a2b3;
      --border: rgba(255, 255, 255, 0.1);
      --accent: #6366f1;
      --accent-soft: rgba(99, 102, 241, 0.18);
      --danger: #ef4444;
      --danger-soft: rgba(239, 68, 68, 0.16);
      --success: #22c55e;
      --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
    }
    * { box-sizing: border-box; }
    html { -webkit-tap-highlight-color: transparent; }
    body {
      margin: 0;
      padding-bottom: 130px;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: var(--bg);
      color: var(--fg);
      line-height: 1.5;
    }
    header.topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      background: rgba(11, 13, 18, 0.88);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
      padding: 16px 28px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand h1 { margin: 0; font-size: 18px; letter-spacing: -0.02em; }
    .badge {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--surface-2);
      color: var(--muted);
      border: 1px solid var(--border);
    }
    .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .filter-pill, .btn, .facet-pill {
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--fg);
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      touch-action: manipulation;
      user-select: none;
      transition: transform 140ms var(--ease-out), background-color 140ms ease, border-color 140ms ease;
    }
    .filter-pill:active, .btn:active, .facet-pill:active { transform: scale(0.97); }
    .filter-pill.active { background: var(--accent); border-color: var(--accent); color: #fff; }
    .search-input {
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--fg);
      border-radius: 999px;
      padding: 7px 14px;
      font-size: 13px;
      min-width: 210px;
    }
    main { max-width: 1440px; margin: 0 auto; padding: 28px; }
    .cluster-section { margin-bottom: 40px; }
    .cluster-header {
      display: flex;
      align-items: baseline;
      gap: 10px;
      margin-bottom: 16px;
    }
    .cluster-header h2 { margin: 0; font-size: 16px; letter-spacing: -0.01em; text-transform: capitalize; }
    .cluster-count { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
    .card-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
      gap: 20px;
    }
    .site-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: border-color 160ms ease, box-shadow 160ms ease;
    }
    .site-card.is-picked {
      border-color: var(--accent);
      box-shadow: 0 0 0 1px var(--accent), 0 12px 30px -12px rgba(99, 102, 241, 0.35);
    }
    .site-card.is-antipick {
      border-color: var(--danger);
      box-shadow: 0 0 0 1px var(--danger);
      opacity: 0.85;
    }
    .thumb-btn {
      display: block;
      width: 100%;
      padding: 0;
      border: 0;
      background: #0a0c10;
      cursor: zoom-in;
      aspect-ratio: 16 / 10;
      overflow: hidden;
    }
    .thumb-btn img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: top;
      display: block;
    }
    .card-body { padding: 16px; display: flex; flex-direction: column; gap: 12px; flex: 1; }
    .card-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
    .card-title { margin: 0; font-size: 15px; font-weight: 600; }
    .card-url { font-size: 12px; color: var(--muted); text-decoration: none; word-break: break-all; }
    .swatches { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .swatch {
      width: 22px;
      height: 22px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      flex-shrink: 0;
    }
    .type-row { font-size: 12px; color: var(--muted); display: flex; gap: 12px; flex-wrap: wrap; }
    .type-row strong { color: var(--fg); font-weight: 500; }
    .action-row { display: flex; gap: 8px; flex-wrap: wrap; }
    .btn-pick.active { background: var(--accent); border-color: var(--accent); color: #fff; }
    .btn-antipick.active { background: var(--danger); border-color: var(--danger); color: #fff; }
    .facets { display: flex; flex-wrap: wrap; gap: 6px; }
    .facet-pill { font-size: 11px; padding: 4px 10px; background: var(--surface-2); }
    .facet-pill.active { background: var(--accent-soft); border-color: var(--accent); color: #c7d2fe; }
    .antipick-reason {
      width: 100%;
      background: var(--bg);
      border: 1px solid var(--danger);
      color: var(--fg);
      border-radius: 8px;
      padding: 7px 10px;
      font-size: 12px;
    }
    footer.direction-bar {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      z-index: 40;
      background: rgba(15, 19, 29, 0.95);
      backdrop-filter: blur(14px);
      border-top: 1px solid var(--border);
      padding: 14px 28px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .bar-inputs { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; flex: 1; }
    .bar-select, .bar-notes {
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--fg);
      border-radius: 10px;
      padding: 8px 12px;
      font-size: 13px;
    }
    .bar-notes { flex: 1; min-width: 240px; }
    .bar-actions { display: flex; align-items: center; gap: 12px; }
    .summary-count { font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; }
    .btn-save {
      background: var(--accent);
      border-color: var(--accent);
      color: #fff;
      padding: 9px 18px;
      font-size: 13px;
      font-weight: 600;
    }
    #save-status { font-size: 12px; color: var(--success); }
    dialog.lightbox {
      width: min(1160px, 94vw);
      max-height: 90vh;
      background: var(--surface);
      color: var(--fg);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 0;
      overflow: hidden;
    }
    dialog.lightbox::backdrop { background: rgba(0, 0, 0, 0.72); }
    .lb-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 18px;
      border-bottom: 1px solid var(--border);
      gap: 10px;
    }
    .lb-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
    .lb-body { padding: 16px; max-height: 76vh; overflow-y: auto; }
    .lb-body img { max-width: 100%; border-radius: 10px; display: block; margin: 0 auto; }
    .lb-pre {
      white-space: pre-wrap;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      background: var(--bg);
      padding: 14px;
      border-radius: 10px;
      border: 1px solid var(--border);
    }
    @media (hover: hover) and (pointer: fine) {
      .filter-pill:hover, .btn:hover, .facet-pill:hover { border-color: rgba(255, 255, 255, 0.35); }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <h1>WebWeaver Catalog — ${escapeHtml(projectSlug)}</h1>
      <span class="badge">Phase 0 · Internal Reference Only</span>
    </div>
    <div class="controls" id="cluster-filters"></div>
    <input class="search-input" id="search-input" type="search" placeholder="Filter sites, fonts, clusters..." />
  </header>

  <main id="catalog-root"></main>

  <footer class="direction-bar">
    <div class="bar-inputs">
      <select class="bar-select" id="imagery-select" aria-label="Imagery direction">
        <option value="code-native">Imagery: Code-Native SVG/UI</option>
        <option value="abstract-3d-glass">Imagery: Abstract 3D / Glass</option>
        <option value="product-scene">Imagery: Real Product Screenshot Scene</option>
        <option value="editorial-photo">Imagery: Editorial Art Direction</option>
        <option value="none">Imagery: Minimal / None</option>
      </select>
      <input class="bar-notes" id="direction-notes" type="text" placeholder="Global direction notes (e.g. Keep it calm; one bold accent color)" />
    </div>
    <div class="bar-actions">
      <span class="summary-count" id="summary-count">0 picks · 0 anti-picks</span>
      <span id="save-status" role="status" aria-live="polite"></span>
      <button class="btn btn-save" id="btn-save-direction" type="button">Save Direction</button>
    </div>
  </footer>

  <dialog class="lightbox" id="lightbox">
    <div class="lb-head">
      <strong id="lb-title">Preview</strong>
      <div class="lb-tabs" id="lb-tabs"></div>
      <button class="btn" id="lb-close" type="button">Close</button>
    </div>
    <div class="lb-body" id="lb-body"></div>
  </dialog>

  <script>
    const CATALOG_SITES = ${safeDataJson};
    const FACETS = ["palette", "typography", "layout", "motion", "imagery"];

    const state = {
      activeCluster: "all",
      search: "",
      picks: new Map(),      // slug -> { site, cluster, whole: bool, facets: Set }
      antiPicks: new Map(),  // slug -> { site, reason: string }
      notes: "",
      imagery: "code-native",
    };

    function getClusters() {
      const counts = new Map();
      for (const s of CATALOG_SITES) {
        counts.set(s.cluster, (counts.get(s.cluster) || 0) + 1);
      }
      return counts;
    }

    function renderFilters() {
      const root = document.getElementById("cluster-filters");
      const counts = getClusters();
      const items = [["all", CATALOG_SITES.length], ...Array.from(counts.entries())];
      root.innerHTML = "";
      for (const [cluster, count] of items) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "filter-pill" + (state.activeCluster === cluster ? " active" : "");
        btn.textContent = (cluster === "all" ? "All" : cluster) + " (" + count + ")";
        btn.onclick = () => {
          state.activeCluster = cluster;
          renderFilters();
          renderCatalog();
        };
        root.appendChild(btn);
      }
    }

    function openLightbox(site) {
      const dlg = document.getElementById("lightbox");
      const title = document.getElementById("lb-title");
      const tabs = document.getElementById("lb-tabs");
      const body = document.getElementById("lb-body");
      title.textContent = site.title + " (" + site.cluster + ")";

      const views = [
        { id: "hero", label: "Hero Desktop", type: "img", src: site.images.heroDesktop },
        { id: "full", label: "Full Page", type: "img", src: site.images.fullDesktop },
        { id: "mobile", label: "Mobile", type: "img", src: site.images.heroMobile },
        { id: "layout", label: "Layout Notes", type: "text", text: site.layoutMd },
        { id: "motion", label: "Motion Notes", type: "text", text: site.motionMd },
      ];
      if (site.images.scrollFrames && site.images.scrollFrames.length) {
        views.push({ id: "frames", label: "Scroll Frames", type: "frames", srcs: site.images.scrollFrames });
      }

      function showView(v) {
        tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.id === v.id));
        body.innerHTML = "";
        if (v.type === "img") {
          const img = document.createElement("img");
          img.src = v.src;
          img.alt = site.title + " " + v.label;
          body.appendChild(img);
        } else if (v.type === "frames") {
          for (const src of v.srcs) {
            const img = document.createElement("img");
            img.src = src;
            img.style.marginBottom = "12px";
            body.appendChild(img);
          }
        } else {
          const pre = document.createElement("pre");
          pre.className = "lb-pre";
          pre.textContent = v.text || "(No notes extracted)";
          body.appendChild(pre);
        }
      }

      tabs.innerHTML = "";
      for (const v of views) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "filter-pill";
        b.dataset.id = v.id;
        b.textContent = v.label;
        b.onclick = () => showView(v);
        tabs.appendChild(b);
      }
      showView(views[0]);
      dlg.showModal();
    }

    function updateSummary() {
      document.getElementById("summary-count").textContent =
        state.picks.size + " picks · " + state.antiPicks.size + " anti-picks";
    }

    function renderCatalog() {
      const root = document.getElementById("catalog-root");
      const q = state.search.trim().toLowerCase();
      const filtered = CATALOG_SITES.filter((s) => {
        if (state.activeCluster !== "all" && s.cluster !== state.activeCluster) return false;
        if (!q) return true;
        return (
          s.title.toLowerCase().includes(q) ||
          s.slug.toLowerCase().includes(q) ||
          s.cluster.toLowerCase().includes(q) ||
          (s.displayFont || "").toLowerCase().includes(q)
        );
      });

      const grouped = new Map();
      for (const s of filtered) {
        if (!grouped.has(s.cluster)) grouped.set(s.cluster, []);
        grouped.get(s.cluster).push(s);
      }

      root.innerHTML = "";
      if (filtered.length === 0) {
        root.innerHTML = '<p style="color:var(--muted)">No cached inspiration sites match this filter.</p>';
        return;
      }

      for (const [cluster, sites] of grouped.entries()) {
        const sec = document.createElement("section");
        sec.className = "cluster-section";
        sec.innerHTML =
          '<div class="cluster-header"><h2>' + cluster.replace(/-/g, " ") +
          '</h2><span class="cluster-count">' + sites.length + " site(s)</span></div>";

        const grid = document.createElement("div");
        grid.className = "card-grid";

        for (const site of sites) {
          const pick = state.picks.get(site.slug);
          const anti = state.antiPicks.get(site.slug);

          const card = document.createElement("article");
          card.className = "site-card" + (pick ? " is-picked" : "") + (anti ? " is-antipick" : "");
          card.dataset.site = site.slug;

          const thumbBtn = document.createElement("button");
          thumbBtn.type = "button";
          thumbBtn.className = "thumb-btn";
          thumbBtn.innerHTML = '<img src="' + site.images.heroDesktop + '" width="1440" height="900" loading="lazy" alt="' + site.title + ' hero screenshot" />';
          thumbBtn.onclick = () => openLightbox(site);
          card.appendChild(thumbBtn);

          const body = document.createElement("div");
          body.className = "card-body";

          const titleRow = document.createElement("div");
          titleRow.className = "card-title-row";
          titleRow.innerHTML =
            '<div><h3 class="card-title">' + site.title + '</h3>' +
            '<a class="card-url" href="' + site.url + '" target="_blank" rel="noreferrer">' + site.url + "</a></div>" +
            '<span class="badge">' + (site.isDark ? "Dark" : "Light") + "</span>";
          body.appendChild(titleRow);

          const swatches = document.createElement("div");
          swatches.className = "swatches";
          for (const hex of site.swatches.slice(0, 6)) {
            const sw = document.createElement("span");
            sw.className = "swatch";
            sw.style.backgroundColor = hex;
            sw.title = hex;
            swatches.appendChild(sw);
          }
          body.appendChild(swatches);

          const typeRow = document.createElement("div");
          typeRow.className = "type-row";
          typeRow.innerHTML =
            "<span>Display: <strong>" + (site.displayFont || "System") + "</strong></span>" +
            "<span>Body: <strong>" + (site.bodyFont || "System") + "</strong></span>" +
            "<span>Radius: <strong>" + site.radiusPx + "px</strong></span>";
          body.appendChild(typeRow);

          const actions = document.createElement("div");
          actions.className = "action-row";

          const wholeBtn = document.createElement("button");
          wholeBtn.type = "button";
          wholeBtn.className = "btn btn-pick" + (pick && pick.whole ? " active" : "");
          wholeBtn.dataset.action = "pick-whole";
          wholeBtn.textContent = pick && pick.whole ? "Picked Whole Direction" : "Pick Whole Direction";
          wholeBtn.onclick = () => {
            state.antiPicks.delete(site.slug);
            if (pick && pick.whole) {
              state.picks.delete(site.slug);
            } else {
              state.picks.set(site.slug, {
                site: site.slug,
                cluster: site.cluster,
                whole: true,
                facets: new Set(FACETS),
              });
            }
            updateSummary();
            renderCatalog();
          };
          actions.appendChild(wholeBtn);

          const antiBtn = document.createElement("button");
          antiBtn.type = "button";
          antiBtn.className = "btn btn-antipick" + (anti ? " active" : "");
          antiBtn.dataset.action = "anti-pick";
          antiBtn.textContent = anti ? "Not Like This ✓" : "Not Like This";
          antiBtn.onclick = () => {
            state.picks.delete(site.slug);
            if (anti) {
              state.antiPicks.delete(site.slug);
            } else {
              state.antiPicks.set(site.slug, { site: site.slug, reason: "" });
            }
            updateSummary();
            renderCatalog();
          };
          actions.appendChild(antiBtn);
          body.appendChild(actions);

          const facetsRow = document.createElement("div");
          facetsRow.className = "facets";
          for (const facet of FACETS) {
            const fBtn = document.createElement("button");
            fBtn.type = "button";
            const active = Boolean(pick && pick.facets.has(facet));
            fBtn.className = "facet-pill" + (active ? " active" : "");
            fBtn.dataset.facet = facet;
            fBtn.textContent = facet;
            fBtn.onclick = () => {
              state.antiPicks.delete(site.slug);
              const existing = state.picks.get(site.slug) || {
                site: site.slug,
                cluster: site.cluster,
                whole: false,
                facets: new Set(),
              };
              if (existing.facets.has(facet)) {
                existing.facets.delete(facet);
                existing.whole = false;
              } else {
                existing.facets.add(facet);
                existing.whole = existing.facets.size === FACETS.length;
              }
              if (existing.facets.size === 0) {
                state.picks.delete(site.slug);
              } else {
                state.picks.set(site.slug, existing);
              }
              updateSummary();
              renderCatalog();
            };
            facetsRow.appendChild(fBtn);
          }
          body.appendChild(facetsRow);

          if (anti) {
            const reasonInput = document.createElement("input");
            reasonInput.type = "text";
            reasonInput.className = "antipick-reason";
            reasonInput.placeholder = "Why not like this? (e.g. too playful, low contrast)";
            reasonInput.value = anti.reason;
            reasonInput.oninput = (e) => {
              anti.reason = e.target.value;
            };
            body.appendChild(reasonInput);
          }

          card.appendChild(body);
          grid.appendChild(card);
        }

        sec.appendChild(grid);
        root.appendChild(sec);
      }
      updateSummary();
    }

    function buildDirectionPayload() {
      const picksArr = Array.from(state.picks.values()).map((p) => ({
        site: p.site,
        cluster: p.cluster,
        facets: Array.from(p.facets),
      }));
      const antiArr = Array.from(state.antiPicks.values()).map((a) => ({
        site: a.site,
        reason: a.reason.trim() || "not preferred",
      }));
      const allWhole = picksArr.length > 0 && picksArr.every((p) => p.facets.length === FACETS.length);
      const anyWhole = picksArr.some((p) => p.facets.length === FACETS.length);
      const mode = allWhole ? "whole" : anyWhole ? "mixed" : "facets";
      return {
        mode,
        picks: picksArr,
        anti_picks: antiArr,
        notes: state.notes.trim(),
        imagery: state.imagery,
      };
    }

    async function saveDirection() {
      const statusEl = document.getElementById("save-status");
      const payload = buildDirectionPayload();
      if (window.location.protocol === "file:") {
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "direction.json";
        a.click();
        statusEl.textContent = "Downloaded direction.json";
        return;
      }
      try {
        const res = await fetch("/api/direction", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Save failed");
        statusEl.textContent = "Saved to " + data.path;
      } catch (err) {
        statusEl.style.color = "var(--danger)";
        statusEl.textContent = "Error: " + err.message;
      }
    }

    async function loadExistingDirection() {
      if (window.location.protocol === "file:") return;
      try {
        const res = await fetch("/api/direction");
        if (!res.ok) return;
        const data = await res.json();
        if (!data || !data.direction) return;
        const d = data.direction;
        if (Array.isArray(d.picks)) {
          for (const p of d.picks) {
            const f = new Set(Array.isArray(p.facets) && p.facets.length ? p.facets : FACETS);
            state.picks.set(p.site, {
              site: p.site,
              cluster: p.cluster,
              whole: f.size === FACETS.length,
              facets: f,
            });
          }
        }
        if (Array.isArray(d.anti_picks)) {
          for (const a of d.anti_picks) {
            state.antiPicks.set(a.site, { site: a.site, reason: a.reason || "" });
          }
        }
        if (typeof d.notes === "string") {
          state.notes = d.notes;
          document.getElementById("direction-notes").value = d.notes;
        }
        if (typeof d.imagery === "string") {
          state.imagery = d.imagery;
          document.getElementById("imagery-select").value = d.imagery;
        }
      } catch {
        // ignore
      }
    }

    document.getElementById("lb-close").onclick = () => document.getElementById("lightbox").close();
    document.getElementById("search-input").oninput = (e) => {
      state.search = e.target.value;
      renderCatalog();
    };
    document.getElementById("direction-notes").oninput = (e) => {
      state.notes = e.target.value;
    };
    document.getElementById("imagery-select").onchange = (e) => {
      state.imagery = e.target.value;
    };
    document.getElementById("btn-save-direction").onclick = saveDirection;

    renderFilters();
    loadExistingDirection().then(() => renderCatalog());
  </script>
</body>
</html>
`;
}

export function buildCatalog({
  projectSlug,
  inspirationsDir = path.join(ROOT_DIR, "library", "inspirations"),
  outDir = path.join(ROOT_DIR, "projects", projectSlug, "catalog"),
  clusterFilter = null,
}) {
  const sites = collectInspirationSites(inspirationsDir, clusterFilter);
  fs.mkdirSync(outDir, { recursive: true });

  const catalogEntries = [];
  for (const site of sites) {
    const relAssetBase = `assets/${site.cluster}/${site.slug}`;
    const destAssetDir = path.join(outDir, "assets", site.cluster, site.slug);
    copyIfExists(path.join(site.siteDir, "hero-desktop.webp"), path.join(destAssetDir, "hero-desktop.webp"));
    copyIfExists(path.join(site.siteDir, "full-desktop.webp"), path.join(destAssetDir, "full-desktop.webp"));
    copyIfExists(path.join(site.siteDir, "hero-mobile.webp"), path.join(destAssetDir, "hero-mobile.webp"));

    const scrollFrames = [];
    for (const relFrame of site.meta.scroll_frames || []) {
      const frameSrc = path.join(site.siteDir, relFrame);
      const frameDest = path.join(destAssetDir, relFrame);
      if (copyIfExists(frameSrc, frameDest)) {
        scrollFrames.push(`${relAssetBase}/${relFrame.replace(/\\/g, "/")}`);
      }
    }

    const pal = site.tokens.palette || {};
    const swatches = [
      pal.background,
      pal.surface,
      pal.foreground,
      pal.accent,
      pal.border,
      ...(pal.swatches || []).map((s) => s.hex),
    ].filter((hex, idx, arr) => Boolean(hex) && arr.indexOf(hex) === idx);

    catalogEntries.push({
      cluster: site.cluster,
      slug: site.slug,
      url: site.meta.url,
      title: site.meta.title || site.slug,
      isDark: Boolean(site.tokens.isDark),
      displayFont: site.tokens.typography?.displayFont || "",
      bodyFont: site.tokens.typography?.bodyFont || "",
      radiusPx: site.tokens.radiusPx ?? 8,
      swatches,
      layoutMd: site.layoutMd,
      motionMd: site.motionMd,
      images: {
        heroDesktop: `${relAssetBase}/hero-desktop.webp`,
        fullDesktop: `${relAssetBase}/full-desktop.webp`,
        heroMobile: `${relAssetBase}/hero-mobile.webp`,
        scrollFrames,
      },
    });
  }

  const indexPath = path.join(outDir, "index.html");
  fs.writeFileSync(indexPath, renderCatalogHtml(projectSlug, catalogEntries), "utf-8");
  fs.writeFileSync(
    path.join(outDir, "catalog-data.json"),
    `${JSON.stringify(catalogEntries, null, 2)}\n`,
    "utf-8",
  );
  return { indexPath, count: catalogEntries.length, outDir };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = parseArgs(process.argv.slice(2));
  const res = buildCatalog({
    projectSlug: args.project,
    inspirationsDir: args.inspirations,
    outDir: args.out,
    clusterFilter: args.clusters,
  });
  console.log(`OK  Built catalog (${res.count} site(s)) -> ${path.relative(ROOT_DIR, res.indexPath)}`);
}
