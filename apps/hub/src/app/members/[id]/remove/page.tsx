import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MemberList } from "@/components/member-list";
import { PageDialog } from "@/components/page-dialog";
import { memberToRemove } from "@/members";
import { requireMember } from "@/session";
import { remove } from "../../actions";

export default async function RemoveMemberPage({ params, searchParams }: PageProps<"/members/[id]/remove">) {
  const asker = await requireMember();
  // Whoever is not an Administrator does not find the Members either.
  const { member, unshared } = (await memberToRemove(asker, (await params).id)) ?? redirect("/members");
  const { changed } = await searchParams;
  const t = await getTranslations("Members");

  return (
    <>
      <MemberList />
      <PageDialog title={t("removing")} back="/members">
        <div className="dialog-body">
          {changed !== undefined && (
            <p role="alert" className="notice">
              {t("changed")}
            </p>
          )}
          <div>
            <p>{t("confirmRemove", { name: member.name ?? member.email })}</p>
            {member.name && <p className="secondary">{member.email}</p>}
          </div>
          {unshared > 0 && <p>{t("unshared", { count: unshared })}</p>}
          {member.name && <p>{t("sharedStays")}</p>}
        </div>
        <form action={remove.bind(null, member.id, unshared)}>
          <footer>
            <Link className="quiet-button" href="/members" scroll={false}>
              {t("cancel")}
            </Link>
            <button className="button">{t("remove")}</button>
          </footer>
        </form>
      </PageDialog>
    </>
  );
}
