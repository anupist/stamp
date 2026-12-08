import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { CreateAccountForm } from "@/modules/accounts/components/create-account-form";

export const metadata = { title: "New account" };

export default async function NewAccountPage() {
  await requirePermission("accounts.manage");
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Create financial account"
        description="Opening balance is recorded once at creation. Later movements must go through the ledger."
      />
      <Card>
        <CardContent>
          <CreateAccountForm />
        </CardContent>
      </Card>
    </div>
  );
}
