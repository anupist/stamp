import { Prisma } from "@prisma/client";
import { D, round2 } from "@/lib/decimal";
import { DomainError } from "@/lib/errors";
import { nextReference } from "@/lib/references";
import { writeAuditLog } from "@/lib/audit";
import { lockAccount, lockInvestor } from "@/services/transaction";
import { postEntry, reverseEntry } from "@/services/financial.service";

export type InvestmentInput = {
  investorId: string;
  financialAccountId: string;
  kind: "INVESTMENT" | "WITHDRAWAL";
  amount: Prisma.Decimal;
  transactionDate: Date;
  description?: string;
  createdById: string;
};

export async function postInvestorTransaction(
  tx: Prisma.TransactionClient,
  input: InvestmentInput,
) {
  const investor = await lockInvestor(tx, input.investorId);
  if (investor.status !== "ACTIVE") {
    throw new DomainError("This investor is inactive. Reactivate the investor first.");
  }

  const account = await lockAccount(tx, input.financialAccountId);
  if (!account.isActive) {
    throw new DomainError("The selected financial account is inactive");
  }

  const amount = round2(input.amount);
  if (amount.isNegative() || amount.isZero()) {
    throw new DomainError("Amount must be greater than zero");
  }

  if (input.kind === "WITHDRAWAL") {
    const aggregate = await tx.investorTransaction.aggregate({
      where: { investorId: input.investorId },
      _sum: { amount: true },
    });
    const capital = round2(aggregate._sum.amount ?? D(0));
    if (amount.greaterThan(capital)) {
      throw new DomainError(
        `Withdrawal exceeds the investor's capital balance of ৳${capital.toFixed(2)}.`,
        { code: "INSUFFICIENT_CAPITAL" },
      );
    }
  }

  const signedAmount = input.kind === "INVESTMENT" ? amount : amount.negated();
  const reference = await nextReference(tx, "ITX", input.transactionDate);

  const investorTransaction = await tx.investorTransaction.create({
    data: {
      reference,
      investorId: input.investorId,
      type: input.kind,
      amount: signedAmount,
      transactionDate: input.transactionDate,
      description: input.description,
      createdById: input.createdById,
    },
  });

  const financialTransaction = await postEntry(tx, {
    account,
    type: input.kind === "INVESTMENT" ? "INVESTOR_INVESTMENT" : "INVESTOR_WITHDRAWAL",
    amount: signedAmount,
    transactionDate: input.transactionDate,
    description:
      input.description ??
      `${input.kind === "INVESTMENT" ? "Investment" : "Withdrawal"} — ${investor.name}`,
    createdById: input.createdById,
    sourceType: "INVESTOR_TRANSACTION",
    sourceId: investorTransaction.id,
  });

  await tx.investorTransaction.update({
    where: { id: investorTransaction.id },
    data: { financialTransactionId: financialTransaction.id },
  });

  await writeAuditLog(tx, {
    userId: input.createdById,
    action: "CREATE",
    entityType: "InvestorTransaction",
    entityId: investorTransaction.id,
    description: `${input.kind === "INVESTMENT" ? "Investment" : "Withdrawal"} of ৳${amount.toFixed(2)} for ${investor.name}`,
    after: {
      investorId: investor.id,
      reference,
      type: input.kind,
      amount: signedAmount.toString(),
      accountId: account.id,
      financialReference: financialTransaction.reference,
    },
  });

  return { investorTransaction, financialTransaction, investor };
}

export async function reverseInvestorTransaction(
  tx: Prisma.TransactionClient,
  input: { transactionId: string; reversedById: string; transactionDate: Date; reason?: string },
) {
  const original = await tx.investorTransaction.findUnique({
    where: { id: input.transactionId },
    include: {
      investor: true,
      financialTransaction: true,
      reversalEntry: { select: { id: true } },
    },
  });

  if (!original) throw new DomainError("Investor transaction not found");
  if (original.status === "REVERSED" || original.reversalEntry) {
    throw new DomainError("This investor transaction has already been reversed");
  }
  if (original.type === "REVERSAL") {
    throw new DomainError("A reversal entry cannot itself be reversed");
  }
  if (!original.financialTransaction) {
    throw new DomainError("The original cash entry is missing; reversal is not possible");
  }

  const investor = await lockInvestor(tx, original.investorId);
  const account = await lockAccount(tx, original.financialTransaction.accountId);
  const signedReversal = D(original.amount).negated();

  if (signedReversal.isNegative() && account.currentBalance.lessThan(signedReversal.abs())) {
    throw new DomainError(
      `Reversing this investment requires ৳${signedReversal.abs().toFixed(2)} cash, but ${account.name} has ৳${account.currentBalance.toFixed(2)}.`,
      { code: "INSUFFICIENT_CASH" },
    );
  }

  const reference = await nextReference(tx, "ITX", input.transactionDate);
  const reversal = await tx.investorTransaction.create({
    data: {
      reference,
      investorId: original.investorId,
      type: "REVERSAL",
      amount: signedReversal,
      transactionDate: input.transactionDate,
      description: `Reversal of ${original.reference}${input.reason ? ` — ${input.reason}` : ""}`,
      reversesId: original.id,
      createdById: input.reversedById,
    },
  });

  const financialReversal = await reverseEntry(tx, original.financialTransaction, account, {
    transactionDate: input.transactionDate,
    description: `Reversal of ${original.reference} — ${investor.name}`,
    createdById: input.reversedById,
    sourceType: "INVESTOR_TRANSACTION",
    sourceId: reversal.id,
  });

  await tx.investorTransaction.update({
    where: { id: reversal.id },
    data: { financialTransactionId: financialReversal.id },
  });

  await tx.investorTransaction.update({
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
    entityType: "InvestorTransaction",
    entityId: original.id,
    description: `Reversed investor transaction ${original.reference}`,
    before: {
      reference: original.reference,
      type: original.type,
      amount: original.amount.toString(),
      status: original.status,
    },
    after: {
      status: "REVERSED",
      reversalReference: reference,
      reversalAmount: signedReversal.toString(),
      reason: input.reason ?? null,
    },
  });

  return { reversal, financialReversal };
}
