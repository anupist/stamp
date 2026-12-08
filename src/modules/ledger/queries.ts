import { prisma } from "@/lib/prisma";
import { businessDateRange } from "@/lib/dates";
import { D, sum } from "@/lib/decimal";

export type LedgerFilter = {
  accountId?: string;
  type?: string;
  from?: string;
  to?: string;
  search?: string;
};

const validTypes = [
  "INVESTOR_INVESTMENT",
  "INVESTOR_WITHDRAWAL",
  "PURCHASE_PAYMENT",
  "SALE_RECEIPT",
  "EXPENSE_PAYMENT",
  "TRANSFER_IN",
  "TRANSFER_OUT",
  "ADJUSTMENT",
  "REVERSAL",
] as const;

export async function listLedgerEntries(filters: LedgerFilter) {
  const dateFilter =
    filters.from && filters.to ? businessDateRange(filters.from, filters.to) : undefined;
  const type = validTypes.find((value) => value === filters.type);

  const entries = await prisma.financialTransaction.findMany({
    where: {
      accountId: filters.accountId,
      type,
      transactionDate: dateFilter,
      OR: filters.search
        ? [
            { reference: { contains: filters.search, mode: "insensitive" } },
            { description: { contains: filters.search, mode: "insensitive" } },
          ]
        : undefined,
    },
    orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
    take: 500,
    include: {
      account: { select: { name: true, code: true, type: true } },
      createdBy: { select: { name: true } },
    },
  });

  const credits = sum(entries.filter((entry) => D(entry.amount).greaterThan(0)).map((entry) => entry.amount));
  const debits = sum(
    entries.filter((entry) => D(entry.amount).lessThan(0)).map((entry) => D(entry.amount).abs()),
  );

  return { entries, credits, debits, net: credits.minus(debits) };
}

export async function listAccountOptions() {
  return prisma.financialAccount.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true },
  });
}
