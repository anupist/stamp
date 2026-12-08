import Link from "next/link";
import { requirePermission } from "@/lib/session";
import {
  getCapitalReport,
  getCategoryProfitability,
  getInventoryValuation,
  getMonthlyTrend,
  getProfitAndLoss,
} from "@/modules/reports/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { ProfitTrendChart } from "@/components/dashboard/trend-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney, formatQty, formatPercent } from "@/lib/format";
import { formatDate, todayInput } from "@/lib/dates";

export const metadata = { title: "Reports" };

function defaultRange() {
  const today = todayInput();
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requirePermission("reports.view");
  const params = await searchParams;
  const fallback = defaultRange();
  const from = params.from ?? fallback.from;
  const to = params.to ?? fallback.to;

  let range = { from, to };
  let rangeError: string | null = null;
  if (from > to) {
    rangeError = "The start date must be on or before the end date. Showing the current month.";
    range = fallback;
  }

  const [pnl, categories, trend, inventory, capital] = await Promise.all([
    getProfitAndLoss(range),
    getCategoryProfitability(range),
    getMonthlyTrend(6),
    getInventoryValuation(),
    getCapitalReport(),
  ]);

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Profit & loss, category profitability, inventory valuation, and investor capital."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              render={
                <a
                  href={`/api/reports/export?type=profit&from=${range.from}&to=${range.to}`}
                  download
                />
              }
            >
              P&L CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              render={
                <a
                  href={`/api/reports/export?type=sales&from=${range.from}&to=${range.to}`}
                  download
                />
              }
            >
              Sales CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              render={
                <a
                  href={`/api/reports/export?type=purchases&from=${range.from}&to=${range.to}`}
                  download
                />
              }
            >
              Purchases CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              render={<a href="/api/reports/export?type=inventory" download />}
            >
              Inventory CSV
            </Button>
          </>
        }
      />

      <form className="mb-6 flex flex-wrap items-end gap-2" action="/reports">
        <div>
          <label htmlFor="from" className="mb-1 block text-xs font-medium text-muted-foreground">
            From
          </label>
          <Input id="from" type="date" name="from" defaultValue={range.from} />
        </div>
        <div>
          <label htmlFor="to" className="mb-1 block text-xs font-medium text-muted-foreground">
            To
          </label>
          <Input id="to" type="date" name="to" defaultValue={range.to} />
        </div>
        <Button type="submit" variant="outline">
          Apply range
        </Button>
        <Button variant="ghost" render={<Link href="/reports" />}>
          Current month
        </Button>
      </form>

      {rangeError ? (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          {rangeError}
        </div>
      ) : null}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue" value={formatMoney(pnl.revenue.toString())} />
        <StatCard label="Cost of goods sold" value={formatMoney(pnl.cogs.toString())} />
        <StatCard
          label="Gross profit"
          value={formatMoney(pnl.grossProfit.toString())}
          hint={`${formatPercent(pnl.margin.toString())} margin`}
          tone={pnl.grossProfit.isNegative() ? "negative" : "positive"}
        />
        <StatCard
          label="Net profit"
          value={formatMoney(pnl.netProfit.toString())}
          hint={`After ${formatMoney(pnl.expensesTotal.toString())} expenses`}
          tone={pnl.netProfit.isNegative() ? "negative" : "positive"}
        />
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Profit & loss statement</CardTitle>
          <CardDescription>
            {formatDate(new Date(`${range.from}T00:00:00.000Z`))} –{" "}
            {formatDate(new Date(`${range.to}T00:00:00.000Z`))} · completed documents only
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between border-b py-2">
              <span>Sales revenue ({pnl.salesCount} sales)</span>
              <span className="font-medium tabular-nums">{formatMoney(pnl.revenue.toString())}</span>
            </div>
            <div className="flex justify-between border-b py-2">
              <span className="text-muted-foreground">Less: cost of goods sold</span>
              <span className="tabular-nums">({formatMoney(pnl.cogs.toString())})</span>
            </div>
            <div className="flex justify-between border-b py-2 font-semibold">
              <span>Gross profit</span>
              <span className="tabular-nums">{formatMoney(pnl.grossProfit.toString())}</span>
            </div>
            <div className="flex justify-between border-b py-2">
              <span className="text-muted-foreground">Less: operating expenses</span>
              <span className="tabular-nums">({formatMoney(pnl.expensesTotal.toString())})</span>
            </div>
            <div className="flex justify-between py-2 text-base font-semibold">
              <span>Net profit</span>
              <span
                className={`tabular-nums ${pnl.netProfit.isNegative() ? "text-red-600" : "text-emerald-600"}`}
              >
                {formatMoney(pnl.netProfit.toString())}
              </span>
            </div>
          </div>

          {pnl.expenseByCategory.length > 0 ? (
            <div className="mt-6">
              <h4 className="mb-2 text-sm font-semibold">Expenses by category</h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {pnl.expenseByCategory.map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                  >
                    <span>{row.name}</span>
                    <span className="tabular-nums">{formatMoney(row.amount.toString())}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Six-month trend</CardTitle>
          <CardDescription>Revenue, gross profit, expenses, and net profit by month.</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfitTrendChart
            data={trend.map((point) => ({
              label: point.label,
              revenue: point.revenue,
              grossProfit: point.grossProfit,
              expenses: point.expenses,
              netProfit: point.netProfit,
            }))}
          />
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Category profitability</CardTitle>
            <CardDescription>Revenue, COGS, and profit for the selected range.</CardDescription>
          </CardHeader>
          <CardContent>
            {categories.length === 0 ? (
              <EmptyState
                title="No sales in this range"
                description="Category profitability appears once sales are recorded."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">COGS</TableHead>
                    <TableHead className="text-right">Profit</TableHead>
                    <TableHead className="text-right">Margin</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categories.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <Link href={`/stamps/${row.id}`} className="font-medium hover:underline">
                          {row.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{row.code}</p>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatQty(row.quantity)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(row.revenue.toString())}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(row.cogs.toString())}
                      </TableCell>
                      <TableCell
                        className={`text-right font-medium tabular-nums ${row.profit.isNegative() ? "text-red-600" : "text-emerald-600"}`}
                      >
                        {formatMoney(row.profit.toString())}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatPercent(row.margin.toString())}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Inventory valuation</CardTitle>
            <CardDescription>
              {formatQty(inventory.totalUnits)} units valued at{" "}
              {formatMoney(inventory.totalValue.toString())}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {inventory.balances.length === 0 ? (
              <EmptyState
                title="No inventory balances"
                description="Create stamp categories and add stock to see valuation."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Avg. cost</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead>Stock</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventory.balances.map((balance) => {
                    const low =
                      balance.stampCategory.reorderLevel > 0 &&
                      balance.quantity <= balance.stampCategory.reorderLevel;
                    return (
                      <TableRow key={balance.id}>
                        <TableCell>
                          <Link
                            href={`/stamps/${balance.stampCategory.id}`}
                            className="font-medium hover:underline"
                          >
                            {balance.stampCategory.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {balance.stampCategory.code}
                          </p>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatQty(balance.quantity)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(balance.averageCost.toString())}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatMoney(balance.inventoryValue.toString())}
                        </TableCell>
                        <TableCell>
                          {low ? (
                            <Badge variant="outline" className="border-amber-300 text-amber-700">
                              Low
                            </Badge>
                          ) : (
                            <Badge variant="secondary">OK</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Investor capital</CardTitle>
          <CardDescription>
            Net capital of {formatMoney(capital.netCapital.toString())} across{" "}
            {capital.rows.length} investors.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {capital.rows.length === 0 ? (
            <EmptyState
              title="No investors yet"
              description="Add investors and record capital contributions."
              action={<Button render={<Link href="/investors/new" />}>Add investor</Button>}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Investor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Invested</TableHead>
                  <TableHead className="text-right">Withdrawn</TableHead>
                  <TableHead className="text-right">Capital balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {capital.rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Link href={`/investors/${row.id}`} className="font-medium hover:underline">
                        {row.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{row.code}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.status === "ACTIVE" ? "secondary" : "outline"}>
                        {row.status === "ACTIVE" ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(row.contributed.toString())}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(row.withdrawn.toString())}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatMoney(row.capital.toString())}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
