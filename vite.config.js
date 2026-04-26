import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { devApiMiddleware } from "./server/dev-api-middleware.js";

export default defineConfig({
  server: {
    port: 5173,
    host: true
  },
  plugins: [
    react(),
    {
      name: "local-node-api",
      configureServer(server) {
        server.middlewares.use(devApiMiddleware);
      }
    }
  ]
});
