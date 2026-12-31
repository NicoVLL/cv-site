"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { calendarAddress, planAddress, viewFrom, viewOf, type CalendarView } from "@/calendar-view";
import {
  createIdea,
  createPlan,
  deletePlan,
  editIdea,
  editPlan,
  giveDate,
  sharePlan,
  stopSharingPlan,
} from "@/plans";
import { requireMember } from "@/session";
import { today } from "@/today";
import { readDate, readIdea, readPlan, type Written } from "@/written-plan";

/** Creates a Plan or, with an id, edits it, which does not change who sees it. */
export async function savePlan(id: string | null, _: Written, form: FormData): Promise<Written> {
  const member = await requireMember();
  const { written, read: plan } = readPlan(form);
  if (!plan) return written;

  if (id === null) await createPlan(member, plan, written.sharedWith);
  else if (!(await editPlan(member, id, plan))) notFound();
  redirect(calendarAddress(viewOf(plan.firstDay)));
}

/** Creates an Idea or, with an id, edits it, and leads back to the view behind the dialog. */
export async function saveIdea(
  id: string | null,
  view: CalendarView,
  _: Written,
  form: FormData,
): Promise<Written> {
  const member = await requireMember();
  const { written, read: idea } = readIdea(form);
  if (!idea) return written;

  if (id === null) await createIdea(member, idea, written.sharedWith);
  else if (!(await editIdea(member, id, idea))) notFound();
  redirect(calendarAddress(await viewBehind(view)));
}

/** Turns an Idea into a Plan. */
export async function saveDate(
  id: string,
  view: CalendarView,
  _: Written,
  form: FormData,
): Promise<Written> {
  const member = await requireMember();
  const { written, read: date } = readDate(form);
  if (!date) return written;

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
