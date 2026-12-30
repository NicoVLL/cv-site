import { expect, type Browser, type Page } from "@playwright/test";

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
  // Each entry comes from an address of its own, as different people's do.
  // Better Auth refuses more than a hundred in a row from the same one.
  const [a, b, c] = crypto.getRandomValues(new Uint8Array(3));
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${a}.${b}.${c}` });
  const start = await page.request.post("/sign-in", { maxRedirects: 0 });
  const google = new URL(start.headers().location!);
  expect(google.origin).toBe("https://accounts.google.com");

  const back = new URL(google.searchParams.get("redirect_uri")!);
  back.searchParams.set("state", google.searchParams.get("state")!);
  back.searchParams.set("code", Buffer.from(JSON.stringify(account)).toString("base64url"));
  await page.goto(back.href);
}

/** The Administrator invites an address, in a browser of their own. */
export async function invite(browser: Browser, email: string) {
  const page = await (await browser.newContext()).newPage();
  await enter(page, administrator);
  await page.goto("/members");
  await page.getByLabel("Correo").fill(email);
  await page.getByRole("button", { name: "Invitar" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: email.toLowerCase() })).toBeVisible();
  await page.context().close();
}

/** Enters as a new Member, who has no Plans yet. */
export async function enterAsNewMember(page: Page, browser: Browser, name = "Eva") {
  const account = someone(name);
  await invite(browser, account.email);
  await enter(page, account);
  return account;
}
