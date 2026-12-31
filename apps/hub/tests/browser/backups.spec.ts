import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { administrator, enter, enterAsNewMember } from "./people";

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000);

/** Leaves one copy, made at some moment, or none. */
async function lastCopy(moment?: Date) {
  // The database that tests/server/serve.ts starts.
  const database = new Client("postgres://postgres:password@localhost:55433/postgres");
  await database.connect();
  await database.query("delete from backup");
  if (moment) await database.query("insert into backup values ($1)", [moment]);
  await database.end();
}

test.use({ timezoneId: "America/Santiago", locale: "es-CL" });

const notice = (page: Page) => page.getByRole("region", { name: "Copias de seguridad" });

test("the Administrator is told when copies stop being made, and nobody else is", async ({ page, browser }) => {
  await lastCopy();
  await enter(page, administrator);
  await expect(notice(page)).toContainText("Todavía no se ha hecho ninguna copia.");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  const theirs = await (await browser.newContext()).newPage();
  await enterAsNewMember(theirs, browser);
  await expect(theirs.getByRole("link", { name: "Nuevo plan", exact: true })).toBeVisible();
  await expect(notice(theirs)).toHaveCount(0);

  // One that is late, but not yet missing.
  await lastCopy(hoursAgo(47));
  await page.reload();
  await expect(page.getByRole("link", { name: "Nuevo plan", exact: true })).toBeVisible();
  await expect(notice(page)).toHaveCount(0);

  await lastCopy(hoursAgo(49));
  await page.reload();
  await expect(notice(page)).toContainText(/La última copia es del \d+ de \w+ de \d{4}\./);

  // The day is the device's: there it was still the evening before.
  await lastCopy(new Date("2026-01-15T01:30:00Z"));
  await page.reload();
  await expect(notice(page)).toContainText("La última copia es del 14 de enero de 2026.");
});
