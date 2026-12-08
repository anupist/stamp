"use server";

import { revalidatePath } from "next/cache";
import { D } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { assertPermission } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import { DomainError, actionError, type ActionResult } from "@/lib/errors";
import { parseDateInput } from "@/lib/dates";
import { postTransfer } from "@/services/financial.service";
import { runFinancialTransaction } from "@/services/transaction";
import {
  createAccountSchema,
  transferSchema,
  updateAccountSchema,
} from "@/modules/accounts/schemas";

export async function createAccountAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await assertPermission("accounts.manage");
    const data = createAccountSchema.parse(input);

    const account = await prisma.$transaction(async (tx) => {
      const duplicate = await tx.financialAccount.findUnique({ where: { code: data.code } });
      if (duplicate) {
        throw new DomainError("An account with this code already exists", {
          fieldErrors: { code: ["This code is already used"] },
        });
      }

      const opening = D(data.openingBalance);
      const created = await tx.financialAccount.create({
        data: {
          name: data.name,
          code: data.code,
          type: data.type,
          accountNumber: data.accountNumber,
          bankName: data.bankName,
          notes: data.notes,
          openingBalance: opening,
          currentBalance: opening,
        },
      });

      await writeAuditLog(tx, {
        userId: user.id,
        action: "CREATE",
        entityType: "FinancialAccount",
        entityId: created.id,
        description: `Created financial account ${created.code} (${created.name})`,
        after: {
          code: created.code,
          name: created.name,
          type: created.type,
          openingBalance: created.openingBalance.toString(),
        },
      });

      return created;
    });

    revalidatePath("/accounts");
    revalidatePath("/dashboard");
    return { ok: true, message: "Account created", id: account.id };
  } catch (error) {
    return actionError(error);
  }
}

export async function updateAccountAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await assertPermission("accounts.manage");
    const data = updateAccountSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.financialAccount.findUnique({ where: { id: data.id } });
      if (!existing) throw new DomainError("Account not found");

      const updated = await tx.financialAccount.update({
        where: { id: data.id },
        data: {
          name: data.name,
          type: data.type,
          accountNumber: data.accountNumber,
          bankName: data.bankName,
          notes: data.notes,
          isActive: data.isActive,
        },
      });

      await writeAuditLog(tx, {
        userId: user.id,
        action: "UPDATE",
        entityType: "FinancialAccount",
        entityId: updated.id,
        description: `Updated financial account ${updated.code}`,
        before: {
          name: existing.name,
          type: existing.type,
          accountNumber: existing.accountNumber,
          bankName: existing.bankName,
          isActive: existing.isActive,
        },
        after: {
          name: updated.name,
          type: updated.type,
          accountNumber: updated.accountNumber,
          bankName: updated.bankName,
          isActive: updated.isActive,
        },
      });
    });

    revalidatePath("/accounts");
    revalidatePath(`/accounts/${data.id}`);
    return { ok: true, message: "Account updated" };
  } catch (error) {
    return actionError(error);
  }
}

export async function transferAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await assertPermission("accounts.manage");
    const data = transferSchema.parse(input);
    const date = parseDateInput(data.transactionDate);

    await runFinancialTransaction(async (tx) => {
      const result = await postTransfer(tx, {
        fromAccountId: data.fromAccountId,
        toAccountId: data.toAccountId,
        amount: D(data.amount),
        transactionDate: date,
        description: data.description,
        createdById: user.id,
      });

      await writeAuditLog(tx, {
        userId: user.id,
        action: "CREATE",
        entityType: "FinancialTransaction",
        entityId: result.transferGroupId,
        description: `Transferred ৳${data.amount} between accounts`,
        after: {
          transferGroupId: result.transferGroupId,
          fromAccountId: data.fromAccountId,
          toAccountId: data.toAccountId,
          amount: data.amount,
        },
      });
    });

    revalidatePath("/accounts");
    revalidatePath("/ledger");
    revalidatePath("/dashboard");
    return { ok: true, message: "Transfer completed" };
  } catch (error) {
    return actionError(error);
  }
}
