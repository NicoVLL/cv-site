import type { Locale } from "next-intl";
import en from "../../messages/en.json";
import es from "../../messages/es.json";

// Each language is checked against the other, so a label missing in either one
// is a type error.
export const messages = {
  es: es satisfies typeof en,
  en: en satisfies typeof es,
} satisfies Record<Locale, unknown>;
