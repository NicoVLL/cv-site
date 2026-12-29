import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["es", "en"],
  defaultLocale: "en",
  // By default the choice is forgotten when the browser closes.
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
});
