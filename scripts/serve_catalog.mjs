import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildCatalog } from "./build_catalog.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
};

const VALID_MODES = new Set(["whole", "facets", "mixed"]);
const VALID_FACETS = new Set(["palette", "typography", "layout", "motion", "imagery"]);

export function validateDirectionPayload(payload) {
  if (!payload || typeof payload !== "object") {
    return "Direction payload must be a JSON object.";
  }
  if (!VALID_MODES.has(payload.mode)) {
    return `Invalid mode "${payload.mode}". Expected whole, facets, or mixed.`;
  }
  if (!Array.isArray(payload.picks)) {
    return "`picks` must be an array.";
  }
  for (const p of payload.picks) {
    if (!p || typeof p.site !== "string" || !p.site.trim()) {
      return "Every pick must include a non-empty `site` slug.";
    }
    if (typeof p.cluster !== "string" || !p.cluster.trim()) {
      return `Pick "${p.site}" must include a \`cluster\`.`;
    }
    if (!Array.isArray(p.facets) || p.facets.length === 0 || p.facets.some((f) => !VALID_FACETS.has(f))) {
      return `Pick "${p.site}" has invalid facets.`;
    }
  }
  if (!Array.isArray(payload.anti_picks)) {
    return "`anti_picks` must be an array.";
  }
  for (const a of payload.anti_picks) {
    if (!a || typeof a.site !== "string" || !a.site.trim()) {
      return "Every anti_pick must include a `site` slug.";
    }
  }
  return null;
}

export function startCatalogServer({
  projectSlug,
  port = 4321,
  host = "127.0.0.1",
  rootDir = ROOT_DIR,
  inspirationsDir = path.join(ROOT_DIR, "library", "inspirations"),
  autoBuild = true,
}) {
  const projectDir = path.join(rootDir, "projects", projectSlug);
  const catalogDir = path.join(projectDir, "catalog");
  const directionPath = path.join(projectDir, "direction.json");

  if (autoBuild || !fs.existsSync(path.join(catalogDir, "index.html"))) {
    buildCatalog({ projectSlug, inspirationsDir, outDir: catalogDir });
  }

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);

      if (urlPath === "/api/direction" && req.method === "GET") {
        let direction = null;
        if (fs.existsSync(directionPath)) {
          try {
            direction = JSON.parse(fs.readFileSync(directionPath, "utf-8"));
          } catch {
            direction = null;
          }
        }
        res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ direction, path: path.relative(rootDir, directionPath) }));
        return;
      }

      if (urlPath === "/api/direction" && req.method === "POST") {
        let raw = "";
        req.on("data", (chunk) => {
          raw += chunk;
          if (raw.length > 512 * 1024) req.destroy();
        });
        req.on("end", () => {
          try {
            const parsed = JSON.parse(raw);
            const validationErr = validateDirectionPayload(parsed);
            if (validationErr) {
              res.writeHead(400, { "content-type": "application/json; charset=utf-8" });
              res.end(JSON.stringify({ error: validationErr }));
              return;
            }
            fs.mkdirSync(projectDir, { recursive: true });
            const tmpPath = `${directionPath}.tmp`;
            fs.writeFileSync(tmpPath, `${JSON.stringify(parsed, null, 2)}\n`, "utf-8");
            fs.renameSync(tmpPath, directionPath);

            res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
            res.end(
              JSON.stringify({
                ok: true,
                path: path.relative(rootDir, directionPath).replace(/\\/g, "/"),
                direction: parsed,
              }),
            );
          } catch (err) {
            res.writeHead(400, { "content-type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ error: err.message }));
          }
        });
        return;
      }

      if (urlPath === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }

      const relPath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const filePath = path.resolve(catalogDir, relPath);
      if (!filePath.startsWith(path.resolve(catalogDir)) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "content-type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on("error", reject);
    server.listen(port, host, () => {
      const addr = server.address();
      resolve({
        server,
        url: `http://${host}:${addr.port}`,
        directionPath,
        catalogDir,
      });
    });
  });
}

function parseArgs(argv) {
  const args = { project: "default", port: 4321, host: "127.0.0.1" };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === "--project" && argv[i + 1]) args.project = argv[++i];
    else if (token === "--port" && argv[i + 1]) args.port = Number(argv[++i]);
    else if (token === "--host" && argv[i + 1]) args.host = argv[++i];
  }
  return args;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = parseArgs(process.argv.slice(2));
  startCatalogServer({ projectSlug: args.project, port: args.port, host: args.host })
    .then(({ url, directionPath }) => {
      console.log(`WebWeaver Phase 0 Catalog running at ${url}`);
      console.log(`Selections will be written to ${path.relative(ROOT_DIR, directionPath)}`);
    })
    .catch((err) => {
      console.error(`Failed to start catalog server: ${err.message}`);
      process.exit(1);
    });
}
