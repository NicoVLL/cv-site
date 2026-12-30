import { getTranslations } from "next-intl/server";
import { PlanDialog } from "@/components/plan-dialog";
import { PlanForm } from "@/components/plan-form";
import { Planning } from "@/components/planning";
import { savePlan } from "../../actions";
import { loadPlanPage } from "../plan-page";

export default async function EditPlanPage(props: PageProps<"/plans/[id]/edit">) {
  const { member, plan, month, address } = await loadPlanPage(props);
  const t = await getTranslations("Plan");

  return (
    <>
      <Planning member={member} month={month} day={plan.firstDay} />
      <PlanDialog title={t("editing")} back={address()}>
        <PlanForm
          save={savePlan.bind(null, plan.id)}
          initial={{
            title: plan.title,
            firstDay: plan.firstDay,
            lastDay: plan.lastDay === plan.firstDay ? "" : plan.lastDay,
            time: plan.time ?? "",
            place: plan.place ?? "",
            mapUrl: plan.mapUrl ?? "",
            notes: plan.notes ?? "",
          }}
          back={address()}
        />
      </PlanDialog>
    </>
  );
}
