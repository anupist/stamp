import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { CreateInvestorForm } from "@/modules/investors/components/create-investor-form";

export const metadata = { title: "New investor" };

export default async function NewInvestorPage() {
  await requirePermission("investors.manage");
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Add investor"
        description="A unique investor code is generated automatically."
      />
      <Card>
        <CardContent>
          <CreateInvestorForm />
        </CardContent>
      </Card>
    </div>
  );
}
