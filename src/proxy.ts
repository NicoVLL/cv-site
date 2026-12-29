import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  matcher: [
    // Everything except API routes, Next.js internals and files.
    "/((?!api|_next|_vercel|.*\\..*).*)",
    // Under a language, also what looks like a file: if it is missing, the
    // not-found page needs to know the language.
    "/(es|en)/:path*",
  ],
};
