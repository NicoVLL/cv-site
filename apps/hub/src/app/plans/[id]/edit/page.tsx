import { getTranslations } from "next-intl/server";
import { planAddress } from "@/calendar-view";
import { PageDialog } from "@/components/page-dialog";
import { PlanForm } from "@/components/plan-form";
import { Planning } from "@/components/planning";
import { saveIdea, savePlan } from "../../actions";
import { loadPlanPage } from "../plan-page";

export default async function EditPlanPage(props: PageProps<"/plans/[id]/edit">) {
  const { member, plan, kind, view } = await loadPlanPage(props);
  const back = planAddress(plan.id, view);
  const t = await getTranslations("Plan");

  return (
    <>
      <Planning member={member} view={view} />
      <PageDialog title={t("editing", { kind })} back={back}>
        <PlanForm
          kind={kind}
          save={kind === "idea" ? saveIdea.bind(null, plan.id, view) : savePlan.bind(null, plan.id)}
          initial={{
            title: plan.title,
            firstDay: plan.firstDay ?? "",
            lastDay: plan.lastDay === plan.firstDay ? "" : (plan.lastDay ?? ""),
            time: plan.time ?? "",
            place: plan.place ?? "",
            mapUrl: plan.mapUrl ?? "",
            notes: plan.notes ?? "",
          }}
          back={back}
        />
      </PageDialog>
    </>
  );
}
