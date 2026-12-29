import { expect, test, type Page } from "@playwright/test";

const english = (page: Page) => page.getByRole("link", { name: "English" });
const spanish = (page: Page) => page.getByRole("link", { name: "Español" });

async function expectPage(page: Page, locale: "es" | "en") {
  await expect(page).toHaveURL(`/${locale}`);
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
}

test.use({ locale: "es-CL" });

test("each page leads to the same page in the other language", async ({ page }) => {
  await page.goto("/es");
  await english(page).click();
  await expectPage(page, "en");
  await spanish(page).click();
  await expectPage(page, "es");

  await page.goto("/es/cv");
  await english(page).click();
  await expect(page).toHaveURL("/en/cv");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("/ goes to the last language chosen", async ({ page }) => {
  await page.goto("/es");
  await english(page).click();
  await expectPage(page, "en");
  await page.goto("/");
  await expectPage(page, "en");

  await spanish(page).click();
  await expectPage(page, "es");
  await page.goto("/");
  await expectPage(page, "es");
});

test("browsers keep no copy of the pages, so every visit can remember the language", async ({
  request,
}) => {
  // "/ goes to the last language chosen" only fails on Vercel without this.
  for (const address of ["/es", "/en", "/es/cv", "/en/cv"]) {
    expect((await request.get(address)).headers()["cache-control"]).toBe("no-store");
  }
});

test("the choice outlives the browser session", async ({ page, context }) => {
  await page.goto("/es");
  await english(page).click();
  await expectPage(page, "en");

  // Playwright reports -1 for cookies that are deleted when the browser closes.
  const lasting = (await context.cookies()).filter((cookie) => cookie.expires !== -1);
  await context.clearCookies();
  await context.addCookies(lasting);
  await page.goto("/");
  await expectPage(page, "en");
});

test("the switcher works with the keyboard", async ({ page }) => {
  await page.goto("/es");
  await page.getByRole("link", { name: "CV", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(english(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expectPage(page, "en");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the switcher works and the choice is remembered", async ({ page }) => {
    await page.goto("/es");
    await english(page).click();
    await expectPage(page, "en");
    await page.goto("/");
    await expectPage(page, "en");
  });
});
