import type { Day } from "./plans";

/** A month, such as "2027-03". */
export type Month = string;

// Days are handled at midnight UTC and never anywhere else, so nothing moves them.
const asDate = (day: Day) => new Date(`${day}T00:00:00Z`);
const asDay = (date: Date): Day => date.toISOString().slice(0, 10);

/** The days that can be chosen. It also stops a year that is still being typed. */
export const firstDayAllowed = "2000-01-01";
export const lastDayAllowed = "2099-12-31";

export function isDay(text: unknown): text is Day {
  return (
    typeof text === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(text) &&
    text >= firstDayAllowed &&
    text <= lastDayAllowed &&
    !Number.isNaN(asDate(text).getTime()) &&
    // February 30 would become March 2.
    asDay(asDate(text)) === text
  );
}

export const isMonth = (text: unknown): text is Month => typeof text === "string" && isDay(`${text}-01`);

export const monthOf = (day: Day): Month => day.slice(0, 7);

export function addDays(day: Day, days: number) {
  const date = asDate(day);
  date.setUTCDate(date.getUTCDate() + days);
  return asDay(date);
}

export function addMonths(month: Month, months: number): Month {
  const date = asDate(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return monthOf(asDay(date));
}

/** The weeks that a month touches, from Monday to Sunday. */
export function weeksOf(month: Month) {
  const first = `${month}-01`;
  const monday = addDays(first, -((asDate(first).getUTCDay() + 6) % 7));
  const weeks: Day[][] = [];
  for (let start = monday; start < `${addMonths(month, 1)}-01`; start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(start, index)));
  }
  return weeks;
}

/** What day it is somewhere at some moment. Sweden writes its dates as we store them. */
export const dayIn = (timeZone: string, moment: Date): Day => moment.toLocaleDateString("sv-SE", { timeZone });

export function formatDay(day: Day, locale: string, options: Intl.DateTimeFormatOptions) {
  const language = locale === "es" ? "es-CL" : "en-GB";
  return new Intl.DateTimeFormat(language, { ...options, timeZone: "UTC" }).format(asDate(day));
}
