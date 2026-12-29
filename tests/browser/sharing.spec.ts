import { expect, test } from "@playwright/test";

const site = "https://nicolaslara.cl";
const alternates = { es: `${site}/es`, en: `${site}/en`, "x-default": `${site}/` };

const languages = {
  es: {
    title: "Nicolás Lara Lara – Ingeniero de Software Full-Stack",
    description: /^Ingeniero de software full-stack, actualmente en .* Zapping/,
  },
  en: {
    title: "Nicolás Lara Lara – Full-Stack Software Engineer",
    description: /^Full-stack software engineer, currently on .* Zapping/,
  },
};

for (const [language, { title, description }] of Object.entries(languages)) {
  test.describe(`/${language}`, () => {
    test("tells search engines its address and its other versions", async ({ page }) => {
      const response = await page.goto(`/${language}`);
      await expect(page).toHaveTitle(title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", description);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${site}/${language}`);

      const declared = await page
        .locator('link[rel="alternate"][hreflang]')
        .evaluateAll((links) =>
          links.map((link) => [link.getAttribute("hreflang"), link.getAttribute("href")]),
        );
      expect(declared).toHaveLength(3);
      expect(Object.fromEntries(declared)).toEqual(alternates);
      // A header could contradict them with the address of a preview.
      expect(response?.headers().link ?? "").not.toContain("hreflang");
    });

    test("shows a preview in its language when shared", async ({ page, request }) => {
      await page.goto(`/${language}`);
      const property = (name: string) =>
        page.locator(`meta[property="og:${name}"]`).getAttribute("content");
      expect(await property("title")).toBe(title);
      expect(await property("description")).toMatch(description);
      expect(await property("url")).toBe(`${site}/${language}`);

      const address = new URL((await property("image"))!);
      expect(address.origin).toBe(site);
      // The final domain does not serve this build, so ask this one.
      const image = await request.get(address.pathname + address.search);
      expect(image.status()).toBe(200);
      expect(image.headers()["content-type"]).toBe("image/png");
      const header = (await image.body()).subarray(0, 24);
      expect([header.readUInt32BE(16), header.readUInt32BE(20)]).toEqual([1200, 630]);
    });
  });
}

test("each language has its own preview image", async ({ request }) => {
  const images = await Promise.all(["es", "en"].map((language) => request.get(`/${language}/preview.png`)));
  const [spanish, english] = await Promise.all(images.map((image) => image.body()));
  expect(spanish!.equals(english!)).toBe(false);
});

test("the sitemap lists both versions, and robots.txt leads to it", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain(`Sitemap: ${site}/sitemap.xml`);

  const sitemap = await (await request.get("/sitemap.xml")).text();
  const listed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address);
  expect(listed).toEqual([`${site}/es`, `${site}/en`]);
  for (const [language, address] of Object.entries(alternates)) {
    expect(sitemap).toContain(`hreflang="${language}" href="${address}"`);
  }
});
