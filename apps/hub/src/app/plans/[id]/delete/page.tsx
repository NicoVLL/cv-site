import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlanDialog } from "@/components/plan-dialog";
import { Planning } from "@/components/planning";
import { removePlan } from "../../actions";
import { loadPlanPage } from "../plan-page";

export default async function DeletePlanPage(props: PageProps<"/plans/[id]/delete">) {
  const { member, plan, kind, month, back } = await loadPlanPage(props);
  if (!plan.isCreator) notFound();
  const t = await getTranslations("Plan");

  return (
    <>
      <Planning member={member} month={month} day={plan.firstDay ?? undefined} />
      <PlanDialog title={t("deleting", { kind })} back={back}>
        <div className="dialog-body">
          <p>{t("confirmDelete", { title: plan.title })}</p>
        </div>
        <form action={removePlan.bind(null, plan.id, month)}>
          <footer>
            <Link className="quiet-button" href={back} scroll={false}>
              {t("cancel")}
            </Link>
            <button className="button">{t("delete")}</button>
          </footer>
        </form>
      </PlanDialog>
    </>
  );
}
