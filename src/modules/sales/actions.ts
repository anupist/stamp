"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/session";
import { actionError, type ActionResult } from "@/lib/errors";
import { D } from "@/lib/decimal";
import { parseDateInput } from "@/lib/dates";
import { runFinancialTransaction } from "@/services/transaction";
import { postSale, reverseSale } from "@/services/sale.service";
import {
  createSaleSchema,
  reverseSaleSchema,
} from "@/modules/sales/schemas";

export async function createSaleAction(
  input: unknown,
): Promise<ActionResult<{ id: string; reference: string }>> {
  try {
    const user = await assertPermission("sales.manage");
    const data = createSaleSchema.parse(input);
    const saleDate = parseDateInput(data.saleDate);

    const sale = await runFinancialTransaction(async (tx) =>
      postSale(tx, {
        customerName: data.customerName,
        customerPhone: data.customerPhone ?? null,
        saleDate,
        financialAccountId: data.financialAccountId,
        notes: data.notes ?? null,
        items: data.items.map((item) => ({
          stampCategoryId: item.stampCategoryId,
          quantity: item.quantity,
          unitPrice: D(item.unitPrice),
        })),
        createdById: user.id,
      }),
    );

    revalidatePath("/sales");
    revalidatePath("/inventory");
    revalidatePath("/stamps");
    revalidatePath("/accounts");
    revalidatePath("/ledger");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return {
      ok: true,
      message: `Sale ${sale.sale.reference} recorded`,
      id: sale.sale.id,
      reference: sale.sale.reference,
    };
  } catch (error) {
    return actionError(error);
  }
}

export async function reverseSaleAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await assertPermission("sales.manage");
    const data = reverseSaleSchema.parse(input);

    await runFinancialTransaction(async (tx) =>
      reverseSale(tx, {
        saleId: data.saleId,
        reason: data.reason,
        reversedById: user.id,
      }),
    );

    revalidatePath("/sales");
    revalidatePath(`/sales/${data.saleId}`);
    revalidatePath("/inventory");
    revalidatePath("/stamps");
    revalidatePath("/accounts");
    revalidatePath("/ledger");
    revalidatePath("/audit");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return { ok: true, message: "Sale reversed" };
  } catch (error) {
    return actionError(error);
  }
}
