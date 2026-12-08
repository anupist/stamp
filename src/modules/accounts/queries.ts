import { prisma } from "@/lib/prisma";

export async function listAccounts() {
  return prisma.financialAccount.findMany({
    orderBy: [{ isActive: "desc" }, { code: "asc" }],
    include: {
      _count: { select: { transactions: true } },
    },
  });
}

export async function listActiveAccounts() {
  return prisma.financialAccount.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true, type: true, currentBalance: true },
  });
}

export async function getAccount(id: string) {
  return prisma.financialAccount.findUnique({
    where: { id },
    include: {
      transactions: {
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
        take: 100,
        include: {
          createdBy: { select: { name: true } },
        },
      },
    },
  });
}

export async function getAccountSummary() {
  const accounts = await prisma.financialAccount.findMany({
    where: { isActive: true },
    orderBy: { code: "asc" },
  });
  return accounts;
}
