import type { Locale } from "next-intl";

// Always the final domain, also in Vercel's previews: search engines and shared
// links must never learn a temporary address.
const site = "https://nicolaslara.cl";

export const pageAddress = (locale: Locale) => `${site}/${locale}`;
export const previewImageAddress = (locale: Locale) => `${pageAddress(locale)}/preview.png`;
export const sitemapAddress = `${site}/sitemap.xml`;

/** The versions of the CV page, for search engines. `/` detects the language. */
export const languageAlternates = {
  es: pageAddress("es"),
  en: pageAddress("en"),
  "x-default": `${site}/`,
};
