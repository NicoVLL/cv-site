import { TopBar } from "design/top-bar";
import { getLocale, getTranslations } from "next-intl/server";
import { chooseLanguage } from "@/i18n/actions";
import { currentMember } from "@/members";

export async function HubBar() {
  const t = await getTranslations("HubBar");
  const locale = await getLocale();
  const member = await currentMember();

  return (
    <TopBar home={`https://nicolaslara.cl/${locale}`} label={t("label")}>
      <a href="/">Hub</a>
      {member?.role === "administrator" && <a href="/members">{t("members")}</a>}
      <form className="end" action={chooseLanguage.bind(null, locale === "es" ? "en" : "es")}>
        <button lang={locale === "es" ? "en" : "es"}>{t("otherLanguage")}</button>
      </form>
      {member && (
        <form method="post" action="/sign-out">
          <button>{t("signOut")}</button>
        </form>
      )}
    </TopBar>
  );
}
