import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { planAddress } from "@/calendar-view";
import { PageDialog } from "@/components/page-dialog";
import { Planning } from "@/components/planning";
import { removePlan } from "../../actions";
import { loadPlanPage } from "../plan-page";

export default async function DeletePlanPage(props: PageProps<"/plans/[id]/delete">) {
  const { member, plan, kind, view } = await loadPlanPage(props);
  if (!plan.isCreator) notFound();
  const back = planAddress(plan.id, view);
  const t = await getTranslations("Plan");

  return (
    <>
      <Planning member={member} view={view} />
      <PageDialog title={t("deleting", { kind })} back={back}>
        <div className="dialog-body">
          <p>{t("confirmDelete", { title: plan.title })}</p>
        </div>
        <form action={removePlan.bind(null, plan.id, view)}>
          <footer>
            <Link className="quiet-button" href={back} scroll={false}>
              {t("cancel")}
            </Link>
            <button className="button">{t("delete")}</button>
          </footer>
        </form>
      </PageDialog>
    </>
  );
}
