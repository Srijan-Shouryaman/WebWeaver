# Generated Projects Workspace

Each website built with WebWeaver lives in `projects/<slug>/` with:
- `catalog/` (optional Phase 0 website catalog HTML)
- `direction.json` (optional Phase 0 user selections)
- `DESIGN.md` (per-project taste ledger initialized from `library/taste/DESIGN-TEMPLATE.md`)
- `assets/generated/` (landing-only Nano Banana `.webp` outputs + `prompts.json`)
- `design-lock.json` (section hash manifest for overwrite-safe re-compiles)

Project folders are gitignored by default. Scaffold a new project with:

```powershell
node scripts/scaffold_project.mjs --slug my-site --template vite-react --effects fade-up,parallax-y,magnetic
```
