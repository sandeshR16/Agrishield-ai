import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const NEUFORM_SOURCES_DIR = path.resolve(
  __dirname,
  "src/shaders/neuform-isolated/sources",
);

/**
 * Keeps the registered ThreeUI NeuformBatchEffects.tsx file byte-for-byte intact
 * while stubbing only sibling ./sources/*.html?raw imports not included in the
 * matrix-field source bundle. matrix-field.html?raw loads the real source file.
 */
function threeuiSiblingRawStubPlugin(): Plugin {
  const virtualPrefix = "\0threeui-empty-raw:";

  return {
    name: "threeui-sibling-raw-stub",
    enforce: "pre",
    resolveId(source, importer) {
      if (!source.endsWith(".html?raw") || !importer) return null;
      const cleanImporter = importer.split("?")[0];
      const relativeHtml = source.slice(0, -"?raw".length);
      const targetPath = path.resolve(path.dirname(cleanImporter), relativeHtml);

      if (
        targetPath.startsWith(NEUFORM_SOURCES_DIR) &&
        !fs.existsSync(targetPath)
      ) {
        return `${virtualPrefix}${path.basename(targetPath)}.js`;
      }
      return null;
    },
    load(id) {
      if (id.startsWith(virtualPrefix)) {
        return 'export default "";';
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [threeuiSiblingRawStubPlugin(), react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-recharts": ["recharts"],
          "vendor-supabase": ["@supabase/supabase-js"],
          "vendor-icons": ["lucide-react"],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
});
