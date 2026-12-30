import { attachDatabasePool } from "@vercel/functions";
import { Pool, type PoolClient } from "pg";

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// Neon closes the connections that nobody uses when it goes to sleep. The pool
// opens others, but without this the process would end.
pool.on("error", (error) => console.warn("An idle database connection was closed:", error.message));
// Vercel pauses the function between requests, so idle connections are closed first.
attachDatabasePool(pool);

/** Runs everything in one transaction, so if any of it fails, nothing changes. */
export async function transaction<T>(work: (database: PoolClient) => Promise<T>) {
  const database = await pool.connect();
  try {
    await database.query("begin");
    const result = await work(database);
    await database.query("commit");
    database.release();
    return result;
  } catch (error) {
    // Closing the connection undoes it, even when the connection is what failed.
    database.release(true);
    throw error;
  }
}
