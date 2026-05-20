import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Browsers block direct cross-origin calls to api.minimax.io.
// Proxy /minimax/* through the Vite dev server so the API key never
// leaves the same origin and CORS doesn't bite us.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/minimax-api": {
        target: "https://api.minimax.io",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/minimax-api/, ""),
        secure: true,
      },
      "/qwen-api": {
        target: "https://dashscope.aliyuncs.com/compatible-mode",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/qwen-api/, ""),
        secure: true,
      },
      // Tunnel /api to the live Netlify deployment so dev can hit the
      // production sync backend without running netlify-cli locally.
      "/api": {
        target: "https://smartsplit-demo.netlify.app",
        changeOrigin: true,
        secure: true,
      },
    },
  },
});
