/**
 * Єдине джерело правди для домену, бренду, контактів і цін.
 * Імпортується і з astro.config.mjs, і зі сторінок — тому .mjs, а не .ts.
 */

export const SITE_URL = "https://regres.com.ua";

/** Персональний бренд: для YMYL-тематики Google сильніше довіряє реальній людині, ніж вигаданій назві. */
export const BRAND = "Раїса Оберемчук";
/** Стара назва з raisaregres.online — лишається в schema.org як alternateName для тяглості. */
export const BRAND_LEGACY = "RaisaRegress";
export const ROLE = "Регресолог";

export const CONTACTS = {
  phone: "+380971768196",
  phoneDisplay: "+380 97 176 81 96",
  email: "265840@gmail.com",
  hours: "Пн–Пт: 10:00 – 19:00",
  telegram: "https://t.me/raisa_orb",
  viber: "viber://add?number=380971768196",
  whatsapp: "https://wa.me/393515179190",
};

export const SOCIAL = [
  "https://www.facebook.com/share/18vDuTqWEf/",
  "https://www.instagram.com/raisa.regres",
];

export const OG_IMAGE = "/og-image.jpeg";

/** Оновлюй вручну при змістовних правках — щоб lastmod у sitemap був чесним, а не датою білду. */
export const LAST_CONTENT_UPDATE = "2026-08-25";

export const NAV = [
  { label: "Метод", href: "/#method" },
  { label: "Сеанс", href: "/#process" },
  { label: "Запити", href: "/#cases" },
  { label: "Ціни", href: "/#prices" },
  { label: "Питання", href: "/#faq" },
];

/** @param {string} path */
export const abs = (path) =>
  /^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
