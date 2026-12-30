import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// Neon closes the connections that nobody uses when it goes to sleep. The pool
// opens others, but without this the process would end.
pool.on("error", (error) => console.warn("An idle database connection was closed:", error.message));
// Vercel pauses the function between requests, so idle connections are closed first.
attachDatabasePool(pool);
