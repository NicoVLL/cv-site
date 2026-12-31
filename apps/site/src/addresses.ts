import type { Locale } from "next-intl";

// Always the final domain, also in Vercel's previews: search engines and shared
// links must never learn a temporary address.
const site = "https://nicolaslara.cl";

/** The private side, which is another app. */
export const hubAddress = "https://hub.nicolaslara.cl";

/** What follows the language in the address of each page. */
export const pagePaths = { home: "", cv: "/cv" };
export type PageName = keyof typeof pagePaths;
export const pageNames = Object.keys(pagePaths) as PageName[];

export const pageAddress = (page: PageName, locale: Locale) =>
  `${site}/${locale}${pagePaths[page]}`;
export const previewImageAddress = (page: PageName, locale: Locale) =>
  `${pageAddress(page, locale)}/preview.png`;
export const sitemapAddress = `${site}/sitemap.xml`;

/** The versions of a page, for search engines. Without a language, it is detected. */
export const languageAlternates = (page: PageName) => ({
  es: pageAddress(page, "es"),
  en: pageAddress(page, "en"),
  "x-default": `${site}${pagePaths[page] || "/"}`,
});
