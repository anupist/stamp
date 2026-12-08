import Link from "next/link";
import { requirePermission } from "@/lib/session";
import { getInvestorOptions } from "@/modules/investors/queries";
import { listActiveAccounts } from "@/modules/accounts/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { InvestmentForm } from "@/modules/investors/components/investment-form";

export const metadata = { title: "New investment" };

export default async function NewInvestmentPage({
  searchParams,
}: {
  searchParams: Promise<{ investorId?: string; type?: string }>;
}) {
  await requirePermission("investments.manage");
  const params = await searchParams;
  const [investors, accounts] = await Promise.all([
    getInvestorOptions(),
    listActiveAccounts(),
  ]);

  if (investors.length === 0 || accounts.length === 0) {
    return (
      <div className="max-w-2xl">
        <PageHeader title="Record investment" />
        <EmptyState
          title="Set up an investor and account first"
          description="An active investor and financial account are required before recording capital."
          action={
            <div className="flex gap-2">
              <Button render={<Link href="/investors/new" />}>Add investor</Button>
              <Button variant="outline" render={<Link href="/accounts/new" />}>
                Add account
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const defaultKind = params.type === "WITHDRAWAL" ? "WITHDRAWAL" : "INVESTMENT";

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={defaultKind === "WITHDRAWAL" ? "Record withdrawal" : "Record investment"}
        description="The cash movement and investor capital entry are posted atomically."
      />
      <Card>
        <CardContent>
          <InvestmentForm
            investors={investors}
            accounts={accounts.map((account) => ({
              id: account.id,
              name: account.name,
              currentBalance: account.currentBalance.toString(),
            }))}
            defaultInvestorId={params.investorId}
            defaultKind={defaultKind}
          />
        </CardContent>
      </Card>
    </div>
  );
}
