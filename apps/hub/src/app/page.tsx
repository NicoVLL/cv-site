import { getTranslations } from "next-intl/server";
import { viewFrom } from "@/calendar-view";
import { Planning } from "@/components/planning";
import { currentMember } from "@/session";
import { today } from "@/today";

export default async function StartPage({ searchParams }: PageProps<"/">) {
  const member = await currentMember();
  const asked = await searchParams;
  return member ? <Planning member={member} view={viewFrom(asked, await today())} /> : <Entry error={asked.error} />;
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
