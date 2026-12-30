import { getTranslations } from "next-intl/server";
import { PageDialog } from "@/components/page-dialog";
import { PlanForm } from "@/components/plan-form";
import { Planning } from "@/components/planning";
import { saveIdea, savePlan } from "../../actions";
import { loadPlanPage } from "../plan-page";

export default async function EditPlanPage(props: PageProps<"/plans/[id]/edit">) {
  const { member, plan, kind, month, address } = await loadPlanPage(props);
  const t = await getTranslations("Plan");

  return (
    <>
      <Planning member={member} month={month} day={plan.firstDay ?? undefined} />
      <PageDialog title={t("editing", { kind })} back={address()}>
        <PlanForm
          kind={kind}
          save={kind === "idea" ? saveIdea.bind(null, plan.id, month) : savePlan.bind(null, plan.id)}
          initial={{
            title: plan.title,
            firstDay: plan.firstDay ?? "",
            lastDay: plan.lastDay === plan.firstDay ? "" : (plan.lastDay ?? ""),
            time: plan.time ?? "",
            place: plan.place ?? "",
            mapUrl: plan.mapUrl ?? "",
            notes: plan.notes ?? "",
          }}
          back={address()}
        />
      </PageDialog>
    </>
  );
}
