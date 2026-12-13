# Shared GSAP Effects Destination

In Phase 2 code generation, the `Coder` subagent copies:
1. `D:\projects\WebWeaver\library\gsap\_shared\gsap-runtime.ts` → `shared/effects/_shared/gsap-runtime.ts`
2. Only the `Effect.tsx` wrappers referenced by `export_page().gsap_effects_used` → `shared/effects/<effect-id>/Effect.tsx`

Inner / app route sections must NEVER import from `shared/effects/`.
