"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { assertPermission } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import { actionError, DomainError, type ActionResult } from "@/lib/errors";
import { D } from "@/lib/decimal";
import { nextInvestorCode } from "@/lib/references";
import { parseDateInput } from "@/lib/dates";
import { runFinancialTransaction } from "@/services/transaction";
import {
  postInvestorTransaction,
  reverseInvestorTransaction,
} from "@/services/investor.service";
import {
  createInvestorSchema,
  investorTransactionSchema,
  reverseInvestorTransactionSchema,
  updateInvestorSchema,
} from "@/modules/investors/schemas";

function optional(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function createInvestorAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await assertPermission("investors.manage");
    const data = createInvestorSchema.parse(input);

    const investor = await prisma.$transaction(async (tx) => {
      const code = await nextInvestorCode(tx);
      const created = await tx.investor.create({
        data: {
          code,
          name: data.name,
          phone: data.phone,
          email: optional(data.email),
          address: optional(data.address),
          notes: optional(data.notes),
          status: data.status,
        },
      });

      await writeAuditLog(tx, {
        userId: user.id,
        action: "CREATE",
        entityType: "Investor",
        entityId: created.id,
        description: `Created investor ${created.code} — ${created.name}`,
        after: {
          code: created.code,
          name: created.name,
          phone: created.phone,
          status: created.status,
        },
      });

      return created;
    });

    revalidatePath("/investors");
    revalidatePath("/dashboard");
    return { ok: true, message: "Investor created", id: investor.id };
  } catch (error) {
    return actionError(error);
  }
}

export async function updateInvestorAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await assertPermission("investors.manage");
    const data = updateInvestorSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.investor.findUnique({ where: { id: data.id } });
      if (!existing) throw new DomainError("Investor not found");

      const updated = await tx.investor.update({
        where: { id: data.id },
        data: {
          name: data.name,
          phone: data.phone,
          email: optional(data.email),
          address: optional(data.address),
          notes: optional(data.notes),
          status: data.status,
        },
      });

      await writeAuditLog(tx, {
        userId: user.id,
        action: "UPDATE",
        entityType: "Investor",
        entityId: updated.id,
        description: `Updated investor ${updated.code}`,
        before: {
          name: existing.name,
          phone: existing.phone,
          email: existing.email,
          status: existing.status,
        },
        after: {
          name: updated.name,
          phone: updated.phone,
          email: updated.email,
          status: updated.status,
        },
      });
    });

    revalidatePath("/investors");
    revalidatePath(`/investors/${data.id}`);
    revalidatePath("/investments");
    return { ok: true, message: "Investor updated" };
  } catch (error) {
    return actionError(error);
  }
}

export async function postInvestmentAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await assertPermission("investments.manage");
    const data = investorTransactionSchema.parse(input);
    const transactionDate = parseDateInput(data.transactionDate);

    await runFinancialTransaction(async (tx) => {
      await postInvestorTransaction(tx, {
        investorId: data.investorId,
        financialAccountId: data.financialAccountId,
        kind: data.kind,
        amount: D(data.amount),
        transactionDate,
        description: optional(data.description) ?? undefined,
        createdById: user.id,
      });
    });

    revalidatePath("/investors");
    revalidatePath(`/investors/${data.investorId}`);
    revalidatePath("/investments");
    revalidatePath("/accounts");
    revalidatePath("/ledger");
    revalidatePath("/dashboard");
    return {
      ok: true,
      message: data.kind === "INVESTMENT" ? "Investment recorded" : "Withdrawal recorded",
    };
  } catch (error) {
    return actionError(error);
  }
}

export async function reverseInvestorTransactionAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await assertPermission("investments.manage");
    const data = reverseInvestorTransactionSchema.parse(input);
    const transactionDate = parseDateInput(data.transactionDate);

    await runFinancialTransaction(async (tx) => {
      await reverseInvestorTransaction(tx, {
        transactionId: data.transactionId,
        reversedById: user.id,
        transactionDate,
        reason: data.reason,
      });
    });

    revalidatePath("/investors");
    revalidatePath("/investments");
    revalidatePath("/accounts");
    revalidatePath("/ledger");
    revalidatePath("/audit");
    revalidatePath("/dashboard");
    return { ok: true, message: "Investor transaction reversed" };
  } catch (error) {
    return actionError(error);
  }
}
