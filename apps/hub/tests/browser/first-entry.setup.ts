// Runs before every other test. They all need the Administrator, whose first
// entry creates their account and cannot happen in several browsers at once.
import { expect, test } from "@playwright/test";
import { administrator, enter } from "./people";

test("the Administrator set in the configuration can enter", async ({ page }) => {
  await enter(page, administrator);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Nuevo plan", exact: true })).toBeVisible();
});
