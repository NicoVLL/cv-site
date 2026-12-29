import { expect, test } from "bun:test";
import { loadCv, resolveCv } from "../../src/content/cv";
import { loadHome, resolveHome } from "../../src/content/home";
import { ContentError } from "../../src/content/problems";

const careerRecord = `
person:
  name: Ada Pérez
  location: Santiago, Chile
  email: ada@example.com
  phone: +56 9 1234 5678
  links:
    - { label: GitHub, url: https://github.com/ada }
jobs:
  - id: bakery
    company: Bakery
    roles:
      - { title: { es: Panadera, en: Baker }, start: 2024-08 }
    achievements:
      - { id: bread, es: Horneé pan., en: Baked bread. }
  - id: library
    company: Library
    roles:
      - { title: { es: Bibliotecaria, en: Librarian }, start: 2020-03, end: 2021-12 }
    achievements:
      - { id: catalogue, es: Ordené el catálogo., en: Sorted the catalogue. }
academicProjects: []
education:
  - { id: school, institution: School, degree: { es: Panadería, en: Baking }, start: 2015-03 }
skills:
  - { id: tools, name: { es: Herramientas, en: Tools }, items: [Oven] }
  - { id: doughs, name: { es: Masas, en: Doughs }, items: [Sourdough] }
languages: []
`;

const cv = `
headline: { es: Panadera, en: Baker }
summary: { es: Hago pan., en: I bake. }
jobs:
  - { id: bakery, achievements: [bread] }
  - { id: library }
academicProjects: []
education: [school]
skills:
  - { id: tools, items: [Oven] }
languages: []
`;

type Edit = [from: string, to: string];

function edit(source: string, edits: Edit[]) {
  return edits.reduce((text, [from, to]) => {
    expect(text).toContain(from);
    return text.replace(from, to);
  }, source);
}

function problems(edits: { careerRecord?: Edit[]; cv?: Edit[] }): string[] {
  const sources = {
    careerRecord: edit(careerRecord, edits.careerRecord ?? []),
    cv: edit(cv, edits.cv ?? []),
  };
  try {
    resolveCv(sources, "en");
  } catch (error) {
    if (error instanceof ContentError) return error.problems;
    throw error;
  }
  return [];
}

test("finds no problems in correct content", () => {
  expect(problems({})).toEqual([]);
});

// Each mistake is reported once, whichever language is being resolved.
const mistakes: [name: string, edits: Parameters<typeof problems>[0], problem: string][] = [
  [
    "a missing translation",
    { careerRecord: [[", en: Baked bread.", ""]] },
    "career-record.yaml > jobs > bakery > achievements > bread > en: the English text is missing or empty",
  ],
  [
    "an empty translation",
    { cv: [["es: Hago pan.", 'es: " "']] },
    "cv.yaml > summary > es: the Spanish text is missing or empty",
  ],
  [
    "an unknown reference",
    { cv: [["id: library", "id: libary"]] },
    "cv.yaml > jobs > libary: is not in that section of the Career Record",
  ],
  [
    "an unknown Achievement",
    { cv: [["[bread]", "[braed]"]] },
    'cv.yaml > jobs > bakery > achievements > braed: is not under "bakery" in the Career Record',
  ],
  [
    "an Achievement of another entry",
    { cv: [["[bread]", "[bread, catalogue]"]] },
    'cv.yaml > jobs > bakery > achievements > catalogue: belongs to "library" in the Career Record, not to "bakery"',
  ],
  [
    "a skill of another group",
    { cv: [["[Oven]", "[Sourdough]"]] },
    'cv.yaml > skills > tools > items > Sourdough: belongs to "doughs" in the Career Record, not to "tools"',
  ],
  [
    "a duplicate id",
    { careerRecord: [["id: doughs", "id: tools"]] },
    'career-record.yaml > skills: "tools" appears more than once',
  ],
  [
    "an entry selected twice",
    { cv: [["[school]", "[school, school]"]] },
    'cv.yaml > education: "school" appears more than once',
  ],
  [
    "a month that does not exist",
    { careerRecord: [["2024-08", "2024-13"]] },
    'career-record.yaml > jobs > bakery > roles > item 1 > start: "2024-13" is not a month such as 2024-08',
  ],
  [
    "a date without a month",
    { careerRecord: [["start: 2015-03", "start: 2015"]] },
    'career-record.yaml > education > school > start: "2015" is not a month such as 2024-08',
  ],
  [
    "a role that ends before it starts",
    { careerRecord: [["2021-12", "2019-12"]] },
    "career-record.yaml > jobs > library > roles > item 1: ends (2019-12) before it starts (2020-03)",
  ],
  [
    "an invalid URL",
    { careerRecord: [["https://github.com/ada", "github.com/ada"]] },
    'career-record.yaml > person > links > item 1 > url: "github.com/ada" is not a web address such as https://example.com',
  ],
  [
    "a misspelled field",
    { cv: [["achievements: [bread]", "achievments: [bread]"]] },
    'cv.yaml > jobs > bakery: has an unknown field, "achievments"',
  ],
  [
    "a missing section",
    { cv: [["education: [school]", ""]] },
    "cv.yaml > education: must be a list; write [] if it is empty",
  ],
];

test.each(mistakes)("reports %s", (_, edits, problem) => {
  expect(problems(edits)).toEqual([problem]);
});

test("reports a file that is not valid YAML, together with problems in the other one", () => {
  const found = problems({
    careerRecord: [["2024-08", "2024-13"]],
    cv: [["jobs:", "jobs: ["]],
  });
  expect(found).toHaveLength(2);
  expect(found[0]).toContain("2024-13");
  expect(found[1]).toStartWith("cv.yaml: is not valid YAML");
});

test("reports every problem at once, also in the message", () => {
  const edits = {
    careerRecord: [["en: Baker", "en:"], ["2021-12", "soon"], ["id: doughs", "id: tools"]] as Edit[],
    cv: [["id: library", "id: libary"], [", en: I bake.", ""]] as Edit[],
  };
  const found = problems(edits);
  expect(found).toHaveLength(5);
  const message = new ContentError(found).message;
  for (const problem of found) expect(message).toContain(problem);
});

test.each(["es", "en"] as const)("the real content is valid in %s", async (language) => {
  expect((await loadCv(language)).person.name).toBe("Nicolás Lara Lara");
});

test("reports every problem of the Home at once", () => {
  const home = `
greeting: { es: Hola., en: "" }
about: { es: Hago pan., en: I bake. }
porpose: { es: Comer., en: To eat. }
`;
  try {
    resolveHome(home, "es");
    throw new Error("The problems were not reported");
  } catch (error) {
    if (!(error instanceof ContentError)) throw error;
    expect(error.problems).toEqual([
      "home.yaml > greeting > en: the English text is missing or empty",
      "home.yaml > purpose: is missing or empty",
      'home.yaml: has an unknown field, "porpose"',
    ]);
  }
});

test.each(["es", "en"] as const)("the real Home is valid in %s", async (language) => {
  expect((await loadHome(language)).greeting).not.toBeEmpty();
});
