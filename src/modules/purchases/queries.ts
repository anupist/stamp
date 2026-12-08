import { prisma } from "@/lib/prisma";

export async function listPurchases(filters?: {
  from?: string;
  to?: string;
  status?: "COMPLETED" | "REVERSED";
}) {
  return prisma.purchase.findMany({
    where: {
      status: filters?.status,
      purchaseDate:
        filters?.from && filters?.to
          ? {
              gte: new Date(`${filters.from}T00:00:00.000Z`),
              lt: new Date(`${filters.to}T00:00:00.000Z`),
            }
          : undefined,
    },
    orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }],
    take: 200,
    include: {
      financialAccount: { select: { name: true, code: true } },
      _count: { select: { items: true, charges: true } },
    },
  });
}

export async function getPurchase(id: string) {
  return prisma.purchase.findUnique({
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
      charges: {
        include: { chargeType: true },
      },
      movements: {
        include: { stampCategory: { select: { name: true, code: true, unit: true } } },
      },
    },
  });
}

export async function listPurchaseChargeTypes(activeOnly = true) {
  return prisma.purchaseChargeType.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: { name: "asc" },
  });
}

export async function getPurchaseSummary() {
  const rows = await prisma.purchase.findMany({
    where: { status: "COMPLETED" },
    select: { subtotal: true, chargesTotal: true, totalCost: true },
  });
  return {
    count: rows.length,
    subtotal: rows.reduce((sum, row) => sum + Number(row.subtotal), 0),
    charges: rows.reduce((sum, row) => sum + Number(row.chargesTotal), 0),
    total: rows.reduce((sum, row) => sum + Number(row.totalCost), 0),
  };
}

export async function getPurchaseFormOptions() {
  const [categories, accounts, chargeTypes] = await Promise.all([
    prisma.stampCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true, unit: true },
    }),
    prisma.financialAccount.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true, currentBalance: true },
    }),
    prisma.purchaseChargeType.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  return { categories, accounts, chargeTypes };
}
