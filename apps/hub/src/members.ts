import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "./auth";
import { pool } from "./database/pool";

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
