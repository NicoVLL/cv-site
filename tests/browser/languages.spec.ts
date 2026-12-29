import { expect, test, type Page } from "@playwright/test";

async function expectSpanishPage(page: Page) {
  await expect(page).toHaveURL("/es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { name: "Este sitio" })).toBeVisible();
}

async function expectEnglishPage(page: Page) {
  await expect(page).toHaveURL("/en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "This site" })).toBeVisible();
}

test.describe("browser in Spanish", () => {
  test.use({ locale: "es-CL" });

  test("/ goes to the Spanish page", async ({ page }) => {
    await page.goto("/");
    await expectSpanishPage(page);
  });

  test("/en stays in English", async ({ page }) => {
    const response = await page.goto("/en");
    expect(response?.request().redirectedFrom()).toBeNull();
    await expectEnglishPage(page);
  });
});

test.describe("browser in English", () => {
  test.use({ locale: "en-US" });

  test("/ goes to the English page", async ({ page }) => {
    await page.goto("/");
    await expectEnglishPage(page);
  });

  test("/es stays in Spanish", async ({ page }) => {
    const response = await page.goto("/es");
    expect(response?.request().redirectedFrom()).toBeNull();
    await expectSpanishPage(page);
  });
});

test.describe("browser in German", () => {
  test.use({ locale: "de-DE" });

  test("/ goes to the English page", async ({ page }) => {
    await page.goto("/");
    await expectEnglishPage(page);
  });
});

test.describe("an address without a language", () => {
  test.use({ locale: "es-CL" });

  test("/cv goes to the CV in the visitor's language", async ({ page }) => {
    await page.goto("/cv");
    await expect(page).toHaveURL("/es/cv");
  });
});

test("/ goes to the English page when no language is sent", async ({ baseURL }) => {
  // Browsers always send a language, so this one uses a bare request.
  const response = await fetch(new URL("/", baseURL), { redirect: "manual" });
  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toBe("/en");
});
