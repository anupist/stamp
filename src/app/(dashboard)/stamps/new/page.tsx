import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { CreateStampCategoryForm } from "@/modules/stamps/components/stamp-category-form";

export const metadata = { title: "New stamp category" };

export default async function NewStampPage() {
  await requirePermission("stamps.manage");
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Create stamp category"
        description="A zero-quantity inventory balance is created automatically. Add opening stock from the inventory module."
      />
      <Card>
        <CardContent>
          <CreateStampCategoryForm />
        </CardContent>
      </Card>
    </div>
  );
}
