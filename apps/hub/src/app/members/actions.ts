"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { changeRole, inviteMember, removeMember, roles } from "@/members";

function roleIn(form: FormData) {
  const role = roles.find((name) => name === form.get("role"));
  if (!role) throw new Error("That is not a Role.");
  return role;
}

export async function invite(form: FormData) {
  await inviteMember(String(form.get("email")), roleIn(form));
  revalidatePath("/members");
}

export async function change(id: string, form: FormData) {
  await changeRole(id, roleIn(form));
  revalidatePath("/members");
}

/** The number is the one in the warning. If it is no longer true, there is another warning. */
export async function remove(id: string, unshared: number) {
  if (!(await removeMember(id, unshared))) redirect(`/members/${encodeURIComponent(id)}/remove?changed`);
  revalidatePath("/members");
  redirect("/members");
}
