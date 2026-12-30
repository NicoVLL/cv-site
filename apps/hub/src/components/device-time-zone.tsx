"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Tells the server where the device is, so that both agree on what day it is. */
export function DeviceTimeZone({ cookie, known }: { cookie: string; known: string | undefined }) {
  const router = useRouter();
  useEffect(() => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timeZone === known) return;
    document.cookie = `${cookie}=${encodeURIComponent(timeZone)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    router.refresh();
  }, [cookie, known, router]);
  return null;
}
