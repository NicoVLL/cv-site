import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { PageDialog } from "@/components/page-dialog";
import { PlanForm } from "@/components/plan-form";
import { Planning } from "@/components/planning";
import { saveDate } from "../../actions";
import { loadPlanPage } from "../plan-page";

/** Gives an Idea the date that turns it into a Plan. */
export default async function GiveDatePage(props: PageProps<"/plans/[id]/date">) {
  const { member, plan, kind, month, address } = await loadPlanPage(props);
  if (kind === "plan") redirect(address());
  const t = await getTranslations("Plan");

  return (
    <>
      <Planning member={member} month={month} />
      <PageDialog title={t("giveDate")} back={address()}>
        <PlanForm
          kind="date"
          save={saveDate.bind(null, plan.id)}
          initial={{ title: plan.title, firstDay: "", lastDay: "", time: "", place: "", mapUrl: "", notes: "" }}
          back={address()}
        />
      </PageDialog>
    </>
  );
}
