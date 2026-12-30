import { cookies } from "next/headers";
import { dayIn } from "./calendar";

export const timeZoneCookie = "time-zone";

/** What day it was at some moment where the device is, which it tells in a cookie, or else in Chile. */
export async function dayOf(moment: Date) {
  const timeZone = (await cookies()).get(timeZoneCookie)?.value;
  try {
    if (timeZone) return dayIn(timeZone, moment);
  } catch {
    // Not a time zone.
  }
  return dayIn("America/Santiago", moment);
}

export const today = () => dayOf(new Date());
