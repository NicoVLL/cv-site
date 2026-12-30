import { expect, test } from "@playwright/test";

// The Home must be complete without scripts, so nothing here runs them.
test.use({ javaScriptEnabled: false });

const languages = {
  es: {
    greeting: "Soy ingeniero de software.",
    about: "Hoy trabajo en pagos e integraciones en Zapping.",
    purpose: "Es mi espacio personal",
    sections: ["Este sitio", "Contacto"],
    seeCv: "Ver mi CV",
    invitation: "solo con invitación",
  },
  en: {
    greeting: "I’m a software engineer.",
    about: "These days I work on payments and integrations at Zapping.",
    purpose: "It’s my personal space",
    sections: ["This site", "Contact"],
    seeCv: "See my CV",
    invitation: "by invitation only",
  },
};

for (const [language, expected] of Object.entries(languages)) {
  test.describe(`/${language}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${language}`);
    });

    test("says who Nicolás is and what this place is for", async ({ page }) => {
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nicolás Lara Lara");
      for (const text of [expected.greeting, expected.about, expected.purpose]) {
        await expect(page.getByText(text)).toBeVisible();
      }
      await expect(page.getByRole("heading", { level: 2 })).toHaveText(expected.sections);
    });

    test("leads to the CV in the same language", async ({ page }) => {
      await page.getByRole("link", { name: expected.seeCv }).click();
      await expect(page).toHaveURL(`/${language}/cv`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nicolás Lara Lara");
    });

    test("leads to the Hub, and says that it is not for everyone", async ({ page }) => {
      const section = page.getByRole("region", { name: expected.sections[0] });
      await expect(section.getByRole("link", { name: "Hub" })).toHaveAttribute("href", "https://hub.nicolaslara.cl");
      await expect(section).toContainText(expected.invitation);
    });

    test("offers the same ways to get in touch as the CV", async ({ page }) => {
      const contactLinks = () =>
        page
          .getByRole("main")
          .getByRole("listitem")
          .getByRole("link")
          .evaluateAll((links) =>
            links
              .map((link) => link.getAttribute("href")!)
              .filter((href) => !href.startsWith("#")),
          );
      const onHome = await contactLinks();
      expect(onHome).toHaveLength(4);
      await page.goto(`/${language}/cv`);
      expect(await contactLinks()).toEqual(onHome);
    });
  });
}
