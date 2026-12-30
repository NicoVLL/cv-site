import { betterAuth } from "better-auth";
import { pool } from "./database/pool";
import { useInvitation } from "./invitations";

const month = 60 * 60 * 24 * 30;

const createAuth = () =>
  betterAuth({
    baseURL:
      process.env.VERCEL_ENV === "production"
        ? "https://hub.nicolaslara.cl"
        : `http://localhost:${process.env.PORT ?? 3001}`,
    secret: process.env.HUB_SECRET,
    database: pool,
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        // Otherwise, whoever is turned away cannot choose another account.
        prompt: "select_account",
      },
    },
    user: {
      // Runs every time someone enters, before anything about them is stored.
      async validateUserInfo({ user, source }) {
        const id = source.oauth?.profile?.sub;
        const invited =
          typeof id === "string" &&
          !!user.email &&
          (await useInvitation({ id, email: user.email, emailVerified: user.emailVerified === true }));
        if (!invited) return { error: "not_invited" };
      },
    },
    // Someone else's Google account never gets into a Member's because of its address.
    account: { accountLinking: { disableImplicitLinking: true } },
    // Pages cannot renew the cookie, so everyone signs in again once a month.
    session: { expiresIn: month, disableSessionRefresh: true },
    onAPIError: { errorURL: "/" },
  });

let auth: ReturnType<typeof createAuth> | undefined;

/**
 * Better Auth does the sign-in with Google and keeps the sessions. Who may enter
 * is decided in invitations.ts, and what a Member may do, in members.ts.
 *
 * Created when first needed, because the build has no secret to give it.
 */
export const getAuth = () => (auth ??= createAuth());
