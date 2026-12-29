import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { previewImage } from "@/app/preview-image";
import { loadCv } from "@/content/cv";
import { routing } from "@/i18n/routing";

// Generated at build time, like the pages.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function GET(_: Request, { params }: RouteContext<"/[locale]/cv/preview.png">) {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "Cv" });
  const { person, headline, currentJob } = await loadCv(locale);

  return previewImage({
    name: person.name,
    statement: headline,
    note: currentJob && t("currentJob", currentJob),
  });
}
