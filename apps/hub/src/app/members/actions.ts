"use server";

import { revalidatePath } from "next/cache";
import { changeRole, inviteMember, roles } from "@/members";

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
