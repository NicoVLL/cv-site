// What the tests of the Hub's modules share: an empty database of their own, and
// people, Plans and Ideas to put in it. The script loads this file before all of them, so the
// database stops only after the last one.
import { afterAll } from "bun:test";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startLocalPostgres } from "../../src/database/local";

export const dinner = {
  title: "Dinner",
  firstDay: "2027-03-14",
  lastDay: "2027-03-14",
  time: "20:30",
  place: "Barrio Italia",
  mapUrl: "https://maps.app.goo.gl/example",
  notes: "Book a table.\nBring the jacket.",
};
export const museum = { title: "Museum", place: "Quinta Normal", mapUrl: "https://maps.app.goo.gl/museum", notes: "Closed on Mondays." };
export const picnic = { title: "Picnic", place: null, mapUrl: null, notes: null };
export const trip = {
  title: "Trip",
  firstDay: "2027-03-30",
  lastDay: "2027-04-02",
  time: null,
  place: null,
  mapUrl: null,
  notes: null,
};

const databaseDir = join(tmpdir(), "nicolaslara-hub-plans-tests");
await rm(databaseDir, { recursive: true, force: true });
export const database = await startLocalPostgres(databaseDir, 55436);
// Bun also reads .env.local, so nothing of it may be left.
process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED = database.url;
process.env.HUB_ADMINISTRATOR = "";
await import("../../src/database/migrate");
export const { pool } = await import("../../src/database/pool");
export const plans = await import("../../src/plans");
export const members = await import("../../src/members");

afterAll(async () => {
  await pool.end();
  await database.stop();
});

/** Someone invited who has not entered yet. */
export async function invited(role: "member" | "administrator" = "member") {
  const googleId = crypto.randomUUID();
  const email = `${googleId}@example.com`;
  const { rows } = await pool.query<{ id: string }>("insert into member (email, role) values ($1, $2) returning id", [
    email,
    role,
  ]);
  return { id: rows[0]!.id, email, googleId };
}

/** What Better Auth stores when someone enters. It calls them as Google does. */
export async function storeAccount(googleId: string, name: string, email: string) {
  await pool.query('insert into "user" (id, name, email, "emailVerified") values ($1, $2, $3, true)', [
    googleId,
    name,
    email,
  ]);
  await pool.query(
    `insert into account (id, "accountId", "providerId", "userId", "updatedAt") values ($1, $1, 'google', $1, now())`,
    [googleId],
  );
}

/** A Member, as they are after entering with Google. */
export async function someone(role: "member" | "administrator" = "member", name = "Eva") {
  const { id, email, googleId } = await invited(role);
  await storeAccount(googleId, name, email);
  await pool.query("update member set google_id = $2 where id = $1", [id, googleId]);
  return { id, name };
}
