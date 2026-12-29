import { expect, test } from "@playwright/test";

const site = "https://nicolaslara.cl";

const pages = [
  {
    path: "",
    detected: `${site}/`,
    es: { title: "Nicolás Lara Lara", description: /^Soy ingeniero de software\. .* Zapping/ },
    en: { title: "Nicolás Lara Lara", description: /^I’m a software engineer\. .* Zapping/ },
  },
  {
    path: "/cv",
    detected: `${site}/cv`,
    es: {
      title: "Nicolás Lara Lara – Ingeniero de Software Full-Stack",
      description: /^Ingeniero de software full-stack, actualmente en .* Zapping/,
    },
    en: {
      title: "Nicolás Lara Lara – Full-Stack Software Engineer",
      description: /^Full-stack software engineer, currently on .* Zapping/,
    },
  },
];

const alternatesOf = ({ path, detected }: (typeof pages)[number]) => ({
  es: `${site}/es${path}`,
  en: `${site}/en${path}`,
  "x-default": detected,
});

for (const expected of pages) {
  for (const language of ["es", "en"] as const) {
    const address = `/${language}${expected.path}`;
    const { title, description } = expected[language];

    test.describe(address, () => {
      test("tells search engines its address and its other versions", async ({ page }) => {
        const response = await page.goto(address);
        await expect(page).toHaveTitle(title);
        await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", description);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${site}${address}`);

        const declared = await page
          .locator('link[rel="alternate"][hreflang]')
          .evaluateAll((links) =>
            links.map((link) => [link.getAttribute("hreflang"), link.getAttribute("href")]),
          );
        expect(declared).toHaveLength(3);
        expect(Object.fromEntries(declared)).toEqual(alternatesOf(expected));
        // A header could contradict them with the address of a preview.
        expect(response?.headers().link ?? "").not.toContain("hreflang");
      });

      test("shows a preview in its language when shared", async ({ page, request }) => {
        await page.goto(address);
        const property = (name: string) =>
          page.locator(`meta[property="og:${name}"]`).getAttribute("content");
        expect(await property("title")).toBe(title);
        expect(await property("description")).toMatch(description);
        expect(await property("url")).toBe(`${site}${address}`);

        const image = new URL((await property("image"))!);
        expect(image.origin).toBe(site);
        // The final domain does not serve this build, so ask this one.
        const response = await request.get(image.pathname + image.search);
        expect(response.status()).toBe(200);
        expect(response.headers()["content-type"]).toBe("image/png");
        const header = (await response.body()).subarray(0, 24);
        expect([header.readUInt32BE(16), header.readUInt32BE(20)]).toEqual([1200, 630]);
      });
    });
  }
}

test("each page has its own preview image in each language", async ({ request }) => {
  const images = await Promise.all(
    ["/es", "/en", "/es/cv", "/en/cv"].map(async (address) => {
      const response = await request.get(`${address}/preview.png`);
      return (await response.body()).toString("base64");
    }),
  );
  expect(new Set(images).size).toBe(4);
});

test("the sitemap lists every version, and robots.txt leads to it", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain(`Sitemap: ${site}/sitemap.xml`);

  const sitemap = await (await request.get("/sitemap.xml")).text();
  const listed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address);
  expect(listed).toEqual([`${site}/es`, `${site}/en`, `${site}/es/cv`, `${site}/en/cv`]);
  for (const page of pages) {
    for (const [language, address] of Object.entries(alternatesOf(page))) {
      expect(sitemap).toContain(`hreflang="${language}" href="${address}"`);
    }
  }
});
