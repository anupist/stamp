import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { getPurchase } from "@/modules/purchases/queries";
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
import { ReversePurchaseButton } from "@/modules/purchases/components/reverse-purchase-button";

export default async function PurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("purchases.view");
  const { id } = await params;
  const purchase = await getPurchase(id);
  if (!purchase) notFound();

  const canManage = user.permissions.includes("purchases.manage");

  return (
    <div>
      <PageHeader
        title={`Purchase ${purchase.reference}`}
        description={`${purchase.supplierName} · ${formatDate(purchase.purchaseDate)}`}
        actions={
          <>
            <Button variant="outline" render={<Link href="/purchases" />}>
              <ArrowLeft className="size-4" />
              All purchases
            </Button>
            {canManage && purchase.status === "COMPLETED" && !purchase.reversalEntry ? (
              <ReversePurchaseButton purchaseId={purchase.id} reference={purchase.reference} />
            ) : null}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Goods subtotal</p>
            <p className="mt-1 text-2xl font-semibold">{formatMoney(purchase.subtotal.toString())}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Charges</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(purchase.chargesTotal.toString())}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Total paid</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(purchase.totalCost.toString())}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Status</p>
            <p className="mt-2">
              <Badge variant={purchase.status === "COMPLETED" ? "secondary" : "outline"}>
                {purchase.status === "COMPLETED" ? "Completed" : "Reversed"}
              </Badge>
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Items and capitalised cost</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit price</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                    <TableHead className="text-right">Allocated</TableHead>
                    <TableHead className="text-right">Unit cost</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchase.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Link
                          href={`/stamps/${item.stampCategoryId}`}
                          className="font-medium hover:underline"
                        >
                          {item.stampCategory.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{item.stampCategory.code}</p>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatQty(item.quantity)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(item.unitPrice.toString())}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(item.lineSubtotal.toString())}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(item.allocatedCharges.toString())}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(item.unitCost.toString())}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatMoney(item.totalCost.toString())}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {purchase.charges.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Additional charges</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Charge type</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Allocation</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {purchase.charges.map((charge) => (
                      <TableRow key={charge.id}>
                        <TableCell>{charge.chargeType.name}</TableCell>
                        <TableCell className="text-sm">{charge.description ?? "—"}</TableCell>
                        <TableCell className="text-sm">
                          {charge.allocationMethod === "BY_VALUE" ? "Line value" : "Quantity"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(charge.amount.toString())}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Inventory movements</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Qty Δ</TableHead>
                    <TableHead className="text-right">Unit cost</TableHead>
                    <TableHead className="text-right">Value Δ</TableHead>
                    <TableHead className="text-right">Balance qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchase.movements.map((movement) => (
                    <TableRow key={movement.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDateTime(movement.createdAt)}
                      </TableCell>
                      <TableCell>{movement.stampCategory.name}</TableCell>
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
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Payment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Account</span>
                <span className="font-medium">{purchase.financialAccount.name}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Account code</span>
                <span className="font-mono text-xs">{purchase.financialAccount.code}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Recorded by</span>
                <span>{purchase.createdBy.name}</span>
              </div>
              {purchase.supplierContact ? (
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Supplier contact</span>
                  <span>{purchase.supplierContact}</span>
                </div>
              ) : null}
              {purchase.reversalEntry ? (
                <div className="rounded-lg border bg-muted/40 p-3 text-xs">
                  Reversed by{" "}
                  <Link
                    href={`/purchases/${purchase.reversalEntry.id}`}
                    className="font-mono font-medium hover:underline"
                  >
                    {purchase.reversalEntry.reference}
                  </Link>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {purchase.notes ? (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">{purchase.notes}</p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
