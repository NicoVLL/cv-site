import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { languageAlternates, pageAddress, previewImageAddress, type PageName } from "@/addresses";

/** What search engines and shared links show of a page. */
export function pageMetadata(
  page: PageName,
  locale: Locale,
  { title, description }: { title: string; description: string },
): Metadata {
  const url = pageAddress(page, locale);
  return {
    title,
    description,
    alternates: { canonical: url, languages: languageAlternates(page) },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      locale: { es: "es_CL", en: "en_US" }[locale],
      images: { url: previewImageAddress(page, locale), width: 1200, height: 630, alt: title },
    },
    twitter: { card: "summary_large_image" },
  };
}
