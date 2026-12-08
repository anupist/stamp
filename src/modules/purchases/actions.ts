"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/session";
import { actionError, type ActionResult } from "@/lib/errors";
import { D } from "@/lib/decimal";
import { parseDateInput } from "@/lib/dates";
import { runFinancialTransaction } from "@/services/transaction";
import { postPurchase, reversePurchase } from "@/services/purchase.service";
import { createPurchaseSchema } from "@/modules/purchases/schemas";

function optional(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function createPurchaseAction(
  input: unknown,
): Promise<ActionResult<{ id: string; reference: string }>> {
  try {
    const user = await assertPermission("purchases.manage");
    const data = createPurchaseSchema.parse(input);
    const purchaseDate = parseDateInput(data.purchaseDate);

    const result = await runFinancialTransaction(async (tx) =>
      postPurchase(tx, {
        supplierName: data.supplierName,
        supplierContact: optional(data.supplierContact),
        purchaseDate,
        financialAccountId: data.financialAccountId,
        notes: optional(data.notes),
        items: data.items.map((item) => ({
          stampCategoryId: item.stampCategoryId,
          quantity: item.quantity,
          unitPrice: D(item.unitPrice),
        })),
        charges: data.charges.map((charge) => ({
          chargeTypeId: charge.chargeTypeId,
          description: optional(charge.description),
          amount: D(charge.amount),
          allocationMethod: charge.allocationMethod,
        })),
        createdById: user.id,
      }),
    );

    revalidatePath("/purchases");
    revalidatePath("/inventory");
    revalidatePath("/stamps");
    revalidatePath("/accounts");
    revalidatePath("/ledger");
    revalidatePath("/dashboard");
    return {
      ok: true,
      message: `Purchase ${result.purchase.reference} recorded`,
      id: result.purchase.id,
      reference: result.purchase.reference,
    };
  } catch (error) {
    return actionError(error);
  }
}

export async function reversePurchaseAction(input: {
  purchaseId: string;
  reason?: string;
}): Promise<ActionResult> {
  try {
    const user = await assertPermission("purchases.manage");

    await runFinancialTransaction(async (tx) =>
      reversePurchase(tx, {
        purchaseId: input.purchaseId,
        reason: input.reason,
        reversedById: user.id,
      }),
    );

    revalidatePath("/purchases");
    revalidatePath(`/purchases/${input.purchaseId}`);
    revalidatePath("/inventory");
    revalidatePath("/stamps");
    revalidatePath("/accounts");
    revalidatePath("/ledger");
    revalidatePath("/audit");
    revalidatePath("/dashboard");
    return { ok: true, message: "Purchase reversed" };
  } catch (error) {
    return actionError(error);
  }
}
