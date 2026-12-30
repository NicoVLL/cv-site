// The module that decides who sees and changes Plans, with a database of its own.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startLocalPostgres } from "../../src/database/local";

type Plans = typeof import("../../src/plans");

let database: Awaited<ReturnType<typeof startLocalPostgres>>;
let plans: Plans;
let pool: typeof import("../../src/database/pool").pool;

beforeAll(async () => {
  const databaseDir = join(tmpdir(), "nicolaslara-hub-plans-tests");
  await rm(databaseDir, { recursive: true, force: true });
  database = await startLocalPostgres(databaseDir, 55436);
  // Bun also reads .env.local, so nothing of it may be left.
  process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED = database.url;
  process.env.HUB_ADMINISTRATOR = "";
  await import("../../src/database/migrate");
  ({ pool } = await import("../../src/database/pool"));
  plans = await import("../../src/plans");
}, 30_000);

afterAll(async () => {
  await pool?.end();
  await database?.stop();
});

async function someone(role: "member" | "administrator" = "member") {
  const { rows } = await pool.query<{ id: string }>("insert into member (email, role) values ($1, $2) returning id", [
    `${crypto.randomUUID()}@example.com`,
    role,
  ]);
  return rows[0]!;
}

const dinner = {
  title: "Dinner",
  firstDay: "2027-03-14",
  lastDay: "2027-03-14",
  time: "20:30",
  place: "Barrio Italia",
  mapUrl: "https://maps.app.goo.gl/example",
  notes: "Book a table.\nBring the jacket.",
};
const trip = {
  title: "Trip",
  firstDay: "2027-03-30",
  lastDay: "2027-04-02",
  time: null,
  place: null,
  mapUrl: null,
  notes: null,
};

test("a Plan comes back as it was written, with its days as days", async () => {
  const eva = await someone();
  const id = await plans.createPlan(eva, dinner);
  expect(await plans.findPlan(eva, id)).toEqual({ id, ...dinner });
  const other = await plans.createPlan(eva, trip);
  expect(await plans.findPlan(eva, other)).toEqual({ id: other, ...trip });
});

test("the creator can edit and delete it", async () => {
  const eva = await someone();
  const id = await plans.createPlan(eva, dinner);
  expect(await plans.editPlan(eva, id, { ...trip, title: "Longer trip" })).toBe(true);
  expect(await plans.findPlan(eva, id)).toEqual({ id, ...trip, title: "Longer trip" });
  expect(await plans.deletePlan(eva, id)).toBe(true);
  expect(await plans.findPlan(eva, id)).toBeUndefined();
});

describe.each(["member", "administrator"] as const)("another person, as %s,", (role) => {
  test("neither sees nor changes it, even knowing which one it is", async () => {
    const [eva, other] = [await someone(), await someone(role)];
    const id = await plans.createPlan(eva, dinner);

    expect(await plans.findPlan(other, id)).toBeUndefined();
    expect(await plans.plansBetween(other, "2000-01-01", "2100-01-01")).toEqual([]);
    expect(await plans.upcomingPlans(other, "2000-01-01")).toEqual([]);
    expect(await plans.pastPlans(other, "2100-01-01")).toEqual([]);
    expect(await plans.editPlan(other, id, trip)).toBe(false);
    expect(await plans.deletePlan(other, id)).toBe(false);
    expect(await plans.findPlan(eva, id)).toEqual({ id, ...dinner });
  });
});

test("something that is not the address of any Plan finds nothing", async () => {
  const eva = await someone();
  for (const id of ["1", "'; drop table plan; --", crypto.randomUUID()]) {
    expect(await plans.findPlan(eva, id)).toBeUndefined();
    expect(await plans.editPlan(eva, id, dinner)).toBe(false);
    expect(await plans.deletePlan(eva, id)).toBe(false);
  }
});

const titles = (list: { title: string }[]) => list.map(({ title }) => title);

test("a Plan is upcoming until its last day ends, and past from the next one on", async () => {
  const eva = await someone();
  await plans.createPlan(eva, trip);
  for (const today of ["2027-01-01", "2027-03-30", "2027-04-01", "2027-04-02"]) {
    expect(titles(await plans.upcomingPlans(eva, today)), today).toEqual(["Trip"]);
    expect(await plans.pastPlans(eva, today), today).toEqual([]);
  }
  expect(await plans.upcomingPlans(eva, "2027-04-03")).toEqual([]);
  expect(titles(await plans.pastPlans(eva, "2027-04-03"))).toEqual(["Trip"]);
});

test("what comes next is in order, and what passed starts with the latest", async () => {
  const eva = await someone();
  const on = (title: string, firstDay: string, time: string | null = null) =>
    plans.createPlan(eva, { ...trip, title, firstDay, lastDay: firstDay, time });
  await on("Evening", "2027-05-02", "21:00");
  await on("Later", "2027-05-03");
  await on("Morning", "2027-05-02", "09:00");
  await on("All day", "2027-05-02");
  const inOrder = ["All day", "Morning", "Evening", "Later"];
  expect(titles(await plans.upcomingPlans(eva, "2027-05-01"))).toEqual(inOrder);
  expect(titles(await plans.pastPlans(eva, "2027-06-01"))).toEqual(inOrder.toReversed());
});

test("a range of days includes the Plans that only touch it", async () => {
  const eva = await someone();
  await plans.createPlan(eva, trip);
  const found = async (from: string, to: string) => titles(await plans.plansBetween(eva, from, to));
  expect(await found("2027-04-02", "2027-04-30")).toEqual(["Trip"]);
  expect(await found("2027-03-01", "2027-03-30")).toEqual(["Trip"]);
  expect(await found("2027-03-31", "2027-04-01")).toEqual(["Trip"]);
  expect(await found("2027-04-03", "2027-04-30")).toEqual([]);
  expect(await found("2027-03-01", "2027-03-29")).toEqual([]);
});

test("the database can close the connections that nobody is using", async () => {
  const eva = await someone();
  await plans.createPlan(eva, trip);
  const { Client } = await import("pg");
  const other = new Client({ connectionString: database.url });
  await other.connect();
  await other.query("select pg_terminate_backend(pid) from pg_stat_activity where pid <> pg_backend_pid() and datname = 'postgres'");
  await other.end();
  await Bun.sleep(200);
  expect(titles(await plans.upcomingPlans(eva, "2027-01-01"))).toEqual(["Trip"]);
});
