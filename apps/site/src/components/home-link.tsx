import { useTranslations, type Locale } from "next-intl";

export function HomeLink({ locale }: { locale: Locale }) {
  const t = useTranslations("HomeLink");

  return (
    <nav className="home-link" aria-label={t("home")}>
      <a href={`/${locale}`}>{t("home")}</a>
    </nav>
  );
}
