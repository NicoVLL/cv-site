import type { PoolClient } from "pg";
import { pool } from "./database/pool";
import type { Member } from "./members";

/** A day of the calendar, such as "2027-03-14". They sort as text. */
export type Day = string;

export interface IdeaDetails {
  title: string;
  place: string | null;
  mapUrl: string | null;
  notes: string | null;
}

export interface PlanDate {
  firstDay: Day;
  /** The same as the first one unless the Plan lasts several days. */
  lastDay: Day;
  /** When it starts on the first day, such as "20:30". */
  time: string | null;
}

export type PlanDetails = IdeaDetails & PlanDate;

/** A Member, as the others see them. */
export interface Person {
  id: string;
  name: string;
}

interface Shareable {
  id: string;
  creator: Person;
  /** Everyone else who sees it, by name. */
  sharedWith: Person[];
  /** Whether whoever is asking created it, and so can delete and share it. */
  isCreator: boolean;
}

export type Plan = PlanDetails & Shareable;

const noDate = { firstDay: null, lastDay: null, time: null };
/** Something to do someday: what a Plan is before it has a date. */
export type Idea = IdeaDetails & typeof noDate & Shareable;

/** Whoever is asking. Nothing here answers without knowing it. */
type Asker = Pick<Member, "id">;

/**
 * Who sees and edits a Plan or an Idea, and who deletes it and decides who sees
 * it (ADR-0005). In every query below, $1 is whoever is asking. A Role never
 * counts, not even the Administrator's.
 */
const isCreator = "plan.creator_id = $1";
const isVisible = `(${isCreator} or exists (
  select from plan_share where plan_share.plan_id = plan.id and plan_share.member_id = $1
))`;

const asPerson = "json_build_object('id', person.id::text, 'name', person.name)";
const select = `
  select id, title, first_day::text as "firstDay", last_day::text as "lastDay",
    to_char(time, 'HH24:MI') as time, place, map_url as "mapUrl", notes,
    ${isCreator} as "isCreator",
    (select ${asPerson} from person where person.id = plan.creator_id) as creator,
    (select coalesce(json_agg(${asPerson} order by person.name, person.id), '[]')
     from plan_share join person on person.id = plan_share.member_id
     where plan_share.plan_id = plan.id) as "sharedWith"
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

/** The Ideas that have no date yet, starting with the latest. */
export async function pendingIdeas(asker: Asker) {
  const { rows } = await pool.query<Idea>(`${select} and first_day is null order by created_at desc`, [asker.id]);
  return rows;
}

/** A Plan or an Idea. Undefined both when it does not exist and when the asker may not see it. */
export async function findPlan(asker: Asker, id: string): Promise<Plan | Idea | undefined> {
  // As text, because the id comes from an address and may be anything.
  const { rows } = await pool.query<Plan | Idea>(`${select} and id::text = $2`, [asker.id, id]);
  return rows[0];
}

/** Only its creator sees it, unless it says who else does. */
export const createPlan = (asker: Asker, plan: PlanDetails, sharedWith?: string[]) => create(asker, plan, sharedWith);

/** Only its creator sees it, unless it says who else does. */
export const createIdea = (asker: Asker, idea: IdeaDetails, sharedWith?: string[]) =>
  create(asker, { ...idea, ...noDate }, sharedWith);

async function create(asker: Asker, plan: PlanDetails | (IdeaDetails & typeof noDate), sharedWith: string[] = []) {
  const { rows } = await pool.query<{ id: string }>(
    `with created as (
       insert into plan (creator_id, title, first_day, last_day, time, place, map_url, notes)
       values ($1, $2, $3, $4, $5, $6, $7, $8) returning id
     ), shared as (
       insert into plan_share (plan_id, member_id)
       select created.id, person.id from created, person
       where person.id::text = any($9::text[]) and person.id <> $1
     )
     select id from created`,
    [asker.id, ...values(plan), sharedWith],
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

/** Whether there was such an Idea and the asker could edit it. If someone has just given it a date, it stays. */
export async function editIdea(asker: Asker, id: string, { title, place, mapUrl, notes }: IdeaDetails) {
  const { rowCount } = await pool.query(
    `update plan set title = $2, place = $3, map_url = $4, notes = $5
     where ${isVisible} and id::text = $6`,
    [asker.id, title, place, mapUrl, notes, id],
  );
  return rowCount === 1;
}

/** Turns an Idea into a Plan. Whether there was such an Idea, still with no date, and the asker could edit it. */
export async function giveDate(asker: Asker, id: string, { firstDay, lastDay, time }: PlanDate) {
  const { rowCount } = await pool.query(
    `update plan set first_day = $2, last_day = $3, time = $4
     where ${isVisible} and first_day is null and id::text = $5`,
    [asker.id, firstDay, lastDay, time, id],
  );
  return rowCount === 1;
}

/** Whether there was such a Plan or Idea and the asker could delete it. */
export async function deletePlan(asker: Asker, id: string) {
  const { rowCount } = await pool.query(`delete from plan where ${isCreator} and id::text = $2`, [asker.id, id]);
  return rowCount === 1;
}

/** Everyone the asker can share with: the Members who have entered. */
export async function peopleToShareWith(asker: Asker) {
  const { rows } = await pool.query<Person>("select id, name from person where id <> $1 order by name, id", [asker.id]);
  return rows;
}

/** Whether there was such a Plan and the asker decides who sees it. */
export async function sharePlan(asker: Asker, id: string, person: string) {
  const { rowCount } = await pool.query(
    `with own as (
       select id from plan where ${isCreator} and id::text = $2
     ), shared as (
       insert into plan_share (plan_id, member_id)
       select own.id, person.id from own, person where person.id::text = $3 and person.id <> $1
       on conflict do nothing
     )
     select from own`,
    [asker.id, id, person],
  );
  return rowCount === 1;
}

/** Whether there was such a Plan and the asker decides who sees it. */
export async function stopSharingPlan(asker: Asker, id: string, person: string) {
  const { rowCount } = await pool.query(
    `with own as (
       select id from plan where ${isCreator} and id::text = $2
     ), stopped as (
       delete from plan_share using own where plan_share.plan_id = own.id and plan_share.member_id::text = $3
     )
     select from own`,
    [asker.id, id, person],
  );
  return rowCount === 1;
}

const isUnshared = `${isCreator} and not exists (select from plan_share where plan_share.plan_id = plan.id)`;

/** How many Plans and Ideas of a Member nobody else sees: all that an Administrator may know about them. */
export async function countUnshared(member: Asker, database: Pick<PoolClient, "query"> = pool) {
  const { rows } = await database.query<{ count: number }>(
    `select count(*)::int as count from plan where ${isUnshared}`,
    [member.id],
  );
  return rows[0]!.count;
}

/**
 * What happens to the Plans and Ideas of a Member whom the Administrator is
 * removing. Each one passes to the Administrator, if they see it, or else to
 * whoever was invited first among those who do. What nobody else sees is deleted.
 *
 * If that is not as many as the warning said, it changes nothing and returns false.
 */
export async function passOnPlans(database: PoolClient, leaving: Asker, administrator: Asker, warned: number) {
  // Until the transaction ends, others can read Plans, but not change who sees them.
  await database.query("lock table plan, plan_share in share row exclusive mode");
  if ((await countUnshared(leaving, database)) !== warned) return false;
  await database.query(`delete from plan where ${isUnshared}`, [leaving.id]);
  await database.query(
    `with heir as (
       select distinct on (plan_id) plan_id, member_id
       from plan_share join plan on plan.id = plan_share.plan_id
       where ${isCreator}
       order by plan_id, member_id = $2 desc, member_id
     ), inherited as (
       update plan set creator_id = heir.member_id from heir
       where plan.id = heir.plan_id returning plan.id, plan.creator_id
     )
     delete from plan_share using inherited
     where plan_share.plan_id = inherited.id and plan_share.member_id = inherited.creator_id`,
    [leaving.id, administrator.id],
  );
  return true;
}

const values = (plan: PlanDetails | (IdeaDetails & typeof noDate)) => [
  plan.title,
  plan.firstDay,
  plan.lastDay,
  plan.time,
  plan.place,
  plan.mapUrl,
  plan.notes,
];
