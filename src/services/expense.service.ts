import { Prisma } from "@prisma/client";
import { round2 } from "@/lib/decimal";
import { DomainError } from "@/lib/errors";
import { nextReference } from "@/lib/references";
import { writeAuditLog } from "@/lib/audit";
import { lockAccount } from "@/services/transaction";
import { postEntry, reverseEntry } from "@/services/financial.service";

export type PostExpenseInput = {
  expenseCategoryId: string;
  description: string;
  amount: Prisma.Decimal;
  expenseDate: Date;
  financialAccountId: string;
  createdById: string;
};

export async function postExpense(tx: Prisma.TransactionClient, input: PostExpenseInput) {
  const category = await tx.expenseCategory.findUnique({
    where: { id: input.expenseCategoryId },
  });
  if (!category) throw new DomainError("Expense category not found");
  if (!category.isActive) throw new DomainError("This expense category is inactive");

  const account = await lockAccount(tx, input.financialAccountId);
  if (!account.isActive) throw new DomainError("The selected payment account is inactive");

  const amount = round2(input.amount);
  if (!amount.greaterThan(0)) throw new DomainError("Expense amount must be greater than zero");

  if (account.currentBalance.lessThan(amount)) {
    throw new DomainError(
      `Insufficient cash in ${account.name}. Available balance is ৳${account.currentBalance.toFixed(2)}.`,
      { code: "INSUFFICIENT_CASH" },
    );
  }

  const reference = await nextReference(tx, "EXP", input.expenseDate);
  const expense = await tx.expense.create({
    data: {
      reference,
      expenseCategoryId: category.id,
      description: input.description,
      amount,
      expenseDate: input.expenseDate,
      financialAccountId: account.id,
      createdById: input.createdById,
    },
  });

  const payment = await postEntry(tx, {
    account,
    type: "EXPENSE_PAYMENT",
    amount: amount.negated(),
    transactionDate: input.expenseDate,
    description: `Expense ${reference} — ${category.name}`,
    createdById: input.createdById,
    sourceType: "EXPENSE",
    sourceId: expense.id,
  });

  await writeAuditLog(tx, {
    userId: input.createdById,
    action: "CREATE",
    entityType: "Expense",
    entityId: expense.id,
    description: `Recorded expense ${reference} (${category.name})`,
    after: {
      reference,
      category: category.name,
      amount: amount.toString(),
      accountId: account.id,
      paymentReference: payment.reference,
    },
  });

  return { expense, payment };
}

export async function reverseExpense(
  tx: Prisma.TransactionClient,
  input: { expenseId: string; reason?: string; reversedById: string },
) {
  const original = await tx.expense.findUnique({
    where: { id: input.expenseId },
    include: { reversalEntry: { select: { id: true } } },
  });
  if (!original) throw new DomainError("Expense not found");
  if (original.status === "REVERSED" || original.reversalEntry) {
    throw new DomainError("This expense has already been reversed");
  }

  const payment = await tx.financialTransaction.findFirst({
    where: { sourceType: "EXPENSE", sourceId: original.id, type: "EXPENSE_PAYMENT" },
  });
  if (!payment) throw new DomainError("The original expense payment was not found");

  const account = await lockAccount(tx, original.financialAccountId);
  const refund = await reverseEntry(tx, payment, account, {
    transactionDate: new Date(),
    description: `Reversal of expense ${original.reference}${input.reason ? ` — ${input.reason}` : ""}`,
    createdById: input.reversedById,
    sourceType: "EXPENSE",
    sourceId: original.id,
  });

  await tx.expense.update({
    where: { id: original.id },
    data: {
      status: "REVERSED",
      reversedAt: new Date(),
      reversedById: input.reversedById,
    },
  });

  await writeAuditLog(tx, {
    userId: input.reversedById,
    action: "REVERSE",
    entityType: "Expense",
    entityId: original.id,
    description: `Reversed expense ${original.reference}`,
    before: {
      reference: original.reference,
      amount: original.amount.toString(),
      status: original.status,
    },
    after: {
      status: "REVERSED",
      refundReference: refund.reference,
      reason: input.reason ?? null,
    },
  });

  return { refund };
}
