import { expect, test, type Page } from "@playwright/test";

const texts = {
  es: { title: "Página no encontrada", backToHome: "Ir al inicio" },
  en: { title: "Page not found", backToHome: "Go to the home page" },
};

async function expectNotFound(page: Page, address: string, locale: "es" | "en") {
  const response = await page.goto(address);
  expect(response?.status()).toBe(404);
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
  await expect(page).toHaveTitle(texts[locale].title);
  await expect(page.getByRole("heading", { name: texts[locale].title })).toBeVisible();

  await page.getByRole("link", { name: texts[locale].backToHome }).click();
  await expect(page).toHaveURL(`/${locale}`);
}

// Addresses with a dot look like files, which the language detection skips.
for (const javaScriptEnabled of [true, false]) {
  test.describe(`${javaScriptEnabled ? "with" : "without"} JavaScript`, () => {
    test.use({ javaScriptEnabled });

    test.describe("browser in Spanish", () => {
      test.use({ locale: "es-CL" });

      for (const address of ["/en/unknown", "/en/unknown/page", "/en/unknown.txt"]) {
        test(`${address} is not found, in English`, ({ page }) => expectNotFound(page, address, "en"));
      }
      for (const address of ["/unknown", "/unknown.txt"]) {
        test(`${address} is not found, in Spanish`, ({ page }) => expectNotFound(page, address, "es"));
      }
    });

    test.describe("browser in English", () => {
      test.use({ locale: "en-US" });

      for (const address of ["/es/unknown", "/es/unknown/page", "/es/unknown.txt"]) {
        test(`${address} is not found, in Spanish`, ({ page }) => expectNotFound(page, address, "es"));
      }
      for (const address of ["/unknown", "/unknown.txt"]) {
        test(`${address} is not found, in English`, ({ page }) => expectNotFound(page, address, "en"));
      }
    });
  });
}

test.describe("remembered choice", () => {
  test.use({ locale: "es-CL" });

  test("an unknown file is not found, in the language chosen before", async ({ page }) => {
    await page.goto("/es");
    await page.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL("/en");
    await expectNotFound(page, "/unknown.txt", "en");
  });
});

test("the not-found page can be read in the other language", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));

  await page.goto("/en/unknown");
  await page.getByRole("link", { name: "Español" }).click();
  await expect(page).toHaveURL("/es/unknown");
  await expect(page.getByRole("heading", { name: texts.es.title })).toBeVisible();
  expect(problems).toEqual([]);
});
