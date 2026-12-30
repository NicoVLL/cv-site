import { getTranslations } from "next-intl/server";
import { currentMember } from "@/members";

export default async function StartPage({ searchParams }: PageProps<"/">) {
  const member = await currentMember();
  if (!member) return <Entry error={(await searchParams).error} />;

  const t = await getTranslations("Start");
  return (
    <main>
      <h1>{t("greeting", { name: member.name ?? member.email })}</h1>
      <p>{t("empty")}</p>
    </main>
  );
}

// An account_not_linked is another Google account with the address of a Member.
const notInvited = ["not_invited", "account_not_linked"];

/** Better Auth sends people here with the reason why they could not enter. */
async function Entry({ error }: { error?: string | string[] }) {
  const t = await getTranslations("Entry");
  return (
    <main className="entry">
      <h1>Hub</h1>
      <p>{t("explanation")}</p>
      {error && (
        <p role="alert" className="notice">
          {t(notInvited.includes(String(error)) ? "notInvited" : "failed")}
        </p>
      )}
      <form method="post" action="/sign-in">
        <button className="button">{t("enter")}</button>
      </form>
    </main>
  );
}
