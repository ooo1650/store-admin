import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The admin talks to Django through this proxy, so the session + CSRF cookies are
// same-origin in development. In production serve admin/ and /api from one domain.
// API_PROXY_TARGET: where Django is, when not on this machine's :8000 (docker-compose.dev.yml sets http://backend:8000).
const api = process.env.API_PROXY_TARGET || "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  envDir: "..", // the repo's one .env (only VITE_* variables reach the browser)
  server: {
    host: true, // listen on the LAN too, so phones on the same Wi-Fi can open http://<laptop-ip>:5173
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": api,
      "/media": api,
    },
  },
});
