import { getTranslations } from "next-intl/server";
import { isDay, monthOf } from "@/calendar";
import { PageDialog } from "@/components/page-dialog";
import { PlanForm } from "@/components/plan-form";
import { Planning } from "@/components/planning";
import { peopleToShareWith } from "@/plans";
import { requireMember } from "@/session";
import { today } from "@/today";
import { savePlan } from "../actions";

export default async function NewPlanPage({ searchParams }: PageProps<"/plans/new">) {
  const member = await requireMember();
  const t = await getTranslations("Plan");
  const asked = (await searchParams).day;
  const day = isDay(asked) ? asked : await today();
  const back = `/?month=${monthOf(day)}&day=${day}`;

  return (
    <>
      <Planning member={member} day={day} />
      <PageDialog title={t("new", { kind: "plan" })} back={back}>
        <PlanForm
          kind="plan"
          save={savePlan.bind(null, null)}
          initial={{ title: "", firstDay: day, lastDay: "", time: "", place: "", mapUrl: "", notes: "" }}
          back={back}
          people={await peopleToShareWith(member)}
        />
      </PageDialog>
    </>
  );
}
