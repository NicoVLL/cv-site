import { cookies } from "next/headers";
import { todayIn } from "./calendar";

export const timeZoneCookie = "time-zone";

/** Today where the device is, which it tells in a cookie, or else in Chile. */
export async function today() {
  const timeZone = (await cookies()).get(timeZoneCookie)?.value;
  try {
    if (timeZone) return todayIn(timeZone);
  } catch {
    // Not a time zone.
  }
  return todayIn("America/Santiago");
}
