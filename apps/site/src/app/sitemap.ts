import type { MetadataRoute } from "next";
import { languageAlternates, pageAddress, pageNames } from "@/addresses";
import { routing } from "@/i18n/routing";

export default function sitemap(): MetadataRoute.Sitemap {
  return pageNames.flatMap((page) =>
    routing.locales.map((locale) => ({
      url: pageAddress(page, locale),
      alternates: { languages: languageAlternates(page) },
    })),
  );
}
