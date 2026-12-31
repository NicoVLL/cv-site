import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { enterAsNewMember } from "./people";

test.use({ timezoneId: "America/Santiago", locale: "es-CL" });

const dialog = (page: Page) => page.getByRole("dialog");
const upcoming = (page: Page) => page.getByRole("region", { name: "Próximos" });
const ideas = (page: Page) => page.getByRole("region", { name: "Ideas" });
// Everyone who enters in any test can be shared with, so names must differ.
const unique = (name: string) => `${name} ${crypto.randomUUID().slice(0, 8)}`;

async function another(browser: Browser, name: string) {
  const page = await (await browser.newContext({ locale: "es-CL" })).newPage();
  await enterAsNewMember(page, browser, name);
  return page;
}

const save = (page: Page) => dialog(page).getByRole("button", { name: "Guardar" }).click();
const open = (page: Page, title: string) => ideas(page).getByRole("link", { name: title }).click();

async function create(page: Page, title: string, sharedWith: string[] = []) {
  await ideas(page).getByRole("link", { name: "Nueva idea" }).click();
  await dialog(page).getByLabel("Título").fill(title);
  for (const name of sharedWith) await dialog(page).getByRole("checkbox", { name }).check();
  await save(page);
  await expect(dialog(page)).toHaveCount(0);
}

test("a Member saves an Idea, which needs only a title, and finds it below what comes next", async ({ page, browser }) => {
  await enterAsNewMember(page, browser);
  await expect(ideas(page)).toContainText("No hay ideas");
  await create(page, "Museo");
  await expect(ideas(page).getByRole("link", { name: "Museo" })).toBeVisible();
  await expect(upcoming(page)).toContainText("No hay planes próximos");
  const [next, someday] = [await upcoming(page).boundingBox(), await ideas(page).boundingBox()];
  expect(someday!.y).toBeGreaterThanOrEqual(next!.y + next!.height);
});

test("giving an Idea a date turns it into a Plan with all it had", async ({ page, browser }) => {
  const [eva, vera] = [unique("Eva"), unique("Vera")];
  await enterAsNewMember(page, browser, eva);
  const theirs = await another(browser, vera);
  await ideas(page).getByRole("link", { name: "Nueva idea" }).click();
  await expect(dialog(page).getByLabel("Desde")).toHaveCount(0);
  await dialog(page).getByLabel("Título").fill("Museo");
  await dialog(page).getByLabel("Lugar").fill("Quinta Normal");
  await dialog(page).getByLabel("Enlace de Google Maps").fill("https://maps.app.goo.gl/museum");
  await dialog(page).getByLabel("Notas").fill("Cierra los lunes.");
  await dialog(page).getByRole("checkbox", { name: vera }).check();
  await save(page);
  await open(page, "Museo");
  await expect(dialog(page)).toContainText("Quinta Normal");

  await dialog(page).getByRole("link", { name: "Poner fecha" }).click();
  await expect(dialog(page).getByRole("heading", { name: "Museo" })).toBeVisible();
  await dialog(page).getByLabel("Desde").fill("2098-03-14");
  await dialog(page).getByLabel("Hora").fill("11:00");
  await save(page);

  // It leads to the month of the Plan, as creating one does.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("marzo de 2098");
  await expect(ideas(page)).toContainText("No hay ideas");
  await theirs.goto("/");
  await expect(ideas(theirs)).toContainText("No hay ideas");
  for (const one of [page, theirs]) {
    await upcoming(one).getByRole("link", { name: /Museo/ }).click();
    await expect(dialog(one)).toContainText("vie, 14 mar 2098, 11:00");
    await expect(dialog(one)).toContainText("Quinta Normal");
    await expect(dialog(one)).toContainText("Cierra los lunes.");
    await expect(dialog(one)).toContainText(one === page ? `Tú y ${vera}` : `Tú y ${eva}`);
    await expect(dialog(one).getByRole("link", { name: "Abrir en Google Maps" })).toHaveAttribute(
      "href",
      "https://maps.app.goo.gl/museum",
    );
  }
});

test("a date is needed, and the last day cannot be before the first one", async ({ page, browser }) => {
  await enterAsNewMember(page, browser);
  await create(page, "Museo");
  await open(page, "Museo");
  await dialog(page).getByRole("link", { name: "Poner fecha" }).click();
  await expect(dialog(page).getByLabel("Desde")).toBeFocused();
  await dialog(page).locator("form").evaluate((form: HTMLFormElement) => (form.noValidate = true));
  await save(page);
  await expect(dialog(page).getByRole("alert")).toContainText("día válido");
  await dialog(page).getByLabel("Desde").fill("2098-03-28");
  await dialog(page).getByLabel("Hasta").fill("2098-03-01");
  await save(page);
  await expect(dialog(page).getByRole("alert")).toContainText("último día");
  await expect(dialog(page).getByRole("heading", { name: "Museo" })).toBeVisible();
  await page.goto("/");
  await expect(ideas(page)).toContainText("Museo");
});

test("the creator edits an Idea, and deleting it asks first", async ({ page, browser }) => {
  await enterAsNewMember(page, browser);
  await create(page, "Museo");
  await open(page, "Museo");
  await dialog(page).getByRole("link", { name: "Editar" }).click();
  await expect(dialog(page).getByLabel("Desde")).toHaveCount(0);
  await dialog(page).getByLabel("Título").fill("Picnic");
  await dialog(page).getByLabel("Lugar").fill("Parque Bicentenario");
  await save(page);
  await expect(ideas(page)).toContainText("Parque Bicentenario");
  await expect(ideas(page)).not.toContainText("Museo");

  await open(page, "Picnic");
  await dialog(page).getByRole("link", { name: "Eliminar" }).click();
  await expect(dialog(page)).toContainText("¿Eliminar «Picnic»?");
  await dialog(page).getByRole("button", { name: "Eliminar" }).click();
  await expect(ideas(page)).toContainText("No hay ideas");
});

test("a new Idea is private, and nobody else reaches it, not even with its address", async ({ page, browser }) => {
  await enterAsNewMember(page, browser, unique("Eva"));
  const theirs = await another(browser, unique("Vera"));
  await ideas(page).getByRole("link", { name: "Nueva idea" }).click();
  await expect(dialog(page)).toContainText("Solo tú la verás, salvo que la compartas.");
  await dialog(page).getByLabel("Título").fill("Regalo sorpresa");
  await save(page);
  await open(page, "Regalo sorpresa");
  await expect(dialog(page)).toContainText("Solo tú");
  await expect(page).toHaveURL(/\/plans\/[0-9a-f-]{36}/);
  const address = new URL(page.url()).pathname;

  await theirs.goto("/");
  await expect(ideas(theirs)).toContainText("No hay ideas");
  const paths = [address, `${address}/edit`, `${address}/date`, `${address}/delete`];
  for (const path of paths) {
    expect((await theirs.goto(path))!.status(), path).toBe(404);
    await expect(theirs.locator("body")).not.toContainText("Regalo sorpresa");
  }
  const stranger = await (await browser.newContext()).newPage();
  for (const path of [...paths, "/ideas/new"]) {
    await stranger.goto(path);
    await expect(stranger, path).toHaveURL("/");
  }
});

test("someone an Idea is shared with edits it, but cannot delete it or share it", async ({ page, browser }) => {
  const [eva, vera] = [unique("Eva"), unique("Vera")];
  await enterAsNewMember(page, browser, eva);
  const theirs = await another(browser, vera);
  await create(page, "Museo");
  await open(page, "Museo");
  await dialog(page).getByRole("button", { name: `Compartir con ${vera}`, exact: true }).click();
  await expect(dialog(page)).toContainText(`Tú y ${vera}`);

  await theirs.goto("/");
  await expect(ideas(theirs)).toContainText(`con ${eva}`);
  await open(theirs, "Museo");
  await expect(dialog(theirs)).toContainText("Creada por");
  await expect(dialog(theirs).getByRole("link", { name: "Eliminar" })).toHaveCount(0);
  await expect(dialog(theirs).getByRole("button")).toHaveCount(0);
  await dialog(theirs).getByRole("link", { name: "Editar" }).click();
  await dialog(theirs).getByLabel("Lugar").fill("Quinta Normal");
  await save(theirs);
  await expect(dialog(theirs)).toHaveCount(0);

  await dialog(page).getByRole("button", { name: `Dejar de compartir con ${vera}` }).click();
  await expect(dialog(page)).toContainText("Solo tú");
  await expect(dialog(page)).toContainText("Quinta Normal");
  await theirs.goto("/");
  await expect(ideas(theirs)).toContainText("No hay ideas");
});

test("when two people give a date at once, the first one stays and the other sees it", async ({ page, browser }) => {
  const vera = unique("Vera");
  await enterAsNewMember(page, browser, unique("Eva"));
  const theirs = await another(browser, vera);
  await create(page, "Museo", [vera]);
  await theirs.goto("/?month=2098-05");
  for (const one of [page, theirs]) {
    await open(one, "Museo");
    await dialog(one).getByRole("link", { name: "Poner fecha" }).click();
    await dialog(one).getByLabel("Desde").fill(one === page ? "2098-03-14" : "2098-05-01");
  }
  await save(page);
  await expect(dialog(page)).toHaveCount(0);
  await save(theirs);
  await expect(dialog(theirs)).toContainText("vie, 14 mar 2098");
  await dialog(theirs).getByRole("link", { name: "Cerrar" }).click();
  await expect(theirs.getByRole("heading", { level: 1 })).toHaveText("mayo de 2098");
});

/** The address of an Idea shared with someone, once it is open. */
async function sharedIdea(page: Page, browser: Browser) {
  const vera = unique("Vera");
  await enterAsNewMember(page, browser, unique("Eva"));
  await another(browser, vera);
  await create(page, "Museo", [vera]);
  await open(page, "Museo");
  await expect(page).toHaveURL(/\/plans\/[0-9a-f-]{36}/);
  return new URL(page.url()).pathname;
}

const screens = (idea: string) => ["/", "/ideas/new", idea, `${idea}/edit`, `${idea}/date`, `${idea}/delete`];

for (const colorScheme of ["light", "dark"] as const) {
  test(`every screen of the Ideas is accessible, ${colorScheme}`, async ({ page, browser }) => {
    const idea = await sharedIdea(page, browser);
    await page.emulateMedia({ colorScheme });
    for (const path of screens(idea)) {
      await page.goto(path);
      expect((await new AxeBuilder({ page }).analyze()).violations, path).toEqual([]);
    }
  });
}

test("every screen of the Ideas fits a phone", async ({ page, browser }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  for (const path of screens(await sharedIdea(page, browser))) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
});
