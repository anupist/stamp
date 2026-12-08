import { prisma } from "@/lib/prisma";
import { businessDateRange } from "@/lib/dates";

export async function listSales(filters?: {
  from?: string;
  to?: string;
  status?: "COMPLETED" | "REVERSED";
}) {
  const dateFilter =
    filters?.from && filters?.to ? businessDateRange(filters.from, filters.to) : undefined;

  return prisma.sale.findMany({
    where: { status: filters?.status, saleDate: dateFilter },
    orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
    take: 200,
    include: {
      financialAccount: { select: { name: true, code: true } },
      _count: { select: { items: true } },
    },
  });
}

export async function getSale(id: string) {
  return prisma.sale.findUnique({
    where: { id },
    include: {
      financialAccount: true,
      createdBy: { select: { name: true } },
      reversedBy: { select: { name: true } },
      reversalEntry: { select: { id: true, reference: true } },
      items: {
        include: { stampCategory: true },
        orderBy: { stampCategory: { name: "asc" } },
      },
      movements: {
        include: { stampCategory: { select: { name: true, code: true, unit: true } } },
      },
    },
  });
}

export async function getSalesSummary(filters?: { from?: string; to?: string }) {
  const dateFilter =
    filters?.from && filters?.to ? businessDateRange(filters.from, filters.to) : undefined;
  const rows = await prisma.sale.findMany({
    where: { status: "COMPLETED", saleDate: dateFilter },
    select: { subtotal: true, totalCost: true, grossProfit: true },
  });
  return {
    count: rows.length,
    revenue: rows.reduce((sum, row) => sum + Number(row.subtotal), 0),
    cogs: rows.reduce((sum, row) => sum + Number(row.totalCost), 0),
    grossProfit: rows.reduce((sum, row) => sum + Number(row.grossProfit), 0),
  };
}

export async function getSaleFormOptions() {
  const [categories, accounts] = await Promise.all([
    prisma.stampCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        unit: true,
        balance: { select: { quantity: true, averageCost: true } },
      },
    }),
    prisma.financialAccount.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true, currentBalance: true },
    }),
  ]);
  return { categories, accounts };
}
