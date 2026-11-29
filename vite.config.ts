import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };

// Komari serves the theme's dist/ at the site root. Relative asset URLs keep the
// bundle working wherever Komari mounts it; routes use the hash, so no server fallback is needed.
// KOMARI points the dev server at a live Komari instance; without it use ?demo.
const komari = process.env.KOMARI;

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    assetsDir: "assets",
    // Flags stay separate files so only the ones on screen are fetched; everything else uses the default limit.
    assetsInlineLimit: (file) => (file.includes("flag-icons") ? false : undefined),
    rollupOptions: {
      output: {
        manualChunks: { "react-vendor": ["react", "react-dom", "react-router-dom"], motion: ["motion"] },
      },
    },
  },
  server: {
    port: 5173,
    proxy: komari ? { "/api": { target: komari, ws: true, changeOrigin: true } } : undefined,
  },
});
