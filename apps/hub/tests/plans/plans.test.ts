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
let transaction: typeof import("../../src/database/pool").transaction;

beforeAll(async () => {
  const databaseDir = join(tmpdir(), "nicolaslara-hub-plans-tests");
  await rm(databaseDir, { recursive: true, force: true });
  database = await startLocalPostgres(databaseDir, 55436);
  // Bun also reads .env.local, so nothing of it may be left.
  process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED = database.url;
  process.env.HUB_ADMINISTRATOR = "";
  await import("../../src/database/migrate");
  ({ pool, transaction } = await import("../../src/database/pool"));
  plans = await import("../../src/plans");
}, 30_000);

afterAll(async () => {
  await pool?.end();
  await database?.stop();
});

/** Someone invited who has not entered yet. */
async function invited(role: "member" | "administrator" = "member") {
  const googleId = crypto.randomUUID();
  const { rows } = await pool.query<{ id: string }>("insert into member (email, role) values ($1, $2) returning id", [
    `${googleId}@example.com`,
    role,
  ]);
  return { id: rows[0]!.id, googleId };
}

/** A Member, as they are after entering with Google. */
async function someone(role: "member" | "administrator" = "member", name = "Eva") {
  const { id, googleId } = await invited(role);
  await pool.query('insert into "user" (id, name, email, "emailVerified") values ($1, $2, $3, true)', [
    googleId,
    name,
    `${googleId}@example.com`,
  ]);
  await pool.query(
    `insert into account (id, "accountId", "providerId", "userId", "updatedAt") values ($1, $1, 'google', $1, now())`,
    [googleId],
  );
  await pool.query("update member set google_id = $2 where id = $1", [id, googleId]);
  return { id, name };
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
const museum = { title: "Museum", place: "Quinta Normal", mapUrl: "https://maps.app.goo.gl/museum", notes: "Closed on Mondays." };
const picnic = { title: "Picnic", place: null, mapUrl: null, notes: null };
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
  expect(await plans.findPlan(eva, id)).toMatchObject({ id, ...dinner });
  const other = await plans.createPlan(eva, trip);
  expect(await plans.findPlan(eva, other)).toMatchObject({ id: other, ...trip });
});

test("the creator can edit and delete it", async () => {
  const eva = await someone();
  const id = await plans.createPlan(eva, dinner);
  expect(await plans.editPlan(eva, id, { ...trip, title: "Longer trip" })).toBe(true);
  expect(await plans.findPlan(eva, id)).toMatchObject({ id, ...trip, title: "Longer trip" });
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
    expect(await plans.sharePlan(other, id, other.id)).toBe(false);
    expect(await plans.stopSharingPlan(other, id, other.id)).toBe(false);
    expect(await plans.findPlan(eva, id)).toMatchObject({ id, ...dinner });
  });

  test("neither sees nor changes an Idea, even knowing which one it is", async () => {
    const [eva, other] = [await someone(), await someone(role)];
    const id = await plans.createIdea(eva, museum);

    expect(await plans.findPlan(other, id)).toBeUndefined();
    expect(await plans.pendingIdeas(other)).toEqual([]);
    expect(await plans.editIdea(other, id, picnic)).toBe(false);
    expect(await plans.giveDate(other, id, { firstDay: "2027-03-14", lastDay: "2027-03-14", time: null })).toBe(false);
    expect(await plans.deletePlan(other, id)).toBe(false);
    expect(await plans.sharePlan(other, id, other.id)).toBe(false);
    expect(await plans.stopSharingPlan(other, id, other.id)).toBe(false);
    expect(await plans.findPlan(eva, id)).toMatchObject({ id, ...museum, firstDay: null });
  });
});

test("a new Plan is only its creator's", async () => {
  const eva = await someone();
  const id = await plans.createPlan(eva, dinner);
  expect(await plans.findPlan(eva, id)).toMatchObject({ isCreator: true, creator: eva, sharedWith: [] });
});

describe("someone it is shared with", () => {
  test("sees and edits it, but does not delete it or change who sees it", async () => {
    const [eva, iris, noa] = [await someone(), await someone("member", "Iris"), await someone("member", "Noa")];
    const id = await plans.createPlan(eva, dinner);
    expect(await plans.sharePlan(eva, id, iris.id)).toBe(true);

    expect(await plans.findPlan(iris, id)).toMatchObject({ ...dinner, isCreator: false, creator: eva, sharedWith: [iris] });
    expect(titles(await plans.plansBetween(iris, "2027-03-01", "2027-03-31"))).toEqual(["Dinner"]);
    expect(titles(await plans.upcomingPlans(iris, "2027-01-01"))).toEqual(["Dinner"]);
    expect(titles(await plans.pastPlans(iris, "2028-01-01"))).toEqual(["Dinner"]);
    expect(await plans.editPlan(iris, id, { ...dinner, title: "Late dinner" })).toBe(true);

    expect(await plans.deletePlan(iris, id)).toBe(false);
    expect(await plans.sharePlan(iris, id, noa.id)).toBe(false);
    expect(await plans.stopSharingPlan(iris, id, iris.id)).toBe(false);
    // Editing it does not change who sees it, nor whose it is.
    expect(await plans.findPlan(eva, id)).toMatchObject({ title: "Late dinner", isCreator: true, sharedWith: [iris] });
  });

  test("sees and edits an Idea, but does not delete it or change who sees it", async () => {
    const [eva, iris, noa] = [await someone(), await someone("member", "Iris"), await someone("member", "Noa")];
    const id = await plans.createIdea(eva, museum);
    expect(await plans.sharePlan(eva, id, iris.id)).toBe(true);

    expect(await plans.pendingIdeas(iris)).toMatchObject([{ ...museum, isCreator: false, creator: eva, sharedWith: [iris] }]);
    expect(await plans.editIdea(iris, id, picnic)).toBe(true);

    expect(await plans.deletePlan(iris, id)).toBe(false);
    expect(await plans.sharePlan(iris, id, noa.id)).toBe(false);
    expect(await plans.stopSharingPlan(iris, id, iris.id)).toBe(false);
    expect(await plans.findPlan(eva, id)).toMatchObject({ ...picnic, isCreator: true, sharedWith: [iris] });

    expect(await plans.stopSharingPlan(eva, id, iris.id)).toBe(true);
    expect(await plans.pendingIdeas(iris)).toEqual([]);
    expect(await plans.editIdea(iris, id, museum)).toBe(false);
    expect(await plans.deletePlan(eva, id)).toBe(true);
    expect(await plans.pendingIdeas(eva)).toEqual([]);
  });

  test("no longer reaches it once it stops being shared", async () => {
    const [eva, iris] = [await someone(), await someone("member", "Iris")];
    const id = await plans.createPlan(eva, dinner, [iris.id]);
    expect(await plans.findPlan(iris, id)).toBeDefined();
    expect(await plans.stopSharingPlan(eva, id, iris.id)).toBe(true);
    expect(await plans.findPlan(iris, id)).toBeUndefined();
    expect(await plans.editPlan(iris, id, trip)).toBe(false);
  });
});

test("a Plan can be shared with several Members, and only they see it", async () => {
  const eva = await someone();
  const [iris, noa] = [await someone("member", "Iris"), await someone("member", "Noa")];
  const [outside, administrator] = [await someone("member", "Leo"), await someone("administrator", "Ada")];
  const id = await plans.createPlan(eva, dinner, [noa.id, iris.id]);

  for (const person of [eva, iris, noa]) {
    expect((await plans.findPlan(person, id))?.sharedWith).toEqual([iris, noa]);
    // Being shared with several does not repeat it.
    expect(titles(await plans.upcomingPlans(person, "2027-01-01"))).toEqual(["Dinner"]);
  }
  for (const person of [outside, administrator]) expect(await plans.findPlan(person, id)).toBeUndefined();

  await plans.stopSharingPlan(eva, id, iris.id);
  expect((await plans.findPlan(noa, id))?.sharedWith).toEqual([noa]);
  expect(await plans.deletePlan(eva, id)).toBe(true);
  expect(await plans.findPlan(noa, id)).toBeUndefined();
});

test("sharing twice, with oneself or with nobody changes nothing", async () => {
  const [eva, iris, pending] = [await someone(), await someone("member", "Iris"), await invited()];
  const id = await plans.createPlan(eva, dinner, [eva.id, iris.id, iris.id, pending.id, "999999"]);
  for (const person of [iris.id, eva.id, pending.id, "999999"]) await plans.sharePlan(eva, id, person);
  expect((await plans.findPlan(eva, id))?.sharedWith).toEqual([iris]);
});

test("a Member can share with whoever has entered, and learns only their names", async () => {
  const [eva, iris, pending] = [await someone(), await someone("administrator", "Iris"), await invited()];
  const people = await plans.peopleToShareWith(eva);
  expect(people).toContainEqual({ id: iris.id, name: "Iris" });
  expect(people.map(({ id }) => id)).not.toContain(eva.id);
  expect(people.map(({ id }) => id)).not.toContain(pending.id);
});

test("an Idea comes back as it was written, with no date, and only for its creator", async () => {
  const eva = await someone();
  const id = await plans.createIdea(eva, museum);
  expect(await plans.findPlan(eva, id)).toMatchObject({ id, ...museum, firstDay: null, isCreator: true, sharedWith: [] });
  expect(titles(await plans.pendingIdeas(eva))).toEqual(["Museum"]);
});

test("giving an Idea a date turns it into a Plan with the same details and people", async () => {
  const [eva, iris] = [await someone(), await someone("member", "Iris")];
  const id = await plans.createIdea(eva, museum, [iris.id]);
  const date = { firstDay: "2027-03-14", lastDay: "2027-03-15", time: "11:00" };
  // Whoever it is shared with can do it too, and nobody has to accept it.
  expect(await plans.giveDate(iris, id, date)).toBe(true);

  for (const person of [eva, iris]) {
    expect(await plans.findPlan(person, id)).toMatchObject({ id, ...museum, ...date, creator: eva, sharedWith: [iris] });
    expect(titles(await plans.upcomingPlans(person, "2027-01-01"))).toEqual(["Museum"]);
    expect(await plans.pendingIdeas(person)).toEqual([]);
  }
});

test("a date is only given once, so nobody moves a Plan believing it is still an Idea", async () => {
  const eva = await someone();
  const id = await plans.createIdea(eva, museum);
  const date = { firstDay: "2027-03-14", lastDay: "2027-03-14", time: null };
  await plans.giveDate(eva, id, date);
  expect(await plans.giveDate(eva, id, { ...date, firstDay: "2027-05-01", lastDay: "2027-05-01" })).toBe(false);
  expect(await plans.findPlan(eva, id)).toMatchObject(date);
});

test("editing an Idea that someone just gave a date keeps the date", async () => {
  const eva = await someone();
  const id = await plans.createIdea(eva, museum);
  const date = { firstDay: "2027-03-14", lastDay: "2027-03-14", time: "11:00" };
  await plans.giveDate(eva, id, date);
  expect(await plans.editIdea(eva, id, picnic)).toBe(true);
  expect(await plans.findPlan(eva, id)).toMatchObject({ ...picnic, ...date });
});

test("Ideas start with the latest, and are nowhere among the Plans", async () => {
  const eva = await someone();
  await plans.createIdea(eva, museum);
  await plans.createIdea(eva, picnic);
  await plans.createPlan(eva, dinner);
  expect(titles(await plans.pendingIdeas(eva))).toEqual(["Picnic", "Museum"]);
  expect(titles(await plans.plansBetween(eva, "2000-01-01", "2099-12-31"))).toEqual(["Dinner"]);
  expect(titles(await plans.upcomingPlans(eva, "2000-01-01"))).toEqual(["Dinner"]);
  expect(titles(await plans.pastPlans(eva, "2099-12-31"))).toEqual(["Dinner"]);
});

describe("when a Member is removed", () => {
  /** Ada removes them, after a warning about what nobody else sees. */
  const remove = (leaving: { id: string }, administrator: { id: string }, warned: number) =>
    transaction(async (database) => {
      if (!(await plans.passOnPlans(database, leaving, administrator, warned))) return false;
      await database.query("delete from member where id = $1", [leaving.id]);
      return true;
    });

  test("what they shared with the Administrator becomes the Administrator's, even if someone else who sees it was invited first", async () => {
    const [eva, iris, ada] = [await someone(), await someone("member", "Iris"), await someone("administrator", "Ada")];
    const plan = await plans.createPlan(eva, dinner, [iris.id, ada.id]);
    const idea = await plans.createIdea(eva, museum, [ada.id]);
    expect(await remove(eva, ada, 0)).toBe(true);

    expect(await plans.findPlan(ada, plan)).toMatchObject({ ...dinner, isCreator: true, creator: ada, sharedWith: [iris] });
    expect(await plans.findPlan(ada, idea)).toMatchObject({ ...museum, isCreator: true, creator: ada, sharedWith: [] });
    expect(await plans.findPlan(iris, plan)).toMatchObject({ isCreator: false, creator: ada });
    expect(await plans.deletePlan(ada, plan)).toBe(true);
  });

  test("what the Administrator cannot see passes to whoever was invited first, and the Administrator still cannot see it", async () => {
    const [ada, iris, noa] = [await someone("administrator", "Ada"), await someone("member", "Iris"), await someone("member", "Noa")];
    const eva = await someone();
    const plan = await plans.createPlan(eva, dinner, [noa.id, iris.id]);
    const idea = await plans.createIdea(eva, museum, [noa.id]);
    expect(await remove(eva, ada, 0)).toBe(true);

    expect(await plans.findPlan(iris, plan)).toMatchObject({ ...dinner, isCreator: true, creator: iris, sharedWith: [noa] });
    expect(await plans.findPlan(noa, plan)).toMatchObject({ isCreator: false, creator: iris });
    expect(await plans.findPlan(noa, idea)).toMatchObject({ ...museum, isCreator: true, creator: noa, sharedWith: [] });
    for (const id of [plan, idea]) expect(await plans.findPlan(ada, id)).toBeUndefined();
    expect(await plans.upcomingPlans(ada, "2000-01-01")).toEqual([]);
    expect(await plans.pendingIdeas(ada)).toEqual([]);
  });

  test("what nobody else sees is counted, Plans and Ideas alike, and deleted", async () => {
    const [eva, iris, ada] = [await someone(), await someone("member", "Iris"), await someone("administrator", "Ada")];
    const own = [await plans.createPlan(eva, dinner), await plans.createIdea(eva, museum)];
    // It was shared once, but nobody is left to keep it.
    const unshared = await plans.createPlan(eva, trip, [iris.id]);
    await plans.stopSharingPlan(eva, unshared, iris.id);
    await plans.createPlan(eva, dinner, [iris.id]);
    await plans.createPlan(iris, trip);

    expect(await plans.countUnshared(eva)).toBe(3);
    expect(await remove(eva, ada, 3)).toBe(true);
    for (const id of [...own, unshared]) {
      for (const person of [eva, iris, ada]) expect(await plans.findPlan(person, id)).toBeUndefined();
    }
    expect(await plans.countUnshared(eva)).toBe(0);
    expect(await plans.countUnshared(iris)).toBe(2);
  });

  test("nothing changes if what would be deleted is no longer what the warning said", async () => {
    const [eva, iris, ada] = [await someone(), await someone("member", "Iris"), await someone("administrator", "Ada")];
    const shared = await plans.createPlan(eva, dinner, [iris.id]);
    const own = await plans.createIdea(eva, museum);
    expect(await remove(eva, ada, 0)).toBe(false);
    expect(await plans.findPlan(eva, shared)).toMatchObject({ isCreator: true, sharedWith: [iris] });
    expect(await plans.findPlan(eva, own)).toBeDefined();
    expect(await remove(eva, ada, 1)).toBe(true);
  });

  test("what others shared with them stays with the others", async () => {
    const [eva, iris, ada] = [await someone(), await someone("member", "Iris"), await someone("administrator", "Ada")];
    const id = await plans.createPlan(iris, dinner, [eva.id]);
    expect(await remove(eva, ada, 0)).toBe(true);
    expect(await plans.findPlan(iris, id)).toMatchObject({ isCreator: true, sharedWith: [] });
  });

  test("a Plan they stop sharing at that very moment does not reach whoever lost it", async () => {
    const [eva, iris, ada] = [await someone(), await someone("member", "Iris"), await someone("administrator", "Ada")];
    const id = await plans.createPlan(eva, dinner, [iris.id]);
    const change = await pool.connect();
    await change.query("begin");
    await change.query("delete from plan_share where plan_id = $1", [id]);
    const removal = remove(eva, ada, 0);
    await Bun.sleep(100);
    await change.query("commit");
    change.release();
    // By then nobody else sees it, which is not what the warning said.
    expect(await removal).toBe(false);
    expect(await plans.findPlan(iris, id)).toBeUndefined();
    expect(await plans.findPlan(eva, id)).toBeDefined();
  });
});

test("something that is not the address of any Plan finds nothing", async () => {
  const eva = await someone();
  for (const id of ["1", "'; drop table plan; --", crypto.randomUUID()]) {
    expect(await plans.findPlan(eva, id)).toBeUndefined();
    expect(await plans.editPlan(eva, id, dinner)).toBe(false);
    expect(await plans.editIdea(eva, id, picnic)).toBe(false);
    expect(await plans.giveDate(eva, id, dinner)).toBe(false);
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
