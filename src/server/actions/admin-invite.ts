"use server";

import { redirect } from "next/navigation";
import { actionUser } from "@/server/auth";
import { acceptAdminInvite } from "@/server/services/admin-invites";
import { run } from "./result";

/** Accepts an admin invite for the signed-in user, then opens the admin panel. */
export async function acceptAdminInviteAction(token: string) {
  const r = await run(async () => {
    const user = await actionUser();
    await acceptAdminInvite(user, token);
  });
  if (r.ok) redirect("/admin");
  return r;
}
