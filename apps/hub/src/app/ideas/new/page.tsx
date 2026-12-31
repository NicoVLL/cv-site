import { getTranslations } from "next-intl/server";
import { calendarAddress, viewFrom } from "@/calendar-view";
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
  const view = viewFrom(await searchParams, await today());
  const back = calendarAddress(view);

  return (
    <>
      <Planning member={member} view={view} />
      <PageDialog title={t("new", { kind: "idea" })} back={back}>
        <PlanForm
          kind="idea"
          save={saveIdea.bind(null, null, view)}
          initial={{ title: "", firstDay: "", lastDay: "", time: "", place: "", mapUrl: "", notes: "" }}
          back={back}
          people={await peopleToShareWith(member)}
        />
      </PageDialog>
    </>
  );
}
