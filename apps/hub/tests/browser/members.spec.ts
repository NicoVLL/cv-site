import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { administrator, enter, someone } from "./people";

const row = (page: Page, email: string) => page.getByRole("listitem").filter({ hasText: email });

async function invite(page: Page, email: string, role = "Miembro") {
  await page.goto("/members");
  await page.getByLabel("Correo").fill(email);
  await page.getByRole("combobox", { name: "Rol", exact: true }).selectOption(role);
  await page.getByRole("button", { name: "Invitar" }).click();
  await expect(row(page, email)).toBeVisible();
}

test("the Administrator sees who has entered and who has not yet", async ({ page, browser }) => {
  const eva = someone("Eva");
  await enter(page, administrator);
  await page.getByRole("link", { name: "Miembros" }).click();
  // Going there again before it opens would interrupt it.
  await expect(page.getByRole("heading", { level: 1, name: "Miembros" })).toBeVisible();
  await invite(page, eva.email);
  await expect(row(page, eva.email)).toContainText("Todavía no ha entrado");

  await enter(await (await browser.newContext()).newPage(), eva);
  await page.reload();
  await expect(row(page, eva.email)).toContainText("Eva");
  await expect(row(page, eva.email)).not.toContainText("Todavía no ha entrado");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("a Member cannot see the Members or find a way to them", async ({ page, browser }) => {
  const eva = someone("Eva");
  await enter(page, administrator);
  await invite(page, eva.email);

  const theirs = await (await browser.newContext()).newPage();
  await enter(theirs, eva);
  await expect(theirs.getByRole("link", { name: "Nuevo plan", exact: true })).toBeVisible();
  await expect(theirs.getByRole("link", { name: "Miembros" })).toHaveCount(0);
  expect((await theirs.goto("/members"))!.status()).toBe(404);
  await expect(theirs.locator("body")).not.toContainText("example.com");
});

test("a new Role counts from the next page on, in both directions", async ({ page, browser }) => {
  const eva = someone("Eva");
  await enter(page, administrator);
  await invite(page, eva.email);
  const theirs = await (await browser.newContext()).newPage();
  await enter(theirs, eva);

  await changeRole(page, eva.email, "Administrador");
  expect((await theirs.goto("/members"))!.status()).toBe(200);

  // The page they left open still has the forms, but they no longer work.
  await changeRole(page, eva.email, "Miembro");
  const stranger = someone("Iris").email;
  await theirs.getByLabel("Correo").fill(stranger);
  await theirs.getByRole("button", { name: "Invitar" }).click();
  await expect(theirs.getByLabel("Correo")).toHaveCount(0);
  await page.reload();
  await expect(row(page, eva.email).getByRole("combobox")).toHaveValue("member");
  await expect(row(page, stranger)).toHaveCount(0);
});

test("the Administrator cannot give up their own Role, so there is always one", async ({ page }) => {
  await enter(page, administrator);
  await page.goto("/members");
  await expect(row(page, administrator.email)).toContainText("Administrador");
  await expect(row(page, administrator.email).getByRole("combobox")).toHaveCount(0);
});

test("inviting someone again changes nothing", async ({ page }) => {
  const eva = someone("Eva");
  await enter(page, administrator);
  await invite(page, eva.email, "Administrador");
  await invite(page, eva.email, "Miembro");
  await expect(row(page, eva.email)).toHaveCount(1);
  await expect(row(page, eva.email).getByRole("combobox")).toHaveValue("administrator");
});

async function changeRole(page: Page, email: string, role: string) {
  await row(page, email).getByRole("combobox").selectOption(role);
  // Reloading before the answer arrives could cancel the change.
  const answer = page.waitForResponse((response) => response.request().method() === "POST");
  await row(page, email).getByRole("button", { name: "Cambiar" }).click();
  await (await answer).finished();
  await page.reload();
  await expect(row(page, email).getByRole("combobox").locator("option:checked")).toHaveText(role);
}
