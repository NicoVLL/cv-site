import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { extractLinks, extractText, getDocumentProxy, getMeta } from "unpdf";

const languages = {
  es: { link: "Descargar CV en PDF", file: "nicolas-lara-cv-es.pdf" },
  en: { link: "Download CV as PDF", file: "nicolas-lara-cv-en.pdf" },
};

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

async function downloadPdf(page: Page, link: string) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: link }).click(),
  ]);
  const pdf = await getDocumentProxy(new Uint8Array(await readFile(await download.path())));
  return { name: download.suggestedFilename(), pdf };
}

for (const [language, { link, file }] of Object.entries(languages)) {
  test.describe(`the CV PDF of /${language}/cv`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${language}/cv`);
    });

    test("is one page with a recognisable name", async ({ page }) => {
      const { name, pdf } = await downloadPdf(page, link);
      expect(name).toBe(file);
      expect(pdf.numPages).toBe(1);
    });

    test("says the same as the page, in the same order", async ({ page }) => {
      const main = page.getByRole("main");
      // Headings and Achievements, in the order a visitor reads them. The first
      // list holds the contact links, which the PDF spells out.
      const expected = (await main.locator("h1, h2, h3, article li, dt, dd").allInnerTexts()).map(oneLine);
      expect(expected.length).toBeGreaterThan(30);

      const { pdf } = await downloadPdf(page, link);
      const text = oneLine((await extractText(pdf, { mergePages: true })).text);
      let position = 0;
      for (const part of expected) {
        const found = text.indexOf(part, position);
        expect(found, `"${part}" is missing or out of order in: ${text}`).toBeGreaterThanOrEqual(0);
        position = found + part.length;
      }

      // Everything else is there too, although not always in the same place. Only
      // the page says in one line where Nicolás works now.
      const rest = await main.locator("p").filter({ hasNotText: /^(Hoy en|Now at) / }).allInnerTexts();
      for (const line of rest.flatMap((paragraph) => paragraph.split("\n"))) {
        const part = oneLine(line).replace(/^(Tecnologías|Technologies): /, "");
        if (part !== link) expect(text).toContain(part);
      }
    });

    test("has the same contact links as the page", async ({ page }) => {
      const onPage = await page
        .getByRole("main")
        .locator("li a:not([href^='#'])")
        .evaluateAll((links) => links.map((anchor) => anchor.getAttribute("href")));
      expect(onPage).toHaveLength(4);
      const { pdf } = await downloadPdf(page, link);
      expect((await extractLinks(pdf)).links).toEqual([onPage]); // a list per page
    });

    test("states its title, author and language", async ({ page }) => {
      const { pdf } = await downloadPdf(page, link);
      const { info } = await getMeta(pdf);
      expect(info).toMatchObject({
        Title: "Nicolás Lara Lara – CV",
        Author: "Nicolás Lara Lara",
        Language: language,
      });
    });

    test("uses only the fonts shipped with the repo", async ({ baseURL }) => {
      const response = await fetch(new URL(`/pdf/${file}`, baseURL));
      expect(response.headers.get("content-type")).toBe("application/pdf");

      const data = new Uint8Array(await response.arrayBuffer());
      const pdf = await getDocumentProxy(data, { fontExtraProperties: true });
      const page = await pdf.getPage(1);
      await page.getOperatorList(); // loads the page's fonts
      const { styles } = await page.getTextContent();
      const fonts = Object.keys(styles).map((id) => page.commonObjs.get(id).name);
      expect(fonts.length).toBeGreaterThan(0);
      for (const font of fonts) expect(font).toMatch(/\+AtkinsonHyperlegibleNext-(Regular|Bold)/);
    });
  });
}
