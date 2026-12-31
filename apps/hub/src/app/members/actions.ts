"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { changeRole, inviteMember, removeMember, roles } from "@/members";
import { requireMember } from "@/session";

function roleIn(form: FormData) {
  const role = roles.find((name) => name === form.get("role"));
  if (!role) throw new Error("That is not a Role.");
  return role;
}

export async function invite(form: FormData) {
  const member = await requireMember();
  if (!(await inviteMember(member, String(form.get("email")), roleIn(form)))) notFound();
  revalidatePath("/members");
}

export async function change(id: string, form: FormData) {
  const member = await requireMember();
  if (!(await changeRole(member, id, roleIn(form)))) notFound();
  revalidatePath("/members");
}

/** The number is the one in the warning. If it is no longer true, there is another warning. */
export async function remove(id: string, unshared: number) {
  const result = await removeMember(await requireMember(), id, unshared);
  if (result === "refused") notFound();
  if (result === "outdated") redirect(`/members/${encodeURIComponent(id)}/remove?changed`);
  revalidatePath("/members");
  redirect("/members");
}
