import type { APIRoute } from "astro";
import { SITE_URL } from "../consts.mjs";

export const GET: APIRoute = () =>
  new Response(
    `User-agent: *
Allow: /

# Службові маршрути в індексі не потрібні
Disallow: /api/
Disallow: /dyakuyu

Sitemap: ${SITE_URL}/sitemap-index.xml
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
