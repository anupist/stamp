import Link from "next/link";
import { Plus, ShoppingCart } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { getPurchaseSummary, listPurchases } from "@/modules/purchases/queries";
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

export const metadata = { title: "Purchases" };

export default async function PurchasesPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; status?: string }>;
}) {
  const user = await requirePermission("purchases.view");
  const filters = await searchParams;
  const [purchases, summary] = await Promise.all([
    listPurchases({
      from: filters.from,
      to: filters.to,
      status:
        filters.status === "COMPLETED" || filters.status === "REVERSED"
          ? filters.status
          : undefined,
    }),
    getPurchaseSummary(),
  ]);
  const canManage = user.permissions.includes("purchases.manage");

  return (
    <div>
      <PageHeader
        title="Purchases"
        description="Stock purchases with capitalised charges and atomic cash payment."
        actions={
          canManage ? (
            <Button render={<Link href="/purchases/new" />}>
              <Plus className="size-4" />
              New purchase
            </Button>
          ) : null
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Purchases" value={String(summary.count)} />
        <StatCard label="Goods subtotal" value={formatMoney(summary.subtotal)} />
        <StatCard label="Capitalised charges" value={formatMoney(summary.charges)} />
        <StatCard label="Total paid" value={formatMoney(summary.total)} />
      </div>

      <form className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5" action="/purchases">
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
        <Button variant="ghost" render={<Link href="/purchases" />}>
          Reset
        </Button>
      </form>

      {purchases.length === 0 ? (
        <EmptyState
          title="No purchases found"
          description="Record a purchase to add stock and capitalise freight, duty, or other charges."
          action={
            canManage ? (
              <Button render={<Link href="/purchases/new" />}>
                <ShoppingCart className="size-4" />
                Record purchase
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
                  <TableHead>Supplier</TableHead>
                  <TableHead className="text-right">Subtotal</TableHead>
                  <TableHead className="text-right">Charges</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {purchases.map((purchase) => (
                  <TableRow key={purchase.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDate(purchase.purchaseDate)}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/purchases/${purchase.id}`}
                        className="font-mono text-xs font-medium hover:underline"
                      >
                        {purchase.reference}
                      </Link>
                    </TableCell>
                    <TableCell>{purchase.supplierName}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(purchase.subtotal.toString())}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(purchase.chargesTotal.toString())}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatMoney(purchase.totalCost.toString())}
                    </TableCell>
                    <TableCell className="text-sm">{purchase.financialAccount.name}</TableCell>
                    <TableCell>
                      <Badge variant={purchase.status === "COMPLETED" ? "secondary" : "outline"}>
                        {purchase.status === "COMPLETED" ? "Completed" : "Reversed"}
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
