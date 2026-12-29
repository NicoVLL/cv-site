// TEMPORARY: shows whether Better Auth, pg and Neon's pooler work on Vercel's
// Bun runtime. Only answers in previews, and is deleted before merging.
import { betterAuth } from "better-auth";
import { pool } from "@/database/pool";

export const dynamic = "force-dynamic";

const auth = betterAuth({
  baseURL: "https://trial.invalid",
  secret: crypto.randomUUID() + crypto.randomUUID(),
  database: pool,
  socialProviders: { google: { clientId: "trial", clientSecret: "trial" } },
});

async function timed<T>(work: () => Promise<T>) {
  const start = performance.now();
  const value = await work();
  return { value, ms: Math.round((performance.now() - start) * 10) / 10 };
}

export async function GET() {
  if (process.env.VERCEL_ENV === "production") return new Response(null, { status: 404 });
  const report: Record<string, unknown> = { bun: process.versions.bun ?? null, region: process.env.VERCEL_REGION ?? null };
  try {
    const first = await timed(() => pool.query("select 1"));
    report.firstQueryMs = first.ms;

    const start = await auth.api.signInSocial({ body: { provider: "google" }, asResponse: true });
    const url = new URL(((await start.json()) as { url: string }).url);
    report.signIn = { to: url.host, pkce: url.searchParams.has("code_challenge"), back: url.searchParams.get("redirect_uri") };

    const context = await auth.$context;
    const id = crypto.randomUUID();
    const { user } = await context.internalAdapter.createOAuthUser(
      { name: "Trial", email: `${id}@example.com`, emailVerified: true },
      { providerId: "google", accountId: id },
    );
    const session = await context.internalAdapter.createSession(user.id);
    const read = () => context.internalAdapter.findSession(session.token);
    const checks = [];
    for (let i = 0; i < 10; i++) checks.push((await timed(read)).ms);
    report.sessionFound = (await read())?.user.id === user.id;
    report.sessionCheckMs = checks;

    // Ten at once, to go through several pooled connections.
    const many = await timed(() => Promise.all(Array.from({ length: 10 }, read)));
    report.tenAtOnce = { found: many.value.filter(Boolean).length, ms: many.ms, connections: pool.totalCount };

    await pool.query('delete from "user" where id = $1', [user.id]);
    report.sessionAfterRemoval = await read();
    const left = await pool.query('select (select count(*) from "user")::int users, (select count(*) from session)::int sessions');
    report.left = left.rows[0];
    report.ok = true;
  } catch (error) {
    report.ok = false;
    report.error = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  }
  return Response.json(report);
}
