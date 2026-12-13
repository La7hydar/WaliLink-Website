import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const pages = Object.fromEntries(
  readdirSync(root)
    .filter((name) => name.endsWith(".html"))
    .map((name) => [name.replace(/\.html$/, ""), resolve(root, name)]),
);

export default defineConfig({
  root,
  base: process.env.GITHUB_PAGES_BASE_PATH || "/",
  plugins: [
    {
      name: "walilink-auth-shell",
      transformIndexHtml(html, context) {
        if (context.filename.endsWith("auth.html")) return html;
        return {
          html,
          tags: [
            {
              tag: "script",
              attrs: { type: "module", src: "/src/auth-shell.js?v=20261213-login-button" },
              injectTo: "body",
            },
          ],
        };
      },
    },
  ],
  build: {
    rollupOptions: {
      input: pages,
    },
  },
});
