import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { getExpense } from "@/modules/expenses/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";
import { formatDate } from "@/lib/dates";
import { ReverseExpenseButton } from "@/modules/expenses/components/reverse-expense-button";

export default async function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("expenses.view");
  const { id } = await params;
  const expense = await getExpense(id);
  if (!expense) notFound();

  const canManage = user.permissions.includes("expenses.manage");

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={`Expense ${expense.reference}`}
        description={`${expense.expenseCategory.name} · ${formatDate(expense.expenseDate)}`}
        actions={
          <>
            <Button variant="outline" render={<Link href="/expenses" />}>
              <ArrowLeft className="size-4" />
              All expenses
            </Button>
            {canManage && expense.status === "COMPLETED" && !expense.reversalEntry ? (
              <ReverseExpenseButton expenseId={expense.id} reference={expense.reference} />
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader>
            <CardTitle>Expense details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Amount</span>
              <span className="text-lg font-semibold tabular-nums">
                {formatMoney(expense.amount.toString())}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Category</span>
              <span>{expense.expenseCategory.name}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Paid from</span>
              <span>{expense.financialAccount.name}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Recorded by</span>
              <span>{expense.createdBy.name}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Status</span>
              <Badge variant={expense.status === "COMPLETED" ? "secondary" : "outline"}>
                {expense.status === "COMPLETED" ? "Completed" : "Reversed"}
              </Badge>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Description</p>
              <p className="mt-1 whitespace-pre-wrap">{expense.description}</p>
            </div>
            {expense.reversalEntry ? (
              <div className="rounded-lg border bg-muted/40 p-3 text-xs">
                Reversed by{" "}
                <Link
                  href={`/expenses/${expense.reversalEntry.id}`}
                  className="font-mono font-medium hover:underline"
                >
                  {expense.reversalEntry.reference}
                </Link>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
