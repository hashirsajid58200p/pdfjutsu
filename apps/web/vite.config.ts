import path from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    {
      name: "pdfjutsu-no-stale-dev-etag",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          delete req.headers["if-none-match"];
          delete req.headers["if-modified-since"];
          res.setHeader("Cache-Control", "no-store");
          next();
        });
      },
    },
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  },
  build: { target: "esnext" },
  worker: { format: "es" },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "lucide-react",
      "@pdfjutsu/engine > pdf-lib",
      "@pdfjutsu/engine > bidi-js",
    ],
    exclude: ["@embedpdf/pdfium", "harfbuzzjs"],
  },
});
