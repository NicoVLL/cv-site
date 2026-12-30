"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { isDay, isMonth, monthOf } from "@/calendar";
import { requireMember } from "@/members";
import { createPlan, deletePlan, editPlan, sharePlan, stopSharingPlan, type PlanDetails } from "@/plans";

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
  const values = Object.fromEntries(
    fields.map((name) => [name, String(form.get(name) ?? "").trim()]),
  ) as PlanFormState["values"];
  const { plan, problem } = readPlan(values);
  const sharedWith = form.getAll("sharedWith").map(String);
  if (!plan) return { values, sharedWith, problem };

  if (id === null) await createPlan(member, plan, sharedWith);
  else if (!(await editPlan(member, id, plan))) notFound();
  redirect(`/?month=${monthOf(plan.firstDay)}&day=${plan.firstDay}`);
}

export async function removePlan(id: string, month: string) {
  const member = await requireMember();
  if (!(await deletePlan(member, id))) notFound();
  redirect(isMonth(month) ? `/?month=${month}` : "/");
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

type Reading = { plan: PlanDetails; problem?: undefined } | { plan?: undefined; problem: PlanFormState["problem"] };

/** The browser already checks all of this, but it can be skipped. */
function readPlan(values: PlanFormState["values"]): Reading {
  const { title, firstDay, time, place, notes } = values;
  const lastDay = values.lastDay || firstDay;
  if (!title) return { problem: "title" };
  if (!isDay(firstDay) || !isDay(lastDay)) return { problem: "days" };
  if (lastDay < firstDay) return { problem: "order" };
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { problem: "time" };
  const map = values.mapUrl ? URL.parse(values.mapUrl) : null;
  // Others, such as javascript:, would run something when touched.
  if (values.mapUrl && !(map && ["http:", "https:"].includes(map.protocol))) return { problem: "map" };
  return {
    plan: { title, firstDay, lastDay, time: time || null, place: place || null, mapUrl: map?.href ?? null, notes: notes || null },
  };
}
