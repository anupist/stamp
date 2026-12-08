import Link from "next/link";
import { requirePermission } from "@/lib/session";
import { getSaleFormOptions } from "@/modules/sales/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { SaleForm } from "@/modules/sales/components/sale-form";

export const metadata = { title: "New sale" };

export default async function NewSalePage() {
  await requirePermission("sales.manage");
  const { categories, accounts } = await getSaleFormOptions();

  const sellable = categories.filter((category) => (category.balance?.quantity ?? 0) > 0);

  if (sellable.length === 0 || accounts.length === 0) {
    return (
      <div className="max-w-2xl">
        <PageHeader title="Record sale" />
        <EmptyState
          title="No sellable stock available"
          description="Add stock through a purchase or stock adjustment before recording a sale."
          action={
            <div className="flex gap-2">
              <Button render={<Link href="/purchases/new" />}>Record purchase</Button>
              <Button variant="outline" render={<Link href="/inventory/new" />}>
                Stock adjustment
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Record sale"
        description="Revenue is deposited immediately and COGS uses the current weighted-average cost."
      />
      <Card>
        <CardContent>
          <SaleForm
            categories={categories.map((category) => ({
              id: category.id,
              name: category.name,
              code: category.code,
              unit: category.unit,
              quantity: category.balance?.quantity ?? 0,
              averageCost: category.balance?.averageCost.toString() ?? "0",
            }))}
            accounts={accounts.map((account) => ({
              id: account.id,
              name: account.name,
              currentBalance: account.currentBalance.toString(),
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
