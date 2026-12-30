import { pool } from "./database/pool";

/** A Google account that wants to enter. */
export interface GoogleAccount {
  /** Google's number for the account. Unlike the address, it never changes. */
  id: string;
  email: string;
  emailVerified: boolean;
}

export interface Invitation {
  email: string;
  /** The account that already used this invitation, if any. */
  googleId: string | null;
}

/**
 * Whether the account may enter with this invitation: the one it already used
 * or, if there is none, the one for its address.
 */
export function mayEnter(account: GoogleAccount, invitation: Invitation | undefined): boolean {
  if (!invitation) return false;
  if (invitation.googleId) return invitation.googleId === account.id;
  // The address is all that links them, so Google must have verified it.
  return account.emailVerified;
}

/** Whether the account may enter. The first time, it takes its invitation. */
export async function useInvitation({ email, ...account }: GoogleAccount) {
  const visitor = { ...account, email: email.toLowerCase() };
  const { rows } = await pool.query<Invitation>(
    `select email, google_id as "googleId" from member
     where google_id = $1 or email = $2
     order by google_id = $1 desc nulls last limit 1`,
    [visitor.id, visitor.email],
  );
  const invitation = rows[0];
  if (!invitation || !mayEnter(visitor, invitation)) return false;

  // Two accounts could try to use the same invitation at once.
  const { rowCount } = await pool.query(
    "update member set google_id = $1 where email = $2 and (google_id is null or google_id = $1)",
    [visitor.id, invitation.email],
  );
  return rowCount === 1;
}
