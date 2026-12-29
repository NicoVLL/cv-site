"use client";

import type { Locale } from "next-intl";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// A client component only because a layout cannot know the current address.
// It is a plain link on purpose: loading the page goes through the proxy, which
// remembers the language even without JavaScript.
export function SamePageLink({ locale, children }: { locale: Locale; children: ReactNode }) {
  const path = usePathname().replace(/^\/(es|en)(?=\/|$)/, "");

  return (
    <a href={`/${locale}${path}`} hrefLang={locale} lang={locale}>
      {children}
    </a>
  );
}
