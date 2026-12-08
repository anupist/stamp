import Link from "next/link";
import { requirePermission } from "@/lib/session";
import { listStampOptions } from "@/modules/stamps/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { StockAdjustmentForm } from "@/modules/stamps/components/stock-adjustment-form";

export const metadata = { title: "Stock adjustment" };

export default async function NewStockAdjustmentPage({
  searchParams,
}: {
  searchParams: Promise<{ categoryId?: string }>;
}) {
  await requirePermission("inventory.manage");
  const params = await searchParams;
  const categories = await listStampOptions();

  if (categories.length === 0) {
    return (
      <div className="max-w-2xl">
        <PageHeader title="Stock adjustment" />
        <EmptyState
          title="No stamp categories available"
          description="Create a stamp category before adding stock."
          action={<Button render={<Link href="/stamps/new" />}>Create category</Button>}
        />
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Stock adjustment"
        description="Opening stock, increases, and decreases are recorded as auditable movements."
      />
      <Card>
        <CardContent>
          <StockAdjustmentForm
            categories={categories.map((category) => ({
              id: category.id,
              name: category.name,
              code: category.code,
              unit: category.unit,
              quantity: category.balance?.quantity ?? 0,
              averageCost: category.balance?.averageCost.toString() ?? "0",
            }))}
            defaultCategoryId={params.categoryId}
          />
        </CardContent>
      </Card>
    </div>
  );
}
