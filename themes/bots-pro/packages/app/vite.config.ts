import { defineConfig, loadEnv, type Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import path from "path";

import { monacoSameOrigin } from "./vite/monaco.ts";
import { precompressAssets } from "./vite/precompress.ts";
import { suppressViteDisconnectReload } from "./vite/suppress-disconnect-reload.ts";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Empty = same-origin; frontend and backend served together, no hardcoded host.
  const apiBaseUrl = env.BASE_URL ?? "";
  // Standalone theme dev proxy defaults to isolated preview port 18089.
  const apiPort = process.env.VITE_API_PORT ?? env.VITE_API_PORT ?? "18089";

  const isProd = mode === "production";
  const analyze = env.ANALYZE === "true";
  const devServerPort = Number(process.env.VITE_DEV_PORT || 5173);

  const extraPlugins: Plugin[] = [];
  if (analyze) {
    try {
      const { visualizer } =
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        require("rollup-plugin-visualizer") as typeof import("rollup-plugin-visualizer");
      extraPlugins.push(
        visualizer({
          open: true,
          filename: "../../dist/bundle-stats.html",
          gzipSize: true,
          brotliSize: true,
        }) as unknown as Plugin,
      );
    } catch {
      console.warn(
        "rollup-plugin-visualizer not installed, skipping bundle analysis",
      );
    }
  }

  return {
    base: "/",
    build: {
      outDir: path.resolve(__dirname, "../../dist"),
      emptyOutDir: true,
      chunkSizeWarningLimit: 1600,
      rollupOptions: {
        maxParallelFileOps: 3,
        output: {
          entryFileNames: "assets/app-entry.[hash].js",
          chunkFileNames: "assets/[name].[hash].js",
          assetFileNames: "assets/[name].[hash].[ext]",
          manualChunks(id) {
            const normalized = id.replace(/\\/g, "/");
            const nmIdx = normalized.lastIndexOf("/node_modules/");
            if (nmIdx === -1) return;
            const pkgPath = normalized.slice(nmIdx + "/node_modules/".length);
            if (pkgPath.startsWith("react-dom/")) return "vendor-react";
            if (pkgPath.startsWith("react-router")) return "vendor-react";
            if (pkgPath.startsWith("react/")) return "vendor-react";
            if (pkgPath.startsWith("@xterm/")) return "vendor-xterm";
            if (
              pkgPath.startsWith("mermaid/") ||
              pkgPath.startsWith("cytoscape") ||
              pkgPath.startsWith("dagre") ||
              pkgPath.startsWith("elkjs") ||
              pkgPath.startsWith("cose-bilkent")
            )
              return undefined;
            if (
              pkgPath.startsWith("react-markdown/") ||
              pkgPath.startsWith("remark-") ||
              pkgPath.startsWith("rehype-") ||
              pkgPath.startsWith("katex/")
            )
              return "vendor-markdown";
            if (
              pkgPath.startsWith("react-syntax-highlighter/") ||
              pkgPath.startsWith("refractor/") ||
              pkgPath.startsWith("highlight.js/")
            )
              return undefined;
          },
        },
      },
    },
    esbuild: {
      drop: isProd ? ["debugger"] : [],
      pure: isProd ? ["console.log", "console.debug", "console.info"] : [],
      minifyIdentifiers: false,
    },
    define: {
      BASE_URL: JSON.stringify(apiBaseUrl),
      MOBILE: false,
    },
    plugins: [
      tailwindcss(),
      monacoSameOrigin(__dirname),
      suppressViteDisconnectReload(),
      react(),
      svgr(),
      ...extraPlugins,
      precompressAssets(),
    ],
    css: {
      modules: {
        localsConvention: "camelCase",
        generateScopedName: "[name]__[local]__[hash:base64:5]",
      },
      preprocessorOptions: {
        less: {
          javascriptEnabled: true,
        },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
      dedupe: ["react", "react-dom"],
    },
    server: {
      host: "0.0.0.0",
      port: devServerPort,
      allowedHosts: true,
      hmr: {
        clientPort: Number(process.env.VITE_HMR_CLIENT_PORT || devServerPort),
      },
      watch: {
        ignored: [
          "**/node_modules/**",
          "**/.git/**",
          "**/dist/**",
          "**/build/**",
        ],
        usePolling: false,
      },
      proxy: {
        "/api": {
          target: `http://127.0.0.1:${apiPort}`,
          changeOrigin: true,
          xfwd: true,
          ws: true,
        },
        "/ws": {
          target: `http://127.0.0.1:${apiPort}`,
          changeOrigin: true,
          xfwd: true,
          ws: true,
        },
      },
    },
    optimizeDeps: {
      include: ["recharts"],
    },
  };
});
