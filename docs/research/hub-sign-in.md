# Google sign-in for a small invite-only app: library comparison

Researched 2026-12-29 from primary sources only (official docs, source at the named tag, npm registry, GitHub advisories, first-party posts). Nothing was installed or run: statements about behaviour come from reading docs and source. "Inference" marks a conclusion no source states outright.

Assumed context: Next.js 16.5 App Router, Bun 1.4 as the Vercel runtime, Neon Postgres, Google as the only sign-in method, two roles, immediate removal of a member.

## Comparison

| | A. better-auth 1.7.32 | B. Auth.js / next-auth 4.24.15, 5.0.0-beta.32 | C. openid-client 6.9.1 + own tables |
|---|---|---|---|
| Recommended for new projects by its maintainers | Yes | No: they point to Better Auth | No such statement; actively released, v6 supported |
| Advisories since 2025-06-29 | 45 (31 touch the core package) | 5 | 0 (also 0 for `oauth4webapi`, `jose`) |
| Of those, open in the latest version | None | None | None |
| Next.js 16 / `proxy.ts` | Documented | v5: documented. v4: peer range only, docs still say middleware | No framework layer; plain route handlers |
| Bun | One CI smoke test (SQLite, no Next.js) | "Any JS runtime" claim only | Listed as supported; test suite runs on Bun |
| Postgres | `pg` Pool through Kysely, Drizzle, Prisma | `@auth/pg-adapter`, `@auth/neon-adapter`, others | Whatever the app already uses |
| Tables | `user`, `session`, `account`, `verification` | `users`, `accounts`, `sessions`, `verification_token` | Own design |
| Migrations | CLI generates SQL or applies it | SQL to copy from the docs | Own |
| Refuse before a user row exists | `user.validateUserInfo` | `callbacks.signIn` | Own `if` |
| Own explanation page | `errorCallbackURL` / `onAPIError.errorURL`, custom code | Return a URL, or `pages.error` | Own redirect |
| Default session | Database, no cookie cache, 7 days | Database when an adapter is set, otherwise JWT; 30 days | Own |
| Revocation | Immediate unless `cookieCache` is enabled | Immediate with database; not possible early with JWT | Immediate if every request reads the row |
| Test without Google | `testUtils` plugin makes sessions and cookies | Own provider or dev-only Credentials | Local OIDC issuer, or insert a session row |
| Callback path | `/api/auth/callback/google` | `/api/auth/callback/google` | Free choice |
| Checks `email_verified` | For linking, not for creation | Not by default | Must be written |
| Links accounts by email | Yes by default, if both sides are verified | No by default | Only if written |
| Stores Google's `sub` | Yes, `account.accountId` | Yes, `accounts.providerAccountId` | Must be written |

## A. better-auth

**Status.** Auth.js has been maintained by the Better Auth team since 2025-09-22, and that team ["strongly recommend[s] new projects to start with Better Auth"](https://better-auth.com/blog/authjs-joins-better-auth), except for gaps such as stateless sessions. 1.7.32 was published 2026-12-23 ([npm](https://registry.npmjs.org/better-auth)).

**Advisories** ([list](https://github.com/better-auth/better-auth/security/advisories)). Since 2025-06-29: 4 critical, 22 high, 15 medium, 4 low. All patched ranges are at or below 1.7.16. Most concern plugins (SSO, SCIM, OAuth provider, Stripe, magic link, passkey, Electron, Expo). Those whose conditions could be met by a Google-only app with database sessions:

- High, [GHSA-p6v2-xcpg-h6xw](https://github.com/better-auth/better-auth/security/advisories/GHSA-p6v2-xcpg-h6xw): rate limiter bypass by rotating IPv6 addresses. Fixed 1.4.17.
- High, [GHSA-x732-6j76-qmhm](https://github.com/better-auth/better-auth/security/advisories/GHSA-x732-6j76-qmhm): repeated slashes bypass `disabledPaths`. Its text says Next.js on Vercel is not affected by default. Fixed 1.4.5.
- Medium, [GHSA-569q-mpph-wgww](https://github.com/better-auth/better-auth/security/advisories/GHSA-569q-mpph-wgww): denial of service, only when `baseURL` is unset. Fixed 1.4.3.
- Medium, [GHSA-fvxx-76fc-893x](https://github.com/better-auth/better-auth/security/advisories/GHSA-fvxx-76fc-893x): revoked sessions survive, only with `cookieCache` or secondary storage. Fixed 1.7.16.
- Not met: [GHSA-g38m-r43w-p2q7](https://github.com/better-auth/better-auth/security/advisories/GHSA-g38m-r43w-p2q7) (pre-registered account takeover) needs email and password; [GHSA-9hm7-xhfp-cx58](https://github.com/better-auth/better-auth/security/advisories/GHSA-9hm7-xhfp-cx58) needs a provider that sends `"false"` as a string and allows unverified addresses.

**Next.js and Bun.** The docs say it is ["fully compatible with Next.js 16"](https://better-auth.com/docs/integrations/next) and show `proxy.ts` with a full database check. The Bun evidence is a [smoke test](https://github.com/better-auth/better-auth/blob/v1.7.32/e2e/smoke/test/bun.spec.ts) using `bun:sqlite` and email sign-up. A build failure with Next.js 16 on Bun ([#6781](https://github.com/better-auth/better-auth/issues/6781)) was closed the day [PR #8178](https://github.com/better-auth/better-auth/pull/8178) merged, 2026-02-27. `Bun.sql` support was [declined for now](https://github.com/better-auth/better-auth/issues/11266) (a community adapter exists).

**Postgres.** Accepts a [`pg` Pool](https://better-auth.com/docs/adapters/postgresql) directly and [enables transactions for it](https://github.com/better-auth/better-auth/blob/v1.7.32/packages/kysely-adapter/src/dialect.ts). Four [core tables](https://better-auth.com/docs/concepts/database#core-schema). The [CLI](https://better-auth.com/docs/concepts/cli) writes SQL (`generate`) or applies it (`migrate`, built-in Kysely adapter only); generating for Kysely needs a live database connection. The option of setting `search_path` on the connection conflicts with transaction pooling (see Neon below); `database.schemaName` avoids it.

**Invite-only.** [`user.validateUserInfo`](https://better-auth.com/docs/concepts/oauth#validate-oauth-user-info) runs before a user is created, before an account is linked, and again each time an existing OAuth user signs in. It receives the raw Google profile. If it throws, [access is refused](https://github.com/better-auth/better-auth/blob/v1.7.32/packages/better-auth/src/utils/validate-user-info.ts). Details:

- Returning `{ error, errorDescription }` redirects to the error URL with `?error=<code>&error_description=…` ([callback source](https://github.com/better-auth/better-auth/blob/v1.7.32/packages/better-auth/src/api/routes/callback.ts)). The per-request `errorCallbackURL` wins over [`onAPIError.errorURL`](https://better-auth.com/docs/reference/options).
- `databaseHooks.user.create.before` also stops the write, but does not run for returning users. Returning `false` gives the generic `unable_to_create_user`; throwing an `APIError` with a `code` forwards that code.
- `disableSignUp` rejects every unknown account with `signup_disabled`. `disableImplicitSignUp` is not a gate: a client can [pass `requestSignUp`](https://better-auth.com/docs/concepts/oauth#disableimplicitsignup).
- `databaseHooks.session.create.before` can block a session for an existing user; the admin plugin [uses it for bans](https://github.com/better-auth/better-auth/blob/v1.7.32/packages/better-auth/src/plugins/admin/admin.ts).
- **One row is written earlier**: OAuth state goes to `verification` when sign-in starts, before Google is contacted, and is deleted after the callback. [`storeStateStrategy: "cookie"`](https://better-auth.com/docs/reference/security) avoids it.

**Sessions.** Opaque token in a signed cookie, row in the database. [`cookieCache` is opt-in](https://better-auth.com/docs/concepts/session-management#cookie-cache); when on, a revoked session can stay valid on other devices until `maxAge`. With it off, `getSession` reads the database, so deleting the rows takes effect on the next check.

**Roles and removal.** The optional [admin plugin](https://better-auth.com/docs/plugins/admin) adds `role` (`admin`/`user` by default) and ban columns; banning or removing a user also ends their sessions. Its `adminUserIds` takes user ids, not emails, so a first administrator named by email in an environment variable needs own code (inference).

**Testing.** [`testUtils`](https://better-auth.com/docs/plugins/test-utils) creates users, sessions and Playwright-ready cookies. The docs advise a separate test-only auth instance. Used against a production build, that instance must share the database, secret and cookie settings (inference). `Secure` cookies follow [`baseURL`'s scheme](https://github.com/better-auth/better-auth/blob/v1.7.32/packages/better-auth/src/cookies/index.ts), so an `http://localhost` base URL works without HTTPS. Google's token endpoint is [hard-coded](https://github.com/better-auth/better-auth/blob/v1.7.32/packages/core/src/social-providers/google.ts), so the real callback cannot simply be aimed at a fake Google.

**Email trust** ([source](https://github.com/better-auth/better-auth/blob/v1.7.32/packages/better-auth/src/oauth2/link-account.ts)). Looks up by provider + `sub` first, then by email. Implicit linking needs a verified Google email and a verified local user; `disableImplicitLinking` turns it off. A new user with `email_verified: false` is still created unless `validateUserInfo` refuses it. Google tokens are stored [unencrypted by default](https://better-auth.com/docs/reference/options).

## B. Auth.js / next-auth

**Status.** The [README](https://github.com/nextauthjs/next-auth#readme) recommends Better Auth for new projects. The former team's [announcement](https://github.com/nextauthjs/next-auth/discussions/13252) promises security and urgent fixes only. v5 is still beta; both current versions date from 2026-07-20, and the last commit to `main` from 2026-07-22.

**Advisories** ([list](https://github.com/nextauthjs/next-auth/security/advisories)). Since 2025-06-29: 2 high, 2 medium, 1 low, all fixed in the current versions. Two are email-provider only; [GHSA-x445-f3h2-j279](https://github.com/nextauthjs/next-auth/security/advisories/GHSA-x445-f3h2-j279) (medium) needs several providers; [GHSA-xmf8-cvqr-rfgj](https://github.com/nextauthjs/next-auth/security/advisories/GHSA-xmf8-cvqr-rfgj) (high) needs direct `getToken()` calls. Relevant to a Google-only v5 app: [GHSA-8fpg-xm3f-6cx3](https://github.com/nextauthjs/next-auth/security/advisories/GHSA-8fpg-xm3f-6cx3) (low), where `if (auth)` checks let everyone in when configuration is broken.

**Next.js and Bun.** Both versions accept Next.js 16 as a [peer](https://registry.npmjs.org/next-auth/latest). v5 docs [cover `proxy.ts`](https://authjs.dev/getting-started/session-management/protecting) and note that its Node.js runtime makes the old [edge split](https://authjs.dev/guides/edge-compatibility) unnecessary. v4's `withAuth` helper [supports only JWT sessions](https://github.com/nextauthjs/next-auth/blob/v4/docs/docs/configuration/nextjs.md). No Bun-specific documentation was found.

**Postgres.** The [pg adapter](https://authjs.dev/getting-started/adapters/pg) publishes SQL to run by hand; it has no unique constraint on `email` or on provider + account id. The adapter runs [separate queries on the pool](https://github.com/nextauthjs/next-auth/blob/main/packages/adapter-pg/src/index.ts), so creating user and account is not atomic. For the Neon serverless driver, the docs say to create the Pool inside the request.

**Invite-only.** [`callbacks.signIn`](https://authjs.dev/reference/core#signin) runs [before any user, account or session is written](https://github.com/nextauthjs/next-auth/blob/main/packages/core/src/lib/actions/callback/index.ts), and on every sign-in. State lives in cookies, so a refusal leaves no row at all. Return a URL to send the person to your page, or `false` for `AccessDenied` on [`pages.error`](https://authjs.dev/guides/pages/error).

**Sessions.** [Database when an adapter is configured](https://github.com/nextauthjs/next-auth/blob/main/packages/core/src/lib/init.ts), otherwise JWT. Database sessions are read on each check, so deleting rows is immediate. A JWT [cannot be expired early](https://authjs.dev/concepts/session-strategies) without a blocklist. Roles are [own code](https://authjs.dev/guides/role-based-access-control) plus a column.

**Testing.** The [guide](https://authjs.dev/guides/testing) offers a self-hosted provider (Keycloak) or a Credentials provider limited to `NODE_ENV === "development"`; the second is absent from a production build. The database session cookie holds the unsigned token, so a test can insert a row and set the cookie (inference from source).

**Email trust.** The Google page shows [checking `email_verified` yourself](https://authjs.dev/getting-started/providers/google). An existing user with the same email but no linked Google account is [refused](https://github.com/nextauthjs/next-auth/blob/main/packages/core/src/lib/actions/callback/handle-login.ts) (`OAuthAccountNotLinked`) unless `allowDangerousEmailAccountLinking` is set, so pre-creating user rows as invitations would block those people.

## C. openid-client with own sessions

**Status.** [openid-client](https://github.com/panva/openid-client#readme) is OpenID-certified for the Basic relying-party profile; 6.9.1 dates from 2026-11-20 and depends only on `oauth4webapi` and `jose`. No [advisory](https://github.com/panva/openid-client/security/advisories) is published for it or for [`oauth4webapi`](https://github.com/panva/oauth4webapi/security/advisories); the latest for [`jose`](https://github.com/panva/jose/security/advisories) is from March 2024. `oauth4webapi` alone is the lower-level option; `jose` alone covers only tokens, not the exchange.

**`arctic` is out.** Its author [deprecated it on 2026-07-29](https://pilcrowonpaper.com/blog/18): untouched for about a year, too many providers, and he considers OAuth 2.0 the wrong layer for a library. The [README](https://github.com/pilcrowonpaper/arctic) now offers example code to copy. The deprecation cites no vulnerability.

**Framework, runtime, Postgres.** Bun is a [listed runtime](https://github.com/panva/openid-client#supported-runtimes) with its own [CI job](https://github.com/panva/openid-client/blob/main/.github/workflows/test.yml). Nothing depends on Next.js or on a database driver, so any driver works, `Bun.sql` included.

**What the library does.** Discovery, PKCE, state and nonce checks, code exchange, ID token claims ([example](https://github.com/panva/openid-client/blob/main/examples/oidc.ts)).

**What must be written and maintained.** Temporary storage of verifier/state/nonce, cookies, session table and expiry, sign-out, CSRF protection, the invite check, roles, `email_verified`, and storing `sub`. Next.js documents [database sessions](https://nextjs.org/docs/app/guides/authentication#database-sessions) but recommends an authentication library over a custom solution "for increased security and simplicity".

**Testing.** The issuer is a parameter, and [`allowInsecureRequests`](https://github.com/panva/openid-client/blob/main/src/index.ts) permits a local HTTP issuer, so the full callback can run against a fake Google. That setting must not reach production.

## Shared facts

- **Google identity.** Google says to key users on [`sub`, never on email](https://developers.google.com/identity/openid-connect/openid-connect). It is [authoritative for an address](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) only for `@gmail.com`, or when `email_verified` is true and `hd` is present. For other addresses the mailbox may have changed hands. Matching an invitation by email is therefore safest once, then by `sub` (inference).
- **`email_verified` type.** Google's own sample token shows the string `"true"`; code should accept both forms and never test truthiness.
- **Where to check.** Next.js warns that [layouts do not re-render on navigation](https://nextjs.org/docs/app/guides/authentication#layouts-and-auth-checks) and recommends checks close to the data, with Proxy only for optimistic checks. This decides whether removal is immediate in all three options.
- **Neon.** The [pooler](https://neon.com/docs/connect/connection-pooling) uses PgBouncer in transaction mode: transactions and protocol-level prepared statements work; `SET`, `LISTEN` and session advisory locks do not. Use the direct URL for migrations. For Vercel Fluid compute, Neon recommends [`pg` with a pool and `attachDatabasePool`](https://neon.com/docs/guides/vercel-connection-methods).
- **Neon Auth.** Neon's managed offering is [built on Better Auth](https://neon.com/docs/auth/overview); not evaluated here.

## Bun runtime on Vercel

- [Beta on all plans](https://vercel.com/docs/functions/runtimes/bun). Vercel's definition of beta says it [does not recommend beta products in a full production environment](https://vercel.com/docs/release-phases).
- Listed gaps against Node.js: automatic source maps, bytecode caching, request metrics for `node:http`/`https`. "Most" Node.js APIs work.
- Next.js: with ISR, scripts must use `bun run --bun next …`; `proxy.ts` must not set `runtime`. An `engines.node` entry without a Bun version moves functions to Node.js with only a build warning.
- The page mentions neither `pg` nor `Bun.sql`. Bun rates [`node:net` fully implemented, `node:tls` and `node:crypto` partial](https://bun.com/docs/runtime/nodejs-compat). Neon's [Bun guide](https://neon.com/docs/guides/bun) covers both `Bun.sql` and `pg`. Bun suggests [`prepare: false`](https://bun.com/docs/runtime/sql) for `Bun.sql` behind PgBouncer in transaction mode, while noting that newer PgBouncer versions support prepared statements.

## Not settled by primary sources

1. Whether A or B works in this exact combination (Next.js 16.5, Bun 1.4 on Vercel, `pg`, Neon pooler). No first-party test covers it; only a trial deployment would.
2. Whether A or B officially supports Neon's pooler. Neither says so; compatibility is inferred from their queries and Neon's limits.
3. Whether `attachDatabasePool` behaves the same on the Bun runtime. Neither Vercel's nor Neon's page says.
4. How long security fixes for Auth.js will continue, and whether v5 will ever leave beta. No date was found.
5. Whether fewer advisories means fewer flaws. A has far more features and more disclosures; the counts do not measure code quality, and C moves part of the risk into code nobody else reviews.
6. Whether Google ever sends `email_verified` as a string today. The sample shows one; the claim's description does not state a type.
