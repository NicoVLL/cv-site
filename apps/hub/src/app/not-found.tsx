import { useTranslations } from "next-intl";

export default function NotFoundPage() {
  const t = useTranslations("NotFound");
  return (
    <main>
      <h1>{t("title")}</h1>
      <p>
        <a href="/">{t("backToStart")}</a>
      </p>
    </main>
  );
}
