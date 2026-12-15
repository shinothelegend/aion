import { defineConfig } from "vite";

// Relative base so the build works from a GitHub Pages sub-path (hash routing, no server rewrites).
export default defineConfig({
  base: "./",
  build: { target: "es2022", sourcemap: false, chunkSizeWarningLimit: 1500 },
  define: { global: "globalThis" },
});
