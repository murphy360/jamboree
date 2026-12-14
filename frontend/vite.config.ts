import { fileURLToPath } from "node:url";

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const leafletDrawShim = fileURLToPath(new URL("./src/shims/leaflet-draw.ts", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^leaflet-draw$/, replacement: leafletDrawShim },
    ],
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      "/api": {
        target: "http://backend:8000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
      "/ws": {
        target: "ws://backend:8000",
        ws: true,
        changeOrigin: true,
      },
    },
    allowedHosts: ["dontpanic.tplinkdns.com", "dontpanicitsjamboree.ddns.net"],
  },
});
