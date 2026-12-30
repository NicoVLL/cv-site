// Applies the migrations that this database does not have yet, lets the copies be
// made and invites the first Administrator. Vercel runs it before each build, so
// the tables are ready before the new code is.
import { Client } from "pg";

// Neon's pooler does not keep the session that a lock needs.
const connectionString = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("Set DATABASE_URL to migrate the Hub's database.");

const client = new Client({ connectionString });
await client.connect();
try {
  await client.query("begin");
  // Two deployments may start at once.
  await client.query("select pg_advisory_xact_lock(30)");
  await client.query("create table if not exists migration (name text primary key, applied_at timestamptz not null default now())");
  const applied = new Set((await client.query<{ name: string }>("select name from migration")).rows.map((row) => row.name));
  const files = [...new Bun.Glob("*.sql").scanSync(`${import.meta.dir}/migrations`)].sort();
  for (const file of files.filter((name) => !applied.has(name))) {
    await client.query(await Bun.file(`${import.meta.dir}/migrations/${file}`).text());
    await client.query("insert into migration (name) values ($1)", [file]);
    console.log(`Applied ${file}`);
  }
  await client.query(await Bun.file(`${import.meta.dir}/backup-role.sql`).text());
  // The first Administrator comes from the configuration. Once there is one,
  // Roles are only changed inside the Hub.
  const administrator = process.env.HUB_ADMINISTRATOR?.trim().toLowerCase();
  if (administrator) {
    await client.query(
      `insert into member (email, role)
       select $1, 'administrator' where not exists (select from member where role = 'administrator')
       on conflict (email) do update set role = excluded.role`,
      [administrator],
    );
  }
  await client.query("commit");
} finally {
  // Leaving without a commit undoes everything.
  await client.end();
}
