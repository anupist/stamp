import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { getSale } from "@/modules/sales/queries";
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
import { ReverseSaleButton } from "@/modules/sales/components/reverse-sale-button";

export default async function SaleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("sales.view");
  const { id } = await params;
  const sale = await getSale(id);
  if (!sale) notFound();

  const canManage = user.permissions.includes("sales.manage");
  const margin =
    Number(sale.subtotal) > 0 ? (Number(sale.grossProfit) / Number(sale.subtotal)) * 100 : 0;

  return (
    <div>
      <PageHeader
        title={`Sale ${sale.reference}`}
        description={`${sale.customerName} · ${formatDate(sale.saleDate)}`}
        actions={
          <>
            <Button variant="outline" render={<Link href="/sales" />}>
              <ArrowLeft className="size-4" />
              All sales
            </Button>
            {canManage && sale.status === "COMPLETED" && !sale.reversalEntry ? (
              <ReverseSaleButton saleId={sale.id} reference={sale.reference} />
            ) : null}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Revenue</p>
            <p className="mt-1 text-2xl font-semibold">{formatMoney(sale.subtotal.toString())}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Cost of goods sold</p>
            <p className="mt-1 text-2xl font-semibold">{formatMoney(sale.totalCost.toString())}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Gross profit</p>
            <p
              className={`mt-1 text-2xl font-semibold ${Number(sale.grossProfit) < 0 ? "text-red-600" : "text-emerald-600"}`}
            >
              {formatMoney(sale.grossProfit.toString())}
            </p>
            <p className="text-xs text-muted-foreground">{margin.toFixed(1)}% margin</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Status</p>
            <p className="mt-2">
              <Badge variant={sale.status === "COMPLETED" ? "secondary" : "outline"}>
                {sale.status === "COMPLETED" ? "Completed" : "Reversed"}
              </Badge>
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Items and cost snapshots</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit price</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Unit cost</TableHead>
                    <TableHead className="text-right">COGS</TableHead>
                    <TableHead className="text-right">Profit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sale.items.map((item) => (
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
                        {formatMoney(item.lineTotal.toString())}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(item.unitCost.toString())}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(item.totalCost.toString())}
                      </TableCell>
                      <TableCell
                        className={`text-right font-medium tabular-nums ${Number(item.grossProfit) < 0 ? "text-red-600" : "text-emerald-600"}`}
                      >
                        {formatMoney(item.grossProfit.toString())}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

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
                  {sale.movements.map((movement) => (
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
              <CardTitle>Receipt</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Account</span>
                <span className="font-medium">{sale.financialAccount.name}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Account code</span>
                <span className="font-mono text-xs">{sale.financialAccount.code}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Customer phone</span>
                <span>{sale.customerPhone ?? "—"}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Recorded by</span>
                <span>{sale.createdBy.name}</span>
              </div>
              {sale.reversalEntry ? (
                <div className="rounded-lg border bg-muted/40 p-3 text-xs">
                  Reversed by{" "}
                  <Link
                    href={`/sales/${sale.reversalEntry.id}`}
                    className="font-mono font-medium hover:underline"
                  >
                    {sale.reversalEntry.reference}
                  </Link>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {sale.notes ? (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">{sale.notes}</p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
