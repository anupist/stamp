import Link from "next/link";
import { requirePermission } from "@/lib/session";
import { listExpenseCategories } from "@/modules/expenses/queries";
import { listActiveAccounts } from "@/modules/accounts/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { ExpenseForm } from "@/modules/expenses/components/expense-form";

export const metadata = { title: "New expense" };

export default async function NewExpensePage() {
  await requirePermission("expenses.manage");
  const [categories, accounts] = await Promise.all([
    listExpenseCategories(true),
    listActiveAccounts(),
  ]);

  if (categories.length === 0 || accounts.length === 0) {
    return (
      <div className="max-w-2xl">
        <PageHeader title="Record expense" />
        <EmptyState
          title="Set up a category and account first"
          description="An expense category and an active payment account are required."
          action={
            <div className="flex gap-2">
              <Button render={<Link href="/expenses/categories" />}>Add category</Button>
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
    <div className="max-w-3xl">
      <PageHeader
        title="Record expense"
        description="The expense and its cash payment are posted in one transaction."
      />
      <Card>
        <CardContent>
          <ExpenseForm
            categories={categories.map((category) => ({ id: category.id, name: category.name }))}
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
