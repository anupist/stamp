"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { assertPermission } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import { actionError, DomainError, type ActionResult } from "@/lib/errors";
import { D } from "@/lib/decimal";
import { parseDateInput } from "@/lib/dates";
import { runFinancialTransaction } from "@/services/transaction";
import {
  postStockAdjustment,
  reverseStockAdjustment,
} from "@/services/adjustment.service";
import {
  createStampCategorySchema,
  stockAdjustmentSchema,
  updateStampCategorySchema,
} from "@/modules/stamps/schemas";

function optional(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function createStampCategoryAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await assertPermission("stamps.manage");
    const data = createStampCategorySchema.parse(input);

    const category = await prisma.$transaction(async (tx) => {
      const duplicate = await tx.stampCategory.findUnique({ where: { code: data.code } });
      if (duplicate) {
        throw new DomainError("A stamp category with this code already exists", {
          fieldErrors: { code: ["This code is already used"] },
        });
      }
      const created = await tx.stampCategory.create({
        data: {
          code: data.code,
          name: data.name,
          description: optional(data.description),
          unit: data.unit,
          reorderLevel: data.reorderLevel,
          isActive: data.isActive,
        },
      });
      await tx.inventoryBalance.create({ data: { stampCategoryId: created.id } });
      await writeAuditLog(tx, {
        userId: user.id,
        action: "CREATE",
        entityType: "StampCategory",
        entityId: created.id,
        description: `Created stamp category ${created.code} — ${created.name}`,
        after: {
          code: created.code,
          name: created.name,
          unit: created.unit,
          reorderLevel: created.reorderLevel,
        },
      });
      return created;
    });

    revalidatePath("/stamps");
    revalidatePath("/inventory");
    revalidatePath("/dashboard");
    return { ok: true, message: "Stamp category created", id: category.id };
  } catch (error) {
    return actionError(error);
  }
}

export async function updateStampCategoryAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await assertPermission("stamps.manage");
    const data = updateStampCategorySchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.stampCategory.findUnique({ where: { id: data.id } });
      if (!existing) throw new DomainError("Stamp category not found");
      const updated = await tx.stampCategory.update({
        where: { id: data.id },
        data: {
          name: data.name,
          description: optional(data.description),
          unit: data.unit,
          reorderLevel: data.reorderLevel,
          isActive: data.isActive,
        },
      });
      await writeAuditLog(tx, {
        userId: user.id,
        action: "UPDATE",
        entityType: "StampCategory",
        entityId: updated.id,
        description: `Updated stamp category ${updated.code}`,
        before: {
          name: existing.name,
          description: existing.description,
          unit: existing.unit,
          reorderLevel: existing.reorderLevel,
          isActive: existing.isActive,
        },
        after: {
          name: updated.name,
          description: updated.description,
          unit: updated.unit,
          reorderLevel: updated.reorderLevel,
          isActive: updated.isActive,
        },
      });
    });

    revalidatePath("/stamps");
    revalidatePath(`/stamps/${data.id}`);
    revalidatePath("/inventory");
    return { ok: true, message: "Stamp category updated" };
  } catch (error) {
    return actionError(error);
  }
}

export async function createStockAdjustmentAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await assertPermission("inventory.manage");
    const data = stockAdjustmentSchema.parse(input);
    const adjustmentDate = parseDateInput(data.adjustmentDate);

    const adjustment = await runFinancialTransaction((tx) =>
      postStockAdjustment(tx, {
        stampCategoryId: data.stampCategoryId,
        type: data.type,
        quantity: data.quantity,
        unitCost: D(data.unitCost),
        reason: data.reason,
        adjustmentDate,
        createdById: user.id,
      }),
    );

    revalidatePath("/inventory");
    revalidatePath("/stamps");
    revalidatePath(`/stamps/${data.stampCategoryId}`);
    revalidatePath("/dashboard");
    return { ok: true, message: `Stock adjustment ${adjustment.reference} recorded` };
  } catch (error) {
    return actionError(error);
  }
}

export async function reverseStockAdjustmentAction(input: {
  adjustmentId: string;
}): Promise<ActionResult> {
  try {
    const user = await assertPermission("inventory.manage");

    await runFinancialTransaction((tx) =>
      reverseStockAdjustment(tx, {
        adjustmentId: input.adjustmentId,
        reversedById: user.id,
      }),
    );

    revalidatePath("/inventory");
    revalidatePath("/audit");
    revalidatePath("/dashboard");
    return { ok: true, message: "Stock adjustment reversed" };
  } catch (error) {
    return actionError(error);
  }
}
