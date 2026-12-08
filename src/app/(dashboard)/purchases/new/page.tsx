import Link from "next/link";
import { requirePermission } from "@/lib/session";
import { getPurchaseFormOptions } from "@/modules/purchases/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { PurchaseForm } from "@/modules/purchases/components/purchase-form";

export const metadata = { title: "New purchase" };

export default async function NewPurchasePage() {
  await requirePermission("purchases.manage");
  const { categories, accounts, chargeTypes } = await getPurchaseFormOptions();

  if (categories.length === 0 || accounts.length === 0) {
    return (
      <div className="max-w-2xl">
        <PageHeader title="Record purchase" />
        <EmptyState
          title="Set up a category and account first"
          description="A stamp category and an active payment account are required before recording a purchase."
          action={
            <div className="flex gap-2">
              <Button render={<Link href="/stamps/new" />}>Create category</Button>
              <Button variant="outline" render={<Link href="/accounts/new" />}>
                Create account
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
        title="Record purchase"
        description="Charges are allocated to lines by value or quantity, then folded into weighted-average cost."
      />
      <Card>
        <CardContent>
          <PurchaseForm
            categories={categories}
            accounts={accounts.map((account) => ({
              id: account.id,
              name: account.name,
              currentBalance: account.currentBalance.toString(),
            }))}
            chargeTypes={chargeTypes}
          />
        </CardContent>
      </Card>
    </div>
  );
}
