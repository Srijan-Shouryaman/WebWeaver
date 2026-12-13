import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, "/");
          if (
            norm.includes("node_modules/react/") ||
            norm.includes("node_modules/react-dom/") ||
            norm.includes("node_modules/react-router") ||
            norm.includes("node_modules/scheduler/")
          ) {
            return "react-vendor";
          }
          if (norm.includes("node_modules/gsap/") || norm.includes("node_modules/@gsap/")) {
            return "landing-gsap-vendor";
          }
          if (norm.includes("/shared/effects/")) {
            return "landing-effects";
          }
          if (
            norm.includes("/shared/components/ui/") ||
            norm.includes("/shared/lib/") ||
            norm.includes("node_modules/clsx/") ||
            norm.includes("node_modules/tailwind-merge/")
          ) {
            return "shared-ui";
          }
          return undefined;
        },
      },
    },
  },
});
