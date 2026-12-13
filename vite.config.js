import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const base = process.env.GITHUB_PAGES_BASE_PATH || "/";
const pages = Object.fromEntries(
  readdirSync(root)
    .filter((name) => name.endsWith(".html"))
    .map((name) => [name.replace(/\.html$/, ""), resolve(root, name)]),
);

function prepareStaticSite() {
  return {
    name: "walilink-static-site-assets",
    apply: "build",
    closeBundle() {
      const output = resolve(root, "dist");
      for (const directory of ["js", "lib"]) {
        const source = resolve(root, directory);
        if (existsSync(source)) cpSync(source, resolve(output, directory), { recursive: true });
      }

      const assetsDirectory = resolve(output, "assets");
      const authShellBundle = readdirSync(assetsDirectory).find((name) =>
        /^auth-shell-[\w-]+\.js$/.test(name),
      );
      if (!authShellBundle) throw new Error("The auth shell bundle was not generated.");

      for (const name of readdirSync(output).filter((file) => file.endsWith(".html"))) {
        const file = resolve(output, name);
        let html = readFileSync(file, "utf8");
        if (name !== "auth.html") {
          const authShellTag = `<script type="module" crossorigin src="${base}assets/${authShellBundle}"></script>`;
          const withBundledAuthShell = html.replace(
            /<script type="module" src="\/src\/auth-shell\.js[^"]*"><\/script>/,
            authShellTag,
          );
          if (withBundledAuthShell === html) {
            throw new Error(`The auth shell entry was not found in ${name}.`);
          }
          html = withBundledAuthShell;
        }

        html = html.replace(/<img\b[^>]*>/g, (tag) => {
          if (/\bloading\s*=/.test(tag) || /\bhome-hero-art\b/.test(tag)) return tag;
          return tag.replace(/>$/, ' loading="lazy">');
        });

        let hasLazyVideoPosters = false;
        html = html.replace(/<video\b([^>]*?)\sposter="([^"]+)"([^>]*)>/g, (_tag, before, poster, after) => {
          hasLazyVideoPosters = true;
          return `<video${before} data-lazy-poster="${poster}"${after}>`;
        });
        if (hasLazyVideoPosters) {
          const lazyVideoScript = `<script>(() => {
  const videos = document.querySelectorAll("video[data-lazy-poster]");
  const loadPoster = (video) => {
    video.poster = video.dataset.lazyPoster;
    delete video.dataset.lazyPoster;
  };
  if (!("IntersectionObserver" in window)) {
    videos.forEach(loadPoster);
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      loadPoster(entry.target);
      observer.unobserve(entry.target);
    });
  }, { rootMargin: "300px 0px" });
  videos.forEach((video) => observer.observe(video));
})();</script>`;
          html = html.replace("</body>", `${lazyVideoScript}</body>`);
        }

        writeFileSync(file, html);
      }
    },
  };
}

export default defineConfig({
  root,
  base,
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
    prepareStaticSite(),
  ],
  build: {
    rollupOptions: {
      input: {
        ...pages,
        "auth-shell": resolve(root, "src/auth-shell.js"),
      },
    },
  },
});
