import { isDay, isMonth, monthOf, weeksOf, type Month } from "./calendar";
import type { Day } from "./plans";

/**
 * What the calendar shows: a month and the day selected in it, which can be one
 * of another month that shows in its weeks. It stays behind every dialog, and
 * closing the dialog leads back to it.
 */
export interface CalendarView {
  month: Month;
  /** Where a new Plan starts and, on a phone, the day whose Plans are listed. */
  day: Day;
}

/**
 * The view that an address asks for. Whatever it lacks, or makes no sense, comes
 * from `otherwise`, or is the 1st if that day is of another month.
 */
export function viewFrom(asked: { month?: unknown; day?: unknown }, otherwise: Day): CalendarView {
  const askedDay = isDay(asked.day) ? asked.day : undefined;
  const month = isMonth(asked.month) ? asked.month : monthOf(askedDay ?? otherwise);
  if (askedDay && weeksOf(month).flat().includes(askedDay)) return { month, day: askedDay };
  return { month, day: monthOf(otherwise) === month ? otherwise : `${month}-01` };
}

/** The month of a day, with that day selected. */
export const viewOf = (day: Day): CalendarView => ({ month: monthOf(day), day });

const asQuery = (view?: CalendarView) => (view ? `?month=${view.month}&day=${view.day}` : "");

/** Without a view, it shows today. */
export const calendarAddress = (view?: CalendarView) => `/${asQuery(view)}`;

/** A new Plan starts on the selected day. */
export const newPlanAddress = (view: CalendarView) => `/plans/new${asQuery(view)}`;

export const newIdeaAddress = (view: CalendarView) => `/ideas/new${asQuery(view)}`;

/** A Plan or an Idea, or one of its dialogs. Without a view, a Plan has its own first day behind it. */
export const planAddress = (id: string, view?: CalendarView, dialog?: "edit" | "date" | "delete") =>
  `/plans/${encodeURIComponent(id)}${dialog ? `/${dialog}` : ""}${asQuery(view)}`;
