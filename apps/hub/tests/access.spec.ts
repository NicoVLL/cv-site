import { expect, test, type Browser, type Page } from "@playwright/test";
import { administrator, enter, someone, type GoogleAccount } from "./people";

test("the Administrator set in the configuration can enter", async ({ page }) => {
  await enter(page, administrator);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Hola, Ada" })).toBeVisible();
});

// Next.js has an alert of its own, outside the page's content.
const notice = (page: Page) => page.getByRole("main").getByRole("alert");
const notInvited = "Esa cuenta de Google no tiene una invitación para entrar.";

test("without an invitation, someone gets an explanation and stays out", async ({ page }) => {
  await enter(page, someone("Eva"));
  await expect(notice(page)).toContainText(notInvited);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
});

test("an invited person can enter, however the address was written", async ({ browser, page }) => {
  const eva = someone("Eva");
  await invite(browser, eva.email.toUpperCase());
  await enter(page, eva);
  await expect(page.getByRole("heading", { name: "Hola, Eva" })).toBeVisible();
});

test("an address that Google has not verified does not use its invitation", async ({ browser, page }) => {
  const eva = someone("Eva");
  await invite(browser, eva.email);
  await enter(page, { ...eva, email_verified: false });
  await expect(notice(page)).toContainText(notInvited);
});

test("an invitation belongs to the first Google account that uses it", async ({ browser, page }) => {
  const eva = someone("Eva");
  await invite(browser, eva.email);
  await enter(page, eva);

  const other = await (await browser.newContext()).newPage();
  await enter(other, { ...eva, sub: crypto.randomUUID() });
  await expect(notice(other)).toContainText(notInvited);
});

test("a Member can still enter after changing their address", async ({ browser, page }) => {
  const eva = someone("Eva");
  await invite(browser, eva.email);
  await enter(page, eva);

  const later = await (await browser.newContext()).newPage();
  await enter(later, { ...eva, email: someone("Eva").email });
  await expect(later.getByRole("heading", { name: "Hola, Eva" })).toBeVisible();
});

test("when Google sends someone back without entering, they can try again", async ({ page }) => {
  await page.goto("/api/auth/callback/google?error=access_denied");
  await expect(notice(page)).toContainText("No se pudo entrar. Prueba otra vez.");
  await expect(page.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
});

test("the button leads to Google", async ({ page }) => {
  await page.goto("/");
  const google = page.waitForRequest(/^https:\/\/accounts\.google\.com\//);
  await page.getByRole("button", { name: "Entrar con Google" }).click();
  await google;
});

test("a Member can sign out, and the old session is of no use", async ({ page, context }) => {
  await enter(page, administrator);
  const cookies = await context.cookies();
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page.getByRole("button", { name: "Entrar con Google" })).toBeVisible();

  await context.addCookies(cookies);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
});

test("without a session, nothing private is served", async ({ request }) => {
  for (const address of ["/", "/members", "/api/auth/get-session", "/api/auth/list-sessions"]) {
    expect(await (await request.get(address)).text(), address).not.toContain("example.com");
  }
  // The rest of Better Auth is not published at all.
  for (const address of ["/api/auth/get-session", "/api/auth/sign-in/social", "/api/auth/ok"]) {
    expect((await request.get(address)).status(), address).toBe(404);
    expect((await request.post(address, { data: {} })).status(), address).toBe(404);
  }
});

async function invite(browser: Browser, email: GoogleAccount["email"]) {
  const page = await (await browser.newContext()).newPage();
  await enter(page, administrator);
  await page.goto("/members");
  await page.getByLabel("Correo").fill(email);
  await page.getByRole("button", { name: "Invitar" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: email.toLowerCase() })).toBeVisible();
  await page.context().close();
}
