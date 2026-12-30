import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { change, invite } from "@/app/members/actions";
import { listMembers, roles, type Role } from "@/members";
import { requireMember } from "@/session";

/** Everyone who may enter. Only the Administrator sees it. */
export async function MemberList() {
  const administrator = await requireMember();
  const members = (await listMembers(administrator)) ?? notFound();
  const t = await getTranslations("Members");

  return (
    <main>
      <h1>{t("title")}</h1>
      <ul className="members">
        {members.map((member) => (
          <li key={member.id}>
            <div>
              <p>{member.name ?? member.email}</p>
              <p className="secondary">{member.name ? member.email : t("notYet")}</p>
            </div>
            {member.id === administrator.id ? (
              <p className="secondary">{t(member.role)}</p>
            ) : (
              <div className="member-actions">
                <form action={change.bind(null, member.id)}>
                  <RoleSelect key={member.role} label={t("roleOf", { email: member.email })} current={member.role} />
                  <button className="quiet-button">{t("change")}</button>
                </form>
                <Link
                  className="quiet-button"
                  href={`/members/${member.id}/remove`}
                  scroll={false}
                  prefetch={false}
                  aria-label={t("removeOne", { name: member.name ?? member.email })}
                >
                  {t("remove")}
                </Link>
              </div>
            )}
          </li>
        ))}
      </ul>

      <h2>{t("inviteTitle")}</h2>
      <p className="secondary">{t("inviteExplanation")}</p>
      <form action={invite} className="invite">
        <label>
          {t("email")}
          <input type="email" name="email" required autoComplete="off" />
        </label>
        <label>
          {t("role")}
          <RoleSelect current="member" />
        </label>
        <button className="button">{t("invite")}</button>
      </form>
    </main>
  );
}

function RoleSelect({ current, label }: { current: Role; label?: string }) {
  const t = useTranslations("Members");
  return (
    <select name="role" defaultValue={current} aria-label={label}>
      {roles.map((role) => (
        <option key={role} value={role}>
          {t(role)}
        </option>
      ))}
    </select>
  );
}
