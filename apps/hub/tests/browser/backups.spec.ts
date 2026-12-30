import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { administrator, enter, enterAsNewMember } from "./people";

/** Leaves one copy, made some hours ago, or none. */
async function lastCopy(hoursAgo?: number) {
  // The database that tests/server/serve.ts starts.
  const database = new Client("postgres://postgres:password@localhost:55433/postgres");
  await database.connect();
  await database.query("delete from backup");
  if (hoursAgo !== undefined) {
    await database.query("insert into backup values (now() - make_interval(hours => $1))", [hoursAgo]);
  }
  await database.end();
}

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
  await lastCopy(47);
  await page.reload();
  await expect(page.getByRole("link", { name: "Nuevo plan", exact: true })).toBeVisible();
  await expect(notice(page)).toHaveCount(0);

  await lastCopy(49);
  await page.reload();
  await expect(notice(page)).toContainText(/La última copia es del \d+ de \w+ de \d{4}\./);
});
