import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { enter, enterAsNewMember } from "./people";

/** Today plus some days, where the device is. */
function day(offset: number, timeZone = "America/Santiago") {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone });
  return new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
}

test.use({ timezoneId: "America/Santiago", locale: "es-CL" });

const dialog = (page: Page) => page.getByRole("dialog");
const upcoming = (page: Page) => page.getByRole("region", { name: "Próximos" });
const month = (page: Page) => page.getByRole("region", { name: /\d{4}$/ });

type Fields = Partial<Record<"Título" | "Desde" | "Hasta" | "Hora" | "Lugar" | "Enlace de Google Maps" | "Notas", string>>;

async function fill(page: Page, fields: Fields) {
  for (const [label, value] of Object.entries(fields)) await dialog(page).getByLabel(label).fill(value);
}

async function create(page: Page, fields: Fields) {
  await page.getByRole("link", { name: "Nuevo plan", exact: true }).click();
  await fill(page, fields);
  await dialog(page).getByRole("button", { name: "Guardar" }).click();
  await expect(dialog(page)).toHaveCount(0);
}

test("a Member creates a Plan and finds it in the month and in what comes next", async ({ page, browser }) => {
  await enterAsNewMember(page, browser);
  await expect(upcoming(page)).toContainText("No hay planes próximos");
  await create(page, {
    Título: "Cena",
    Desde: "2098-03-14",
    Hora: "20:30",
    Lugar: "Barrio Italia",
    "Enlace de Google Maps": "https://maps.app.goo.gl/example",
    Notas: "Reservar una mesa.",
  });

  // It leads to the month of the Plan, which is far from today.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("marzo de 2098");
  await expect(month(page).getByRole("link", { name: "20:30 Cena" })).toBeVisible();
  await upcoming(page).getByRole("link", { name: /Cena/ }).click();

  await expect(dialog(page).getByRole("heading", { name: "Cena" })).toBeVisible();
  await expect(dialog(page)).toContainText("vie, 14 mar 2098, 20:30");
  await expect(dialog(page)).toContainText("Barrio Italia");
  await expect(dialog(page)).toContainText("Reservar una mesa.");
  await expect(dialog(page)).toContainText("Solo tú");
  const map = dialog(page).getByRole("link", { name: "Abrir en Google Maps" });
  await expect(map).toHaveAttribute("href", "https://maps.app.goo.gl/example");
  await expect(map).toHaveAttribute("target", "_blank");

  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("marzo de 2098");
});

test("only a title and a day are needed, and a Plan of several days shows them all", async ({ page, browser }) => {
  await enterAsNewMember(page, browser);
  await create(page, { Título: "Viaje", Desde: "2098-03-28", Hasta: "2098-04-02" });
  await upcoming(page).getByRole("link", { name: /Viaje/ }).click();
  await expect(dialog(page)).toContainText("vie, 28 mar – mié, 2 abr 2098");
  await dialog(page).getByRole("link", { name: "Cerrar" }).click();

  await page.getByRole("link", { name: "Mes siguiente" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("abril de 2098");
  await expect(month(page).getByRole("link", { name: "Viaje" }).first()).toBeVisible();
  await page.getByRole("link", { name: "Hoy", exact: true }).click();
  await expect(month(page).getByRole("link", { name: "Viaje" })).toHaveCount(0);
});

test("anything that is not a web address is refused as a map", async ({ page, browser }) => {
  await enterAsNewMember(page, browser);
  await page.goto("/plans/new");
  await fill(page, { Título: "Cena", "Enlace de Google Maps": "javascript:alert(1)" });
  await dialog(page).getByRole("button", { name: "Guardar" }).click();
  await expect(dialog(page)).toBeVisible();

  // The browser refused it. Now, as if it had not.
  await dialog(page).locator("form").evaluate((form: HTMLFormElement) => (form.noValidate = true));
  await dialog(page).getByRole("button", { name: "Guardar" }).click();
  await expect(dialog(page).getByRole("alert")).toContainText("dirección web");
  // What was written is still there.
  await expect(dialog(page).getByLabel("Título")).toHaveValue("Cena");
  await page.goto("/");
  await expect(upcoming(page)).toContainText("No hay planes próximos");
});

test("the last day cannot be before the first one", async ({ page, browser }) => {
  await enterAsNewMember(page, browser);
  await page.goto("/plans/new");
  await fill(page, { Título: "Viaje", Desde: "2098-03-28", Hasta: "2098-03-01" });
  await dialog(page).locator("form").evaluate((form: HTMLFormElement) => (form.noValidate = true));
  await dialog(page).getByRole("button", { name: "Guardar" }).click();
  await expect(dialog(page).getByRole("alert")).toContainText("último día");
});

test("the creator edits a Plan, and deleting it asks first", async ({ page, browser }) => {
  await enterAsNewMember(page, browser);
  await create(page, { Título: "Cena", Desde: "2098-03-14", Notas: "Reservar." });
  await upcoming(page).getByRole("link", { name: /Cena/ }).click();
  await dialog(page).getByRole("link", { name: "Editar" }).click();
  await expect(dialog(page).getByLabel("Notas")).toHaveValue("Reservar.");
  await fill(page, { Título: "Almuerzo", Desde: "2098-03-15", Hora: "13:00" });
  await dialog(page).getByRole("button", { name: "Guardar" }).click();
  await expect(upcoming(page)).toContainText("Almuerzo");
  await expect(upcoming(page)).toContainText("sáb, 15 mar 2098, 13:00");
  await expect(upcoming(page)).not.toContainText("Cena");

  await upcoming(page).getByRole("link", { name: /Almuerzo/ }).click();
  await dialog(page).getByRole("link", { name: "Eliminar" }).click();
  await expect(dialog(page)).toContainText("¿Eliminar «Almuerzo»?");
  await dialog(page).getByRole("link", { name: "Cancelar" }).click();
  await expect(dialog(page).getByRole("heading", { name: "Almuerzo" })).toBeVisible();

  await dialog(page).getByRole("link", { name: "Eliminar" }).click();
  await dialog(page).getByRole("button", { name: "Eliminar" }).click();
  await expect(upcoming(page)).toContainText("No hay planes próximos");
});

test("nobody else reaches a Plan, not even with its address", async ({ page, browser }) => {
  await enterAsNewMember(page, browser);
  await create(page, { Título: "Cena sorpresa", Desde: "2098-03-14" });
  await upcoming(page).getByRole("link", { name: /Cena sorpresa/ }).click();
  await expect(page).toHaveURL(/\/plans\/[0-9a-f-]{36}/);
  const address = new URL(page.url()).pathname;

  const theirs = await (await browser.newContext()).newPage();
  await enterAsNewMember(theirs, browser);
  for (const path of [address, `${address}/edit`, `${address}/delete`]) {
    expect((await theirs.goto(path))!.status(), path).toBe(404);
    await expect(theirs.locator("body")).not.toContainText("Cena sorpresa");
  }

  const stranger = await (await browser.newContext()).newPage();
  for (const path of [address, `${address}/edit`, `${address}/delete`, "/plans/new", "/plans/past"]) {
    await stranger.goto(path);
    await expect(stranger, path).toHaveURL("/");
  }
});

test("Plans that have passed are in their own view", async ({ page, browser }) => {
  await enterAsNewMember(page, browser);
  await create(page, { Título: "Feria", Desde: day(-3), Hasta: day(-1) });
  await create(page, { Título: "Festival", Desde: day(-3), Hasta: day(0) });
  await expect(upcoming(page)).toContainText("Festival");
  await expect(upcoming(page)).not.toContainText("Feria");

  await page.getByRole("link", { name: "Planes pasados" }).click();
  await expect(page.getByRole("heading", { name: "Planes pasados" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Feria");
  await expect(page.getByRole("main")).not.toContainText("Festival");
});

// It is never the same day in these two places.
test("today is the device's, and the days of a Plan do not move with it", async ({ page, browser }) => {
  const eva = await enterAsNewMember(page, browser);
  const today = day(0, "Pacific/Pago_Pago");
  await create(page, { Título: "Concierto", Desde: today, Hora: "23:30" });

  for (const timezoneId of ["Pacific/Pago_Pago", "Pacific/Kiritimati"]) {
    const there = await (await browser.newContext({ timezoneId, locale: "es-CL" })).newPage();
    await enter(there, eva);
    await expect(there.locator("[data-today]:visible")).toHaveAttribute("data-today", day(0, timezoneId));
    if (timezoneId === "Pacific/Pago_Pago") await expect(upcoming(there)).toContainText("Concierto");
    else await expect(upcoming(there)).toContainText("No hay planes próximos");

    await there.goto(`/?month=${today.slice(0, 7)}`);
    await month(there).getByRole("link", { name: "23:30 Concierto" }).click();
    await expect(dialog(there)).toContainText(` ${Number(today.slice(8))} `);
  }
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 740 } });

  test("touching a day shows its Plans, and a new one starts on it", async ({ page, browser }) => {
    await enterAsNewMember(page, browser);
    await create(page, { Título: "Cena", Desde: "2098-03-14", Hora: "20:30" });
    await page.getByRole("link", { name: "miércoles, 12 de marzo", exact: true }).click();
    const plans = page.getByRole("region", { name: "miércoles, 12 de marzo" });
    await expect(plans).toContainText("Sin planes");

    await page.getByRole("link", { name: "Nuevo plan", exact: true }).click();
    await expect(dialog(page).getByLabel("Desde")).toHaveValue("2098-03-12");
    await dialog(page).getByRole("link", { name: "Cancelar" }).click();

    await page.getByRole("link", { name: "viernes, 14 de marzo, 1 plan" }).click();
    await expect(page.getByRole("region", { name: "viernes, 14 de marzo" })).toContainText("Cena");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });

  test("every dialog leads back to the day that was selected", async ({ page, browser }) => {
    await enterAsNewMember(page, browser);
    await create(page, { Título: "Viaje", Desde: "2098-03-14", Hasta: "2098-03-16" });
    await page.getByRole("link", { name: "sábado, 15 de marzo, 1 plan" }).click();
    const selected = page.locator("section", { has: page.getByRole("heading", { name: "sábado, 15 de marzo" }) });
    // While a dialog is open, the page behind it is only there for the eyes.
    const closeWith = async (name: string) => {
      await dialog(page).getByRole("link", { name }).click();
      await expect(dialog(page)).toHaveCount(0);
      await expect(selected).toBeVisible();
    };

    const ideas = page.getByRole("region", { name: "Ideas" });
    await ideas.getByRole("link", { name: "Nueva idea" }).click();
    await closeWith("Cancelar");
    await ideas.getByRole("link", { name: "Nueva idea" }).click();
    await dialog(page).getByLabel("Título").fill("Museo");
    await dialog(page).getByRole("button", { name: "Guardar" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(selected).toBeVisible();
    await ideas.getByRole("link", { name: "Museo" }).click();
    await closeWith("Cerrar");

    await selected.getByRole("link", { name: "Viaje" }).click();
    for (const name of ["Editar", "Eliminar"]) {
      await dialog(page).getByRole("link", { name }).click();
      await dialog(page).getByRole("link", { name: "Cancelar" }).click();
    }
    await expect(dialog(page).getByRole("heading", { name: "Viaje" })).toBeVisible();
    await closeWith("Cerrar");

    await selected.getByRole("link", { name: "Viaje" }).click();
    await dialog(page).getByRole("link", { name: "Eliminar" }).click();
    await dialog(page).getByRole("button", { name: "Eliminar" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(selected).toContainText("Sin planes");
  });
});

test("a new Plan on a day of the month before keeps the month behind it", async ({ page, browser }) => {
  await enterAsNewMember(page, browser);
  await page.goto("/?month=2098-03");
  await page.getByRole("link", { name: "Nuevo plan el viernes, 28 de febrero" }).click();
  await expect(dialog(page).getByLabel("Desde")).toHaveValue("2098-02-28");
  await dialog(page).getByRole("link", { name: "Cancelar" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("marzo de 2098");
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`every screen of the Plans is accessible, ${colorScheme}`, async ({ page, browser }) => {
    await enterAsNewMember(page, browser);
    await create(page, { Título: "Viaje", Desde: day(0), Hasta: day(3), "Enlace de Google Maps": "https://example.com" });
    await create(page, { Título: "Cena", Desde: day(1), Hora: "20:30" });
    await upcoming(page).getByRole("link", { name: /Viaje/ }).click();
    await expect(dialog(page)).toBeVisible();
    const address = new URL(page.url()).pathname;

    await page.emulateMedia({ colorScheme });
    for (const path of ["/", "/plans/past", "/plans/new", address, `${address}/edit`, `${address}/delete`]) {
      await page.goto(path);
      expect((await new AxeBuilder({ page }).analyze()).violations, path).toEqual([]);
    }
  });
}
