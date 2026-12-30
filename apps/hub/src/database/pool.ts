import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// Vercel pauses the function between requests, so idle connections are closed first.
attachDatabasePool(pool);
