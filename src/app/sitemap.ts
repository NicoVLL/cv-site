import type { MetadataRoute } from "next";
import { languageAlternates, pageAddress } from "@/addresses";
import { routing } from "@/i18n/routing";

export default function sitemap(): MetadataRoute.Sitemap {
  return routing.locales.map((locale) => ({
    url: pageAddress(locale),
    alternates: { languages: languageAlternates },
  }));
}
