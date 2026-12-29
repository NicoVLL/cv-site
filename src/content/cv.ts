import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseContent } from "./problems";

export type Language = "es" | "en";

type Translated = Record<Language, string>;

/** Months are written as `2024-08`. A period without an end is still going on. */
interface Period {
  start: string;
  end?: string;
}

interface Activity {
  id: string;
  location?: Translated;
  roles: (Period & { title: Translated })[];
  technologies?: string[];
  achievements?: (Translated & { id: string })[];
}

interface CareerRecord {
  person: {
    name: string;
    location: string;
    email: string;
    phone: string;
    links: { label: string; url: string }[];
  };
  jobs: (Activity & { company: string })[];
  academicProjects: (Activity & { name: string; organization?: string })[];
  education: (Period & { id: string; institution: string; degree: Translated })[];
  skills: { id: string; name: Translated; items: string[] }[];
  languages: { id: string; name: Translated; level: Translated }[];
}

interface ActivitySelection {
  id: string;
  achievements?: string[];
}

interface CvSelection {
  headline: Translated;
  summary: Translated;
  jobs: ActivitySelection[];
  academicProjects: ActivitySelection[];
  education: string[];
  skills: { id: string; items: string[] }[];
  languages: string[];
  interests?: Translated;
}

const present: Translated = { es: "actualidad", en: "Present" };

// The content has been checked by now, so every selected id exists.
const find = <Entry extends { id: string }>(entries: Entry[], id: string) =>
  entries.find((entry) => entry.id === id) as Entry;

export type Cv = ReturnType<typeof resolveCv>;

/**
 * Turns the text of both files into the CV resolved for one language, or throws
 * a `ContentError` that lists every problem in them.
 */
export function resolveCv(sources: { careerRecord: string; cv: string }, language: Language) {
  const content = parseContent(sources);
  const record = content.careerRecord as CareerRecord;
  const cv = content.cv as CvSelection;

  const monthFormat = new Intl.DateTimeFormat(language, {
    month: "short",
    year: "numeric",
    timeZone: "UTC", // `new Date("2024-08")` is midnight UTC
  });
  const formatMonth = (month: string) => monthFormat.format(new Date(month));
  const formatPeriod = ({ start, end }: Period) =>
    `${formatMonth(start)} – ${end ? formatMonth(end) : present[language]}`;

  // Without selected Achievements, only the titles and dates are left.
  function resolveActivity(activity: Activity, selected: ActivitySelection) {
    const achievements = (selected.achievements ?? []).map(
      (id) => find(activity.achievements ?? [], id)[language],
    );
    const compact = achievements.length === 0;
    return {
      id: activity.id,
      location: compact ? undefined : activity.location?.[language],
      roles: activity.roles.map((role) => ({
        title: role.title[language],
        period: formatPeriod(role),
        current: !role.end,
      })),
      technologies: compact ? [] : (activity.technologies ?? []),
      achievements,
    };
  }

  // The first job that is still going on, for the opening statement.
  function resolveCurrentJob() {
    for (const { id } of cv.jobs) {
      const { company, roles } = find(record.jobs, id);
      const role = roles.find(({ end }) => !end);
      if (role) return { company, since: formatMonth(role.start) };
    }
  }

  return {
    person: record.person,
    headline: cv.headline[language],
    summary: cv.summary[language],
    currentJob: resolveCurrentJob(),
    jobs: cv.jobs.map((selected) => {
      const job = find(record.jobs, selected.id);
      return { ...resolveActivity(job, selected), company: job.company };
    }),
    academicProjects: cv.academicProjects.map((selected) => {
      const project = find(record.academicProjects, selected.id);
      return {
        ...resolveActivity(project, selected),
        name: project.name,
        organization: project.organization,
      };
    }),
    education: cv.education.map((id) => {
      const studies = find(record.education, id);
      return {
        id,
        institution: studies.institution,
        degree: studies.degree[language],
        period: formatPeriod(studies),
      };
    }),
    skills: cv.skills.map(({ id, items }) => {
      const group = find(record.skills, id);
      return { id, name: group.name[language], items };
    }),
    languages: cv.languages.map((id) => {
      const spoken = find(record.languages, id);
      return { id, name: spoken.name[language], level: spoken.level[language] };
    }),
    interests: cv.interests?.[language],
  };
}

/** The CV written in `content/`, resolved for one language. */
export async function loadCv(language: Language) {
  const read = (name: string) => readFile(join(process.cwd(), "content", name), "utf8");
  const [careerRecord, cv] = await Promise.all([read("career-record.yaml"), read("cv.yaml")]);
  return resolveCv({ careerRecord, cv }, language);
}
