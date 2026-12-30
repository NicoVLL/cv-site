import { getTranslations } from "next-intl/server";
import { isMonth, monthOf } from "@/calendar";
import { PageDialog } from "@/components/page-dialog";
import { PlanForm } from "@/components/plan-form";
import { Planning } from "@/components/planning";
import { requireMember } from "@/members";
import { peopleToShareWith } from "@/plans";
import { today } from "@/today";
import { saveIdea } from "../../plans/actions";

export default async function NewIdeaPage({ searchParams }: PageProps<"/ideas/new">) {
  const member = await requireMember();
  const t = await getTranslations("Plan");
  const asked = (await searchParams).month;
  const month = isMonth(asked) ? asked : monthOf(await today());
  const back = `/?month=${month}`;

  return (
    <>
      <Planning member={member} month={month} />
      <PageDialog title={t("new", { kind: "idea" })} back={back}>
        <PlanForm
          kind="idea"
          save={saveIdea.bind(null, null, month)}
          initial={{ title: "", firstDay: "", lastDay: "", time: "", place: "", mapUrl: "", notes: "" }}
          back={back}
          people={await peopleToShareWith(member)}
        />
      </PageDialog>
    </>
  );
}
