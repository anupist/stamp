import { prisma } from "@/lib/prisma";
import { round2, D, sum } from "@/lib/decimal";
import { businessDateRange } from "@/lib/dates";

export async function listInvestorsWithCapital(search?: string) {
  const investors = await prisma.investor.findMany({
    where: search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { code: { contains: search, mode: "insensitive" } },
            { phone: { contains: search } },
          ],
        }
      : undefined,
    orderBy: [{ status: "asc" }, { name: "asc" }],
    include: { _count: { select: { transactions: true } } },
  });

  const sums = await prisma.investorTransaction.groupBy({
    by: ["investorId"],
    _sum: { amount: true },
  });
  const capitalByInvestor = new Map(
    sums.map((row) => [row.investorId, round2(row._sum.amount ?? D(0))]),
  );

  return investors.map((investor) => ({
    ...investor,
    capital: capitalByInvestor.get(investor.id) ?? D(0),
  }));
}

export async function getInvestor(id: string) {
  const investor = await prisma.investor.findUnique({
    where: { id },
    include: {
      transactions: {
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
        include: {
          financialTransaction: { include: { account: true } },
          reversalEntry: { select: { id: true, reference: true } },
          reversedBy: { select: { name: true } },
        },
      },
    },
  });
  if (!investor) return null;

  const capital = round2(sum(investor.transactions.map((transaction) => transaction.amount)));
  const contributed = round2(
    sum(
      investor.transactions
        .filter((transaction) => transaction.type === "INVESTMENT")
        .map((transaction) => transaction.amount),
    ),
  );
  const withdrawn = round2(
    sum(
      investor.transactions
        .filter((transaction) => transaction.type === "WITHDRAWAL")
        .map((transaction) => transaction.amount.abs()),
    ),
  );

  return { ...investor, capital, contributed, withdrawn };
}

export async function getInvestorOptions() {
  return prisma.investor.findMany({
    where: { status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true },
  });
}

export async function listInvestorTransactions(filters: {
  investorId?: string;
  type?: "INVESTMENT" | "WITHDRAWAL" | "REVERSAL";
  from?: string;
  to?: string;
}): Promise<
  Array<{
    id: string;
    reference: string;
    type: "INVESTMENT" | "WITHDRAWAL" | "REVERSAL";
    amount: string;
    transactionDate: Date;
    status: "COMPLETED" | "REVERSED";
    description: string | null;
    investorName: string;
    investorCode: string;
    accountName: string | null;
  }>
> {
  const dateFilter =
    filters.from && filters.to ? businessDateRange(filters.from, filters.to) : undefined;

  const rows = await prisma.investorTransaction.findMany({
    where: {
      investorId: filters.investorId,
      type: filters.type,
      transactionDate: dateFilter,
    },
    orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
    take: 250,
    include: {
      investor: { select: { name: true, code: true } },
      financialTransaction: { include: { account: { select: { name: true } } } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    reference: row.reference,
    type: row.type,
    amount: row.amount.toString(),
    transactionDate: row.transactionDate,
    status: row.status,
    description: row.description,
    investorName: row.investor.name,
    investorCode: row.investor.code,
    accountName: row.financialTransaction?.account.name ?? null,
  }));
}

export async function getCapitalSummary() {
  const rows = await prisma.investorTransaction.findMany({
    select: { amount: true, type: true },
  });
  const netCapital = round2(sum(rows.map((row) => row.amount)));
  const contributions = round2(
    sum(rows.filter((row) => row.type === "INVESTMENT").map((row) => row.amount)),
  );
  const withdrawals = round2(
    sum(rows.filter((row) => row.type === "WITHDRAWAL").map((row) => row.amount.abs())),
  );
  return { netCapital, contributions, withdrawals };
}
