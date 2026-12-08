import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors";

const MAX_ATTEMPTS = 4;

function isRetryable(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === "P2034" || error.code === "P2028";
  }
  const message = error instanceof Error ? error.message : String(error);
  return /40001|40P01|deadlock|serialization/i.test(message);
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Run an atomic financial operation with Serializable isolation.
 * Retries transient serialization/deadlock failures, but never retries domain errors.
 */
export async function runFinancialTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: 30_000,
      });
    } catch (error) {
      lastError = error;
      if (!isRetryable(error) || attempt === MAX_ATTEMPTS) {
        throw error;
      }
      await delay(40 * attempt * attempt);
    }
  }

  throw lastError;
}

/** Lock a financial account row for the lifetime of the transaction. */
export async function lockAccount(tx: Prisma.TransactionClient, accountId: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "FinancialAccount" WHERE "id" = ${accountId} FOR UPDATE
  `;
  if (!rows[0]) {
    throw new DomainError("Financial account not found");
  }
  return tx.financialAccount.findUniqueOrThrow({ where: { id: accountId } });
}

/**
 * Lock multiple accounts in deterministic order to avoid deadlocks.
 */
export async function lockAccounts(tx: Prisma.TransactionClient, accountIds: string[]) {
  const uniqueSorted = [...new Set(accountIds)].sort();
  const accounts = new Map<string, Awaited<ReturnType<typeof lockAccount>>>();
  for (const id of uniqueSorted) {
    accounts.set(id, await lockAccount(tx, id));
  }
  return accounts;
}

/** Lock an investor row so concurrent capital changes are serialized. */
export async function lockInvestor(tx: Prisma.TransactionClient, investorId: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "Investor" WHERE "id" = ${investorId} FOR UPDATE
  `;
  if (!rows[0]) {
    throw new DomainError("Investor not found");
  }
  return tx.investor.findUniqueOrThrow({ where: { id: investorId } });
}
