import { pool } from "./database/pool";
import type { Member } from "./members";

/** A day of the calendar, such as "2027-03-14". They sort as text. */
export type Day = string;

export interface PlanDetails {
  title: string;
  firstDay: Day;
  /** The same as the first one unless the Plan lasts several days. */
  lastDay: Day;
  /** When it starts on the first day, such as "20:30". */
  time: string | null;
  place: string | null;
  mapUrl: string | null;
  notes: string | null;
}

export interface Plan extends PlanDetails {
  id: string;
}

/** Whoever is asking. Nothing here answers without knowing it. */
type Asker = Pick<Member, "id">;

/**
 * Who sees and edits a Plan, and who can delete it (ADR-0005). In every query
 * below, $1 is whoever is asking. A Role never counts, not even the
 * Administrator's.
 */
const isVisible = "plan.creator_id = $1";
const isDeletable = "plan.creator_id = $1";

const select = `
  select id, title, first_day::text as "firstDay", last_day::text as "lastDay",
    to_char(time, 'HH24:MI') as time, place, map_url as "mapUrl", notes
  from plan where ${isVisible}`;
const inOrder = "order by first_day, time nulls first, created_at";
const latestFirst = "order by first_day desc, time desc nulls last, created_at desc";

/** Plans with at least one day in the range, both ends included. */
export async function plansBetween(asker: Asker, from: Day, to: Day) {
  const { rows } = await pool.query<Plan>(`${select} and last_day >= $2 and first_day <= $3 ${inOrder}`, [
    asker.id,
    from,
    to,
  ]);
  return rows;
}

/** Plans whose last day has not ended. */
export async function upcomingPlans(asker: Asker, today: Day) {
  const { rows } = await pool.query<Plan>(`${select} and last_day >= $2 ${inOrder}`, [asker.id, today]);
  return rows;
}

export async function pastPlans(asker: Asker, today: Day) {
  const { rows } = await pool.query<Plan>(`${select} and last_day < $2 ${latestFirst}`, [asker.id, today]);
  return rows;
}

/** Undefined both when it does not exist and when the asker may not see it. */
export async function findPlan(asker: Asker, id: string): Promise<Plan | undefined> {
  // As text, because the id comes from an address and may be anything.
  const { rows } = await pool.query<Plan>(`${select} and id::text = $2`, [asker.id, id]);
  return rows[0];
}

export async function createPlan(asker: Asker, plan: PlanDetails) {
  const { rows } = await pool.query<{ id: string }>(
    `insert into plan (creator_id, title, first_day, last_day, time, place, map_url, notes)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
    [asker.id, ...values(plan)],
  );
  return rows[0]!.id;
}

/** Whether there was such a Plan and the asker could edit it. */
export async function editPlan(asker: Asker, id: string, plan: PlanDetails) {
  const { rowCount } = await pool.query(
    `update plan set title = $2, first_day = $3, last_day = $4, time = $5, place = $6, map_url = $7, notes = $8
     where ${isVisible} and id::text = $9`,
    [asker.id, ...values(plan), id],
  );
  return rowCount === 1;
}

/** Whether there was such a Plan and the asker could delete it. */
export async function deletePlan(asker: Asker, id: string) {
  const { rowCount } = await pool.query(`delete from plan where ${isDeletable} and id::text = $2`, [asker.id, id]);
  return rowCount === 1;
}

const values = (plan: PlanDetails) => [
  plan.title,
  plan.firstDay,
  plan.lastDay,
  plan.time,
  plan.place,
  plan.mapUrl,
  plan.notes,
];
