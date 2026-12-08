import Link from "next/link";
import { Plus, Search, Stamp } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { listStampCategories } from "@/modules/stamps/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { formatMoney, formatQty } from "@/lib/format";

export const metadata = { title: "Stamp categories" };

export default async function StampsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const user = await requirePermission("stamps.view");
  const { search } = await searchParams;
  const categories = await listStampCategories(search);
  const canManage = user.permissions.includes("stamps.manage");

  return (
    <div>
      <PageHeader
        title="Stamp categories"
        description="Each category has its own quantity, weighted-average cost, and inventory value."
        actions={
          canManage ? (
            <Button render={<Link href="/stamps/new" />}>
              <Plus className="size-4" />
              New category
            </Button>
          ) : null
        }
      />

      <form className="mb-4 flex max-w-sm items-center gap-2" action="/stamps">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="search"
            defaultValue={search ?? ""}
            placeholder="Search category or code"
            className="pl-8"
          />
        </div>
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {categories.length === 0 ? (
        <EmptyState
          title={search ? "No categories match your search" : "No stamp categories yet"}
          description="Create categories before entering opening stock or purchases."
          action={
            canManage ? (
              <Button render={<Link href="/stamps/new" />}>
                <Stamp className="size-4" />
                Create category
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
                  <TableHead>Category</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead className="text-right">Avg. cost</TableHead>
                  <TableHead className="text-right">Inventory value</TableHead>
                  <TableHead>Status</TableHead>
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
                        <p className="text-xs text-muted-foreground">{category.code}</p>
                      </TableCell>
                      <TableCell>{category.unit}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span className={low ? "font-semibold text-amber-600" : undefined}>
                          {formatQty(balance?.quantity ?? 0)}
                        </span>
                        {low ? (
                          <p className="text-[11px] text-amber-600">At/below reorder level</p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(balance?.averageCost.toString() ?? "0")}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatMoney(balance?.inventoryValue.toString() ?? "0")}
                      </TableCell>
                      <TableCell>
                        <Badge variant={category.isActive ? "secondary" : "outline"}>
                          {category.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
