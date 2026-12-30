import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { addMonths, formatDay, isDay, isMonth, monthOf, weeksOf } from "@/calendar";
import type { Member } from "@/members";
import { pendingIdeas, plansBetween, upcomingPlans, type Day, type Plan } from "@/plans";
import { today as findToday } from "@/today";
import { BackupNotice } from "./backup-notice";
import { LockIcon, NextIcon, PlusIcon, PreviousIcon } from "./icons";
import { PlanList, planAddress } from "./plan-list";

type Parameter = string | string[] | undefined;

/** The month with its Plans, what comes next and the Ideas. Dialogs open on top of it. */
export async function Planning(props: { member: Member; month?: Parameter; day?: Parameter }) {
  const { member } = props;
  const t = await getTranslations("Planning");
  const locale = await getLocale();
  const today = await findToday();

  const month = isMonth(props.month) ? props.month : monthOf(isDay(props.day) ? props.day : today);
  const weeks = weeksOf(month);
  const [firstDay, lastDay] = [weeks[0]![0]!, weeks.at(-1)!.at(-1)!];
  const [plans, upcoming, ideas] = await Promise.all([
    plansBetween(member, firstDay, lastDay),
    upcomingPlans(member, today),
    pendingIdeas(member),
  ]);

  const isShown = (day: Day) => day >= firstDay && day <= lastDay;
  // On a phone, the day whose Plans are listed.
  const selected =
    isDay(props.day) && isShown(props.day) ? props.day : monthOf(today) === month ? today : `${month}-01`;
  const plansOn = (day: Day) => plans.filter((plan) => plan.firstDay <= day && plan.lastDay >= day);
  const longDay = (day: Day) => formatDay(day, locale, { weekday: "long", day: "numeric", month: "long" });

  return (
    <main className="frame planning">
      <section className="calendar" aria-labelledby="month">
        <header>
          <Link className="quiet-button" href="/">
            {t("today")}
          </Link>
          <Link className="icon-button" href={`/?month=${addMonths(month, -1)}`} aria-label={t("previousMonth")}>
            <PreviousIcon />
          </Link>
          <Link className="icon-button" href={`/?month=${addMonths(month, 1)}`} aria-label={t("nextMonth")}>
            <NextIcon />
          </Link>
          <h1 id="month">{formatDay(`${month}-01`, locale, { month: "long", year: "numeric" })}</h1>
          <Link className="button" href={`/plans/new?day=${selected}`} scroll={false} aria-label={t("newPlan")}>
            <PlusIcon />
            <span className="wide-only">{t("newPlan")}</span>
          </Link>
        </header>

        <div className="weekdays" aria-hidden>
          {weeks[0]!.map((day) => (
            <span key={day}>{formatDay(day, locale, { weekday: "short" })}</span>
          ))}
        </div>
        <div className="weeks">
          {weeks.map((week) => (
            <div key={week[0]} className="week">
              <div className="days">
                {week.map((day) => {
                  const dots = plansOn(day);
                  const number = (
                    <span className="number" data-today={day === today ? today : undefined}>
                      {Number(day.slice(8))}
                    </span>
                  );
                  return (
                    <div key={day} className={monthOf(day) === month ? "day" : "day outside"}>
                      <Link
                        className="wide-only"
                        href={`/plans/new?day=${day}`}
                        scroll={false}
                        prefetch={false}
                        aria-label={t("newPlanOn", { day: longDay(day) })}
                      >
                        {number}
                      </Link>
                      <Link
                        className="phone-only"
                        href={`/?month=${month}&day=${day}`}
                        scroll={false}
                        prefetch={false}
                        aria-current={day === selected ? "date" : undefined}
                        aria-label={t("dayWithPlans", { day: longDay(day), count: dots.length })}
                      >
                        {number}
                        <span className="dots">
                          {dots.slice(0, 3).map((plan) => (
                            <i key={plan.id} className={plan.sharedWith.length ? "shared" : undefined} />
                          ))}
                        </span>
                      </Link>
                    </div>
                  );
                })}
              </div>
              <div className="plans wide-only">
                {plans
                  .filter((plan) => plan.firstDay <= week[6]! && plan.lastDay >= week[0]!)
                  .map((plan) => (
                    <PlanInWeek key={plan.id} plan={plan} week={week} month={month} onlyYou={t("onlyYou")} />
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <aside className="side">
        <BackupNotice member={member} />
        <section className="phone-only" aria-labelledby="selected-day">
          <h2 id="selected-day">{longDay(selected)}</h2>
          {plansOn(selected).length ? (
            <PlanList plans={plansOn(selected)} member={member} today={today} month={month} isOfOneDay />
          ) : (
            <p className="secondary">{t("nothingThatDay")}</p>
          )}
        </section>
        <section aria-labelledby="upcoming">
          <h2 id="upcoming">{t("upcoming")}</h2>
          {upcoming.length ? (
            <PlanList plans={upcoming} member={member} today={today} month={month} />
          ) : (
            <p className="secondary">{t("nothingUpcoming")}</p>
          )}
        </section>
        <section aria-labelledby="ideas">
          <header>
            <h2 id="ideas">{t("ideas")}</h2>
            <Link className="icon-button" href={`/ideas/new?month=${month}`} scroll={false} aria-label={t("newIdea")}>
              <PlusIcon />
            </Link>
          </header>
          {ideas.length ? (
            <PlanList plans={ideas} member={member} today={today} month={month} />
          ) : (
            <p className="secondary">{t("noIdeas")}</p>
          )}
        </section>
        <Link href="/plans/past">{t("past")}</Link>
      </aside>
    </main>
  );
}

/**
 * A dot, the time and the title; or a bar, if the Plan lasts several days. Blue
 * is shared, and grey with a lock is private.
 */
function PlanInWeek({ plan, week, month, onlyYou }: { plan: Plan; week: Day[]; month: string; onlyYou: string }) {
  const isLong = plan.lastDay !== plan.firstDay;
  const start = week.findIndex((day) => day >= plan.firstDay);
  const isShared = plan.sharedWith.length > 0;
  const end = week.findLastIndex((day) => day <= plan.lastDay);
  return (
    <Link
      className={["plan", isLong && "long", isShared && "shared"].filter(Boolean).join(" ")}
      href={planAddress(plan, month)}
      scroll={false}
      prefetch={false}
      title={plan.title}
      style={{ gridColumn: `${start + 1} / ${end + 2}` }}
    >
      {!isShared && <LockIcon label={onlyYou} />} {!isLong && plan.time && <time>{plan.time}</time>}{" "}
      <span>{plan.title}</span>
    </Link>
  );
}
