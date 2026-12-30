import { getLocale, getTranslations } from "next-intl/server";
import { overdueBackup } from "@/backups";
import { formatDay } from "@/calendar";
import type { Member } from "@/members";
import { dayOf } from "@/today";

/** Tells the Administrator that the copies have stopped. Otherwise, nothing. */
export async function BackupNotice({ member }: { member: Member }) {
  const overdue = await overdueBackup(member);
  if (!overdue) return null;
  const t = await getTranslations("Backups");
  const { last } = overdue;
  const day =
    last && formatDay(await dayOf(last), await getLocale(), { day: "numeric", month: "long", year: "numeric" });
  return (
    <section className="notice" aria-labelledby="backups">
      <h2 id="backups">{t("title")}</h2>
      <p>{day ? t("last", { day }) : t("none")}</p>
      <a href="https://github.com/NicoVLL/hub-backups/actions">{t("see")}</a>
    </section>
  );
}
