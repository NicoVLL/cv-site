"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

/** A dialog that is a page: closing it leads back to the month behind it. */
export function PlanDialog({ title, back, children }: { title: string; back: string; children: ReactNode }) {
  const t = useTranslations("Plan");
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);

  // It arrives open, for whoever has no JavaScript yet, but only the browser
  // can keep the focus inside and close it with Escape.
  useEffect(() => {
    dialog.current!.removeAttribute("open");
    dialog.current!.showModal();
  }, []);

  return (
    <dialog ref={dialog} open aria-labelledby="dialog-title" onClose={() => router.push(back, { scroll: false })}>
      <header>
        <p id="dialog-title">{title}</p>
        <Link className="icon-button" href={back} scroll={false} aria-label={t("close")}>
          <CloseIcon />
        </Link>
      </header>
      {children}
    </dialog>
  );
}
