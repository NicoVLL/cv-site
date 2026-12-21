import { useTranslations, type Locale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";

export default function PlaceholderPage({ params }: PageProps<"/[locale]">) {
  const { locale } = use(params);
  setRequestLocale(locale as Locale);
  const t = useTranslations("Placeholder");

  return (
    <main>
      <h1>{t("title")}</h1>
      <p>{t("status")}</p>
      <p>
        <a href="/pdf/test.pdf" download>
          {t("downloadPdf")}
        </a>
      </p>
    </main>
  );
}
