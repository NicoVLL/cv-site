import type { Locale } from "next-intl";
import { previewImage } from "@/app/preview-image";
import { loadCv } from "@/content/cv";
import { loadHome } from "@/content/home";
import { routing } from "@/i18n/routing";

// Generated at build time, like the pages.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function GET(_: Request, { params }: RouteContext<"/[locale]/preview.png">) {
  const locale = (await params).locale as Locale;
  const [{ person }, { greeting }] = await Promise.all([loadCv(locale), loadHome(locale)]);

  return previewImage({ name: person.name, statement: greeting, note: "nicolaslara.cl" });
}
