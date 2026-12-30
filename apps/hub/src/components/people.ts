import type { Member } from "@/members";
import type { Idea, Plan } from "@/plans";

/** The names of everyone who sees the Plan or Idea, except whoever is looking at it. */
export const othersIn = (plan: Plan | Idea, member: Member) =>
  [plan.creator, ...plan.sharedWith].filter(({ id }) => id !== member.id).map(({ name }) => name);

/** "Vera", "Vera y Leo" or "Vera, Leo e Iris". */
export const listNames = (names: string[], locale: string) => new Intl.ListFormat(locale).format(names);
