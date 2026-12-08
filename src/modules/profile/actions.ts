"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { assertUser } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import { actionError, DomainError, type ActionResult } from "@/lib/errors";
import { changePasswordSchema, profileSchema } from "@/modules/profile/schemas";

export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await assertUser();
    const data = profileSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUniqueOrThrow({ where: { id: actor.id } });
      const duplicate = await tx.user.findFirst({
        where: { email: data.email, NOT: { id: actor.id } },
      });
      if (duplicate) {
        throw new DomainError("A user with this email already exists", {
          fieldErrors: { email: ["This email is already registered"] },
        });
      }

      const updated = await tx.user.update({
        where: { id: actor.id },
        data: { name: data.name, email: data.email },
      });

      await writeAuditLog(tx, {
        userId: actor.id,
        action: "UPDATE",
        entityType: "User",
        entityId: updated.id,
        description: `Updated own profile ${updated.email}`,
        before: { name: existing.name, email: existing.email },
        after: { name: updated.name, email: updated.email },
      });
    });

    revalidatePath("/", "layout");
    return { ok: true, message: "Profile updated" };
  } catch (error) {
    return actionError(error);
  }
}

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await assertUser();
    const data = changePasswordSchema.parse(input);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: actor.id } });
    const valid = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!valid) {
      throw new DomainError("Your current password is incorrect", {
        fieldErrors: { currentPassword: ["Your current password is incorrect"] },
      });
    }

    const passwordHash = await bcrypt.hash(data.newPassword, 12);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: actor.id }, data: { passwordHash } });
      await writeAuditLog(tx, {
        userId: actor.id,
        action: "PASSWORD_CHANGE",
        entityType: "User",
        entityId: actor.id,
        description: `User ${user.email} changed their password`,
        after: { email: user.email },
      });
    });

    revalidatePath("/profile");
    return { ok: true, message: "Password changed" };
  } catch (error) {
    return actionError(error);
  }
}
