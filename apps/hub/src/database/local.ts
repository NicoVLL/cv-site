// A Postgres of this computer's own, so nobody has to install one. The browser
// tests start an empty one, and `bun run database` keeps one to develop with.
import { homedir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

export async function startLocalPostgres(databaseDir: string, port: number) {
  const log: string[] = [];
  const postgres = new EmbeddedPostgres({
    databaseDir,
    port,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    // On Windows, one of the processes this avoids can outlive a stop and keep the port.
    postgresFlags: ["-c", "io_method=sync"],
    // Its install script does this, but Bun does not run those.
    autoRehydrateSymlinks: true,
    onLog: (message) => log.push(message),
  });
  if (!(await Bun.file(join(databaseDir, "PG_VERSION")).exists())) await postgres.initialise();
  await postgres.start().catch(() => {
    throw new Error(`Postgres did not start:\n${log.join("")}`);
  });
  return { url: `postgres://postgres:password@localhost:${port}/postgres`, stop: () => postgres.stop() };
}

if (import.meta.main) {
  const { url } = await startLocalPostgres(join(homedir(), ".nicolaslara-hub"), 55434);
  console.log(`Ready until you press Ctrl+C. In apps/hub/.env.local:\nDATABASE_URL=${url}`);
}
