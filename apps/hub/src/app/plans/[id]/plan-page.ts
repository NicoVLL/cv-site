import { notFound } from "next/navigation";
import { isMonth, monthOf } from "@/calendar";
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
  const asked = (await props.searchParams).month;
  const month = isMonth(asked) ? asked : monthOf(plan.firstDay ?? (await today()));
  const kind = plan.firstDay === null ? ("idea" as const) : ("plan" as const);
  const back = `/?month=${month}` + (plan.firstDay === null ? "" : `&day=${plan.firstDay}`);
  const address = (page = "") => `/plans/${plan.id}${page}?month=${month}`;
  return { member, plan, kind, month, back, address };
}
