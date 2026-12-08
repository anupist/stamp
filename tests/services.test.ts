import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { D } from "@/lib/decimal";
import { todayInput } from "@/lib/dates";
import { runFinancialTransaction } from "@/services/transaction";
import { postInvestorTransaction, reverseInvestorTransaction } from "@/services/investor.service";
import { postPurchase, reversePurchase } from "@/services/purchase.service";
import { postSale, reverseSale } from "@/services/sale.service";
import { postExpense, reverseExpense } from "@/services/expense.service";
import { postTransfer } from "@/services/financial.service";
import {
  postStockAdjustment,
  reverseStockAdjustment,
} from "@/services/adjustment.service";
import { getProfitAndLoss, getDashboardSnapshot, getCashPosition } from "@/modules/reports/queries";
import {
  balanceOf,
  capitalOf,
  createTestAccount,
  createTestCategory,
  createTestChargeType,
  createTestExpenseCategory,
  createTestInvestor,
  createTestUser,
  inventoryOf,
  resetDatabase,
} from "./helpers/db";

const documentDate = new Date(todayInput() + "T00:00:00.000Z");

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function setup() {
  const { user } = await createTestUser();
  return { user };
}

async function purchase(
  userId: string,
  accountId: string,
  categoryId: string,
  options?: {
    quantity?: number;
    unitPrice?: string;
    charges?: Array<{ chargeTypeId: string; amount: string }>;
    date?: Date;
  },
) {
  return runFinancialTransaction((tx) =>
    postPurchase(tx, {
      supplierName: "Dhaka Stamp House",
      purchaseDate: options?.date ?? documentDate,
      financialAccountId: accountId,
      items: [
        {
          stampCategoryId: categoryId,
          quantity: options?.quantity ?? 10,
          unitPrice: D(options?.unitPrice ?? "100"),
        },
      ],
      charges: (options?.charges ?? []).map((charge) => ({
        chargeTypeId: charge.chargeTypeId,
        amount: D(charge.amount),
        allocationMethod: "BY_VALUE",
      })),
      createdById: userId,
    }),
  );
}

async function sell(
  userId: string,
  accountId: string,
  categoryId: string,
  options?: { quantity?: number; unitPrice?: string; date?: Date },
) {
  return runFinancialTransaction((tx) =>
    postSale(tx, {
      customerName: "Rahman Traders",
      saleDate: options?.date ?? documentDate,
      financialAccountId: accountId,
      items: [
        {
          stampCategoryId: categoryId,
          quantity: options?.quantity ?? 4,
          unitPrice: D(options?.unitPrice ?? "150"),
        },
      ],
      createdById: userId,
    }),
  );
}

describe("investor capital", () => {
  it("records contributions and withdrawals against cash and capital", async () => {
    const { user } = await setup();
    const investor = await createTestInvestor("Md. Karim");
    const account = await createTestAccount({ openingBalance: "0" });

    await runFinancialTransaction((tx) =>
      postInvestorTransaction(tx, {
        investorId: investor.id,
        financialAccountId: account.id,
        kind: "INVESTMENT",
        amount: D("100000"),
        transactionDate: documentDate,
        description: "Opening capital",
        createdById: user.id,
      }),
    );

    expect((await balanceOf(account.id)).toFixed(2)).toBe("100000.00");
    expect(D(await capitalOf(investor.id)).toFixed(2)).toBe("100000.00");

    await runFinancialTransaction((tx) =>
      postInvestorTransaction(tx, {
        investorId: investor.id,
        financialAccountId: account.id,
        kind: "WITHDRAWAL",
        amount: D("25000.50"),
        transactionDate: documentDate,
        createdById: user.id,
      }),
    );

    expect((await balanceOf(account.id)).toFixed(2)).toBe("74999.50");
    expect(D(await capitalOf(investor.id)).toFixed(2)).toBe("74999.50");
  });

  it("rejects a withdrawal above the investor's capital", async () => {
    const { user } = await setup();
    const investor = await createTestInvestor();
    const account = await createTestAccount({ openingBalance: "0" });

    await runFinancialTransaction((tx) =>
      postInvestorTransaction(tx, {
        investorId: investor.id,
        financialAccountId: account.id,
        kind: "INVESTMENT",
        amount: D("5000"),
        transactionDate: documentDate,
        createdById: user.id,
      }),
    );

    await expect(
      runFinancialTransaction((tx) =>
        postInvestorTransaction(tx, {
          investorId: investor.id,
          financialAccountId: account.id,
          kind: "WITHDRAWAL",
          amount: D("5000.01"),
          transactionDate: documentDate,
          createdById: user.id,
        }),
      ),
    ).rejects.toThrow(/exceeds the investor's capital balance/);

    expect((await balanceOf(account.id)).toFixed(2)).toBe("5000.00");
  });

  it("reverses a contribution by posting the opposite ledger entry", async () => {
    const { user } = await setup();
    const investor = await createTestInvestor();
    const account = await createTestAccount({ openingBalance: "0" });

    const { investorTransaction } = await runFinancialTransaction((tx) =>
      postInvestorTransaction(tx, {
        investorId: investor.id,
        financialAccountId: account.id,
        kind: "INVESTMENT",
        amount: D("8000"),
        transactionDate: documentDate,
        createdById: user.id,
      }),
    );

    await runFinancialTransaction((tx) =>
      reverseInvestorTransaction(tx, {
        transactionId: investorTransaction.id,
        reversedById: user.id,
        transactionDate: documentDate,
        reason: "Cheque bounced",
      }),
    );

    expect((await balanceOf(account.id)).toFixed(2)).toBe("0.00");
    expect(D(await capitalOf(investor.id)).toFixed(2)).toBe("0.00");

    const original = await prisma.investorTransaction.findUniqueOrThrow({
      where: { id: investorTransaction.id },
    });
    expect(original.status).toBe("REVERSED");
  });
});

describe("purchases and weighted-average cost", () => {
  it("capitalises charges into stock value and unit cost", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "5000" });
    const category = await createTestCategory();
    const freight = await createTestChargeType("Freight");

    const result = await purchase(user.id, account.id, category.id, {
      quantity: 10,
      unitPrice: "100",
      charges: [{ chargeTypeId: freight.id, amount: "100" }],
    });

    expect(result.purchase.subtotal.toFixed(2)).toBe("1000.00");
    expect(result.purchase.chargesTotal.toFixed(2)).toBe("100.00");
    expect(result.purchase.totalCost.toFixed(2)).toBe("1100.00");

    const balance = await inventoryOf(category.id);
    expect(balance.quantity).toBe(10);
    expect(balance.averageCost.toFixed(4)).toBe("110.0000");
    expect(balance.inventoryValue.toFixed(2)).toBe("1100.00");
    expect((await balanceOf(account.id)).toFixed(2)).toBe("3900.00");

    const ledger = await prisma.financialTransaction.findFirstOrThrow({
      where: { sourceType: "PURCHASE", sourceId: result.purchase.id },
    });
    expect(ledger.type).toBe("PURCHASE_PAYMENT");
    expect(ledger.amount.toFixed(2)).toBe("-1100.00");
    expect(ledger.balanceAfter.toFixed(2)).toBe("3900.00");
  });

  it("blends a second purchase into the weighted average", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "10000" });
    const category = await createTestCategory();

    await purchase(user.id, account.id, category.id, { quantity: 10, unitPrice: "100" });
    await purchase(user.id, account.id, category.id, { quantity: 10, unitPrice: "200" });

    const balance = await inventoryOf(category.id);
    expect(balance.quantity).toBe(20);
    expect(balance.inventoryValue.toFixed(2)).toBe("3000.00");
    expect(balance.averageCost.toFixed(4)).toBe("150.0000");
  });

  it("rejects a purchase the account cannot pay for", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "500" });
    const category = await createTestCategory();

    await expect(
      purchase(user.id, account.id, category.id, { quantity: 10, unitPrice: "100" }),
    ).rejects.toThrow(/Insufficient cash/);

    expect((await balanceOf(account.id)).toFixed(2)).toBe("500.00");
    expect((await inventoryOf(category.id)).quantity).toBe(0);
  });

  it("reverses a purchase when stock is still intact", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "5000" });
    const category = await createTestCategory();

    const { purchase: created } = await purchase(user.id, account.id, category.id, {
      quantity: 10,
      unitPrice: "100",
    });

    await runFinancialTransaction((tx) =>
      reversePurchase(tx, { purchaseId: created.id, reversedById: user.id, reason: "Wrong supplier" }),
    );

    expect((await balanceOf(account.id)).toFixed(2)).toBe("5000.00");
    const balance = await inventoryOf(category.id);
    expect(balance.quantity).toBe(0);
    expect(balance.inventoryValue.toFixed(2)).toBe("0.00");

    const reloaded = await prisma.purchase.findUniqueOrThrow({ where: { id: created.id } });
    expect(reloaded.status).toBe("REVERSED");
  });
});

describe("sales, COGS and profit", () => {
  it("snapshots cost, reduces stock, and receives cash", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "5000" });
    const category = await createTestCategory();
    const freight = await createTestChargeType();
    await purchase(user.id, account.id, category.id, {
      quantity: 10,
      unitPrice: "100",
      charges: [{ chargeTypeId: freight.id, amount: "100" }],
    });

    const { sale } = await sell(user.id, account.id, category.id, {
      quantity: 4,
      unitPrice: "150",
    });

    expect(sale.subtotal.toFixed(2)).toBe("600.00");
    expect(sale.totalCost.toFixed(2)).toBe("440.00");
    expect(sale.grossProfit.toFixed(2)).toBe("160.00");

    const balance = await inventoryOf(category.id);
    expect(balance.quantity).toBe(6);
    expect(balance.inventoryValue.toFixed(2)).toBe("660.00");
    expect(balance.averageCost.toFixed(4)).toBe("110.0000");
    expect((await balanceOf(account.id)).toFixed(2)).toBe("4500.00");

    const item = await prisma.saleItem.findFirstOrThrow({ where: { saleId: sale.id } });
    expect(item.unitCost.toFixed(4)).toBe("110.0000");
    expect(item.totalCost.toFixed(2)).toBe("440.00");
  });

  it("rejects a sale that exceeds available stock", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "5000" });
    const category = await createTestCategory();
    await purchase(user.id, account.id, category.id, { quantity: 5, unitPrice: "100" });

    await expect(
      sell(user.id, account.id, category.id, { quantity: 6, unitPrice: "150" }),
    ).rejects.toThrow(/Insufficient stock/);

    expect((await inventoryOf(category.id)).quantity).toBe(5);
    expect((await balanceOf(account.id)).toFixed(2)).toBe("4500.00");
  });

  it("reverses a sale, restoring stock and cash while keeping history", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "5000" });
    const category = await createTestCategory();
    await purchase(user.id, account.id, category.id, { quantity: 10, unitPrice: "100" });
    const { sale } = await sell(user.id, account.id, category.id, { quantity: 4, unitPrice: "150" });

    await runFinancialTransaction((tx) =>
      reverseSale(tx, { saleId: sale.id, reason: "Customer returned goods", reversedById: user.id }),
    );

    expect((await inventoryOf(category.id)).quantity).toBe(10);
    expect((await balanceOf(account.id)).toFixed(2)).toBe("4000.00");

    const reloaded = await prisma.sale.findUniqueOrThrow({ where: { id: sale.id } });
    expect(reloaded.status).toBe("REVERSED");
    // The original document and its cost snapshot remain untouched.
    expect(reloaded.totalCost.toFixed(2)).toBe("400.00");

    const movements = await prisma.inventoryMovement.findMany({
      where: { saleId: sale.id },
      orderBy: { createdAt: "asc" },
    });
    expect(movements.map((movement) => movement.type)).toEqual(["SALE", "REVERSAL"]);
  });

  it("blocks reversing a purchase after its stock has been sold", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "5000" });
    const category = await createTestCategory();
    const { purchase: created } = await purchase(user.id, account.id, category.id, {
      quantity: 2,
      unitPrice: "100",
    });
    await sell(user.id, account.id, category.id, { quantity: 2, unitPrice: "150" });

    await expect(
      runFinancialTransaction((tx) =>
        reversePurchase(tx, { purchaseId: created.id, reversedById: user.id }),
      ),
    ).rejects.toThrow(/no longer have enough stock/);
  });
});

describe("expenses and transfers", () => {
  it("posts and reverses an operating expense", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "10000" });
    const category = await createTestExpenseCategory("Shop rent");

    await expect(
      runFinancialTransaction((tx) =>
        postExpense(tx, {
          expenseCategoryId: category.id,
          description: "December shop rent",
          amount: D("12000"),
          expenseDate: documentDate,
          financialAccountId: account.id,
          createdById: user.id,
        }),
      ),
    ).rejects.toThrow(/Insufficient cash/);

    const { expense } = await runFinancialTransaction((tx) =>
      postExpense(tx, {
        expenseCategoryId: category.id,
        description: "December shop rent",
        amount: D("9000"),
        expenseDate: documentDate,
        financialAccountId: account.id,
        createdById: user.id,
      }),
    );

    expect((await balanceOf(account.id)).toFixed(2)).toBe("1000.00");

    await runFinancialTransaction((tx) =>
      reverseExpense(tx, { expenseId: expense.id, reversedById: user.id, reason: "Duplicate entry" }),
    );
    expect((await balanceOf(account.id)).toFixed(2)).toBe("10000.00");
  });

  it("moves cash between two accounts atomically", async () => {
    const { user } = await setup();
    const cash = await createTestAccount({ openingBalance: "7500" });
    const bank = await createTestAccount({ openingBalance: "2500" });

    await runFinancialTransaction((tx) =>
      postTransfer(tx, {
        fromAccountId: cash.id,
        toAccountId: bank.id,
        amount: D("3000"),
        transactionDate: documentDate,
        description: "Cash deposit",
        createdById: user.id,
      }),
    );

    expect((await balanceOf(cash.id)).toFixed(2)).toBe("4500.00");
    expect((await balanceOf(bank.id)).toFixed(2)).toBe("5500.00");
  });
});

describe("stock adjustments", () => {
  it("adds opening stock and writes down the last units on a full decrease", async () => {
    const { user } = await setup();
    const category = await createTestCategory();

    await runFinancialTransaction((tx) =>
      postStockAdjustment(tx, {
        stampCategoryId: category.id,
        type: "OPENING",
        quantity: 3,
        unitCost: D("33.33"),
        reason: "Opening count",
        adjustmentDate: documentDate,
        createdById: user.id,
      }),
    );

    let balance = await inventoryOf(category.id);
    expect(balance.quantity).toBe(3);
    expect(balance.inventoryValue.toFixed(2)).toBe("99.99");
    expect(balance.averageCost.toFixed(4)).toBe("33.3300");

    await runFinancialTransaction((tx) =>
      postStockAdjustment(tx, {
        stampCategoryId: category.id,
        type: "DECREASE",
        quantity: 3,
        unitCost: D("0"),
        reason: "Damaged stock",
        adjustmentDate: documentDate,
        createdById: user.id,
      }),
    );

    balance = await inventoryOf(category.id);
    expect(balance.quantity).toBe(0);
    expect(balance.inventoryValue.toFixed(2)).toBe("0.00");
    expect(balance.averageCost.toFixed(4)).toBe("0.0000");
  });

  it("reverses an opening adjustment back to zero stock", async () => {
    const { user } = await setup();
    const category = await createTestCategory();

    const opening = await runFinancialTransaction((tx) =>
      postStockAdjustment(tx, {
        stampCategoryId: category.id,
        type: "OPENING",
        quantity: 5,
        unitCost: D("20"),
        reason: "Opening count",
        adjustmentDate: documentDate,
        createdById: user.id,
      }),
    );

    await runFinancialTransaction((tx) =>
      reverseStockAdjustment(tx, { adjustmentId: opening.id, reversedById: user.id }),
    );

    const balance = await inventoryOf(category.id);
    expect(balance.quantity).toBe(0);
    expect(balance.inventoryValue.toFixed(2)).toBe("0.00");
    const reloaded = await prisma.stockAdjustment.findUniqueOrThrow({
      where: { id: opening.id },
    });
    expect(reloaded.status).toBe("REVERSED");
  });

  it("rejects a decrease beyond the quantity on hand", async () => {
    const { user } = await setup();
    const category = await createTestCategory();

    await expect(
      runFinancialTransaction((tx) =>
        postStockAdjustment(tx, {
          stampCategoryId: category.id,
          type: "DECREASE",
          quantity: 1,
          unitCost: D("10"),
          reason: "Count correction",
          adjustmentDate: documentDate,
          createdById: user.id,
        }),
      ),
    ).rejects.toThrow(/Insufficient stock for this adjustment/);
  });
});

describe("integrity guarantees", () => {
  it("records an audit entry for every document mutation", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "5000" });
    const category = await createTestCategory();
    const { purchase: created } = await purchase(user.id, account.id, category.id, {
      quantity: 2,
      unitPrice: "100",
    });

    const entry = await prisma.auditLog.findFirst({
      where: { entityType: "Purchase", entityId: created.id },
    });
    expect(entry?.action).toBe("CREATE");
    expect(entry?.userId).toBe(user.id);
    expect(entry?.description).toMatch(/Recorded purchase/);
  });

  it("keeps ledger and inventory movements append-only", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "5000" });
    const category = await createTestCategory();
    await purchase(user.id, account.id, category.id, { quantity: 2, unitPrice: "100" });

    const ledger = await prisma.financialTransaction.findFirstOrThrow();
    await expect(
      prisma.financialTransaction.update({
        where: { id: ledger.id },
        data: { amount: D("1") },
      }),
    ).rejects.toThrow(/append-only/);

    const movement = await prisma.inventoryMovement.findFirstOrThrow();
    await expect(
      prisma.inventoryMovement.delete({ where: { id: movement.id } }),
    ).rejects.toThrow(/append-only/);
  });

  it("lets only one of two concurrent sales take the last stock", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "5000" });
    const category = await createTestCategory();
    await purchase(user.id, account.id, category.id, { quantity: 10, unitPrice: "100" });

    const attempts = await Promise.allSettled([
      sell(user.id, account.id, category.id, { quantity: 10, unitPrice: "150" }),
      sell(user.id, account.id, category.id, { quantity: 10, unitPrice: "150" }),
    ]);

    const fulfilled = attempts.filter((attempt) => attempt.status === "fulfilled");
    const rejected = attempts.filter((attempt) => attempt.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((await inventoryOf(category.id)).quantity).toBe(0);
  });
});

describe("reports", () => {
  it("computes P&L and cash from completed documents", async () => {
    const { user } = await setup();
    const account = await createTestAccount({ openingBalance: "10000" });
    const category = await createTestCategory();
    const expenseCategory = await createTestExpenseCategory();

    await purchase(user.id, account.id, category.id, { quantity: 10, unitPrice: "100" });
    await sell(user.id, account.id, category.id, { quantity: 4, unitPrice: "150" });
    await runFinancialTransaction((tx) =>
      postExpense(tx, {
        expenseCategoryId: expenseCategory.id,
        description: "Office supplies",
        amount: D("50"),
        expenseDate: documentDate,
        financialAccountId: account.id,
        createdById: user.id,
      }),
    );

    const monthStart = `${todayInput().slice(0, 7)}-01`;
    const pnl = await getProfitAndLoss({ from: monthStart, to: todayInput() });
    expect(pnl.revenue.toFixed(2)).toBe("600.00");
    expect(pnl.cogs.toFixed(2)).toBe("400.00");
    expect(pnl.grossProfit.toFixed(2)).toBe("200.00");
    expect(pnl.expensesTotal.toFixed(2)).toBe("50.00");
    expect(pnl.netProfit.toFixed(2)).toBe("150.00");

    const cash = await getCashPosition();
    expect(cash.total.toFixed(2)).toBe("9550.00");

    const snapshot = await getDashboardSnapshot();
    expect(snapshot.inventory.totalUnits).toBe(6);
    expect(snapshot.recentSales).toHaveLength(1);
    expect(snapshot.recentPurchases).toHaveLength(1);
  });
});
