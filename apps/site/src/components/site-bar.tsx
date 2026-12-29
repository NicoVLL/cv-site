import { TopBar } from "design/top-bar";
import { useTranslations, type Locale } from "next-intl";
import { pagePaths } from "@/addresses";
import { SamePageLink } from "./same-page-link";

export function SiteBar({ locale, current }: { locale: Locale; current?: "cv" }) {
  const t = useTranslations("SiteBar");

  return (
    <TopBar home={`/${locale}`} label={t("label")}>
      <a href={`/${locale}${pagePaths.cv}`} aria-current={current === "cv" ? "page" : undefined}>
        {t("cv")}
      </a>
      <div className="end">
        <SamePageLink locale={locale === "es" ? "en" : "es"}>{t("otherLanguage")}</SamePageLink>
      </div>
    </TopBar>
  );
}
