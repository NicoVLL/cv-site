import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { formatDay, type Month } from "@/calendar";
import type { Member } from "@/members";
import type { Day, Idea, Plan } from "@/plans";
import { listNames, othersIn } from "./people";

const yearOf = (day: Day) => day.slice(0, 4);

/** When a Plan is. The year is said once, and only if it is not the current one. */
export function whenIs({ firstDay, lastDay, time }: Plan, locale: string, today: Day) {
  const format = (day: Day, withYear: boolean) =>
    formatDay(day, locale, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: withYear ? "numeric" : undefined,
    });
  const isOneDay = lastDay === firstDay;
  const isOneYear = yearOf(lastDay) === yearOf(firstDay);
  const inOtherYear = !isOneYear || yearOf(firstDay) !== yearOf(today);
  const start = format(firstDay, inOtherYear && (isOneDay || !isOneYear)) + (time ? `, ${time}` : "");
  return isOneDay ? start : `${start} – ${format(lastDay, inOtherYear)}`;
}

interface Props {
  plans: (Plan | Idea)[];
  /** Whoever is looking at them. */
  member: Member;
  today: Day;
  month?: Month;
  /** Set when the day is already said above the list, so it is not repeated. */
  isOfOneDay?: boolean;
}

export async function PlanList({ plans, member, today, month, isOfOneDay }: Props) {
  const locale = await getLocale();
  const t = await getTranslations("Planning");
  const details = (plan: Plan | Idea) => {
    const others = othersIn(plan, member);
    // An Idea has none, and the other is already said.
    const omitsDay = plan.firstDay === null || (isOfOneDay && plan.firstDay === plan.lastDay);
    return [
      ...(omitsDay ? [plan.time, plan.place] : [whenIs(plan, locale, today)]),
      others.length > 0 && t("with", { names: listNames(others, locale) }),
    ]
      .filter(Boolean)
      .join(" · ");
  };
  return (
    <ul className="plan-list">
      {plans.map((plan) => (
        <li key={plan.id}>
          <Link href={planAddress(plan, month)} scroll={false} prefetch={false}>
            {plan.title}
            {details(plan) && <small className="secondary">{details(plan)}</small>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Where a Plan or an Idea opens. The month is what stays behind it. */
export const planAddress = (plan: Plan | Idea, month?: Month) => `/plans/${plan.id}${month ? `?month=${month}` : ""}`;
