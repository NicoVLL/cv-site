import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const handleLanguage = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const response = handleLanguage(request);
  // If the browser kept a copy of the page, Vercel only answers that it has not
  // changed, and leaves out the cookie that remembers the language.
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: [
    // Everything except API routes, Next.js internals and files.
    "/((?!api|_next|_vercel|.*\\..*).*)",
    // Under a language, also what looks like a file: if it is missing, the
    // not-found page needs to know the language.
    "/(es|en)/:path*",
  ],
};
