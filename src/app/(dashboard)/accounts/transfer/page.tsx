import { requirePermission } from "@/lib/session";
import { listActiveAccounts } from "@/modules/accounts/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { TransferForm } from "@/modules/accounts/components/transfer-form";

export const metadata = { title: "Transfer funds" };

export default async function TransferPage() {
  await requirePermission("accounts.manage");
  const accounts = await listActiveAccounts();

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Transfer between accounts"
        description="Creates two linked ledger entries atomically. Transfers cannot overdraw the source account."
      />
      <Card>
        <CardContent>
          <TransferForm
            accounts={accounts.map((account) => ({
              id: account.id,
              name: account.name,
              code: account.code,
              currentBalance: account.currentBalance.toString(),
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
