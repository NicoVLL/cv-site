import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { DeviceTimeZone } from "@/components/device-time-zone";
import { HubBar } from "@/components/hub-bar";
import { timeZoneCookie } from "@/today";
import "./hub.css";

export const metadata: Metadata = {
  title: "Hub",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={await getLocale()}>
      <body>
        <NextIntlClientProvider>
          <HubBar />
          {children}
        </NextIntlClientProvider>
        <DeviceTimeZone cookie={timeZoneCookie} known={(await cookies()).get(timeZoneCookie)?.value} />
      </body>
    </html>
  );
}
