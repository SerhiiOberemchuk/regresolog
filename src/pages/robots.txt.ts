import type { APIRoute } from "astro";
import { SITE_URL } from "../consts.mjs";

/**
 * Аудиторія сайту — виключно україномовна, і шукає вона в Google (понад 90% ринку)
 * та Bing. Тому:
 *   • пошуковики, якими українці не користуються (Yandex, Mail.Ru, Baidu, Sogou),
 *     закриті — трафік з них нульовий, а краулінг реальний;
 *   • комерційні SEO-скребки закриті окремо: найбільше навантаження і жодної видачі.
 * Це не «захист», а економія краулінгового бюджету на маленькому сайті.
 *
 * Свідомо НЕ закриваємо тут /dyakuyu і /404: вони віддають `noindex`, а
 * заборона в robots.txt лише завадила б краулеру цей `noindex` прочитати.
 * З тієї ж причини не блокуємо URL з utm-мітками — їх зводить canonical.
 */
const BLOCKED = [
  // Пошуковики поза цільовим ринком
  "Yandex",
  "YandexBot",
  "Mail.RU_Bot",
  "Baiduspider",
  "Sogou web spider",
  "PetalBot",
  // SEO-скребки
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  "DotBot",
  "DataForSeoBot",
  "BLEXBot",
  "SerpstatBot",
];

export const GET: APIRoute = () =>
  new Response(
    `User-agent: *
Allow: /

# Серверний маршрут форми, індексувати нічого
Disallow: /api/

${BLOCKED.map((agent) => `User-agent: ${agent}\nDisallow: /`).join("\n\n")}

Sitemap: ${SITE_URL}/sitemap-index.xml
`,
    {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
