// The module that decides who is a Member and what an Administrator may do about
// it, with a real database.
import { describe, expect, test } from "bun:test";
import { dinner, invited, members, museum, plans, pool, someone, storeAccount, trip } from "./hub";

/** Someone with a Google account that Google has verified. */
const visitor = (email = `${crypto.randomUUID()}@example.com`) => ({ id: crypto.randomUUID(), email, emailVerified: true });

const find = async (asker: { id: string }, id: string) =>
  (await members.listMembers(asker))?.find((member) => member.id === id);

/** Changes that all start before any of them ends. */
async function atOnce<T>(...changes: (() => Promise<T>)[]) {
  const other = await pool.connect();
  await other.query("begin");
  await other.query("select from member for update");
  const results = Promise.all(changes.map((change) => change()));
  await Bun.sleep(100);
  await other.query("commit");
  other.release();
  return results;
}

describe("an invitation", () => {
  test("lets in the account with its address, however either was written", async () => {
    const ada = await someone("administrator", "Ada");
    const eva = visitor();
    expect(await members.useInvitation(eva)).toBe(false);
    expect(await members.inviteMember(ada, ` ${eva.email.toUpperCase()} `, "member")).toBe(true);
    expect(await members.useInvitation({ ...eva, email: eva.email.toUpperCase() })).toBe(true);
  });

  test("is of no use with an address that Google has not verified", async () => {
    const { email } = await invited();
    expect(await members.useInvitation({ ...visitor(email), emailVerified: false })).toBe(false);
    expect(await members.useInvitation(visitor(email))).toBe(true);
  });

  test("belongs from then on to the first account that uses it, even if its address changes", async () => {
    const { email } = await invited();
    const eva = visitor(email);
    expect(await members.useInvitation(eva)).toBe(true);
    expect(await members.useInvitation(visitor(email))).toBe(false);
    expect(await members.useInvitation({ ...eva, email: visitor().email, emailVerified: false })).toBe(true);
  });

  test("is not taken by someone who already used another one", async () => {
    const [own, other] = [await invited(), await invited()];
    const eva = visitor(own.email);
    await members.useInvitation(eva);
    expect(await members.useInvitation({ ...eva, email: other.email })).toBe(true);
    expect(await members.useInvitation(visitor(other.email))).toBe(true);
  });

  test("is only for one of two accounts that use it at once", async () => {
    const { email } = await invited();
    const results = await atOnce(
      () => members.useInvitation(visitor(email)),
      () => members.useInvitation(visitor(email)),
    );
    expect(results.toSorted()).toEqual([false, true]);
  });

  test("does not change when the same address is invited again", async () => {
    const ada = await someone("administrator", "Ada");
    const { email } = visitor();
    await members.inviteMember(ada, email, "administrator");
    expect(await members.inviteMember(ada, email, "member")).toBe(true);
    const found = (await members.listMembers(ada))!.filter((member) => member.email === email);
    expect(found).toMatchObject([{ role: "administrator", name: null }]);
  });

  test("needs an address", async () => {
    const ada = await someone("administrator", "Ada");
    await expect(members.inviteMember(ada, "nobody", "member")).rejects.toThrow("not an address");
  });
});

test("an Administrator changes the Role of a Member, and it counts at once", async () => {
  const [ada, eva] = [await someone("administrator", "Ada"), await someone()];
  expect(await members.listMembers(eva)).toBeUndefined();
  expect(await members.changeRole(ada, eva.id, "administrator")).toBe(true);
  expect(await find(eva, ada.id)).toMatchObject({ name: "Ada", role: "administrator" });
  expect(await members.changeRole(ada, eva.id, "member")).toBe(true);
  expect(await members.listMembers(eva)).toBeUndefined();
});

test("whoever is not an Administrator neither learns nor changes anything about the Members", async () => {
  const [ada, eva, iris] = [await someone("administrator", "Ada"), await someone(), await someone("member", "Iris")];
  const { email } = visitor();
  expect(await members.listMembers(eva)).toBeUndefined();
  expect(await members.memberToRemove(eva, iris.id)).toBeUndefined();
  expect(await members.inviteMember(eva, email, "administrator")).toBe(false);
  expect(await members.changeRole(eva, iris.id, "administrator")).toBe(false);
  expect(await members.removeMember(eva, iris.id, 0)).toBe("refused");

  expect(await find(ada, iris.id)).toMatchObject({ name: "Iris", role: "member" });
  expect((await members.listMembers(ada))!.map((member) => member.email)).not.toContain(email);
});

describe("there is always an Administrator, because", () => {
  test("nobody changes their own Role or removes themselves", async () => {
    const ada = await someone("administrator", "Ada");
    expect(await members.changeRole(ada, ada.id, "member")).toBe(false);
    expect(await members.memberToRemove(ada, ada.id)).toBeUndefined();
    expect(await members.removeMember(ada, ada.id, 0)).toBe("refused");
    expect(await find(ada, ada.id)).toMatchObject({ role: "administrator" });
  });

  /** Whether each of them still is one. */
  const areAdministrators = async (...people: { id: string }[]) =>
    Promise.all(people.map(async (person) => (await members.listMembers(person)) !== undefined));

  test("two who take each other's Role at once do not both succeed", async () => {
    const [ada, bea] = [await someone("administrator", "Ada"), await someone("administrator", "Bea")];
    const results = await atOnce(
      () => members.changeRole(ada, bea.id, "member"),
      () => members.changeRole(bea, ada.id, "member"),
    );
    expect(results.toSorted()).toEqual([false, true]);
    expect(await areAdministrators(ada, bea)).toEqual(results);
  });

  test("two who remove each other at once do not both succeed", async () => {
    const [ada, bea] = [await someone("administrator", "Ada"), await someone("administrator", "Bea")];
    const results = await atOnce(
      () => members.removeMember(ada, bea.id, 0),
      () => members.removeMember(bea, ada.id, 0),
    );
    expect(results.toSorted()).toEqual(["refused", "removed"]);
    expect(await areAdministrators(ada, bea)).toEqual(results.map((result) => result === "removed"));
  });

  test("one who is removed while taking the other's Role does not succeed too", async () => {
    const [ada, bea] = [await someone("administrator", "Ada"), await someone("administrator", "Bea")];
    const results = await atOnce<boolean | string>(
      () => members.changeRole(ada, bea.id, "member"),
      () => members.removeMember(bea, ada.id, 0),
    );
    expect([
      [true, "refused"],
      [false, "removed"],
    ]).toContainEqual(results);
    expect((await areAdministrators(ada, bea)).toSorted()).toEqual([false, true]);
  });
});

test("the warning before removing someone says who, and how many things nobody else sees", async () => {
  const [ada, eva, iris] = [await someone("administrator", "Ada"), await someone(), await someone("member", "Iris")];
  await plans.createPlan(eva, dinner);
  await plans.createIdea(eva, museum);
  await plans.createPlan(eva, trip, [iris.id]);
  expect(await members.memberToRemove(ada, eva.id)).toMatchObject({ member: { id: eva.id, name: "Eva" }, unshared: 2 });
  for (const id of ["999999", "'; drop table member; --"]) expect(await members.memberToRemove(ada, id)).toBeUndefined();
});

test("nothing that Google said about a removed Member is left, and they enter again only if invited", async () => {
  const [ada, { id, email, googleId }] = [await someone("administrator", "Ada"), await invited()];
  const eva = { ...visitor(email), id: googleId };
  await members.useInvitation(eva);
  await storeAccount(googleId, "Eva", email);
  expect(await members.findMember(googleId)).toMatchObject({ id, name: "Eva" });

  expect(await members.removeMember(ada, id, 0)).toBe("removed");
  expect(await members.findMember(googleId)).toBeUndefined();
  expect((await pool.query('select from "user" where id = $1', [googleId])).rowCount).toBe(0);
  expect(await members.useInvitation(eva)).toBe(false);
  // Someone else may have been removing them too.
  expect(await members.removeMember(ada, id, 0)).toBe("removed");

  await members.inviteMember(ada, email, "member");
  expect(await members.useInvitation(eva)).toBe(true);
});

describe("when a Member is removed, of their Plans and Ideas,", () => {
  test("what they shared with the Administrator becomes the Administrator's, even if someone else who sees it was invited first", async () => {
    const [eva, iris, ada] = [await someone(), await someone("member", "Iris"), await someone("administrator", "Ada")];
    const plan = await plans.createPlan(eva, dinner, [iris.id, ada.id]);
    const idea = await plans.createIdea(eva, museum, [ada.id]);
    expect(await members.removeMember(ada, eva.id, 0)).toBe("removed");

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
    expect(await members.removeMember(ada, eva.id, 0)).toBe("removed");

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
    expect(await members.removeMember(ada, eva.id, 3)).toBe("removed");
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
    expect(await members.removeMember(ada, eva.id, 0)).toBe("outdated");
    expect(await plans.findPlan(eva, shared)).toMatchObject({ isCreator: true, sharedWith: [iris] });
    expect(await plans.findPlan(eva, own)).toBeDefined();
    expect(await members.removeMember(ada, eva.id, 1)).toBe("removed");
  });

  test("what others shared with them stays with the others", async () => {
    const [eva, iris, ada] = [await someone(), await someone("member", "Iris"), await someone("administrator", "Ada")];
    const id = await plans.createPlan(iris, dinner, [eva.id]);
    expect(await members.removeMember(ada, eva.id, 0)).toBe("removed");
    expect(await plans.findPlan(iris, id)).toMatchObject({ isCreator: true, sharedWith: [] });
  });

  test("a Plan they stop sharing at that very moment does not reach whoever lost it", async () => {
    const [eva, iris, ada] = [await someone(), await someone("member", "Iris"), await someone("administrator", "Ada")];
    const id = await plans.createPlan(eva, dinner, [iris.id]);
    const change = await pool.connect();
    await change.query("begin");
    await change.query("delete from plan_share where plan_id = $1", [id]);
    const removal = members.removeMember(ada, eva.id, 0);
    await Bun.sleep(100);
    await change.query("commit");
    change.release();
    // By then nobody else sees it, which is not what the warning said.
    expect(await removal).toBe("outdated");
    expect(await plans.findPlan(iris, id)).toBeUndefined();
    expect(await plans.findPlan(eva, id)).toBeDefined();
  });
});
