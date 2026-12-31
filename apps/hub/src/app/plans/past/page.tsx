import { getTranslations } from "next-intl/server";
import { PlanList } from "@/components/plan-list";
import { pastPlans } from "@/plans";
import { requireMember } from "@/session";
import { today as findToday } from "@/today";

export default async function PastPlansPage() {
  const member = await requireMember();
  const t = await getTranslations("Planning");
  const today = await findToday();
  const plans = await pastPlans(member, today);

  return (
    <main>
      <h1>{t("past")}</h1>
      {plans.length ? <PlanList plans={plans} member={member} today={today} /> : <p className="secondary">{t("nothingPast")}</p>}
    </main>
  );
}
