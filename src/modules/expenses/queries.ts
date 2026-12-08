import { prisma } from "@/lib/prisma";
import { businessDateRange } from "@/lib/dates";

export async function listExpenses(filters?: {
  from?: string;
  to?: string;
  categoryId?: string;
  status?: "COMPLETED" | "REVERSED";
}) {
  const dateFilter =
    filters?.from && filters?.to ? businessDateRange(filters.from, filters.to) : undefined;

  return prisma.expense.findMany({
    where: {
      expenseCategoryId: filters?.categoryId,
      status: filters?.status,
      expenseDate: dateFilter,
    },
    orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    take: 200,
    include: {
      expenseCategory: true,
      financialAccount: { select: { name: true, code: true } },
    },
  });
}

export async function getExpense(id: string) {
  return prisma.expense.findUnique({
    where: { id },
    include: {
      expenseCategory: true,
      financialAccount: true,
      createdBy: { select: { name: true } },
      reversedBy: { select: { name: true } },
      reversalEntry: { select: { id: true, reference: true } },
    },
  });
}

export async function listExpenseCategories(activeOnly = false) {
  return prisma.expenseCategory.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: { name: "asc" },
  });
}

export async function getExpenseSummary(filters?: { from?: string; to?: string }) {
  const dateFilter =
    filters?.from && filters?.to ? businessDateRange(filters.from, filters.to) : undefined;
  const rows = await prisma.expense.findMany({
    where: { status: "COMPLETED", expenseDate: dateFilter },
    select: { amount: true },
  });
  return {
    count: rows.length,
    total: rows.reduce((sum, row) => sum + Number(row.amount), 0),
  };
}
