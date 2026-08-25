// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";

import { EnumChangefreq } from "sitemap";

import { SITE_URL, LAST_CONTENT_UPDATE } from "./src/consts.mjs";

/**
 * Пріоритет у sitemap за шляхом. Головна — 1, комерційні підсторінки вище за правові.
 * @type {Record<string, number>}
 */
const PRIORITY = {
  "/": 1,
  "/regression-hypnosis-online": 0.8,
  "/regression-therapy-price": 0.8,
  "/regression-therapy-safety": 0.7,
  "/privacy": 0.3,
  "/terms": 0.3,
};

export default defineConfig({
  site: SITE_URL,

  // Сторінки статичні (повний HTML у джерелі — найкраще для SEO).
  // Adapter потрібен лише для /api/contact, який позначений `prerender = false`.
  output: "static",
  adapter: vercel({ webAnalytics: { enabled: false } }),

  integrations: [
    sitemap({
      // Сторінки-подяки та 404 в індексі не потрібні
      filter: (page) => !/\/(api|dyakuyu|404)\/?$/.test(new URL(page).pathname),
      serialize(item) {
        const path = new URL(item.url).pathname.replace(/\/$/, "") || "/";
        return {
          ...item,
          // lastmod із дати правки контенту, а не з дати білду:
          // інакше кожен деплой брехливо каже Google «усе оновилось»
          lastmod: LAST_CONTENT_UPDATE,
          changefreq: EnumChangefreq.MONTHLY,
          priority: PRIORITY[path] ?? 0.5,
        };
      },
    }),
  ],

  vite: { plugins: [tailwindcss()] },

  build: { inlineStylesheets: "auto" },

  image: { responsiveStyles: true },

  prefetch: { prefetchAll: true, defaultStrategy: "viewport" },
});
