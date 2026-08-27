/**
 * Побудова JSON-LD одним `@graph` замість набору незалежних об'єктів.
 *
 * Чому саме граф: коли Person, ProfessionalService, WebSite і WebPage мають
 * стабільні `@id` і посилаються одне на одного, Google склеює їх в одну сутність
 * (knowledge graph). Набір розрізнених блоків такого зв'язку не дає — кожен
 * блок читається окремо, і авторство сторінки не приписується практиці.
 */

import {
  BRAND,
  BRAND_LEGACY,
  ROLE,
  CONTACTS,
  SOCIAL,
  SITE_URL,
  OG_IMAGE,
  LOGO_IMAGE,
  LAST_CONTENT_UPDATE,
  GEO,
  PAGES,
  abs,
} from "../consts.mjs";
import { SERVICES, CITIES, DIASPORA } from "./content";

export type Crumb = { label: string; href?: string };
export type QA = { q: string; a: string };

/** Дата першої публікації сайту — окремо від дати правок, щоб не «омолоджувати» сторінки. */
const PUBLISHED = "2026-08-25";

/** Стабільні ідентифікатори сутностей — не змінювати після індексації. */
export const ID = {
  person: `${SITE_URL}/#person`,
  business: `${SITE_URL}/#business`,
  website: `${SITE_URL}/#website`,
  logo: `${SITE_URL}/#logo`,
  page: (path: string) => `${abs(path)}#webpage`,
  breadcrumb: (path: string) => `${abs(path)}#breadcrumb`,
};

const UK = { "@type": "Language", name: "українська", alternateName: GEO.language };

/** Тематичні сутності, у яких практика компетентна — сигнал релевантності для україномовних запитів. */
const KNOWS_ABOUT = [
  "Регресивна терапія",
  "Регресивний гіпноз",
  "Регресологія",
  "Гіпнотерапія",
  "Робота з підсвідомістю",
  "Психосоматика",
  "Тривожність",
  "Емоційні травми",
];

/** Країна + міста: практика онлайн, тому охоплення описується списком, а не адресою кабінету. */
const AREA_SERVED = [
  { "@type": "Country", name: GEO.country },
  ...CITIES.map((name) => ({ "@type": "City", name })),
];

const personNode = () => ({
  "@type": "Person",
  "@id": ID.person,
  name: BRAND,
  alternateName: "Raisa Oberemchuk",
  jobTitle: `${ROLE}, регресивний терапевт`,
  description:
    "Регресолог із десятирічною практикою. Проводить онлайн-сеанси регресивної терапії та регресивного гіпнозу українською мовою.",
  url: abs(PAGES.home),
  mainEntityOfPage: { "@id": ID.page(PAGES.home) },
  image: abs(OG_IMAGE),
  email: CONTACTS.email,
  telephone: CONTACTS.phone,
  sameAs: SOCIAL,
  knowsLanguage: [UK],
  knowsAbout: KNOWS_ABOUT,
  nationality: { "@type": "Country", name: GEO.country },
  worksFor: { "@id": ID.business },
});

const businessNode = () => ({
  "@type": "ProfessionalService",
  "@id": ID.business,
  name: BRAND,
  alternateName: BRAND_LEGACY,
  url: abs(PAGES.home),
  image: abs(OG_IMAGE),
  logo: { "@id": ID.logo },
  description:
    "Приватна практика регресивної терапії: онлайн-сеанси регресивного гіпнозу українською для клієнтів з України та українців за кордоном.",
  slogan: "Онлайн-сеанси регресивної терапії українською",
  email: CONTACTS.email,
  telephone: CONTACTS.phone,
  sameAs: [...SOCIAL, CONTACTS.telegram],
  founder: { "@id": ID.person },
  employee: { "@id": ID.person },
  knowsAbout: KNOWS_ABOUT,
  // Адреса — лише країна: фізичного кабінету немає, а вигадана адреса
  // в schema.org гірша за її відсутність.
  address: { "@type": "PostalAddress", addressCountry: GEO.countryCode },
  areaServed: AREA_SERVED,
  availableLanguage: [UK],
  currenciesAccepted: GEO.currency,
  priceRange: `${Math.min(...SERVICES.map((s) => s.price))}–${Math.max(...SERVICES.map((s) => s.price))} ${GEO.currency}`,
  openingHoursSpecification: {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    opens: "10:00",
    closes: "19:00",
  },
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Послуги регресивної терапії",
    itemListElement: SERVICES.map((service) => ({
      "@type": "Offer",
      name: service.name,
      price: String(service.price),
      priceCurrency: GEO.currency,
      availability: "https://schema.org/InStock",
      url: abs(PAGES.price),
      itemOffered: {
        "@type": "Service",
        name: service.name,
        description: service.summary,
        serviceType: "Регресивна терапія онлайн",
        provider: { "@id": ID.person },
        areaServed: AREA_SERVED,
      },
    })),
  },
});

const websiteNode = () => ({
  "@type": "WebSite",
  "@id": ID.website,
  name: BRAND,
  alternateName: BRAND_LEGACY,
  url: abs(PAGES.home),
  inLanguage: GEO.hreflang,
  publisher: { "@id": ID.business },
  copyrightHolder: { "@id": ID.person },
});

const logoNode = () => ({
  "@type": "ImageObject",
  "@id": ID.logo,
  url: abs(LOGO_IMAGE),
  contentUrl: abs(LOGO_IMAGE),
  width: 512,
  height: 512,
  caption: BRAND,
});

/** Сутності, однакові на кожній сторінці. */
export const siteNodes = () => [logoNode(), personNode(), businessNode(), websiteNode()];

export function breadcrumbNode(path: string, crumbs: Crumb[]) {
  return {
    "@type": "BreadcrumbList",
    "@id": ID.breadcrumb(path),
    itemListElement: crumbs.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.label,
      item: abs(crumb.href ?? path),
    })),
  };
}

export function webPageNode(options: {
  path: string;
  title: string;
  description: string;
  image: string;
  crumbs?: Crumb[];
  /** Головна додатково отримує `speakable` — блок для голосової видачі. */
  isHome?: boolean;
}) {
  const { path, title, description, image, crumbs, isHome } = options;

  return {
    "@type": "WebPage",
    "@id": ID.page(path),
    url: abs(path),
    name: title,
    description,
    inLanguage: GEO.hreflang,
    isPartOf: { "@id": ID.website },
    about: { "@id": ID.business },
    primaryImageOfPage: { "@type": "ImageObject", url: abs(image) },
    datePublished: PUBLISHED,
    dateModified: LAST_CONTENT_UPDATE,
    ...(crumbs?.length ? { breadcrumb: { "@id": ID.breadcrumb(path) } } : {}),
    ...(isHome
      ? {
          speakable: {
            "@type": "SpeakableSpecification",
            cssSelector: [".display-xl", ".hero-lead"],
          },
        }
      : {}),
  };
}

export function faqNode(path: string, items: QA[]) {
  return {
    "@type": "FAQPage",
    "@id": `${abs(path)}#faq`,
    inLanguage: GEO.hreflang,
    isPartOf: { "@id": ID.page(path) },
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

export function serviceNode(options: {
  path: string;
  name: string;
  description: string;
  serviceType?: string;
}) {
  return {
    "@type": "Service",
    "@id": `${abs(options.path)}#service`,
    name: options.name,
    description: options.description,
    serviceType: options.serviceType ?? "Регресивна терапія онлайн",
    provider: { "@id": ID.person },
    brand: { "@id": ID.business },
    areaServed: AREA_SERVED,
    availableChannel: {
      "@type": "ServiceChannel",
      serviceUrl: abs(options.path),
      availableLanguage: [UK],
    },
    url: abs(options.path),
  };
}

export function articleNode(options: {
  path: string;
  headline: string;
  description: string;
  image: string;
}) {
  return {
    "@type": "Article",
    "@id": `${abs(options.path)}#article`,
    headline: options.headline,
    description: options.description,
    image: abs(options.image),
    inLanguage: GEO.hreflang,
    mainEntityOfPage: { "@id": ID.page(options.path) },
    author: { "@id": ID.person },
    publisher: { "@id": ID.business },
    datePublished: PUBLISHED,
    dateModified: LAST_CONTENT_UPDATE,
  };
}

/** Перелік міст і країн як ItemList — явний гео-сигнал для сторінки охоплення. */
export function coverageNode(path: string) {
  const all = [...CITIES, ...DIASPORA];
  return {
    "@type": "ItemList",
    "@id": `${abs(path)}#coverage`,
    name: "Географія онлайн-практики",
    numberOfItems: all.length,
    itemListElement: all.map((name, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
    })),
  };
}
