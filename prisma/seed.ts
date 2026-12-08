import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { PERMISSIONS, ROLE_DEFINITIONS } from "../src/lib/permissions";
import { resolveDatabaseUrls } from "../src/lib/database-url";

const { pooled } = resolveDatabaseUrls();

if (!pooled) {
  throw new Error(
    "No Postgres connection string found. Set DATABASE_URL, or run `npm run db:pull` first.",
  );
}

const prisma = new PrismaClient({ datasourceUrl: pooled });

async function main() {
  console.log("Seeding permissions and roles...");

  for (const permission of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: permission.key },
      update: { label: permission.label, group: permission.group },
      create: {
        key: permission.key,
        label: permission.label,
        group: permission.group,
      },
    });
  }

  const permissionRows = await prisma.permission.findMany();
  const permissionByKey = new Map(permissionRows.map((row) => [row.key, row.id]));

  for (const definition of ROLE_DEFINITIONS) {
    const role = await prisma.role.upsert({
      where: { name: definition.name },
      update: {
        label: definition.label,
        description: definition.description,
        isSystem: definition.isSystem,
      },
      create: {
        name: definition.name,
        label: definition.label,
        description: definition.description,
        isSystem: definition.isSystem,
      },
    });

    const permissionIds = definition.permissions
      .map((key) => permissionByKey.get(key))
      .filter((id): id is string => Boolean(id));

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({ roleId: role.id, permissionId })),
      skipDuplicates: true,
    });
  }

  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: "ADMIN" } });
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@stampbusiness.local").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345";
  const adminName = process.env.SEED_ADMIN_NAME ?? "System Administrator";

  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    await prisma.user.create({
      data: {
        name: adminName,
        email: adminEmail,
        passwordHash: await bcrypt.hash(adminPassword, 12),
        roleId: adminRole.id,
        isActive: true,
      },
    });
    console.log(`Created administrator: ${adminEmail}`);
  } else {
    console.log(`Administrator already exists: ${adminEmail}`);
  }

  console.log("Seeding financial accounts...");
  const accounts = [
    {
      code: "CASH-MAIN",
      name: "Main Cash",
      type: "CASH" as const,
      openingBalance: "0",
    },
    {
      code: "BANK-MAIN",
      name: "Main Bank Account",
      type: "BANK" as const,
      openingBalance: "0",
    },
    {
      code: "MOBILE-BKASH",
      name: "bKash Merchant",
      type: "MOBILE_BANKING" as const,
      openingBalance: "0",
    },
  ];

  for (const account of accounts) {
    await prisma.financialAccount.upsert({
      where: { code: account.code },
      update: { name: account.name, type: account.type },
      create: {
        ...account,
        openingBalance: account.openingBalance,
        currentBalance: account.openingBalance,
      },
    });
  }

  console.log("Seeding purchase charge types...");
  const chargeTypes = [
    "Transport",
    "Customs / Duty",
    "Clearing",
    "Commission",
    "Packaging",
    "Other",
  ];
  for (const name of chargeTypes) {
    await prisma.purchaseChargeType.upsert({
      where: { name },
      update: { isActive: true },
      create: { name },
    });
  }

  console.log("Seeding expense categories...");
  const expenseCategories = [
    "Rent",
    "Salary",
    "Utilities",
    "Transport",
    "Office",
    "Marketing",
    "Other",
  ];
  for (const name of expenseCategories) {
    await prisma.expenseCategory.upsert({
      where: { name },
      update: { isActive: true },
      create: { name },
    });
  }

  console.log("Seeding sample stamp categories...");
  const categories = [
    {
      code: "STP-001",
      name: "Commemorative Stamps",
      description: "Limited-run commemorative postage stamps",
      unit: "piece",
    },
    {
      code: "STP-002",
      name: "Definitive Stamps",
      description: "Regular definitive postage stamps",
      unit: "piece",
    },
    {
      code: "STP-003",
      name: "First Day Covers",
      description: "First day cover collections",
      unit: "piece",
    },
  ];

  for (const category of categories) {
    const created = await prisma.stampCategory.upsert({
      where: { code: category.code },
      update: {
        name: category.name,
        description: category.description,
        unit: category.unit,
      },
      create: category,
    });
    await prisma.inventoryBalance.upsert({
      where: { stampCategoryId: created.id },
      update: {},
      create: { stampCategoryId: created.id },
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
