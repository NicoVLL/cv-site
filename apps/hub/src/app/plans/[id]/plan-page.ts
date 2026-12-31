import { notFound } from "next/navigation";
import { viewFrom } from "@/calendar-view";
import { findPlan } from "@/plans";
import { requireMember } from "@/session";
import { today } from "@/today";

/**
 * What every page of a Plan needs, or of an Idea, which keeps its address when
 * it turns into a Plan. Someone else's looks like one that does not exist.
 */
export async function loadPlanPage(props: Pick<PageProps<"/plans/[id]">, "params" | "searchParams">) {
  const member = await requireMember();
  const plan = (await findPlan(member, (await props.params).id)) ?? notFound();
  const view = viewFrom(await props.searchParams, plan.firstDay ?? (await today()));
  const kind = plan.firstDay === null ? ("idea" as const) : ("plan" as const);
  return { member, plan, kind, view };
}
