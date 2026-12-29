import type { Metadata } from "next";
import { TopBar } from "design/top-bar";
import type { ReactNode } from "react";
import "./hub.css";

export const metadata: Metadata = {
  title: "Hub",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>
        <TopBar home="https://nicolaslara.cl/es" label="Sitio" />
        {children}
      </body>
    </html>
  );
}
