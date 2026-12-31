"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { isDay } from "@/calendar";
import { calendarAddress, planAddress, viewFrom, viewOf, type CalendarView } from "@/calendar-view";
import { requireMember } from "@/members";
import {
  createIdea,
  createPlan,
  deletePlan,
  editIdea,
  editPlan,
  giveDate,
  sharePlan,
  stopSharingPlan,
  type IdeaDetails,
  type PlanDate,
} from "@/plans";
import { today } from "@/today";

const fields = ["title", "firstDay", "lastDay", "time", "place", "mapUrl", "notes"] as const;

export interface PlanFormState {
  /** What was written, so that a refused form does not lose it. */
  values: Record<(typeof fields)[number], string>;
  sharedWith?: string[];
  problem?: "title" | "days" | "order" | "time" | "map";
}

/** Creates a Plan or, with an id, edits it, which does not change who sees it. */
export async function savePlan(id: string | null, _: PlanFormState, form: FormData): Promise<PlanFormState> {
  const member = await requireMember();
  const { values, sharedWith } = readForm(form);
  const details = readDetails(values);
  if (details.problem) return { values, sharedWith, problem: details.problem };
  const date = readDate(values);
  if (date.problem) return { values, sharedWith, problem: date.problem };

  const plan = { ...details.read, ...date.read };
  if (id === null) await createPlan(member, plan, sharedWith);
  else if (!(await editPlan(member, id, plan))) notFound();
  redirect(calendarAddress(viewOf(plan.firstDay)));
}

/** Creates an Idea or, with an id, edits it, and leads back to the view behind the dialog. */
export async function saveIdea(
  id: string | null,
  view: CalendarView,
  _: PlanFormState,
  form: FormData,
): Promise<PlanFormState> {
  const member = await requireMember();
  const { values, sharedWith } = readForm(form);
  const { read: idea, problem } = readDetails(values);
  if (problem) return { values, sharedWith, problem };

  if (id === null) await createIdea(member, idea, sharedWith);
  else if (!(await editIdea(member, id, idea))) notFound();
  redirect(calendarAddress(await viewBehind(view)));
}

/** Turns an Idea into a Plan. */
export async function saveDate(
  id: string,
  view: CalendarView,
  _: PlanFormState,
  form: FormData,
): Promise<PlanFormState> {
  const member = await requireMember();
  const { values } = readForm(form);
  const { read: date, problem } = readDate(values);
  if (problem) return { values, problem };

  // If someone else has just given it one, the Plan shows it.
  if (!(await giveDate(member, id, date))) redirect(planAddress(id, await viewBehind(view)));
  redirect(calendarAddress(viewOf(date.firstDay)));
}

/** Deletes a Plan or an Idea, and leads back to the view behind the dialog. */
export async function removePlan(id: string, view: CalendarView) {
  const member = await requireMember();
  if (!(await deletePlan(member, id))) notFound();
  redirect(calendarAddress(await viewBehind(view)));
}

export async function share(id: string, person: string) {
  const member = await requireMember();
  if (!(await sharePlan(member, id, person))) notFound();
  revalidatePath("/", "layout");
}

export async function stopSharing(id: string, person: string) {
  const member = await requireMember();
  if (!(await stopSharingPlan(member, id, person))) notFound();
  revalidatePath("/", "layout");
}

/** The view comes from the browser, which may send anything. */
const viewBehind = async (view: CalendarView) => viewFrom(view, await today());

const readForm = (form: FormData) => ({
  values: Object.fromEntries(
    fields.map((name) => [name, String(form.get(name) ?? "").trim()]),
  ) as PlanFormState["values"],
  sharedWith: form.getAll("sharedWith").map(String),
});

// The browser already checks all of what follows, but it can be skipped.
type Reading<T> = { read: T; problem?: undefined } | { read?: undefined; problem: NonNullable<PlanFormState["problem"]> };

function readDate({ firstDay, time, ...values }: PlanFormState["values"]): Reading<PlanDate> {
  const lastDay = values.lastDay || firstDay;
  if (!isDay(firstDay) || !isDay(lastDay)) return { problem: "days" };
  if (lastDay < firstDay) return { problem: "order" };
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { problem: "time" };
  return { read: { firstDay, lastDay, time: time || null } };
}

function readDetails({ title, place, notes, ...values }: PlanFormState["values"]): Reading<IdeaDetails> {
  if (!title) return { problem: "title" };
  const map = values.mapUrl ? URL.parse(values.mapUrl) : null;
  // Others, such as javascript:, would run something when touched.
  if (values.mapUrl && !(map && ["http:", "https:"].includes(map.protocol))) return { problem: "map" };
  return { read: { title, place: place || null, mapUrl: map?.href ?? null, notes: notes || null } };
}
