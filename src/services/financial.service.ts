import { Prisma } from "@prisma/client";
import type { FinancialAccount, FinancialTransaction } from "@prisma/client";
import { D, round2 } from "@/lib/decimal";
import { DomainError } from "@/lib/errors";
import { nextReference } from "@/lib/references";
import { lockAccounts } from "@/services/transaction";

export type PostEntryInput = {
  account: FinancialAccount;
  type:
    | "INVESTOR_INVESTMENT"
    | "INVESTOR_WITHDRAWAL"
    | "PURCHASE_PAYMENT"
    | "SALE_RECEIPT"
    | "EXPENSE_PAYMENT"
    | "TRANSFER_IN"
    | "TRANSFER_OUT"
    | "ADJUSTMENT"
    | "REVERSAL";
  amount: Prisma.Decimal;
  transactionDate: Date;
  description: string;
  createdById: string;
  sourceType?: string;
  sourceId?: string;
  transferGroupId?: string;
  reversesId?: string;
  reference?: string;
};

/**
 * Post a signed ledger entry against an already-locked account.
 * The caller must lock the account before calling this function.
 */
export async function postEntry(
  tx: Prisma.TransactionClient,
  input: PostEntryInput,
): Promise<FinancialTransaction> {
  const amount = round2(input.amount);
  if (amount.isZero()) {
    throw new DomainError("A financial transaction cannot have a zero amount");
  }

  const newBalance = round2(input.account.currentBalance.plus(amount));
  if (newBalance.isNegative()) {
    throw new DomainError(
      `Insufficient cash in ${input.account.name}. Available balance is ৳${input.account.currentBalance.toFixed(2)}.`,
      { code: "INSUFFICIENT_CASH" },
    );
  }

  const reference =
    input.reference ??
    (await nextReference(tx, input.reversesId ? "REV" : "FTX", input.transactionDate));

  await tx.financialAccount.update({
    where: { id: input.account.id },
    data: { currentBalance: newBalance },
  });

  return tx.financialTransaction.create({
    data: {
      reference,
      accountId: input.account.id,
      type: input.type,
      amount,
      balanceAfter: newBalance,
      transactionDate: input.transactionDate,
      description: input.description,
      status: "COMPLETED",
      reversesId: input.reversesId,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      transferGroupId: input.transferGroupId,
      createdById: input.createdById,
    },
  });
}

export type TransferInput = {
  fromAccountId: string;
  toAccountId: string;
  amount: Prisma.Decimal;
  transactionDate: Date;
  description: string;
  createdById: string;
};

/** Atomic internal transfer: locks both accounts in sorted order and posts two legs. */
export async function postTransfer(
  tx: Prisma.TransactionClient,
  input: TransferInput,
): Promise<{ transferGroupId: string; outEntry: FinancialTransaction; inEntry: FinancialTransaction }> {
  if (input.fromAccountId === input.toAccountId) {
    throw new DomainError("Choose two different accounts for a transfer");
  }
  const amount = round2(input.amount);
  if (amount.isNegative() || amount.isZero()) {
    throw new DomainError("Transfer amount must be greater than zero");
  }

  const accounts = await lockAccounts(tx, [input.fromAccountId, input.toAccountId]);
  const from = accounts.get(input.fromAccountId);
  const to = accounts.get(input.toAccountId);
  if (!from || !to) throw new DomainError("One of the selected accounts no longer exists");
  if (!from.isActive || !to.isActive) {
    throw new DomainError("Transfers are only allowed between active accounts");
  }

  const groupId = await nextReference(tx, "TRF", input.transactionDate);

  const outEntry = await postEntry(tx, {
    account: from,
    type: "TRANSFER_OUT",
    amount: amount.negated(),
    transactionDate: input.transactionDate,
    description: `${input.description} → ${to.name}`,
    createdById: input.createdById,
    sourceType: "TRANSFER",
    sourceId: groupId,
    transferGroupId: groupId,
    reference: `${groupId}-OUT`,
  });

  const refreshedTo = await tx.financialAccount.findUniqueOrThrow({ where: { id: to.id } });
  const inEntry = await postEntry(tx, {
    account: refreshedTo,
    type: "TRANSFER_IN",
    amount,
    transactionDate: input.transactionDate,
    description: `${input.description} ← ${from.name}`,
    createdById: input.createdById,
    sourceType: "TRANSFER",
    sourceId: groupId,
    transferGroupId: groupId,
    reference: `${groupId}-IN`,
  });

  return { transferGroupId: groupId, outEntry, inEntry };
}

/** Reverse a ledger entry by posting its exact negation. */
export async function reverseEntry(
  tx: Prisma.TransactionClient,
  original: FinancialTransaction,
  account: FinancialAccount,
  input: {
    transactionDate: Date;
    description: string;
    createdById: string;
    sourceType?: string;
    sourceId?: string;
  },
): Promise<FinancialTransaction> {
  return postEntry(tx, {
    account,
    type: "REVERSAL",
    amount: D(original.amount).negated(),
    transactionDate: input.transactionDate,
    description: input.description,
    createdById: input.createdById,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    reversesId: original.id,
  });
}
