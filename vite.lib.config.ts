import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

// Library build: `npm run build:lib` -> dist/
// One file per source module (preserveModules), so bundlers drop what you don't import and
// `composa-kit/components/Button` style deep imports work.
// Files with no React hooks or JSX: no "use client", so Server Components can call them
const serverSafe = /^(index|_index|utils\/cn|utils\/locale|utils\/agent|components\/highlight)\.(c?js)$/;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  publicDir: false, // public/ (favicon) is for the playground only
  build: {
    outDir: "dist",
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: resolve(__dirname, "src/lib/entry.ts"),
      formats: ["es", "cjs"],
      // entry.ts (index + styles.css) is published as index.js; src/lib/index.ts becomes _index.js
      fileName: (format, name) => `${name === "entry" ? "index" : name === "index" ? "_index" : name}.${format === "es" ? "js" : "cjs"}`,
    },
    rollupOptions: {
      external: [/^react($|\/)/, /^react-dom($|\/)/],
      output: {
        preserveModules: true,
        preserveModulesRoot: "src/lib",
        assetFileNames: "styles.css",
        // Next.js App Router: modules with hooks are client code
        banner: (c) => (serverSafe.test(c.fileName) ? "" : "\"use client\";"),
      },
    },
  },
});
