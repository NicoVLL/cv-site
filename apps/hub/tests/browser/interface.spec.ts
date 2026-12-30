import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("for someone whose browser is in English", () => {
  test.use({ locale: "en-US" });

  test("the Hub starts in Spanish and remembers English", async ({ page, context }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("button", { name: "Enter with Google" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    const cookie = (await context.cookies()).find(({ name }) => name === "language");
    expect(cookie!.expires).toBeGreaterThan(Date.now() / 1000 + 60 * 60 * 24 * 300);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("button", { name: "Español" }).click();
    await expect(page.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
  });
});

test("search engines are asked not to list the Hub", async ({ page }) => {
  for (const address of ["/", "/nothing-here"]) {
    await page.goto(address);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  }
});

test("the entry leads to the Site and is accessible", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Nicolás Lara" })).toHaveAttribute("href", "https://nicolaslara.cl/es");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
