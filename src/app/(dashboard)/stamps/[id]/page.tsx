import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { requirePermission } from "@/lib/session";
import {
  getStampCategory,
  getRecentMovements,
  getStockAdjustments,
} from "@/modules/stamps/queries";
import { PageHeader } from "@/components/dashboard/page-header";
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
import { formatDate, formatDateTime } from "@/lib/dates";
import { EditStampCategoryForm } from "@/modules/stamps/components/stamp-category-form";
import { ReverseStockAdjustmentButton } from "@/modules/stamps/components/reverse-adjustment-button";

export default async function StampDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("stamps.view");
  const { id } = await params;
  const [category, movements, adjustments] = await Promise.all([
    getStampCategory(id),
    getRecentMovements(id),
    getStockAdjustments(id),
  ]);
  if (!category) notFound();

  const canManage = user.permissions.includes("stamps.manage");
  const canAdjust = user.permissions.includes("inventory.manage");

  return (
    <div>
      <PageHeader
        title={category.name}
        description={`${category.code} · ${category.unit} · reorder level ${category.reorderLevel}`}
        actions={
          <>
            <Button variant="outline" render={<Link href="/stamps" />}>
              <ArrowLeft className="size-4" />
              All categories
            </Button>
            {canAdjust ? (
              <Button render={<Link href={`/inventory/new?categoryId=${category.id}`} />}>
                <ClipboardList className="size-4" />
                Adjust stock
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Quantity on hand</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatQty(category.balance?.quantity ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Average cost</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(category.balance?.averageCost.toString() ?? "0")}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Inventory value</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(category.balance?.inventoryValue.toString() ?? "0")}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Status</p>
            <p className="mt-2">
              <Badge variant={category.isActive ? "secondary" : "outline"}>
                {category.isActive ? "Active" : "Inactive"}
              </Badge>
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Recent inventory movements</CardTitle>
            </CardHeader>
            <CardContent>
              {movements.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No inventory movements yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Unit cost</TableHead>
                      <TableHead className="text-right">Value</TableHead>
                      <TableHead className="text-right">Balance qty</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {movements.map((movement) => (
                      <TableRow key={movement.id}>
                        <TableCell className="whitespace-nowrap text-xs">
                          {formatDateTime(movement.createdAt)}
                        </TableCell>
                        <TableCell>{titleCase(movement.type)}</TableCell>
                        <TableCell
                          className={`text-right tabular-nums ${movement.quantityDelta < 0 ? "text-red-600" : "text-emerald-600"}`}
                        >
                          {movement.quantityDelta > 0 ? "+" : ""}
                          {formatQty(movement.quantityDelta)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(movement.unitCost.toString())}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(movement.valueDelta.toString())}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatQty(movement.quantityAfter)}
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
              <CardTitle>Stock adjustments</CardTitle>
            </CardHeader>
            <CardContent>
              {adjustments.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No stock adjustments for this category.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Cost</TableHead>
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
                        <TableCell className="font-mono text-xs">
                          {adjustment.reference}
                        </TableCell>
                        <TableCell>{titleCase(adjustment.type)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatQty(adjustment.quantity)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(adjustment.totalCost.toString())}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              adjustment.status === "COMPLETED" ? "secondary" : "outline"
                            }
                          >
                            {adjustment.status === "COMPLETED" ? "Completed" : "Reversed"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {canManage &&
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

        {canManage ? (
          <Card>
            <CardHeader>
              <CardTitle>Category settings</CardTitle>
            </CardHeader>
            <CardContent>
              <EditStampCategoryForm
                category={{
                  id: category.id,
                  name: category.name,
                  code: category.code,
                  description: category.description,
                  unit: category.unit,
                  reorderLevel: category.reorderLevel,
                  isActive: category.isActive,
                }}
              />
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
