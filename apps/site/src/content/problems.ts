/** Everything wrong with the content, one line per problem. */
export class ContentError extends Error {
  constructor(readonly problems: string[]) {
    super(`The content cannot be published:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
    this.name = "ContentError";
  }
}

type Report = (where: string, problem: string) => void;

/**
 * Reports what is wrong with a value. A missing field arrives as `undefined`.
 * `Content` is what the value is when there is nothing to report.
 */
interface Check<Content> {
  (value: unknown, where: string, report: Report): void;
  /** Never set: it is only how TypeScript remembers `Content`. */
  content?: Content;
}

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isMissing = (value: unknown) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

/** `subject` goes before the problem, for places that the path does not explain. */
const text =
  (subject = ""): Check<string> =>
  (value, where, report) => {
    if (isMissing(value)) report(where, `${subject}is missing or empty`);
    else if (typeof value !== "string") report(where, `${subject}must be text; try quoting it`);
  };

const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const isMonth = (value: unknown): value is string =>
  typeof value === "string" && monthPattern.test(value);

/** Months are written as `2024-08`. */
const month: Check<string> = (value, where, report) => {
  if (isMissing(value)) report(where, "is missing or empty");
  else if (!isMonth(value)) report(where, `"${value}" is not a month such as 2024-08`);
};

const webAddress: Check<string> = (value, where, report) => {
  if (isMissing(value)) report(where, "is missing or empty");
  else if (typeof value !== "string" || !/^https?:\/\//.test(value) || !URL.canParse(value)) {
    report(where, `"${value}" is not a web address such as https://example.com`);
  }
};

const optional =
  <Content>(check: Check<Content>): Check<Content | undefined> =>
  (value, where, report) => {
    if (value !== undefined) check(value, where, report);
  };

const fields =
  <Content>(checks: { [Name in keyof Content]: Check<Content[Name]> }): Check<Content> =>
  (value, where, report) => {
    if (isMissing(value)) return report(where, "is missing or empty");
    const known = Object.keys(checks);
    if (!isFields(value)) return report(where, `must have the fields ${known.join(", ")}`);

    for (const [name, check] of Object.entries<Check<unknown>>(checks)) {
      check(value[name], `${where} > ${name}`, report);
    }
    // Otherwise a misspelled optional field would silently drop content.
    for (const name of Object.keys(value)) {
      if (!known.includes(name)) report(where, `has an unknown field, "${name}"`);
    }
  };

/** What identifies an item of a list: its id or, if it is plain text, the text. */
function idOf(item: unknown): string | undefined {
  const id = isFields(item) ? item.id : item;
  return typeof id === "string" && id !== "" ? id : undefined;
}

const list =
  <Item>(check: Check<Item>): Check<Item[]> =>
  (value, where, report) => {
    if (!Array.isArray(value)) return report(where, "must be a list; write [] if it is empty");
    const seen = new Set<string>();
    value.forEach((item, index) => {
      const id = idOf(item);
      check(item, `${where} > ${id ?? `item ${index + 1}`}`, report);
      if (id && seen.has(id)) report(where, `"${id}" appears more than once`);
      if (id) seen.add(id);
    });
  };

/** A period without an end is still going on. */
const period = { start: month, end: optional(month) };

const endsAfterStart =
  <Content>(check: Check<Content>): Check<Content> =>
  (value, where, report) => {
    check(value, where, report);
    if (!isFields(value) || !isMonth(value.start) || !isMonth(value.end)) return;
    if (value.end < value.start) report(where, `ends (${value.end}) before it starts (${value.start})`);
  };

const languages = { es: text("the Spanish text "), en: text("the English text ") };
const translated = fields(languages);

const activity = {
  id: text(),
  location: optional(translated),
  roles: list(endsAfterStart(fields({ title: translated, ...period }))),
  technologies: optional(list(text())),
  achievements: optional(list(fields({ id: text(), ...languages }))),
};

const careerRecordFile = fields({
  person: fields({
    name: text(),
    location: text(),
    email: text(),
    phone: text(),
    links: list(fields({ label: text(), url: webAddress })),
  }),
  jobs: list(fields({ ...activity, company: text() })),
  academicProjects: list(fields({ ...activity, name: text(), organization: optional(text()) })),
  education: list(
    endsAfterStart(fields({ id: text(), institution: text(), degree: translated, ...period })),
  ),
  skills: list(fields({ id: text(), name: translated, items: list(text()) })),
  languages: list(fields({ id: text(), name: translated, level: translated })),
});

const activitySelection = list(fields({ id: text(), achievements: optional(list(text())) }));

const cvFile = fields({
  headline: translated,
  summary: translated,
  jobs: activitySelection,
  academicProjects: activitySelection,
  education: list(text()),
  skills: list(fields({ id: text(), items: list(text()) })),
  languages: list(text()),
  interests: optional(translated),
});

const itemsOf = (value: unknown, name: string): unknown[] => {
  const items = isFields(value) ? value[name] : undefined;
  return Array.isArray(items) ? items : [];
};

/** Reports what the CV selects and the Career Record does not have. */
function checkReferences(careerRecord: unknown, cv: unknown, report: Report) {
  const sections = ["jobs", "academicProjects", "education", "skills", "languages"];
  for (const section of sections) {
    const entries = itemsOf(careerRecord, section);
    for (const selected of itemsOf(cv, section)) {
      const id = idOf(selected);
      if (!id) continue; // already reported
      const where = `cv.yaml > ${section} > ${id}`;
      const entry = entries.find((candidate) => idOf(candidate) === id);
      if (!entry) {
        report(where, "is not in that section of the Career Record");
        continue;
      }

      // Achievements of jobs and Academic Projects, and items of skills.
      for (const part of ["achievements", "items"]) {
        const has = (candidate: unknown, wanted: string) =>
          itemsOf(candidate, part).some((item) => idOf(item) === wanted);
        for (const wanted of itemsOf(selected, part).map(idOf)) {
          if (!wanted || has(entry, wanted)) continue;
          const owner = sections
            .flatMap((name) => itemsOf(careerRecord, name))
            .find((candidate) => has(candidate, wanted));
          report(
            `${where} > ${part} > ${wanted}`,
            owner
              ? `belongs to "${idOf(owner)}" in the Career Record, not to "${id}"`
              : `is not under "${id}" in the Career Record`,
          );
        }
      }
    }
  }
}

const homeFile = fields({ greeting: translated, about: translated, purpose: translated });

/** Runs checks on files, and throws a `ContentError` with every problem they report. */
function collectProblems<Content>(read: (report: Report) => Content) {
  const problems: string[] = [];
  const report: Report = (where, problem) => problems.push(`${where}: ${problem}`);
  const content = read(report);
  if (problems.length > 0) throw new ContentError(problems);
  return content;
}

/** The result is only `Content` if nothing was reported, so use it inside `collectProblems`. */
function parseFile<Content>(name: string, source: string, check: Check<Content>, report: Report) {
  let content: unknown;
  try {
    content = Bun.YAML.parse(source);
  } catch (error) {
    report(name, `is not valid YAML: ${error instanceof Error ? error.message : error}`);
    return undefined as Content;
  }
  check(content, name, report);
  return content as Content;
}

/** Reads the text of both files of the CV. */
export function parseContent(sources: { careerRecord: string; cv: string }) {
  return collectProblems((report) => {
    const careerRecord = parseFile("career-record.yaml", sources.careerRecord, careerRecordFile, report);
    const cv = parseFile("cv.yaml", sources.cv, cvFile, report);
    // If a file could not be read, every reference would look wrong.
    if (isFields(careerRecord) && isFields(cv)) checkReferences(careerRecord, cv, report);
    return { careerRecord, cv };
  });
}

/** Reads the text of the Home's file. */
export const parseHome = (source: string) =>
  collectProblems((report) => parseFile("home.yaml", source, homeFile, report));
