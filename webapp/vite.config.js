import { fileURLToPath, URL } from "node:url";
import { createReadStream, existsSync } from "node:fs";
import { join } from "node:path";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: "./",
  plugins: [mdiDevServer(), vue()],
  server: {
    host: "0.0.0.0",
    port: 3031,
    fs: { allow: [fileURLToPath(new URL("../..", import.meta.url))] },
  },
  build: { outDir: "dist", emptyOutDir: true, sourcemap: false },
});

function mdiDevServer() {
  const mdiRoot = fileURLToPath(new URL("../node_modules/@mdi/svg/svg", import.meta.url));
  return {
    name: "ha-dashboard-mdi",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const match = request.url?.match(/^\/mdi\/([a-z0-9-]+)\.svg(?:\?.*)?$/);
        if (!match) return next();
        const path = join(mdiRoot, `${match[1]}.svg`);
        if (!existsSync(path)) { response.statusCode = 404; response.end("Not found"); return; }
        response.setHeader("content-type", "image/svg+xml");
        createReadStream(path).pipe(response);
      });
    },
  };
}
