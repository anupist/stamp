"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { assertPermission } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import { actionError, DomainError, type ActionResult } from "@/lib/errors";
import {
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
} from "@/modules/users/schemas";

function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function createUserAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await assertPermission("users.manage");
    const data = createUserSchema.parse(input);
    const passwordHash = await hashPassword(data.password);

    const user = await prisma.$transaction(async (tx) => {
      const [duplicateEmail, role] = await Promise.all([
        tx.user.findUnique({ where: { email: data.email } }),
        tx.role.findUnique({ where: { id: data.roleId } }),
      ]);
      if (duplicateEmail) {
        throw new DomainError("A user with this email already exists", {
          fieldErrors: { email: ["This email is already registered"] },
        });
      }
      if (!role) throw new DomainError("The selected role no longer exists");

      const created = await tx.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash,
          roleId: role.id,
          isActive: true,
        },
      });

      await writeAuditLog(tx, {
        userId: actor.id,
        action: "CREATE",
        entityType: "User",
        entityId: created.id,
        description: `Created user ${created.email} with role ${role.name}`,
        after: { name: created.name, email: created.email, role: role.name },
      });

      return created;
    });

    revalidatePath("/users");
    return { ok: true, message: "User created", id: user.id };
  } catch (error) {
    return actionError(error);
  }
}

export async function updateUserAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await assertPermission("users.manage");
    const data = updateUserSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: data.id },
        include: { role: true },
      });
      if (!existing) throw new DomainError("User not found");

      if (data.id === actor.id && !data.isActive) {
        throw new DomainError("You cannot deactivate your own account");
      }
      if (data.id === actor.id && data.roleId !== existing.roleId) {
        throw new DomainError("You cannot change your own role");
      }

      const role = await tx.role.findUnique({ where: { id: data.roleId } });
      if (!role) throw new DomainError("The selected role no longer exists");

      const duplicateEmail = await tx.user.findFirst({
        where: { email: data.email, NOT: { id: data.id } },
      });
      if (duplicateEmail) {
        throw new DomainError("A user with this email already exists", {
          fieldErrors: { email: ["This email is already registered"] },
        });
      }

      const wasAdmin = existing.role.name === "ADMIN" && existing.isActive;
      const willBeAdmin = role.name === "ADMIN" && data.isActive;
      if (wasAdmin && !willBeAdmin) {
        const otherAdmins = await tx.user.count({
          where: {
            id: { not: existing.id },
            isActive: true,
            role: { name: "ADMIN" },
          },
        });
        if (otherAdmins === 0) {
          throw new DomainError("At least one active administrator must remain");
        }
      }

      const updated = await tx.user.update({
        where: { id: data.id },
        data: {
          name: data.name,
          email: data.email,
          roleId: role.id,
          isActive: data.isActive,
        },
      });

      await writeAuditLog(tx, {
        userId: actor.id,
        action: "UPDATE",
        entityType: "User",
        entityId: updated.id,
        description: `Updated user ${updated.email}`,
        before: {
          name: existing.name,
          email: existing.email,
          role: existing.role.name,
          isActive: existing.isActive,
        },
        after: {
          name: updated.name,
          email: updated.email,
          role: role.name,
          isActive: updated.isActive,
        },
      });
    });

    revalidatePath("/users");
    return { ok: true, message: "User updated" };
  } catch (error) {
    return actionError(error);
  }
}

export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await assertPermission("users.manage");
    const data = resetPasswordSchema.parse(input);
    const passwordHash = await hashPassword(data.password);

    await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id: data.id } });
      if (!target) throw new DomainError("User not found");

      await tx.user.update({
        where: { id: target.id },
        data: { passwordHash },
      });

      await writeAuditLog(tx, {
        userId: actor.id,
        action: "PASSWORD_CHANGE",
        entityType: "User",
        entityId: target.id,
        description: `Reset password for ${target.email}`,
        after: { email: target.email, resetBy: actor.email },
      });
    });

    revalidatePath("/users");
    return { ok: true, message: "Password reset" };
  } catch (error) {
    return actionError(error);
  }
}
