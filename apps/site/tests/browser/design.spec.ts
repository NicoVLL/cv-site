import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const languages = ["es", "en"] as const;
const addresses = languages.flatMap((language) => [
  `/${language}`,
  `/${language}/cv`,
  `/${language}/unknown`,
]);

const currentJob = { es: "Hoy en Zapping, desde ago 2026", en: "Now at Zapping, since Aug 2026" };
const seeCv = { es: "Ver mi CV", en: "See my CV" };
const headline = { es: "Ingeniero de Software Full-Stack", en: "Full-Stack Software Engineer" };

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme });

    for (const address of addresses) {
      test(`${address} is accessible`, async ({ page }) => {
        await page.goto(address);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
      });

      test(`${address} follows the system setting without scripts`, async ({ browser, baseURL }) => {
        const page = await browser.newPage({ baseURL, colorScheme, javaScriptEnabled: false });
        await page.goto(address);
        const brightness = await page.evaluate(() => {
          const { backgroundColor, color } = getComputedStyle(document.documentElement);
          const sum = (value: string) =>
            value.match(/\d+/g)!.slice(0, 3).reduce((total, part) => total + Number(part), 0);
          return { background: sum(backgroundColor), text: sum(color) };
        });
        await page.close();
        if (colorScheme === "dark") expect(brightness.background).toBeLessThan(brightness.text);
        else expect(brightness.background).toBeGreaterThan(brightness.text);
      });
    }
  });
}

for (const [device, viewport] of [
  ["phone", { width: 375, height: 553 }], // what an iPhone SE leaves for the page
  ["desktop", { width: 1366, height: 633 }], // a common laptop, without the browser's bars
] as const) {
  test.describe(device, () => {
    test.use({ viewport });

    for (const language of languages) {
      test(`/${language} leads to the CV without scrolling`, async ({ page }) => {
        await page.goto(`/${language}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
        await expect(page.getByRole("link", { name: seeCv[language] })).toBeInViewport({ ratio: 1 });
      });

      test(`/${language}/cv says who Nicolás is without scrolling`, async ({ page }) => {
        await page.goto(`/${language}/cv`);
        for (const text of [
          page.getByRole("heading", { level: 1 }),
          page.getByText(headline[language], { exact: true }),
          page.getByText(currentJob[language]),
        ]) {
          await expect(text).toBeInViewport({ ratio: 1 });
        }
      });
    }
  });
}

for (const width of [320, 375, 768]) {
  test(`nothing scrolls sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    for (const address of addresses) {
      await page.goto(address);
      const { scrollWidth, clientWidth } = await page.evaluate(() => {
        const { scrollWidth, clientWidth } = document.documentElement;
        return { scrollWidth, clientWidth };
      });
      expect(scrollWidth, address).toBeLessThanOrEqual(clientWidth);
    }
  });
}

/** Presses Tab until focus leaves the page, and says where it stopped. */
async function tabStops(page: Page) {
  const stops: { name: string; outlined: boolean }[] = [];
  for (;;) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const focused = document.activeElement;
      if (!focused || focused === document.body) return null;
      const { outlineStyle, outlineWidth } = getComputedStyle(focused);
      return {
        name: focused.textContent ?? "",
        outlined: outlineStyle !== "none" && parseFloat(outlineWidth) >= 2,
      };
    });
    if (!stop || stops.some(({ name }) => name === stop.name)) return stops;
    stops.push(stop);
  }
}

for (const address of addresses) {
  test(`every link of ${address} can be reached with the keyboard, visibly`, async ({ page }) => {
    await page.goto(address);
    const links = await page.getByRole("link").allTextContents();
    expect(links.length).toBeGreaterThan(1);
    const stops = await tabStops(page);
    expect(stops.map(({ name }) => name)).toEqual(links);
    expect(stops.every(({ outlined }) => outlined)).toBe(true);
  });
}
