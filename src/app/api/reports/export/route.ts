import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { businessDateRange, todayInput } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { getInventoryValuation, getProfitAndLoss } from "@/modules/reports/queries";

export const dynamic = "force-dynamic";

type CsvCell = string | number | null | undefined;

function escapeCell(value: CsvCell): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

function toCsv(header: string[], rows: CsvCell[][]): string {
  const lines = [header, ...rows].map((row) => row.map(escapeCell).join(","));
  return `\uFEFF${lines.join("\r\n")}`;
}

function csvResponse(filename: string, content: string) {
  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!user.permissions.includes("reports.view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "profit";
  const today = todayInput();
  const fromParam = url.searchParams.get("from") ?? `${today.slice(0, 7)}-01`;
  const toParam = url.searchParams.get("to") ?? today;
  const from = datePattern.test(fromParam) ? fromParam : `${today.slice(0, 7)}-01`;
  const to = datePattern.test(toParam) ? toParam : today;
  if (from > to) {
    return NextResponse.json({ error: "The start date must be before the end date" }, { status: 400 });
  }

  const dateFilter = businessDateRange(from, to);

  if (type === "sales") {
    const sales = await prisma.sale.findMany({
      where: { saleDate: dateFilter },
      orderBy: [{ saleDate: "asc" }, { reference: "asc" }],
      select: {
        reference: true,
        saleDate: true,
        customerName: true,
        subtotal: true,
        totalCost: true,
        grossProfit: true,
        status: true,
      },
    });
    return csvResponse(
      `sales-${from}-${to}.csv`,
      toCsv(
        ["Reference", "Date", "Customer", "Revenue", "COGS", "Gross profit", "Status"],
        sales.map((sale) => [
          sale.reference,
          sale.saleDate.toISOString().slice(0, 10),
          sale.customerName,
          formatMoney(sale.subtotal.toString()),
          formatMoney(sale.totalCost.toString()),
          formatMoney(sale.grossProfit.toString()),
          sale.status,
        ]),
      ),
    );
  }

  if (type === "purchases") {
    const purchases = await prisma.purchase.findMany({
      where: { purchaseDate: dateFilter },
      orderBy: [{ purchaseDate: "asc" }, { reference: "asc" }],
      select: {
        reference: true,
        purchaseDate: true,
        supplierName: true,
        subtotal: true,
        chargesTotal: true,
        totalCost: true,
        status: true,
      },
    });
    return csvResponse(
      `purchases-${from}-${to}.csv`,
      toCsv(
        ["Reference", "Date", "Supplier", "Subtotal", "Charges", "Total paid", "Status"],
        purchases.map((purchase) => [
          purchase.reference,
          purchase.purchaseDate.toISOString().slice(0, 10),
          purchase.supplierName,
          formatMoney(purchase.subtotal.toString()),
          formatMoney(purchase.chargesTotal.toString()),
          formatMoney(purchase.totalCost.toString()),
          purchase.status,
        ]),
      ),
    );
  }

  if (type === "inventory") {
    const inventory = await getInventoryValuation();
    return csvResponse(
      `inventory-${today}.csv`,
      toCsv(
        ["Code", "Category", "Unit", "Quantity", "Average cost", "Inventory value", "Reorder level"],
        inventory.balances.map((balance) => [
          balance.stampCategory.code,
          balance.stampCategory.name,
          balance.stampCategory.unit,
          balance.quantity,
          formatMoney(balance.averageCost.toString()),
          formatMoney(balance.inventoryValue.toString()),
          balance.stampCategory.reorderLevel,
        ]),
      ),
    );
  }

  if (type === "profit") {
    const pnl = await getProfitAndLoss({ from, to });
    const rows: CsvCell[][] = [
      ["Completed sales", pnl.salesCount, ""],
      ["Revenue", formatMoney(pnl.revenue.toString()), ""],
      ["Cost of goods sold", formatMoney(pnl.cogs.toString()), ""],
      ["Gross profit", formatMoney(pnl.grossProfit.toString()), ""],
      ["Operating expenses", formatMoney(pnl.expensesTotal.toString()), ""],
      ["Net profit", formatMoney(pnl.netProfit.toString()), ""],
      ["Gross margin", `${pnl.margin.toFixed(2)}%`, ""],
      ...pnl.expenseByCategory.map((row) => [
        `Expense: ${row.name}`,
        formatMoney(row.amount.toString()),
        "",
      ]),
    ];
    return csvResponse(
      `profit-and-loss-${from}-${to}.csv`,
      toCsv(["Line", "Amount", "Note"], rows),
    );
  }

  return NextResponse.json({ error: "Unknown export type" }, { status: 400 });
}
