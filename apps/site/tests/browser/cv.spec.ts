import { expect, test, type Page } from "@playwright/test";

// The CV must be complete without scripts, so nothing here runs them.
test.use({ javaScriptEnabled: false });

const languages = {
  es: {
    headline: "Ingeniero de Software Full-Stack",
    summary: "Ingeniero de software full-stack, actualmente en el equipo de integraciones de Zapping",
    sections: ["Experiencia", "Proyectos académicos", "Educación", "Habilidades", "Idiomas", "Intereses"],
    achievement: "Implementé el nuevo flujo de suscripciones de HBO Max",
    currentRole: "ago 2026 – actualidad",
    haulmer: ["Haulmer", "Practicante Desarrollador Backend", "ene 2021 – mar 2021"],
    education: ["Ingeniería Civil Informática", "feb 2018 – jun 2024"],
    spokenLanguages: ["Español: Nativo", "Inglés: Avanzado"],
  },
  en: {
    headline: "Full-Stack Software Engineer",
    summary: "Full-stack software engineer, currently on the integrations team at Zapping",
    sections: ["Experience", "Academic projects", "Education", "Skills", "Languages", "Interests"],
    achievement: "Built the new HBO Max subscription flow",
    currentRole: "Aug 2026 – Present",
    haulmer: ["Haulmer", "Backend Developer Intern", "Jan 2021 – Mar 2021"],
    education: ["Computer Engineering (Ingeniería Civil Informática)", "Feb 2018 – Jun 2024"],
    spokenLanguages: ["Spanish: Native", "English: Advanced"],
  },
};

const section = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const entry = (page: Page, name: string) =>
  page.getByRole("article").filter({ has: page.getByRole("heading", { name, exact: true }) });

for (const [language, expected] of Object.entries(languages)) {
  const [experience, academicProjects, education, skills, spokenLanguages] = expected.sections as [
    string, string, string, string, string, string,
  ];

  test.describe(`/${language}/cv`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${language}/cv`);
    });

    test("says who Nicolás is, then shows every section", async ({ page }) => {
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nicolás Lara Lara");
      await expect(page.getByText(expected.headline, { exact: true })).toBeVisible();
      await expect(page.getByText(expected.summary)).toBeVisible();
      await expect(page.getByRole("heading", { level: 2 })).toHaveText(expected.sections);
    });

    test("lists every job in order, with its details", async ({ page }) => {
      await expect(section(page, experience).getByRole("heading", { level: 3 })).toHaveText([
        "Zapping",
        "Centro Médico del Trabajador",
        "WoodTech",
        "Haulmer",
      ]);
      const zapping = entry(page, "Zapping");
      await expect(zapping.getByText(expected.currentRole)).toBeVisible();
      await expect(zapping.getByText(expected.achievement)).toBeVisible();
      await expect(zapping.getByText("YugabyteDB, MySQL")).toBeVisible();
    });

    test("shows only company, title and dates for Haulmer", async ({ page }) => {
      const text = await entry(page, "Haulmer").innerText();
      expect(text.split(/\s*\n\s*/)).toEqual(expected.haulmer);
    });

    test("shows COIL as an Academic Project and leaves KidSpace out", async ({ page }) => {
      await expect(section(page, academicProjects).getByRole("heading", { level: 3 })).toHaveText([
        "Collaborative Online International Learning (COIL)",
      ]);
      await expect(page.getByText(/KidSpace|Cosmosphere/)).toHaveCount(0);
    });

    test("shows education, skills and spoken languages", async ({ page }) => {
      for (const text of ["Universidad Técnica Federico Santa María", ...expected.education]) {
        await expect(section(page, education).getByText(text, { exact: true })).toBeVisible();
      }
      await expect(section(page, skills)).toContainText("Go, Rust, TypeScript / JavaScript");
      await expect(section(page, skills)).not.toContainText(
        /PHP|Laravel|React Native|Android|TensorFlow/,
      );
      await expect(section(page, spokenLanguages).getByRole("listitem")).toHaveText(
        expected.spokenLanguages,
      );
    });

    test("offers every way to get in touch as a link", async ({ page }) => {
      for (const [name, href] of [
        ["nico.vll@hotmail.com", "mailto:nico.vll@hotmail.com"],
        ["+56 9 7452 1468", "tel:+56974521468"],
        ["LinkedIn", "https://www.linkedin.com/in/nicolas-vll/"],
        ["GitHub", "https://github.com/NicoVLL"],
      ] as const) {
        const link = page.getByRole("link", { name, exact: true });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("href", href);
      }
    });
  });
}

test("leads back to the Home", async ({ page }) => {
  await page.goto("/es/cv");
  await page.getByRole("link", { name: "Nicolás Lara" }).click();
  await expect(page).toHaveURL("/es");
});

test("both languages show the same entries", async ({ page }) => {
  // Entries carry their Career Record id, which does not depend on the language.
  async function outline(language: string) {
    await page.goto(`/${language}/cv`);
    return page.getByRole("region").evaluateAll((sections) =>
      sections.map((section) => ({
        entries: [...section.querySelectorAll("[id]")].map(({ id }) => id),
        items: section.querySelectorAll("li, dt").length,
      })),
    );
  }
  const spanish = await outline("es");
  expect(spanish).toHaveLength(6);
  expect(await outline("en")).toEqual(spanish);
});
