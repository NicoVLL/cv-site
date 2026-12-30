// Serves the production build for the browser tests, with an empty database of
// its own and a stand-in for Google. Run `bun run build` first.
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startLocalPostgres } from "../../src/database/local";

const databaseDir = join(tmpdir(), "nicolaslara-hub-tests");
await rm(databaseDir, { recursive: true, force: true });
const database = await startLocalPostgres(databaseDir, 55433);

// Bun and Next.js also read .env.local, but never over what is set here. So
// everything that could lead to a real database or to Google has to be.
const env = {
  ...process.env,
  DATABASE_URL: database.url,
  DATABASE_URL_UNPOOLED: database.url,
  HUB_ADMINISTRATOR: "Administrator@example.com",
  HUB_SECRET: "only-for-tests-0f6c1b7e92d84a35b8c4",
  GOOGLE_CLIENT_ID: "tests",
  GOOGLE_CLIENT_SECRET: "tests",
};

async function run(...command: string[]) {
  const code = await Bun.spawn(command, { env, stdout: "inherit", stderr: "inherit" }).exited;
  if (code !== 0) {
    await database.stop();
    process.exit(code);
  }
}

await run("bun", "src/database/migrate.ts");
const next = join(import.meta.dir, "../../node_modules/next/dist/bin/next");
await run("bun", "--preload", "./tests/server/google.ts", next, "start", "--port", process.env.PORT!);
