import { prisma } from "@/lib/prisma";
import { businessDateRange, monthKey, monthLabel, todayInput } from "@/lib/dates";
import { D, round2, sum } from "@/lib/decimal";

export type Range = { from: string; to: string };

const COMPLETED = "COMPLETED" as const;

export async function getProfitAndLoss(range: Range) {
  const dateFilter = businessDateRange(range.from, range.to);

  const [sales, expenses] = await Promise.all([
    prisma.sale.findMany({
      where: { status: COMPLETED, saleDate: dateFilter },
      select: { subtotal: true, totalCost: true, grossProfit: true, id: true },
    }),
    prisma.expense.findMany({
      where: { status: COMPLETED, expenseDate: dateFilter },
      select: { amount: true, expenseCategory: { select: { name: true } } },
    }),
  ]);

  const revenue = round2(sum(sales.map((sale) => sale.subtotal)));
  const cogs = round2(sum(sales.map((sale) => sale.totalCost)));
  const grossProfit = round2(sum(sales.map((sale) => sale.grossProfit)));
  const expensesTotal = round2(sum(expenses.map((expense) => expense.amount)));
  const netProfit = round2(grossProfit.minus(expensesTotal));

  const expenseByCategory = new Map<string, ReturnType<typeof D>>();
  for (const expense of expenses) {
    const key = expense.expenseCategory.name;
    expenseByCategory.set(key, (expenseByCategory.get(key) ?? D(0)).plus(expense.amount));
  }

  return {
    salesCount: sales.length,
    revenue,
    cogs,
    grossProfit,
    expensesTotal,
    netProfit,
    margin: revenue.isZero() ? D(0) : round2(grossProfit.dividedBy(revenue).times(100)),
    expenseByCategory: [...expenseByCategory.entries()]
      .map(([name, amount]) => ({ name, amount: round2(amount) }))
      .sort((a, b) => b.amount.comparedTo(a.amount)),
  };
}

export async function getCategoryProfitability(range: Range) {
  const dateFilter = businessDateRange(range.from, range.to);

  const items = await prisma.saleItem.findMany({
    where: { sale: { status: COMPLETED, saleDate: dateFilter } },
    select: {
      quantity: true,
      lineTotal: true,
      totalCost: true,
      grossProfit: true,
      stampCategory: { select: { id: true, name: true, code: true, unit: true } },
    },
  });

  const byCategory = new Map<
    string,
    {
      id: string;
      name: string;
      code: string;
      unit: string;
      quantity: number;
      revenue: ReturnType<typeof D>;
      cogs: ReturnType<typeof D>;
      profit: ReturnType<typeof D>;
    }
  >();

  for (const item of items) {
    const key = item.stampCategory.id;
    const current =
      byCategory.get(key) ??
      {
        id: item.stampCategory.id,
        name: item.stampCategory.name,
        code: item.stampCategory.code,
        unit: item.stampCategory.unit,
        quantity: 0,
        revenue: D(0),
        cogs: D(0),
        profit: D(0),
      };
    current.quantity += item.quantity;
    current.revenue = current.revenue.plus(item.lineTotal);
    current.cogs = current.cogs.plus(item.totalCost);
    current.profit = current.profit.plus(item.grossProfit);
    byCategory.set(key, current);
  }

  return [...byCategory.values()]
    .map((row) => ({
      ...row,
      revenue: round2(row.revenue),
      cogs: round2(row.cogs),
      profit: round2(row.profit),
      margin: row.revenue.isZero() ? D(0) : round2(row.profit.dividedBy(row.revenue).times(100)),
    }))
    .sort((a, b) => b.profit.comparedTo(a.profit));
}

export async function getMonthlyTrend(months = 6) {
  const today = todayInput();
  const [year, month] = today.slice(0, 7).split("-").map(Number);
  const keys: string[] = [];
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(year, month - 1 - offset, 1));
    keys.push(date.toISOString().slice(0, 7));
  }

  const start = new Date(`${keys[0]}-01T00:00:00.000Z`);
  const end = new Date(Date.UTC(year, month, 1));

  const [sales, expenses] = await Promise.all([
    prisma.sale.findMany({
      where: { status: COMPLETED, saleDate: { gte: start, lt: end } },
      select: { saleDate: true, subtotal: true, totalCost: true, grossProfit: true },
    }),
    prisma.expense.findMany({
      where: { status: COMPLETED, expenseDate: { gte: start, lt: end } },
      select: { expenseDate: true, amount: true },
    }),
  ]);

  return keys.map((key) => {
    const monthSales = sales.filter((sale) => monthKey(sale.saleDate) === key);
    const monthExpenses = expenses.filter((expense) => monthKey(expense.expenseDate) === key);
    const revenue = round2(sum(monthSales.map((sale) => sale.subtotal)));
    const cogs = round2(sum(monthSales.map((sale) => sale.totalCost)));
    const grossProfit = round2(sum(monthSales.map((sale) => sale.grossProfit)));
    const expenseTotal = round2(sum(monthExpenses.map((expense) => expense.amount)));
    return {
      key,
      label: monthLabel(key),
      revenue: Number(revenue),
      cogs: Number(cogs),
      grossProfit: Number(grossProfit),
      expenses: Number(expenseTotal),
      netProfit: Number(round2(grossProfit.minus(expenseTotal))),
      salesCount: monthSales.length,
    };
  });
}

export async function getInventoryValuation() {
  const balances = await prisma.inventoryBalance.findMany({
    include: {
      stampCategory: {
        select: { id: true, name: true, code: true, unit: true, reorderLevel: true, isActive: true },
      },
    },
    orderBy: { stampCategory: { name: "asc" } },
  });

  const totalValue = round2(sum(balances.map((balance) => balance.inventoryValue)));
  const totalUnits = balances.reduce((total, balance) => total + balance.quantity, 0);
  const lowStock = balances.filter(
    (balance) =>
      balance.stampCategory.reorderLevel > 0 &&
      balance.quantity <= balance.stampCategory.reorderLevel,
  );

  return { balances, totalValue, totalUnits, lowStock };
}

export async function getCapitalReport() {
  const [investors, transactions] = await Promise.all([
    prisma.investor.findMany({ orderBy: { name: "asc" } }),
    prisma.investorTransaction.findMany({
      select: { investorId: true, amount: true, type: true },
    }),
  ]);

  const rows = investors.map((investor) => {
    const own = transactions.filter((transaction) => transaction.investorId === investor.id);
    const capital = round2(sum(own.map((transaction) => transaction.amount)));
    const contributed = round2(
      sum(
        own
          .filter((transaction) => transaction.type === "INVESTMENT")
          .map((transaction) => transaction.amount),
      ),
    );
    const withdrawn = round2(
      sum(
        own
          .filter((transaction) => transaction.type === "WITHDRAWAL")
          .map((transaction) => transaction.amount.abs()),
      ),
    );
    return {
      id: investor.id,
      name: investor.name,
      code: investor.code,
      status: investor.status,
      capital,
      contributed,
      withdrawn,
    };
  });

  const netCapital = round2(sum(rows.map((row) => row.capital)));
  return { rows, netCapital };
}

export async function getCashPosition() {
  const accounts = await prisma.financialAccount.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true, type: true, currentBalance: true },
  });
  const total = round2(sum(accounts.map((account) => account.currentBalance)));
  return { accounts, total };
}

export async function getDashboardSnapshot() {
  const today = todayInput();
  const range = {
    from: `${today.slice(0, 7)}-01`,
    to: today,
  };

  const [cash, inventory, capital, pnl, trend, lowStock, recentSales, recentPurchases] =
    await Promise.all([
      getCashPosition(),
      getInventoryValuation(),
      getCapitalReport(),
      getProfitAndLoss(range),
      getMonthlyTrend(6),
      prisma.inventoryBalance.findMany({
        where: { quantity: { gt: 0 } },
        include: {
          stampCategory: { select: { id: true, name: true, code: true, unit: true, reorderLevel: true } },
        },
        orderBy: { quantity: "asc" },
        take: 5,
      }),
      prisma.sale.findMany({
        where: { status: COMPLETED },
        orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
        take: 5,
        select: {
          id: true,
          reference: true,
          customerName: true,
          saleDate: true,
          subtotal: true,
          grossProfit: true,
        },
      }),
      prisma.purchase.findMany({
        where: { status: COMPLETED },
        orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }],
        take: 5,
        select: {
          id: true,
          reference: true,
          supplierName: true,
          purchaseDate: true,
          totalCost: true,
        },
      }),
    ]);

  const lowStockRows = lowStock.filter(
    (balance) =>
      balance.stampCategory.reorderLevel > 0 &&
      balance.quantity <= balance.stampCategory.reorderLevel,
  );

  return {
    range,
    cash,
    inventory,
    capital,
    pnl,
    trend,
    lowStock: lowStockRows,
    recentSales,
    recentPurchases,
  };
}
