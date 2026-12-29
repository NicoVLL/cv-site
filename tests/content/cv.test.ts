import { expect, test } from "bun:test";
import { resolveCv, type Language } from "../../src/content/cv";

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
    location: { es: Remoto, en: Remote }
    roles:
      - { title: { es: Panadera, en: Baker }, start: 2024-08 }
      - { title: { es: Aprendiz, en: Apprentice }, start: 2023-01, end: 2024-07 }
    technologies: [Oven, Flour]
    achievements:
      - { id: bread, es: Horneé pan., en: Baked bread. }
      - { id: cakes, es: Horneé tortas., en: Baked cakes. }
      - { id: pies, es: Horneé pasteles., en: Baked pies. }
  - id: library
    company: Library
    location: { es: Santiago, en: Santiago }
    roles:
      - { title: { es: Bibliotecaria, en: Librarian }, start: 2020-03, end: 2021-12 }
    technologies: [Shelves]
    achievements:
      - { id: catalogue, es: Ordené el catálogo., en: Sorted the catalogue. }
academicProjects:
  - id: robot
    name: Robot
    organization: Robotics Club
    location: { es: Remoto, en: Remote }
    roles:
      - { title: { es: Participante, en: Participant }, start: 2019-03, end: 2019-11 }
    achievements:
      - { id: walk, es: Hice que caminara., en: Made it walk. }
  - id: garden
    name: Garden
    roles:
      - { title: { es: Participante, en: Participant }, start: 2018-03, end: 2018-11 }
education:
  - id: school
    institution: Baking School
    degree: { es: Panadería, en: Baking }
    start: 2015-03
    end: 2019-12
skills:
  - id: tools
    name: { es: Herramientas, en: Tools }
    items: [Oven, Whisk, Mixer]
  - id: doughs
    name: { es: Masas, en: Doughs }
    items: [Sourdough]
languages:
  - id: es
    name: { es: Español, en: Spanish }
    level: { es: Nativo, en: Native }
  - id: en
    name: { es: Inglés, en: English }
    level: { es: Avanzado, en: Advanced }
`;

const emptyCv = `
headline: { es: Panadera, en: Baker }
summary: { es: Hago pan., en: I bake. }
jobs: []
academicProjects: []
education: []
skills: []
languages: []
`;

function resolve(cv: string, language: Language = "en") {
  return resolveCv({ careerRecord, cv }, language);
}

const jobs = (selection: string) => emptyCv.replace("jobs: []", `jobs:\n${selection}`);

test("lists the selected jobs in the CV's order", () => {
  const cv = resolve(jobs("  - { id: library }\n  - { id: bakery }"));
  expect(cv.jobs.map((job) => job.company)).toEqual(["Library", "Bakery"]);
});

test("shows only the selected Achievements, in the CV's order", () => {
  const cv = resolve(jobs("  - { id: bakery, achievements: [pies, bread] }"));
  // "cakes" is in the Career Record only.
  expect(cv.jobs[0]?.achievements).toEqual(["Baked pies.", "Baked bread."]);
});

test("reduces a job without selected Achievements to company, titles and dates", () => {
  const cv = resolve(jobs("  - { id: library }"));
  expect(cv.jobs).toEqual([
    {
      id: "library",
      company: "Library",
      location: undefined,
      roles: [{ title: "Librarian", period: "Mar 2020 – Dec 2021", current: false }],
      technologies: [],
      achievements: [],
    },
  ]);
});

test("resolves a job in each language, with a current role that reads as current", () => {
  const selection = jobs("  - { id: bakery, achievements: [bread] }");
  expect(resolve(selection, "es").jobs).toEqual([
    {
      id: "bakery",
      company: "Bakery",
      location: "Remoto",
      roles: [
        { title: "Panadera", period: "ago 2024 – actualidad", current: true },
        { title: "Aprendiz", period: "ene 2023 – jul 2024", current: false },
      ],
      technologies: ["Oven", "Flour"],
      achievements: ["Horneé pan."],
    },
  ]);
  expect(resolve(selection, "en").jobs).toEqual([
    {
      id: "bakery",
      company: "Bakery",
      location: "Remote",
      roles: [
        { title: "Baker", period: "Aug 2024 – Present", current: true },
        { title: "Apprentice", period: "Jan 2023 – Jul 2024", current: false },
      ],
      technologies: ["Oven", "Flour"],
      achievements: ["Baked bread."],
    },
  ]);
});

test("fails when the CV selects something that is not in the Career Record", () => {
  expect(() => resolve(jobs("  - { id: bakrey }"))).toThrow("bakrey");
  // "catalogue" belongs to the library.
  expect(() => resolve(jobs("  - { id: bakery, achievements: [catalogue] }"))).toThrow("catalogue");
});

test("shows Academic Projects apart from jobs, and only the selected ones", () => {
  const cv = resolve(
    emptyCv.replace("academicProjects: []", "academicProjects:\n  - { id: robot, achievements: [walk] }"),
  );
  expect(cv.jobs).toEqual([]);
  expect(cv.academicProjects).toEqual([
    {
      id: "robot",
      name: "Robot",
      organization: "Robotics Club",
      location: "Remote",
      roles: [{ title: "Participant", period: "Mar 2019 – Nov 2019", current: false }],
      technologies: [],
      achievements: ["Made it walk."],
    },
  ]);
});

test("shows who the CV is about, with its headline and summary in the page's language", () => {
  const cv = resolve(emptyCv, "es");
  expect(cv.person).toEqual({
    name: "Ada Pérez",
    location: "Santiago, Chile",
    email: "ada@example.com",
    phone: "+56 9 1234 5678",
    links: [{ label: "GitHub", url: "https://github.com/ada" }],
  });
  expect(cv.headline).toBe("Panadera");
  expect(cv.summary).toBe("Hago pan.");
});

test("shows the selected education with its dates", () => {
  const selection = emptyCv.replace("education: []", "education: [school]");
  expect(resolve(selection, "es").education).toEqual([
    {
      id: "school",
      institution: "Baking School",
      degree: "Panadería",
      period: "mar 2015 – dic 2019",
    },
  ]);
});

test("shows only the selected skills, in the CV's order", () => {
  const skills = (selection: string) => emptyCv.replace("skills: []", `skills:\n${selection}`);
  const cv = resolve(skills("  - { id: tools, items: [Mixer, Oven] }"));
  expect(cv.skills).toEqual([{ id: "tools", name: "Tools", items: ["Mixer", "Oven"] }]);
  // "Sourdough" is in another group.
  expect(() => resolve(skills("  - { id: tools, items: [Sourdough] }"))).toThrow("Sourdough");
});

test("shows the selected spoken languages, in the CV's order", () => {
  const selection = emptyCv.replace("languages: []", "languages: [en, es]");
  expect(resolve(selection, "es").languages).toEqual([
    { id: "en", name: "Inglés", level: "Avanzado" },
    { id: "es", name: "Español", level: "Nativo" },
  ]);
});

test("shows interests only when the CV has them", () => {
  expect(resolve(emptyCv).interests).toBeUndefined();
  expect(resolve(`${emptyCv}interests: { es: Trenes, en: Trains }`).interests).toBe("Trains");
});
