import type { ReactNode } from "react";

/** The bar on top of every page. The name always leads to the start of the Site. */
export function TopBar({ home, label, children }: { home: string; label: string; children?: ReactNode }) {
  return (
    <nav className="top-bar" aria-label={label}>
      <a className="brand" href={home}>
        Nicolás Lara
      </a>
      {children}
    </nav>
  );
}
