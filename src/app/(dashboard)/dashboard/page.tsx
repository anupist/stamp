import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpRight,
  Boxes,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { requirePermission } from "@/lib/session";
import { getDashboardSnapshot } from "@/modules/reports/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { ProfitTrendChart } from "@/components/dashboard/trend-chart";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney, formatQty } from "@/lib/format";
import { formatDate } from "@/lib/dates";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requirePermission("dashboard.view");
  const snapshot = await getDashboardSnapshot();

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user.name.split(" ")[0]}`}
        description="Capital, cash, inventory, and profit at a glance. Figures are computed from completed documents."
        actions={
          <>
            <Button variant="outline" render={<Link href="/reports" />}>
              <ArrowUpRight className="size-4" />
              Reports
            </Button>
            <Button render={<Link href="/sales/new" />}>
              <ArrowDownToLine className="size-4" />
              Record sale
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Cash & bank"
          value={formatMoney(snapshot.cash.total.toString())}
          hint={`${snapshot.cash.accounts.length} active accounts`}
          icon={Wallet}
        />
        <StatCard
          label="Inventory value"
          value={formatMoney(snapshot.inventory.totalValue.toString())}
          hint={`${formatQty(snapshot.inventory.totalUnits)} units`}
          icon={Boxes}
        />
        <StatCard
          label="Investor capital"
          value={formatMoney(snapshot.capital.netCapital.toString())}
          hint={`${snapshot.capital.rows.length} investors`}
          icon={Users}
        />
        <StatCard
          label="Month net profit"
          value={formatMoney(snapshot.pnl.netProfit.toString())}
          hint={`Gross ${formatMoney(snapshot.pnl.grossProfit.toString())}`}
          icon={TrendingUp}
          tone={snapshot.pnl.netProfit.isNegative() ? "negative" : "positive"}
        />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader>
            <CardTitle>Six-month performance</CardTitle>
            <CardDescription>Completed sales, COGS, operating expenses, and net profit.</CardDescription>
          </CardHeader>
          <CardContent>
            <ProfitTrendChart
              data={snapshot.trend.map((point) => ({
                label: point.label,
                revenue: point.revenue,
                grossProfit: point.grossProfit,
                expenses: point.expenses,
                netProfit: point.netProfit,
              }))}
            />
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>This month</CardTitle>
              <CardDescription>
                {formatDate(new Date(`${snapshot.range.from}T00:00:00.000Z`))} –{" "}
                {formatDate(new Date(`${snapshot.range.to}T00:00:00.000Z`))}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Revenue</span>
                <span className="font-medium tabular-nums">
                  {formatMoney(snapshot.pnl.revenue.toString())}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Cost of goods sold</span>
                <span className="tabular-nums">{formatMoney(snapshot.pnl.cogs.toString())}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Gross profit</span>
                <span className="tabular-nums">
                  {formatMoney(snapshot.pnl.grossProfit.toString())}
                </span>
              </div>
              <div className="flex justify-between gap-4 border-t pt-2">
                <span className="text-muted-foreground">Operating expenses</span>
                <span className="tabular-nums">
                  {formatMoney(snapshot.pnl.expensesTotal.toString())}
                </span>
              </div>
              <div className="flex justify-between gap-4 font-semibold">
                <span>Net profit</span>
                <span
                  className={`tabular-nums ${snapshot.pnl.netProfit.isNegative() ? "text-red-600" : "text-emerald-600"}`}
                >
                  {formatMoney(snapshot.pnl.netProfit.toString())}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-amber-600" />
                Low stock
              </CardTitle>
              <CardDescription>Categories at or below their reorder level.</CardDescription>
            </CardHeader>
            <CardContent>
              {snapshot.lowStock.length === 0 ? (
                <p className="text-sm text-muted-foreground">No low-stock categories.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {snapshot.lowStock.map((balance) => (
                    <li key={balance.id} className="flex items-center justify-between gap-3">
                      <Link
                        href={`/stamps/${balance.stampCategory.id}`}
                        className="truncate hover:underline"
                      >
                        {balance.stampCategory.name}
                      </Link>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatQty(balance.quantity)} / {formatQty(balance.stampCategory.reorderLevel)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent sales</CardTitle>
              <CardDescription>Latest completed sales and gross profit.</CardDescription>
            </div>
            <Badge variant="outline">
              <ShoppingCart className="mr-1 size-3" />
              {snapshot.pnl.salesCount} this month
            </Badge>
          </CardHeader>
          <CardContent>
            {snapshot.recentSales.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No sales yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Profit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {snapshot.recentSales.map((sale) => (
                    <TableRow key={sale.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDate(sale.saleDate)}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/sales/${sale.id}`}
                          className="font-mono text-xs hover:underline"
                        >
                          {sale.reference}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-[160px] truncate text-sm">
                        {sale.customerName}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(sale.subtotal.toString())}
                      </TableCell>
                      <TableCell
                        className={`text-right tabular-nums ${Number(sale.grossProfit) < 0 ? "text-red-600" : "text-emerald-600"}`}
                      >
                        {formatMoney(sale.grossProfit.toString())}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent purchases</CardTitle>
              <CardDescription>Latest stock additions and total cash paid.</CardDescription>
            </div>
            <Badge variant="outline">
              <Receipt className="mr-1 size-3" />
              Inventory in
            </Badge>
          </CardHeader>
          <CardContent>
            {snapshot.recentPurchases.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No purchases yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Supplier</TableHead>
                    <TableHead className="text-right">Total paid</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {snapshot.recentPurchases.map((purchase) => (
                    <TableRow key={purchase.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDate(purchase.purchaseDate)}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/purchases/${purchase.id}`}
                          className="font-mono text-xs hover:underline"
                        >
                          {purchase.reference}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate text-sm">
                        {purchase.supplierName}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(purchase.totalCost.toString())}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
