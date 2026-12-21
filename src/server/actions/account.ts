"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { AppError, actionUser } from "@/server/auth";
import { db } from "@/server/db";
import { saveUpload } from "@/server/storage";
import { bool, file, run, str, type ActionResult } from "./result";

/** Name and profile photo. The photo goes to Cloudinary (local disk in development). */
export async function updateAccountAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await actionUser();
    const name = z.string().trim().min(2, "Enter your name.").max(60).parse(str(form, "name"));
    const photo = file(form, "photo");
    let image: string | null | undefined;
    if (photo) image = await saveUpload(photo, { folder: "avatars", maxMb: 5 });
    else if (bool(form, "removePhoto")) image = null;
    await db.user.update({ where: { id: user.id }, data: { name, ...(image !== undefined ? { image } : {}) } });
  }, "Profile saved.");
}

const passwordSchema = z
  .object({
    current: z.string(),
    next: z.string().min(8, "Use at least 8 characters.").max(128),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { message: "The two new passwords don't match." });

/** Changes the password, or sets a first one for Google and mobile-number accounts. */
export async function changePasswordAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await actionUser();
    const v = passwordSchema.parse({ current: String(form.get("current") ?? ""), next: String(form.get("next") ?? ""), confirm: String(form.get("confirm") ?? "") });
    const hasPassword = (await db.account.count({ where: { userId: user.id, providerId: "credential" } })) > 0;
    const h = await headers();
    try {
      if (hasPassword) {
        if (!v.current) throw new AppError("Enter your current password.");
        await auth.api.changePassword({
          body: { currentPassword: v.current, newPassword: v.next, revokeOtherSessions: bool(form, "signOutOthers") },
          headers: h,
        });
      } else {
        await auth.api.setPassword({ body: { newPassword: v.next }, headers: h });
      }
    } catch (err) {
      if (err instanceof APIError) {
        const msg = String(err.body?.message ?? "");
        throw new AppError(/invalid password/i.test(msg) ? "Your current password is wrong." : msg || "Couldn't change the password.");
      }
      throw err;
    }
  }, "Password updated.");
}
