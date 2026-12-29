import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["es", "en"],
  defaultLocale: "en",
  // By default the choice is forgotten when the browser closes.
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
  // By default every response announces the other language at the address of the
  // request. The pages declare it themselves, always with the final domain.
  alternateLinks: false,
});
