"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { assertPermission } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import { actionError, DomainError, type ActionResult } from "@/lib/errors";
import { D } from "@/lib/decimal";
import { parseDateInput } from "@/lib/dates";
import { runFinancialTransaction } from "@/services/transaction";
import { postExpense, reverseExpense } from "@/services/expense.service";
import {
  createExpenseSchema,
  expenseCategorySchema,
  reverseExpenseSchema,
} from "@/modules/expenses/schemas";

function optional(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function createExpenseAction(
  input: unknown,
): Promise<ActionResult<{ id: string; reference: string }>> {
  try {
    const user = await assertPermission("expenses.manage");
    const data = createExpenseSchema.parse(input);
    const expenseDate = parseDateInput(data.expenseDate);

    const result = await runFinancialTransaction(async (tx) =>
      postExpense(tx, {
        expenseCategoryId: data.expenseCategoryId,
        description: data.description,
        amount: D(data.amount),
        expenseDate,
        financialAccountId: data.financialAccountId,
        createdById: user.id,
      }),
    );

    revalidatePath("/expenses");
    revalidatePath("/accounts");
    revalidatePath("/ledger");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return {
      ok: true,
      message: `Expense ${result.expense.reference} recorded`,
      id: result.expense.id,
      reference: result.expense.reference,
    };
  } catch (error) {
    return actionError(error);
  }
}

export async function reverseExpenseAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await assertPermission("expenses.manage");
    const data = reverseExpenseSchema.parse(input);

    await runFinancialTransaction(async (tx) =>
      reverseExpense(tx, {
        expenseId: data.expenseId,
        reason: data.reason,
        reversedById: user.id,
      }),
    );

    revalidatePath("/expenses");
    revalidatePath(`/expenses/${data.expenseId}`);
    revalidatePath("/accounts");
    revalidatePath("/ledger");
    revalidatePath("/audit");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return { ok: true, message: "Expense reversed" };
  } catch (error) {
    return actionError(error);
  }
}

export async function createExpenseCategoryAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await assertPermission("expenses.manage");
    const data = expenseCategorySchema.parse(input);

    const category = await prisma.$transaction(async (tx) => {
      const duplicate = await tx.expenseCategory.findUnique({ where: { name: data.name } });
      if (duplicate) {
        throw new DomainError("An expense category with this name already exists", {
          fieldErrors: { name: ["This name is already used"] },
        });
      }
      const created = await tx.expenseCategory.create({
        data: { name: data.name, description: optional(data.description) },
      });
      await writeAuditLog(tx, {
        userId: user.id,
        action: "CREATE",
        entityType: "ExpenseCategory",
        entityId: created.id,
        description: `Created expense category ${created.name}`,
        after: { name: created.name },
      });
      return created;
    });

    revalidatePath("/expenses");
    return { ok: true, message: `Expense category ${category.name} created` };
  } catch (error) {
    return actionError(error);
  }
}
