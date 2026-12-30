import { notFound } from "next/navigation";
import { isMonth, monthOf } from "@/calendar";
import { requireMember } from "@/members";
import { findPlan } from "@/plans";

/** What every page of a Plan needs. Someone else's Plan looks like one that does not exist. */
export async function loadPlanPage(props: Pick<PageProps<"/plans/[id]">, "params" | "searchParams">) {
  const member = await requireMember();
  const plan = (await findPlan(member, (await props.params).id)) ?? notFound();
  const asked = (await props.searchParams).month;
  const month = isMonth(asked) ? asked : monthOf(plan.firstDay);
  const address = (page = "") => `/plans/${plan.id}${page}?month=${month}`;
  return { member, plan, month, back: `/?month=${month}&day=${plan.firstDay}`, address };
}
