import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { HubBar } from "@/components/hub-bar";
import "./hub.css";

export const metadata: Metadata = {
  title: "Hub",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={await getLocale()}>
      <body>
        <HubBar />
        {children}
      </body>
    </html>
  );
}
