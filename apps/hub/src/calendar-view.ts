import { isDay, isMonth, monthOf, weeksOf, type Month } from "./calendar";
import type { Day } from "./plans";

/**
 * What the calendar shows: a month and the day selected in it, which can be one
 * of another month that shows in its weeks. It stays behind every dialog, and
 * closing the dialog leads back to it.
 */
export interface CalendarView {
  month: Month;
  /** On a phone, the day whose Plans are listed. */
  day: Day;
}

/**
 * The view that an address asks for. What is missing or makes no sense comes from
 * the other day, except when the month is another one, which starts on the 1st.
 */
export function viewFrom(asked: { month?: unknown; day?: unknown }, otherwise: Day): CalendarView {
  const day = isDay(asked.day) ? asked.day : otherwise;
  const month = isMonth(asked.month) ? asked.month : monthOf(day);
  const days = weeksOf(month).flat();
  return { month, day: [day, otherwise].find((one) => days.includes(one)) ?? `${month}-01` };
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
