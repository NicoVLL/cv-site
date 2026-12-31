import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { planAddress } from "@/calendar-view";
import { PageDialog } from "@/components/page-dialog";
import { PlanForm } from "@/components/plan-form";
import { Planning } from "@/components/planning";
import { saveDate } from "../../actions";
import { loadPlanPage } from "../plan-page";

/** Gives an Idea the date that turns it into a Plan. */
export default async function GiveDatePage(props: PageProps<"/plans/[id]/date">) {
  const { member, plan, kind, view } = await loadPlanPage(props);
  const back = planAddress(plan.id, view);
  if (kind === "plan") redirect(back);
  const t = await getTranslations("Plan");

  return (
    <>
      <Planning member={member} view={view} />
      <PageDialog title={t("giveDate")} back={back}>
        <PlanForm
          kind="date"
          save={saveDate.bind(null, plan.id, view)}
          initial={{ title: plan.title, firstDay: "", lastDay: "", time: "", place: "", mapUrl: "", notes: "" }}
          back={back}
        />
      </PageDialog>
    </>
  );
}
