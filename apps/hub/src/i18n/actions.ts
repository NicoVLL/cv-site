"use server";

import { hasLocale } from "next-intl";
import { cookies } from "next/headers";
import { languageCookie, languages } from "./languages";

export async function chooseLanguage(language: string) {
  if (!hasLocale(languages, language)) throw new Error("The Hub does not speak that language.");
  (await cookies()).set(languageCookie, language, { maxAge: 60 * 60 * 24 * 365, httpOnly: true, sameSite: "lax" });
}
