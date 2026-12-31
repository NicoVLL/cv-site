import { isDay } from "./calendar";
import type { IdeaDetails, PlanDate, PlanDetails } from "./plans";

const fields = ["title", "firstDay", "lastDay", "time", "place", "mapUrl", "notes"] as const;
type Field = (typeof fields)[number];
type Values = Record<Field, string>;

/** How long each text can be. The form does not let anyone write more. */
export const textLimits = { title: 120, place: 200, mapUrl: 2000, notes: 5000 };

type Problem = "title" | "days" | "order" | "time" | "map" | "length";

/** What the form shows. */
export interface Written {
  values: Values;
  /** The people chosen to share something new with. */
  sharedWith: string[];
  /** Why it was refused. */
  problem?: Problem;
}

/** A Plan or an Idea as the form shows it. Whatever is not known yet is blank. */
export function asWritten(plan: { [field in Field]?: string | null } = {}): Written {
  const values = eachField((field) => plan[field] ?? "");
  // Left blank, it is the same as the first one.
  if (values.lastDay === values.firstDay) values.lastDay = "";
  return { values, sharedWith: [] };
}

// The browser already checks almost all of what follows, but it can be skipped.

export const readPlan = (form: FormData) =>
  reading(form, (values): PlanDetails | Problem => {
    const details = detailsIn(values);
    if (typeof details === "string") return details;
    const date = dateIn(values);
    return typeof date === "string" ? date : { ...details, ...date };
  });

export const readIdea = (form: FormData) => reading(form, detailsIn);

/** Only the date, which turns an Idea into a Plan. */
export const readDate = (form: FormData) => reading(form, dateIn);

/** What was written, so that a refused form does not lose it, and what it turns into unless there is a problem. */
function reading<T extends object>(
  form: FormData,
  turnInto: (values: Values) => T | Problem,
): { written: Written; read?: T } {
  const values = eachField((field) => String(form.get(field) ?? "").trim());
  const written = { values, sharedWith: form.getAll("sharedWith").map(String) };
  const result = turnInto(values);
  return typeof result === "string" ? { written: { ...written, problem: result } } : { written, read: result };
}

const eachField = (text: (field: Field) => string) =>
  Object.fromEntries(fields.map((field) => [field, text(field)])) as Values;

function detailsIn({ title, place, mapUrl, notes }: Values): IdeaDetails | Problem {
  if (!title) return "title";
  const map = mapUrl ? URL.parse(mapUrl) : null;
  // Others, such as javascript:, would run something when touched.
  if (mapUrl && !(map && ["http:", "https:"].includes(map.protocol))) return "map";
  const details = { title, place: place || null, mapUrl: map?.href ?? null, notes: notes || null };
  return isTooLong(details) ? "length" : details;
}

/**
 * Measures what will be stored, so that it can be saved again as it is. A map
 * can be longer than what was written, which the browser does not know: "ñ"
 * becomes "%C3%B1".
 */
const isTooLong = (details: IdeaDetails) =>
  (Object.keys(textLimits) as (keyof typeof textLimits)[]).some(
    // The browser counts a line break as one character, but sends it as two.
    (field) => (details[field] ?? "").replaceAll("\r\n", "\n").length > textLimits[field],
  );

function dateIn({ firstDay, time, ...values }: Values): PlanDate | Problem {
  const lastDay = values.lastDay || firstDay;
  if (!isDay(firstDay) || !isDay(lastDay)) return "days";
  if (lastDay < firstDay) return "order";
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return "time";
  return { firstDay, lastDay, time: time || null };
}
