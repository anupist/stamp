import Link from "next/link";
import { BadgeDollarSign, Plus } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { getSalesSummary, listSales } from "@/modules/sales/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/shared/form-field";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/format";
import { formatDate } from "@/lib/dates";

export const metadata = { title: "Sales" };

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; status?: string }>;
}) {
  const user = await requirePermission("sales.view");
  const filters = await searchParams;
  const [sales, summary] = await Promise.all([
    listSales({
      from: filters.from,
      to: filters.to,
      status:
        filters.status === "COMPLETED" || filters.status === "REVERSED"
          ? filters.status
          : undefined,
    }),
    getSalesSummary({ from: filters.from, to: filters.to }),
  ]);
  const canManage = user.permissions.includes("sales.manage");

  return (
    <div>
      <PageHeader
        title="Sales"
        description="Each sale snapshots the weighted-average cost so historical profit never changes."
        actions={
          canManage ? (
            <Button render={<Link href="/sales/new" />}>
              <Plus className="size-4" />
              New sale
            </Button>
          ) : null
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sales" value={String(summary.count)} />
        <StatCard label="Revenue" value={formatMoney(summary.revenue)} />
        <StatCard label="Cost of goods sold" value={formatMoney(summary.cogs)} />
        <StatCard
          label="Gross profit"
          value={formatMoney(summary.grossProfit)}
          tone={summary.grossProfit < 0 ? "warning" : "default"}
        />
      </div>

      <form className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5" action="/sales">
        <Input type="date" name="from" defaultValue={filters.from ?? ""} />
        <Input type="date" name="to" defaultValue={filters.to ?? ""} />
        <NativeSelect name="status" defaultValue={filters.status ?? ""}>
          <option value="">All statuses</option>
          <option value="COMPLETED">Completed</option>
          <option value="REVERSED">Reversed</option>
        </NativeSelect>
        <Button type="submit" variant="outline">
          Filter
        </Button>
        <Button variant="ghost" render={<Link href="/sales" />}>
          Reset
        </Button>
      </form>

      {sales.length === 0 ? (
        <EmptyState
          title="No sales found"
          description="Record a sale to reduce stock, recognise revenue, and snapshot COGS."
          action={
            canManage ? (
              <Button render={<Link href="/sales/new" />}>
                <BadgeDollarSign className="size-4" />
                Record sale
              </Button>
            ) : null
          }
        />
      ) : (
        <Card>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">COGS</TableHead>
                  <TableHead className="text-right">Gross profit</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDate(sale.saleDate)}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/sales/${sale.id}`}
                        className="font-mono text-xs font-medium hover:underline"
                      >
                        {sale.reference}
                      </Link>
                    </TableCell>
                    <TableCell>{sale.customerName}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(sale.subtotal.toString())}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(sale.totalCost.toString())}
                    </TableCell>
                    <TableCell
                      className={`text-right font-medium tabular-nums ${Number(sale.grossProfit) < 0 ? "text-red-600" : "text-emerald-600"}`}
                    >
                      {formatMoney(sale.grossProfit.toString())}
                    </TableCell>
                    <TableCell className="text-sm">{sale.financialAccount.name}</TableCell>
                    <TableCell>
                      <Badge variant={sale.status === "COMPLETED" ? "secondary" : "outline"}>
                        {sale.status === "COMPLETED" ? "Completed" : "Reversed"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
