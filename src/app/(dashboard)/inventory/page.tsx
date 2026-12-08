import Link from "next/link";
import { ClipboardList, PackagePlus } from "lucide-react";
import { requirePermission } from "@/lib/session";
import {
  listInventory,
  getInventorySummary,
  listRecentStockAdjustments,
} from "@/modules/stamps/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney, formatQty, titleCase } from "@/lib/format";
import { formatDate } from "@/lib/dates";
import { ReverseStockAdjustmentButton } from "@/modules/stamps/components/reverse-adjustment-button";

export const metadata = { title: "Inventory" };

export default async function InventoryPage() {
  const user = await requirePermission("inventory.view");
  const [categories, summary, adjustments] = await Promise.all([
    listInventory(),
    getInventorySummary(),
    listRecentStockAdjustments(),
  ]);
  const canAdjust = user.permissions.includes("inventory.manage");

  return (
    <div>
      <PageHeader
        title="Inventory"
        description="Current stock and weighted-average valuation per stamp category."
        actions={
          canAdjust ? (
            <Button render={<Link href="/inventory/new" />}>
              <PackagePlus className="size-4" />
              Stock adjustment
            </Button>
          ) : null
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Inventory value" value={formatMoney(summary.totalValue)} />
        <StatCard label="Units on hand" value={formatQty(summary.totalUnits)} />
        <StatCard label="Categories" value={String(summary.categories)} />
        <StatCard
          label="Empty categories"
          value={String(summary.emptyCategories)}
          tone={summary.emptyCategories > 0 ? "warning" : "default"}
        />
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Stock by category</CardTitle>
        </CardHeader>
        <CardContent>
          {categories.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No stamp categories exist yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead className="text-right">Average cost</TableHead>
                  <TableHead className="text-right">Inventory value</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((category) => {
                  const balance = category.balance;
                  const low =
                    balance && balance.quantity <= category.reorderLevel && category.reorderLevel > 0;
                  return (
                    <TableRow key={category.id}>
                      <TableCell>
                        <Link
                          href={`/stamps/${category.id}`}
                          className="font-medium hover:underline"
                        >
                          {category.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {category.code} · {category.unit}
                        </p>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span className={low ? "font-semibold text-amber-600" : undefined}>
                          {formatQty(balance?.quantity ?? 0)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(balance?.averageCost.toString() ?? "0")}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatMoney(balance?.inventoryValue.toString() ?? "0")}
                      </TableCell>
                      <TableCell>
                        {low ? (
                          <Badge variant="outline" className="border-amber-300 text-amber-700">
                            Low stock
                          </Badge>
                        ) : (
                          <Badge variant="secondary">OK</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {canAdjust ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            render={<Link href={`/inventory/new?categoryId=${category.id}`} />}
                          >
                            <ClipboardList className="size-3.5" />
                            Adjust
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent stock adjustments</CardTitle>
        </CardHeader>
        <CardContent>
          {adjustments.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No stock adjustments recorded yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Total cost</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {adjustments.map((adjustment) => (
                  <TableRow key={adjustment.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDate(adjustment.adjustmentDate)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{adjustment.reference}</TableCell>
                    <TableCell>{adjustment.stampCategory.name}</TableCell>
                    <TableCell>{titleCase(adjustment.type)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatQty(adjustment.quantity)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(adjustment.totalCost.toString())}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={adjustment.status === "COMPLETED" ? "secondary" : "outline"}
                      >
                        {adjustment.status === "COMPLETED" ? "Completed" : "Reversed"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {canAdjust &&
                      adjustment.status === "COMPLETED" &&
                      !adjustment.reversalEntry ? (
                        <ReverseStockAdjustmentButton
                          adjustmentId={adjustment.id}
                          reference={adjustment.reference}
                        />
                      ) : null}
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
