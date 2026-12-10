import { fileURLToPath, URL } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const webappRoot = fileURLToPath(new URL(".", import.meta.url));
const commonRoot = fileURLToPath(new URL("../common", import.meta.url));

export default defineConfig({
  root: webappRoot,
  base: "./",
  plugins: [vue()],
  server: {
    host: "0.0.0.0",
    port: 3031,
    fs: {
      allow: [webappRoot, commonRoot],
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/bot/.data/**", "**/bot/config.js", "**/debug/**"],
    },
  },
  build: { outDir: "dist", emptyOutDir: true, sourcemap: false },
});
