import { typeface } from "design/font";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { headers } from "next/headers";
import { NextRequest } from "next/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { routing } from "@/i18n/routing";
import proxy from "@/proxy";
import "./site.css";

// Next.js serves this page for every address without a route. Calling notFound()
// from a page would send an empty document that needs JavaScript to fill it.
export default async function NotFoundPage() {
  const locale = await getAddressOrDetectedLocale();
  setRequestLocale(locale);
  const t = await getTranslations("NotFound");

  return (
    <html lang={locale} className={typeface.className}>
      <head>
        <title>{t("title")}</title>
      </head>
      <body>
        <LanguageSwitcher locale={locale} />
        <main className="not-found">
          <h1 className="statement">{t("title")}</h1>
          <p>{t("explanation")}</p>
          <p>
            <a href={`/${locale}`}>{t("backToHome")}</a>
          </p>
        </main>
      </body>
    </html>
  );
}

async function getAddressOrDetectedLocale() {
  const requestHeaders = await headers();

  // The proxy has already sent addresses without a language to one that has it.
  const fromAddress = requestHeaders.get("x-next-intl-locale");
  if (hasLocale(routing.locales, fromAddress)) return fromAddress;

  // The proxy skips addresses that look like files, so ask it where it would
  // send this visitor from the root.
  const root = new NextRequest("http://localhost/", { headers: new Headers(requestHeaders) });
  const detected = proxy(root).headers.get("location")?.split("/").at(-1);
  return hasLocale(routing.locales, detected) ? detected : routing.defaultLocale;
}
