import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { enterAsNewMember } from "./people";

test.use({ timezoneId: "America/Santiago", locale: "es-CL" });

const dialog = (page: Page) => page.getByRole("dialog");
const upcoming = (page: Page) => page.getByRole("region", { name: "Próximos" });
// Everyone who enters in any test can be shared with, so names must differ.
const unique = (name: string) => `${name} ${crypto.randomUUID().slice(0, 8)}`;

async function another(browser: Browser, name: string) {
  const page = await (await browser.newContext({ locale: "es-CL" })).newPage();
  await enterAsNewMember(page, browser, name);
  return page;
}

async function create(page: Page, title: string, sharedWith: string[] = []) {
  await page.goto("/plans/new?day=2098-03-14");
  await dialog(page).getByLabel("Título").fill(title);
  for (const name of sharedWith) await dialog(page).getByRole("checkbox", { name }).check();
  await dialog(page).getByRole("button", { name: "Guardar" }).click();
  await expect(dialog(page)).toHaveCount(0);
}

const open = (page: Page, title: string) => upcoming(page).getByRole("link", { name: title }).click();

test("a new Plan is private, and the form says so and who else could read it", async ({ page, browser }) => {
  await enterAsNewMember(page, browser, unique("Eva"));
  const vera = unique("Vera");
  const theirs = await another(browser, vera);
  await page.goto("/plans/new?day=2098-03-14");
  await expect(dialog(page)).toContainText("Solo tú lo verás, salvo que lo compartas.");
  await expect(dialog(page)).toContainText("Nicolás mantiene la base de datos");
  await expect(dialog(page).getByRole("checkbox", { name: vera })).not.toBeChecked();
  await create(page, "Cena");
  await open(page, "Cena");
  await expect(dialog(page)).toContainText("Solo tú");
  await theirs.goto("/");
  await expect(upcoming(theirs)).toContainText("No hay planes próximos");
});

test("the creator shares and stops sharing in one step each", async ({ page, browser }) => {
  const [eva, vera] = [unique("Eva"), unique("Vera")];
  await enterAsNewMember(page, browser, eva);
  const theirs = await another(browser, vera);
  await create(page, "Cena");
  await open(page, "Cena");
  await dialog(page).getByRole("button", { name: `Compartir con ${vera}`, exact: true }).click();
  await expect(dialog(page)).toContainText(`Tú y ${vera}`);

  await theirs.goto("/");
  await expect(upcoming(theirs)).toContainText(`con ${eva}`);
  await open(theirs, "Cena");
  await expect(dialog(theirs)).toContainText(`Tú y ${eva}`);
  await expect(dialog(theirs)).toContainText("Creado por");

  await dialog(page).getByRole("button", { name: `Dejar de compartir con ${vera}` }).click();
  await expect(dialog(page)).toContainText("Solo tú");
  expect((await theirs.reload())!.status()).toBe(404);
});

test("someone it is shared with edits it, but cannot delete it or share it", async ({ page, browser }) => {
  const [eva, vera, leo] = [unique("Eva"), unique("Vera"), unique("Leo")];
  await enterAsNewMember(page, browser, eva);
  const theirs = await another(browser, vera);
  await another(browser, leo);
  await create(page, "Cena", [vera]);

  await theirs.goto("/");
  await open(theirs, "Cena");
  await expect(dialog(theirs).getByRole("link", { name: "Eliminar" })).toHaveCount(0);
  await expect(dialog(theirs).getByRole("button")).toHaveCount(0);
  await expect(dialog(theirs)).not.toContainText(leo);
  const address = new URL(theirs.url()).pathname;
  expect((await theirs.goto(`${address}/delete`))!.status()).toBe(404);

  await theirs.goto(`${address}/edit`);
  await expect(dialog(theirs).getByRole("checkbox")).toHaveCount(0);
  await dialog(theirs).getByLabel("Lugar").fill("Barrio Italia");
  await dialog(theirs).getByRole("button", { name: "Guardar" }).click();
  await expect(dialog(theirs)).toHaveCount(0);

  await page.goto(address);
  await expect(dialog(page)).toContainText("Barrio Italia");
  await expect(dialog(page)).toContainText(`Tú y ${vera}`);
});

test("a Plan shared with several says who, and nobody learns an address", async ({ page, browser }) => {
  const [vera, leo] = [unique("Vera"), unique("Leo")];
  await enterAsNewMember(page, browser, unique("Eva"));
  await another(browser, vera);
  await another(browser, leo);
  await page.goto("/plans/new");
  await expect(dialog(page).getByRole("checkbox", { name: leo })).toBeVisible();
  expect(await page.content()).not.toContain("example.com");

  await create(page, "Asado", [vera, leo]);
  await expect(upcoming(page)).toContainText(`con ${leo} y ${vera}`);
  await open(page, "Asado");
  await expect(dialog(page)).toContainText(`Tú, ${leo} y ${vera}`);
  expect(await page.content()).not.toContain("example.com");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.goto("/?month=2098-03");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test("a refused form loses nothing, not even who it was going to be shared with", async ({ page, browser }) => {
  const vera = unique("Vera");
  await enterAsNewMember(page, browser, unique("Eva"));
  await another(browser, vera);
  await page.goto("/plans/new");
  const written = {
    Título: "Cena",
    Desde: "2098-03-14",
    Hasta: "2098-03-16",
    Hora: "20:30",
    Lugar: "Barrio Italia",
    "Enlace de Google Maps": "javascript:alert(1)",
    Notas: "Reservar una mesa.\nLlevar la chaqueta.",
  };
  for (const [label, value] of Object.entries(written)) await dialog(page).getByLabel(label).fill(value);
  await dialog(page).getByRole("checkbox", { name: vera }).check();
  await dialog(page).locator("form").evaluate((form: HTMLFormElement) => (form.noValidate = true));
  await dialog(page).getByRole("button", { name: "Guardar" }).click();
  await expect(dialog(page).getByRole("alert")).toBeVisible();
  for (const [label, value] of Object.entries(written)) {
    await expect(dialog(page).getByLabel(label)).toHaveValue(value);
  }
  await expect(dialog(page).getByRole("checkbox", { name: vera })).toBeChecked();
});

test("the form can always be saved without looking for the button", async ({ page, browser }) => {
  await page.setViewportSize({ width: 1200, height: 500 });
  await enterAsNewMember(page, browser, unique("Eva"));
  await page.goto("/plans/new");
  await expect(dialog(page).getByRole("button", { name: "Guardar" })).toBeInViewport({ ratio: 1 });
});

test("on a phone, a Plan opens and closes over its own day", async ({ page, browser }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enterAsNewMember(page, browser, unique("Eva"));
  await create(page, "Cena");
  await open(page, "Cena");
  await expect(page.getByRole("heading", { name: /14 de marzo/, includeHidden: true })).toBeVisible();
  await dialog(page).getByRole("link", { name: "Cerrar" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /14 de marzo/ })).toBeVisible();
});
