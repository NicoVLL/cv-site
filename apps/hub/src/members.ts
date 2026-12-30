import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "./auth";
import { pool, transaction } from "./database/pool";
import { countUnshared, passOnPlans } from "./plans";

export const roles = ["member", "administrator"] as const;
export type Role = (typeof roles)[number];

export interface Member {
  id: string;
  email: string;
  role: Role;
  /** Their name at Google, or null until they enter for the first time. */
  name: string | null;
}

const members = `
  select member.id, member.email, member.role, "user".name
  from member
  left join account on account."providerId" = 'google' and account."accountId" = member.google_id
  left join "user" on "user".id = account."userId"`;

/**
 * Who is making this request, or undefined if they may not be here. It asks the
 * database every time, so whoever stops being a Member is out at once.
 */
export const currentMember = cache(async () => {
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return undefined;
  const { rows } = await pool.query<Member>(`${members} where "user".id = $1`, [session.user.id]);
  return rows[0];
});

// The functions below check who is asking by themselves, so a page or an action
// cannot forget to.

/** Whoever has not entered is sent to the entry. */
export async function requireMember() {
  return (await currentMember()) ?? redirect("/");
}

async function requireAdministrator() {
  const member = await requireMember();
  if (member.role !== "administrator") notFound();
  return member;
}

/** Everyone who may enter, for the Administrator. */
export async function listMembers() {
  const administrator = await requireAdministrator();
  const { rows } = await pool.query<Member>(`${members} order by member.id`);
  return { administrator, members: rows };
}

/** Lets an address enter. If it was already invited, nothing changes. */
export async function inviteMember(address: string, role: Role) {
  await requireAdministrator();
  const email = address.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new Error("That is not an address.");
  await pool.query("insert into member (email, role) values ($1, $2) on conflict (email) do nothing", [email, role]);
}

/** Nobody can change their own Role, so there is always an Administrator. */
export async function changeRole(id: string, role: Role) {
  const administrator = await requireAdministrator();
  if (id === administrator.id) throw new Error("Nobody can change their own Role.");
  await pool.query("update member set role = $2 where id = $1", [id, role]);
}

/**
 * Someone the Administrator could remove, and how many Plans and Ideas would be
 * deleted because nobody else sees them. Undefined if there is no such Member or
 * it is whoever is asking.
 */
export async function memberToRemove(id: string) {
  const administrator = await requireAdministrator();
  // As text, because the id comes from an address and may be anything.
  const { rows } = await pool.query<Member>(`${members} where member.id::text = $1`, [id]);
  const member = rows[0];
  if (!member || member.id === administrator.id) return undefined;
  return { member, unshared: await countUnshared(member) };
}

/**
 * Removes a Member and everything about them, except what others still see. If
 * the warning did not say how many Plans and Ideas would be deleted now, it
 * changes nothing and returns false.
 */
export async function removeMember(id: string, warned: number) {
  const administrator = await requireAdministrator();
  // Nobody can remove themselves, and someone else may have just removed them.
  if (!(await memberToRemove(id))) return true;
  return transaction(async (database) => {
    if (!(await passOnPlans(database, { id }, administrator, warned))) return false;
    // Two Administrators could be removing each other, and one has to stay.
    const { rowCount } = await database.query("select from member where id = $1 and role = 'administrator'", [
      administrator.id,
    ]);
    if (!rowCount) throw new Error("Only an Administrator can remove a Member.");
    // Their name, their address and their open sessions, which Better Auth keeps.
    await database.query(
      `delete from "user" using account, member
       where account."userId" = "user".id and account."providerId" = 'google'
         and account."accountId" = member.google_id and member.id = $1`,
      [id],
    );
    await database.query("delete from member where id = $1", [id]);
    return true;
  });
}
