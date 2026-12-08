import { prisma } from "@/lib/prisma";
import { businessDateRange } from "@/lib/dates";

export async function listStampCategories(search?: string) {
  return prisma.stampCategory.findMany({
    where: search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { code: { contains: search, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: {
      balance: true,
      _count: { select: { purchaseItems: true, saleItems: true, movements: true } },
    },
  });
}

export async function getStampCategory(id: string) {
  return prisma.stampCategory.findUnique({
    where: { id },
    include: { balance: true },
  });
}

export async function listStampOptions() {
  return prisma.stampCategory.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      code: true,
      unit: true,
      balance: { select: { quantity: true, averageCost: true } },
    },
  });
}

export async function listInventory(search?: string) {
  return prisma.stampCategory.findMany({
    where: search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { code: { contains: search, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { name: "asc" },
    include: { balance: true },
  });
}

export async function getInventorySummary() {
  const balances = await prisma.inventoryBalance.findMany();
  const totalValue = balances.reduce((sum, row) => sum + Number(row.inventoryValue), 0);
  const totalUnits = balances.reduce((sum, row) => sum + row.quantity, 0);
  return {
    totalValue,
    totalUnits,
    categories: balances.length,
    emptyCategories: balances.filter((row) => row.quantity === 0).length,
  };
}

export async function listInventoryMovements(filters: {
  stampCategoryId?: string;
  from?: string;
  to?: string;
  type?: string;
}) {
  const dateFilter =
    filters.from && filters.to ? businessDateRange(filters.from, filters.to) : undefined;

  return prisma.inventoryMovement.findMany({
    where: {
      stampCategoryId: filters.stampCategoryId,
      type:
        filters.type === "PURCHASE" ||
        filters.type === "SALE" ||
        filters.type === "OPENING" ||
        filters.type === "ADJUSTMENT_IN" ||
        filters.type === "ADJUSTMENT_OUT" ||
        filters.type === "REVERSAL"
          ? filters.type
          : undefined,
      createdAt: dateFilter,
    },
    orderBy: { createdAt: "desc" },
    take: 250,
    include: {
      stampCategory: { select: { name: true, code: true, unit: true } },
      createdBy: { select: { name: true } },
    },
  });
}

export async function getRecentMovements(stampCategoryId: string, take = 25) {
  return prisma.inventoryMovement.findMany({
    where: { stampCategoryId },
    orderBy: { createdAt: "desc" },
    take,
    include: { createdBy: { select: { name: true } } },
  });
}

export async function getStockAdjustments(stampCategoryId: string, take = 25) {
  return prisma.stockAdjustment.findMany({
    where: { stampCategoryId },
    orderBy: { adjustmentDate: "desc" },
    take,
    include: {
      createdBy: { select: { name: true } },
      reversalEntry: { select: { id: true, reference: true } },
    },
  });
}

export async function listRecentStockAdjustments(take = 50) {
  return prisma.stockAdjustment.findMany({
    orderBy: { adjustmentDate: "desc" },
    take,
    include: {
      stampCategory: { select: { name: true, code: true, unit: true } },
      createdBy: { select: { name: true } },
      reversalEntry: { select: { id: true, reference: true } },
    },
  });
}
