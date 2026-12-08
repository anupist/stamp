import { prisma } from "@/lib/prisma";

/** Truncate every application table while preserving Prisma migration history. */
export async function resetDatabase() {
  await prisma.$executeRawUnsafe(`
    DO $$
    DECLARE r RECORD;
    BEGIN
      FOR r IN (
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
      ) LOOP
        EXECUTE 'TRUNCATE TABLE "' || r.tablename || '" CASCADE';
      END LOOP;
    END $$;
  `);
}

export async function createTestUser(name = "Test Accountant") {
  const suffix = Math.random().toString(36).slice(2, 8);
  const role = await prisma.role.create({
    data: {
      name: `TEST_${suffix}`,
      label: `Test role ${suffix}`,
      description: "Role used by automated tests",
    },
  });
  const user = await prisma.user.create({
    data: {
      name,
      email: `${suffix}@test.local`,
      passwordHash: "not-a-real-hash",
      roleId: role.id,
    },
  });
  return { user, role };
}

let accountCounter = 0;
let categoryCounter = 0;

export async function createTestAccount(options?: {
  name?: string;
  openingBalance?: string;
  code?: string;
}) {
  accountCounter += 1;
  return prisma.financialAccount.create({
    data: {
      name: options?.name ?? `Test Cash ${accountCounter}`,
      code: options?.code ?? `CASH-T${accountCounter}`,
      type: "CASH",
      openingBalance: options?.openingBalance ?? "0",
      currentBalance: options?.openingBalance ?? "0",
    },
  });
}

export async function createTestCategory(options?: {
  name?: string;
  code?: string;
  reorderLevel?: number;
}) {
  categoryCounter += 1;
  const category = await prisma.stampCategory.create({
    data: {
      name: options?.name ?? `Test Stamp ${categoryCounter}`,
      code: options?.code ?? `STP-T${categoryCounter}`,
      unit: "piece",
      reorderLevel: options?.reorderLevel ?? 0,
    },
  });
  await prisma.inventoryBalance.create({ data: { stampCategoryId: category.id } });
  return category;
}

export async function createTestInvestor(name = "Test Investor") {
  const suffix = Math.random().toString(36).slice(2, 8);
  return prisma.investor.create({
    data: {
      code: `INV-T-${suffix}`,
      name,
      phone: "01711-000000",
      status: "ACTIVE",
    },
  });
}

export async function createTestChargeType(name = "Freight") {
  const suffix = Math.random().toString(36).slice(2, 6);
  return prisma.purchaseChargeType.create({
    data: { name: `${name} ${suffix}` },
  });
}

export async function createTestExpenseCategory(name = "Rent") {
  const suffix = Math.random().toString(36).slice(2, 6);
  return prisma.expenseCategory.create({
    data: { name: `${name} ${suffix}` },
  });
}

export async function balanceOf(accountId: string) {
  const account = await prisma.financialAccount.findUniqueOrThrow({ where: { id: accountId } });
  return account.currentBalance;
}

export async function inventoryOf(stampCategoryId: string) {
  return prisma.inventoryBalance.findUniqueOrThrow({ where: { stampCategoryId } });
}

export async function capitalOf(investorId: string) {
  const aggregate = await prisma.investorTransaction.aggregate({
    where: { investorId },
    _sum: { amount: true },
  });
  return aggregate._sum.amount ?? 0;
}
