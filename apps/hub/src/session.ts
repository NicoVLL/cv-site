import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "./auth";
import { findMember } from "./members";

/**
 * Who is making this request, or undefined if they may not be here. It asks the
 * database every time, so whoever stops being a Member is out at once.
 */
export const currentMember = cache(async () => {
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  return session ? findMember(session.user.id) : undefined;
});

/** Whoever has not entered is sent to the entry. */
export async function requireMember() {
  return (await currentMember()) ?? redirect("/");
}
