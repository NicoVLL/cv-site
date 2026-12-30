// The copies of the database, which are made outside the Hub (see backup/).
import type { Member } from "./members";
import { pool } from "./database/pool";
import type { Day } from "./plans";

// Copies are made once a day, but GitHub can start one hours late.
const longestWait = 48 * 60 * 60 * 1000;

const isOverdue = (last: Date | null) => !last || Date.now() - last.getTime() > longestWait;

/**
 * The day of the last copy, or null if there is none, when it is time to worry.
 * Only the Administrator can do something about it, so nobody else is told.
 */
export async function overdueBackup(asker: Member): Promise<{ day: Day | null } | undefined> {
  if (asker.role !== "administrator") return undefined;
  const { rows } = await pool.query<{ last: Date | null }>("select max(made_at) as last from backup");
  const { last } = rows[0]!;
  return isOverdue(last) ? { day: last && last.toISOString().slice(0, 10) } : undefined;
}
