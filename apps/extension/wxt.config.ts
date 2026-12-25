import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "wxt";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveWasmPaths() {
  const engineNodeModules = path.resolve(__dirname, "../../packages/engine/node_modules");
  return {
    pdfiumWasm: fs.realpathSync(path.join(engineNodeModules, "@embedpdf/pdfium/dist/pdfium.wasm")),
    harfbuzzWasm: fs.realpathSync(path.join(engineNodeModules, "harfbuzzjs/dist/harfbuzz.wasm")),
  };
}

export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-react"],
  hooks: {
    "build:done": (wxt) => {
      const outDir = wxt.config.outDir;
      const { pdfiumWasm, harfbuzzWasm } = resolveWasmPaths();
      fs.copyFileSync(pdfiumWasm, path.join(outDir, "pdfium.wasm"));
      fs.copyFileSync(harfbuzzWasm, path.join(outDir, "harfbuzz.wasm"));
    },
  },
  vite: () => ({
    build: {
      target: "esnext",
    },
    optimizeDeps: {
      exclude: ["@embedpdf/pdfium", "harfbuzzjs"],
    },
  }),
  manifest: ({ browser }) => ({
    name: "PDFJutsu: Free Offline PDF Editor (Same Font)",
    short_name: "PDFJutsu",
    version: "0.1.0",
    description:
      "Edit existing PDF text in place while keeping original fonts, layout, and Urdu/Arabic RTL script intact — 100% offline, zero uploads.",
    homepage_url: "https://pdfjutsu.com",
    permissions: ["activeTab", "storage", "unlimitedStorage", "contextMenus"],
    icons: {
      16: "icons/icon-16.png",
      32: "icons/icon-32.png",
      48: "icons/icon-48.png",
      96: "icons/icon-96.png",
      128: "icons/icon-128.png",
    },
    action: {
      default_title: "PDFJutsu — Offline Same-Font PDF Editor",
      default_icon: {
        16: "icons/icon-16.png",
        32: "icons/icon-32.png",
        48: "icons/icon-48.png",
        96: "icons/icon-96.png",
        128: "icons/icon-128.png",
      },
    },
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'",
    },
    commands: {
      "open-studio": {
        suggested_key: {
          default: "Alt+Shift+P",
        },
        description: "Open PDFJutsu Offline PDF Studio in a new tab",
      },
    },
    ...(browser === "firefox"
      ? {
          browser_specific_settings: {
            gecko: {
              id: "pdfjutsu@hashirsajid58200p.github.io",
              strict_min_version: "121.0",
              data_collection_permissions: {
                required: ["none"],
              },
            },
          },
        }
      : {}),
  }),
});
