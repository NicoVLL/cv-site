import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { PlanDialog } from "@/components/plan-dialog";
import { whenIs } from "@/components/plan-list";
import { Planning } from "@/components/planning";
import { today } from "@/today";
import { loadPlanPage } from "./plan-page";

export default async function PlanPage(props: PageProps<"/plans/[id]">) {
  const { member, plan, month, back, address } = await loadPlanPage(props);
  const t = await getTranslations("Plan");

  return (
    <>
      <Planning member={member} month={month} />
      <PlanDialog title={t("plan")} back={back}>
        <div className="dialog-body">
          <h2>{plan.title}</h2>
          <dl>
            <dt>{t("when")}</dt>
            <dd>{whenIs(plan, await getLocale(), await today())}</dd>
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
            <dd>{t("onlyYou")}</dd>
          </dl>
        </div>
        <footer>
          <Link className="quiet-button" href={address("/delete")} scroll={false} prefetch={false}>
            {t("delete")}
          </Link>
          <Link className="button" href={address("/edit")} scroll={false} prefetch={false}>
            {t("edit")}
          </Link>
        </footer>
      </PlanDialog>
    </>
  );
}
