import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export function scaffoldProject({
  slug,
  template = "vite-react",
  effects = [],
  outDir = path.join(ROOT_DIR, "projects", slug),
}) {
  const shellDir = path.join(ROOT_DIR, "templates", template);
  const sharedBaseDir = path.join(ROOT_DIR, "templates", "shared-base");
  const gsapLibraryDir = path.join(ROOT_DIR, "library", "gsap");
  const designTemplate = path.join(ROOT_DIR, "library", "taste", "DESIGN-TEMPLATE.md");

  if (!fs.existsSync(shellDir)) {
    throw new Error(`Unknown template "${template}". Expected vite-react or next-app.`);
  }

  copyDirRecursive(shellDir, outDir);
  copyDirRecursive(sharedBaseDir, path.join(outDir, "src", "shared"));

  // Copy DESIGN.md taste ledger template if not present
  const designDest = path.join(outDir, "DESIGN.md");
  if (fs.existsSync(designTemplate) && !fs.existsSync(designDest)) {
    fs.copyFileSync(designTemplate, designDest);
  }

  // Copy GSAP runtime + only requested Effect.tsx wrappers
  if (effects.length > 0) {
    const effectsDest = path.join(outDir, "src", "shared", "effects");
    const sharedRuntimeDest = path.join(effectsDest, "_shared", "gsap-runtime.ts");
    fs.mkdirSync(path.dirname(sharedRuntimeDest), { recursive: true });
    fs.copyFileSync(
      path.join(gsapLibraryDir, "_shared", "gsap-runtime.ts"),
      sharedRuntimeDest,
    );

    for (const effectId of effects) {
      const srcEffect = path.join(gsapLibraryDir, effectId, "Effect.tsx");
      if (!fs.existsSync(srcEffect)) {
        throw new Error(`Unknown GSAP effect "${effectId}" (${srcEffect} not found).`);
      }
      const destEffect = path.join(effectsDest, effectId, "Effect.tsx");
      fs.mkdirSync(path.dirname(destEffect), { recursive: true });
      fs.copyFileSync(srcEffect, destEffect);
    }
  }

  // Personalize package.json name
  const pkgPath = path.join(outDir, "package.json");
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    pkg.name = slug;
    fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf-8");
  }

  return { outDir, template, effects };
}

function parseArgs(argv) {
  const args = { slug: "", template: "vite-react", effects: [], out: null };
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok === "--slug" && argv[i + 1]) args.slug = argv[++i];
    else if (tok === "--template" && argv[i + 1]) args.template = argv[++i];
    else if (tok === "--effects" && argv[i + 1]) {
      args.effects = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    } else if (tok === "--out" && argv[i + 1]) args.out = path.resolve(argv[++i]);
  }
  return args;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.slug) {
    console.error("Usage: node scripts/scaffold_project.mjs --slug <name> [--template vite-react|next-app] [--effects fade-up,parallax-y]");
    process.exit(2);
  }
  const res = scaffoldProject({
    slug: args.slug,
    template: args.template,
    effects: args.effects,
    outDir: args.out || path.join(ROOT_DIR, "projects", args.slug),
  });
  console.log(`OK  Scaffolded ${res.template} project at ${res.outDir}`);
}
