import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("says that the Hub is not ready, and asks search engines not to list it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hub" })).toBeVisible();
  await expect(page.getByText("Todavía no está listo.")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(page.getByRole("link", { name: "Nicolás Lara" })).toHaveAttribute(
    "href",
    "https://nicolaslara.cl/es",
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
