import { getTranslations } from "next-intl/server";
import { Planning } from "@/components/planning";
import { currentMember } from "@/members";

export default async function StartPage({ searchParams }: PageProps<"/">) {
  const member = await currentMember();
  const { error, month, day } = await searchParams;
  return member ? <Planning member={member} month={month} day={day} /> : <Entry error={error} />;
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
