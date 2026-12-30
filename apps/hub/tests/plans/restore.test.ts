// What the README says to do when the database is lost, with a database, a key and
// Members of its own. It needs Docker, which has the programs that make the copies.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const backup = join(import.meta.dir, "../../backup");
let folder: string;
let server: string;
let url: string;
let copies: string;
let key: string;

async function run(command: string[], options: { env?: Record<string, string>; input?: string } = {}) {
  const { env, input = "" } = options;
  const child = Bun.spawn(command, {
    env: { ...process.env, ...env },
    stdin: new Blob([input]),
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, error, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { out: out.trim(), error, code };
}

async function succeed(...parameters: Parameters<typeof run>) {
  const { out, error, code } = await run(...parameters);
  if (code !== 0) throw new Error(`${parameters[0].join(" ")}\n${out}\n${error}`);
  return out;
}

/** The commands of backup/, next to the database, as if both were on the same computer. */
const inBackup = (command: string, env: Record<string, string> = {}) => [
  ...["docker", "run", "--rm", "--interactive", "--network", `container:${server}`, "--volume", `${folder}:/copy`],
  ...Object.entries(env).flatMap(([name, value]) => ["--env", `${name}=${value}`]),
  ...["hub-backup", command],
];
// As in Neon, whoever owns the database is not a superuser.
const inServer = "postgres://owner:password@localhost/hub";
const sql = (query: string, database = "hub") =>
  succeed(["docker", "exec", server, "psql", "-U", "postgres", "-d", database, "-qAtc", query]);
const migrate = () =>
  succeed(["bun", "src/database/migrate.ts"], {
    env: { DATABASE_URL: url, DATABASE_URL_UNPOOLED: url, HUB_ADMINISTRATOR: "" },
  });

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "nicolaslara-hub-restore-"));
  await succeed(["docker", "build", "--quiet", "--tag", "hub-backup", backup]);
  server = await succeed([
    ...["docker", "run", "--rm", "--detach", "--publish", "127.0.0.1::5432"],
    ...["--env", "POSTGRES_PASSWORD=password", "--env", "POSTGRES_DB=hub"],
    // Otherwise it would not ask for passwords from its own computer.
    ...["--env", "POSTGRES_INITDB_ARGS=--auth-host=scram-sha-256", "hub-backup"],
    ...["docker-entrypoint.sh", "postgres"],
  ]);
  const address = await succeed(["docker", "port", server, "5432"]);
  url = `postgres://owner:password@${address}/hub`;
  // It starts twice, and only the second time listens to the network.
  while ((await run(["docker", "exec", server, "pg_isready", "-h", "localhost"])).code !== 0) await Bun.sleep(200);
  await sql("create role owner login createrole password 'password'", "postgres");
  await sql("alter database hub owner to owner", "postgres");
  await migrate();
  key = await succeed(inBackup("new-key"));
  copies = await succeed(inBackup("allow-copies"), { input: `${inServer}\n` });
}, 180_000);

afterAll(async () => {
  if (server) await run(["docker", "stop", "--time", "1", server]);
  await rm(folder, { recursive: true, force: true });
});

const everything = () =>
  sql(`select jsonb_build_object(
    'members', (select jsonb_agg(member order by id) from member),
    'people', (select jsonb_agg(person order by id) from person),
    'plans', (select jsonb_agg(plan order by id) from plan),
    'shares', (select jsonb_agg(plan_share order by plan_id, member_id) from plan_share),
    'migrations', (select jsonb_agg(migration order by name) from migration))`);

test("a lost database comes back from its copy, and the Hub goes on where it was", async () => {
  await sql(`
    insert into member (email, role, google_id) values
      ('ada@example.com', 'administrator', 'ada'), ('gone@example.com', 'member', 'gone'),
      ('eva@example.com', 'member', 'eva'), ('iris@example.com', 'member', null), ('last@example.com', 'member', null);
    delete from member where email in ('gone@example.com', 'last@example.com');
    insert into "user" (id, name, email, "emailVerified") values
      ('ada', 'Ada', 'ada@example.com', true), ('eva', 'Eva Ñandú', 'eva@example.com', true);
    insert into account (id, "accountId", "providerId", "userId", "updatedAt") values
      ('ada', 'ada', 'google', 'ada', now()), ('eva', 'eva', 'google', 'eva', now());
    insert into session (id, "expiresAt", token, "updatedAt", "userId") values
      ('open', now() + interval '1 day', 'secret', now(), 'eva');
    insert into plan (creator_id, title, first_day, last_day, time, notes) values
      (1, 'Private', '2027-03-14', '2027-03-14', '20:30', E'Two\\nlines'), (3, 'Trip', '2027-03-30', '2027-04-02', null, null);
    insert into plan (creator_id, title) values (3, 'Idea');
    insert into plan_share select id, 1 from plan where title = 'Trip'`);
  const before = await everything();

  await succeed(inBackup("make-copy", { DATABASE_URL: copies }));
  await succeed(inBackup("record-copy", { DATABASE_URL: copies }));
  expect(await sql("select count(*) from backup")).toBe("1");
  expect(await Bun.file(join(folder, "hub.dump.age")).text()).not.toContain("PGDMP");

  await sql("drop database hub with (force)", "postgres");
  await sql("create database hub owner owner", "postgres");
  await succeed(inBackup("restore-copy", { KEY: key, DATABASE_URL: inServer }));
  // As the next deployment does.
  await migrate();

  expect(await everything()).toBe(before);
  // Whoever is invited next does not take the number of someone who was removed.
  expect(await sql("insert into member (email, role) values ('next@example.com', 'member') returning id")).toBe("6");
  // Sessions are not in the copies, so everyone enters again.
  expect(await sql("select count(*) from session")).toBe("0");
  // The next copies go on without any change.
  await succeed(inBackup("make-copy", { DATABASE_URL: copies }));
}, 60_000);

test("a copy is not restored over a database that has something", async () => {
  await sql("create database other owner owner", "postgres");
  await sql("create table precious (id int)", "other");
  await succeed(inBackup("make-copy", { DATABASE_URL: copies }));
  const restore = inBackup("restore-copy", { KEY: key, DATABASE_URL: inServer.replace("/hub", "/other") });
  const { code, error } = await run(restore);
  expect(code).not.toBe(0);
  expect(error).toContain("not empty");
  expect(await sql("select count(*) from pg_tables where schemaname = 'public'", "other")).toBe("1");
}, 60_000);

test("another key does not open the copies", async () => {
  await succeed(inBackup("make-copy", { DATABASE_URL: copies }));
  const other = (await succeed(["docker", "run", "--rm", "hub-backup", "new-key"])).trim();
  expect((await run(inBackup("restore-copy", { KEY: other, DATABASE_URL: "" }))).code).not.toBe(0);
  expect((await run(inBackup("restore-copy", { KEY: key, DATABASE_URL: "" }))).out).toContain("TABLE DATA public plan ");
}, 60_000);

test("a copy that cannot be made fails, so it is noticed", async () => {
  expect((await run(inBackup("make-copy", { DATABASE_URL: copies.replace("/hub", "/lost") }))).code).not.toBe(0);
}, 60_000);

test("access is given with whatever Neon copies, or not at all", async () => {
  const pasted = [`psql '${inServer}'`, `# Recommended\nDATABASE_URL="${inServer}"\nPGUSER=owner`];
  for (const input of pasted) {
    copies = await succeed(inBackup("allow-copies"), { input: `${input}\r\n` });
    await succeed(inBackup("make-copy", { DATABASE_URL: copies }));
  }
  for (const input of ["", "something else\n", `${inServer.replace("password", "wrong")}\n`]) {
    const attempt = await run(inBackup("allow-copies"), { input });
    expect(attempt.code).not.toBe(0);
    expect(attempt.out).toBe("");
  }
}, 60_000);

test("whoever makes the copies cannot change or delete anything", async () => {
  for (const change of ["delete from plan", "update member set role = 'administrator'", "drop table plan"]) {
    const attempt = await run(["docker", "exec", server, "psql", copies, "-c", change]);
    expect(attempt.code).not.toBe(0);
    expect(attempt.error).toMatch(/permission denied|must be owner/);
  }
});
