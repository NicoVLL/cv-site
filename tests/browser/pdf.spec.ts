import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { extractText, getDocumentProxy } from "unpdf";

for (const { language, link } of [
  { language: "es", link: "Descargar PDF de prueba" },
  { language: "en", link: "Download test PDF" },
]) {
  test(`the test PDF downloads from /${language}`, async ({ page }) => {
    await page.goto(`/${language}`);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: link }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("test.pdf");

    const pdf = await getDocumentProxy(new Uint8Array(await readFile(await download.path())));
    expect(pdf.numPages).toBe(1);
    const { text } = await extractText(pdf, { mergePages: true });
    expect(text).toBe("Typst read this sentence from a YAML file: ñ, á, ü.");
  });
}

test("the test PDF uses the font shipped with the repo", async ({ baseURL }) => {
  const response = await fetch(new URL("/pdf/test.pdf", baseURL));
  expect(response.headers.get("content-type")).toBe("application/pdf");

  const data = new Uint8Array(await response.arrayBuffer());
  const pdf = await getDocumentProxy(data, { fontExtraProperties: true });
  const page = await pdf.getPage(1);
  await page.getOperatorList(); // loads the page's fonts
  const { styles } = await page.getTextContent();
  const fonts = Object.keys(styles).map((id) => page.commonObjs.get(id).name);
  expect(fonts).toEqual([expect.stringMatching(/\+SourceSans3-Regular/)]);
});
