import { expect, type Page } from "@playwright/test";

/** What Google says about an account. */
export interface GoogleAccount {
  sub: string;
  name: string;
  email: string;
  email_verified: boolean;
}

/** An invented person with a Google account, different in every call. */
export function someone(name: string): GoogleAccount {
  const id = crypto.randomUUID();
  return { sub: id, name, email: `${id}@example.com`, email_verified: true };
}

/** The address that tests/server/serve.ts sets as the first Administrator. */
export const administrator: GoogleAccount = {
  sub: "administrator",
  name: "Ada",
  email: "administrator@example.com",
  email_verified: true,
};

/** Goes through the whole sign-in, except for Google's own pages. */
export async function enter(page: Page, account: GoogleAccount) {
  const start = await page.request.post("/sign-in", { maxRedirects: 0 });
  const google = new URL(start.headers().location!);
  expect(google.origin).toBe("https://accounts.google.com");

  const back = new URL(google.searchParams.get("redirect_uri")!);
  back.searchParams.set("state", google.searchParams.get("state")!);
  back.searchParams.set("code", Buffer.from(JSON.stringify(account)).toString("base64url"));
  await page.goto(back.href);
}
