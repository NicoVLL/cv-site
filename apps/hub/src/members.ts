import type { PoolClient } from "pg";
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

/** A Google account that wants to enter. */
export interface GoogleAccount {
  /** Google's number for the account. Unlike the address, it never changes. */
  id: string;
  email: string;
  emailVerified: boolean;
}

/** Whoever is asking. What only an Administrator may do checks their Role by itself. */
type Asker = Pick<Member, "id">;

/** Finds the account that Better Auth stores for a Member, by the Google account that took their invitation. */
const isTheirAccount = `account."providerId" = 'google' and account."accountId" = member.google_id`;
const members = `
  select member.id, member.email, member.role, "user".name
  from member
  left join account on ${isTheirAccount}
  left join "user" on "user".id = account."userId"`;

/** The Member that Better Auth knows by this id, or undefined if they no longer are one. */
export async function findMember(userId: string): Promise<Member | undefined> {
  const { rows } = await pool.query<Member>(`${members} where "user".id = $1`, [userId]);
  return rows[0];
}

/**
 * Whether the account may enter: with the invitation it already used or, if
 * there is none, with an unused one for its address, which it takes.
 */
export async function useInvitation({ id, email, emailVerified }: GoogleAccount) {
  // Two accounts could try to use the same invitation at once, so it is checked
  // as it is taken. The address is all that links them, so Google must have verified it.
  const { rowCount } = await pool.query(
    `update member set google_id = $1
     where id = (
       select id from member where google_id = $1 or email = $2
       order by google_id = $1 desc nulls last limit 1
     ) and (google_id = $1 or (google_id is null and $3))`,
    [id, email.toLowerCase(), emailVerified],
  );
  return rowCount === 1;
}

// In the two queries below, $1 is whoever is asking.
const isAskedByAdministrator =
  "exists (select from member asker where asker.id = $1 and asker.role = 'administrator')";

/** Everyone who may enter. Undefined if the asker is not an Administrator. */
export async function listMembers(asker: Asker): Promise<Member[] | undefined> {
  const { rows } = await pool.query<Member>(`${members} where ${isAskedByAdministrator} order by member.id`, [asker.id]);
  // An Administrator would at least find themselves.
  return rows.length ? rows : undefined;
}

/**
 * Someone the asker could remove, and how many Plans and Ideas would be deleted
 * because nobody else sees them. Undefined if there is no such Member, if it is
 * the asker or if the asker is not an Administrator.
 */
export async function memberToRemove(asker: Asker, id: string) {
  // As text, because the id comes from an address and may be anything.
  const { rows } = await pool.query<Member>(
    `${members} where ${isAskedByAdministrator} and member.id::text = $2 and member.id <> $1`,
    [asker.id, id],
  );
  const member = rows[0];
  return member && { member, unshared: await countUnshared(member) };
}

/**
 * Makes a change if the asker is an Administrator, or else returns undefined.
 * Until it ends no other change starts, so two Administrators cannot take each
 * other's Role at once. As long as no change lets the asker lose their own Role,
 * there is always one.
 */
async function asAdministrator<T>(asker: Asker, change: (database: PoolClient) => Promise<T>) {
  return transaction(async (database) => {
    // Others can still read the Members and create Plans.
    await database.query("lock table member in share row exclusive mode");
    const { rowCount } = await database.query("select from member where id = $1 and role = 'administrator'", [asker.id]);
    return rowCount ? change(database) : undefined;
  });
}

/** Lets an address enter. If it was already invited, nothing changes. Whether the asker may invite. */
export async function inviteMember(asker: Asker, address: string, role: Role) {
  const invited = await asAdministrator(asker, async (database) => {
    const email = address.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new Error("That is not an address.");
    await database.query("insert into member (email, role) values ($1, $2) on conflict (email) do nothing", [email, role]);
    return true;
  });
  return invited ?? false;
}

/** Whether the asker may change it. Nobody can change their own Role. */
export async function changeRole(asker: Asker, id: string, role: Role) {
  if (id === asker.id) return false;
  const changed = await asAdministrator(asker, async (database) => {
    await database.query("update member set role = $2 where id::text = $1", [id, role]);
    return true;
  });
  return changed ?? false;
}

/**
 * Removes a Member and everything about them, except what others still see. If
 * the warning did not say how many Plans and Ideas would be deleted now, it is
 * outdated and nothing changes. Someone already gone counts as removed. It is refused if the asker is not an
 * Administrator or is removing themselves.
 */
export async function removeMember(
  asker: Asker,
  id: string,
  warned: number,
): Promise<"removed" | "outdated" | "refused"> {
  if (id === asker.id) return "refused";
  const result = await asAdministrator(asker, async (database) => {
    const { rows } = await database.query<Asker>("select id from member where id::text = $1", [id]);
    const leaving = rows[0];
    // Someone else may have just removed them.
    if (!leaving) return "removed";
    if (!(await passOnPlans(database, leaving, asker, warned))) return "outdated";
    // Their name, their address and their open sessions, which Better Auth keeps.
    await database.query(
      `delete from "user" using account, member
       where account."userId" = "user".id and ${isTheirAccount} and member.id = $1`,
      [leaving.id],
    );
    await database.query("delete from member where id = $1", [leaving.id]);
    return "removed";
  });
  return result ?? "refused";
}
