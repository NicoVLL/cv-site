import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { administrator, enter, enterAsNewMember, invite, someone } from "./people";

test.use({ timezoneId: "America/Santiago", locale: "es-CL" });

const dialog = (page: Page) => page.getByRole("dialog");
const row = (page: Page, email: string) => page.getByRole("listitem").filter({ hasText: email });
// Everyone who enters in any test can be shared with, and the Administrator
// keeps what others leave, so names and titles must differ.
const unique = (name: string) => `${name} ${crypto.randomUUID().slice(0, 8)}`;

async function another(browser: Browser) {
  return (await browser.newContext({ locale: "es-CL" })).newPage();
}

/** Saves an Idea and returns its address, which it keeps whoever's it is. */
async function createIdea(page: Page, title: string, sharedWith: string[] = []) {
  await page.goto("/ideas/new");
  await dialog(page).getByLabel("Título").fill(title);
  for (const name of sharedWith) await dialog(page).getByRole("checkbox", { name, exact: true }).check();
  await dialog(page).getByRole("button", { name: "Guardar" }).click();
  await expect(dialog(page)).toHaveCount(0);
  const link = page.getByRole("region", { name: "Ideas" }).getByRole("link", { name: title });
  return new URL((await link.getAttribute("href"))!, page.url()).pathname;
}

async function askToRemove(page: Page, email: string) {
  await page.goto("/members");
  await row(page, email).getByRole("link", { name: "Quitar" }).click();
  await expect(dialog(page)).toContainText(email);
}

const confirm = (page: Page) => dialog(page).getByRole("button", { name: "Quitar" }).click();

test("a removed Member is out at once, even with the Hub open", async ({ page, browser }) => {
  const theirs = await another(browser);
  const eva = await enterAsNewMember(theirs, browser, unique("Eva"));
  await theirs.goto("/ideas/new");
  await dialog(theirs).getByLabel("Título").fill("Museo");

  await enter(page, administrator);
  await askToRemove(page, eva.email);
  await confirm(page);
  await expect(page).toHaveURL("/members");
  await expect(row(page, eva.email)).toHaveCount(0);

  // Neither the page they left open nor any other works.
  await dialog(theirs).getByRole("button", { name: "Guardar" }).click();
  await expect(theirs.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
  await theirs.goto("/plans/new");
  await expect(theirs.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
});

test("a removed Member enters again only with a new invitation, and starts with nothing", async ({ page, browser }) => {
  const theirs = await another(browser);
  const eva = await enterAsNewMember(theirs, browser, unique("Eva"));
  await enter(page, administrator);
  await askToRemove(page, eva.email);
  await confirm(page);
  await expect(row(page, eva.email)).toHaveCount(0);
  await enter(theirs, eva);
  await expect(theirs.getByText("no tiene una invitación")).toBeVisible();

  await invite(browser, eva.email);
  await enter(theirs, eva);
  await expect(theirs.getByText("No hay ideas")).toBeVisible();
});

test("the warning says how many things will be deleted, but not which", async ({ page, browser }) => {
  const theirs = await another(browser);
  const eva = await enterAsNewMember(theirs, browser, unique("Eva"));
  const secret = unique("Sorpresa");
  const address = await createIdea(theirs, secret);
  await createIdea(theirs, `Otra ${secret.toLowerCase()}`);

  await enter(page, administrator);
  await askToRemove(page, eva.email);
  await expect(dialog(page)).toContainText("2 planes o ideas");
  expect((await page.content()).toLowerCase()).not.toContain(secret.toLowerCase());

  await dialog(page).getByRole("link", { name: "Cancelar" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page, eva.email)).toBeVisible();
  expect((await theirs.goto(address))!.status()).toBe(200);
});

test("what they shared with the Administrator becomes the Administrator's", async ({ page, browser }) => {
  const theirs = await another(browser);
  const eva = await enterAsNewMember(theirs, browser, unique("Eva"));
  const address = await createIdea(theirs, unique("Museo"), [administrator.name]);
  await enter(page, administrator);
  await page.goto(address);
  await expect(dialog(page)).toContainText("Creada por");
  await expect(dialog(page).getByRole("link", { name: "Eliminar" })).toHaveCount(0);

  await askToRemove(page, eva.email);
  await confirm(page);
  await expect(row(page, eva.email)).toHaveCount(0);
  await page.goto(address);
  await expect(dialog(page).getByRole("link", { name: "Eliminar" })).toBeVisible();
});

test("what the Administrator cannot see passes to someone who can, and they are not told", async ({ page, browser }) => {
  const [theirs, veras] = [await another(browser), await another(browser)];
  const vera = unique("Vera");
  const { email } = await enterAsNewMember(theirs, browser, unique("Eva"));
  await enterAsNewMember(veras, browser, vera);
  const address = await createIdea(theirs, unique("Sorpresa"), [vera]);

  await enter(page, administrator);
  await askToRemove(page, email);
  await expect(dialog(page)).not.toContainText("ideas");
  await confirm(page);
  await expect(row(page, email)).toHaveCount(0);

  expect((await page.goto(address))!.status()).toBe(404);
  await veras.goto(address);
  await expect(dialog(veras).getByRole("link", { name: "Eliminar" })).toBeVisible();
  await expect(dialog(veras)).toContainText("Solo tú");
});

test("if they save something after the warning, there is a new warning first", async ({ page, browser }) => {
  const theirs = await another(browser);
  const eva = await enterAsNewMember(theirs, browser, unique("Eva"));
  await enter(page, administrator);
  await askToRemove(page, eva.email);
  await createIdea(theirs, "Museo");

  await confirm(page);
  await expect(dialog(page).getByRole("alert")).toBeVisible();
  await expect(dialog(page)).toContainText("1 plan o idea");
  await confirm(page);
  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page, eva.email)).toHaveCount(0);
});

test("the Administrator cannot remove themselves", async ({ page }) => {
  await enter(page, administrator);
  await page.goto("/members");
  await expect(row(page, administrator.email)).toBeVisible();
  await expect(row(page, administrator.email).getByRole("link")).toHaveCount(0);
  // The first Member of all, so this is their own address.
  await page.goto("/members/1/remove");
  await expect(page).toHaveURL("/members");
  await expect(dialog(page)).toHaveCount(0);
});

test("a Member cannot remove anyone", async ({ page, browser }) => {
  await enterAsNewMember(page, browser, unique("Eva"));
  expect((await page.goto("/members/1/remove"))!.status()).toBe(404);
});

test("an invitation that nobody has used can be withdrawn", async ({ page, browser }) => {
  const eva = someone(unique("Eva"));
  await invite(browser, eva.email);
  await enter(page, administrator);
  await askToRemove(page, eva.email);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await confirm(page);
  await expect(row(page, eva.email)).toHaveCount(0);
  const theirs = await another(browser);
  await enter(theirs, eva);
  await expect(theirs.getByText("no tiene una invitación")).toBeVisible();
});
