import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { calendarAddress, planAddress } from "@/calendar-view";
import { PageDialog } from "@/components/page-dialog";
import { listNames, othersIn } from "@/components/people";
import { whenIs } from "@/components/plan-list";
import { Planning } from "@/components/planning";
import { peopleToShareWith } from "@/plans";
import { today } from "@/today";
import { share, stopSharing } from "../actions";
import { loadPlanPage } from "./plan-page";

export default async function PlanPage(props: PageProps<"/plans/[id]">) {
  const { member, plan, kind, view } = await loadPlanPage(props);
  const t = await getTranslations("Plan");
  const locale = await getLocale();
  const others = othersIn(plan, member);
  const people = plan.isCreator ? await peopleToShareWith(member) : [];
  const isSharedWith = (person: string) => plan.sharedWith.some(({ id }) => id === person);

  return (
    <>
      <Planning member={member} view={view} />
      <PageDialog title={t("kind", { kind })} back={calendarAddress(view)}>
        <div className="dialog-body">
          <h2>{plan.title}</h2>
          <dl>
            {plan.firstDay !== null && (
              <>
                <dt>{t("when")}</dt>
                <dd>{whenIs(plan, locale, await today())}</dd>
              </>
            )}
            {(plan.place || plan.mapUrl) && (
              <>
                <dt>{t("place")}</dt>
                <dd>
                  {plan.place && <p>{plan.place}</p>}
                  {plan.mapUrl && (
                    <a href={plan.mapUrl} target="_blank" rel="noopener noreferrer">
                      {t("openMap")}
                    </a>
                  )}
                </dd>
              </>
            )}
            {plan.notes && (
              <>
                <dt>{t("notes")}</dt>
                <dd className="notes">{plan.notes}</dd>
              </>
            )}
            <dt>{t("visibleTo")}</dt>
            <dd>{others.length ? listNames([t("you"), ...others], locale) : t("onlyYou")}</dd>
            {!plan.isCreator && (
              <>
                <dt>{t("createdBy", { kind })}</dt>
                <dd>{plan.creator.name}</dd>
              </>
            )}
          </dl>
          {people.length > 0 && (
            <section aria-labelledby="share">
              <h3 id="share" className="secondary small">
                {t("share")}
              </h3>
              <ul className="people">
                {people.map(({ id, name }) => (
                  <li key={id}>
                    {name}
                    <form action={(isSharedWith(id) ? stopSharing : share).bind(null, plan.id, id)}>
                      <button
                        className="quiet-button"
                        aria-label={t(isSharedWith(id) ? "stopSharingWith" : "shareWith", { name })}
                      >
                        {t(isSharedWith(id) ? "stopSharing" : "shareAction")}
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <footer>
          {plan.isCreator && (
            <Link className="quiet-button" href={planAddress(plan.id, view, "delete")} scroll={false} prefetch={false}>
              {t("delete")}
            </Link>
          )}
          <Link
            className={kind === "idea" ? "quiet-button" : "button"}
            href={planAddress(plan.id, view, "edit")}
            scroll={false}
            prefetch={false}
          >
            {t("edit")}
          </Link>
          {kind === "idea" && (
            <Link className="button" href={planAddress(plan.id, view, "date")} scroll={false} prefetch={false}>
              {t("giveDate")}
            </Link>
          )}
        </footer>
      </PageDialog>
    </>
  );
}
