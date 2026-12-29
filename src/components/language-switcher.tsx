import { useTranslations, type Locale } from "next-intl";
import { SamePageLink } from "./same-page-link";

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const t = useTranslations("LanguageSwitcher");

  return (
    <nav className="language-switcher" aria-label={t("label")}>
      <SamePageLink locale={locale === "es" ? "en" : "es"}>{t("otherLanguage")}</SamePageLink>
    </nav>
  );
}
