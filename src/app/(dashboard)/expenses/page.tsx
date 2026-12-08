import Link from "next/link";
import { Plus, Receipt, Settings2 } from "lucide-react";
import { requirePermission } from "@/lib/session";
import {
  getExpenseSummary,
  listExpenseCategories,
  listExpenses,
} from "@/modules/expenses/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/shared/form-field";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/format";
import { formatDate } from "@/lib/dates";

export const metadata = { title: "Expenses" };

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    categoryId?: string;
    status?: string;
  }>;
}) {
  const user = await requirePermission("expenses.view");
  const filters = await searchParams;
  const [expenses, categories, summary] = await Promise.all([
    listExpenses({
      from: filters.from,
      to: filters.to,
      categoryId: filters.categoryId,
      status:
        filters.status === "COMPLETED" || filters.status === "REVERSED"
          ? filters.status
          : undefined,
    }),
    listExpenseCategories(),
    getExpenseSummary({ from: filters.from, to: filters.to }),
  ]);
  const canManage = user.permissions.includes("expenses.manage");

  return (
    <div>
      <PageHeader
        title="Operating expenses"
        description="Expenses reduce cash and net profit. Corrections use reversals, never deletion."
        actions={
          canManage ? (
            <>
              <Button variant="outline" render={<Link href="/expenses/categories" />}>
                <Settings2 className="size-4" />
                Categories
              </Button>
              <Button render={<Link href="/expenses/new" />}>
                <Plus className="size-4" />
                New expense
              </Button>
            </>
          ) : null
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <StatCard label="Expenses in range" value={String(summary.count)} />
        <StatCard label="Total paid" value={formatMoney(summary.total)} tone="warning" />
      </div>

      <form className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-6" action="/expenses">
        <Input type="date" name="from" defaultValue={filters.from ?? ""} />
        <Input type="date" name="to" defaultValue={filters.to ?? ""} />
        <NativeSelect name="categoryId" defaultValue={filters.categoryId ?? ""}>
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect name="status" defaultValue={filters.status ?? ""}>
          <option value="">All statuses</option>
          <option value="COMPLETED">Completed</option>
          <option value="REVERSED">Reversed</option>
        </NativeSelect>
        <Button type="submit" variant="outline">
          Filter
        </Button>
        <Button variant="ghost" render={<Link href="/expenses" />}>
          Reset
        </Button>
      </form>

      {expenses.length === 0 ? (
        <EmptyState
          title="No expenses found"
          description="Record rent, salaries, transport, and other operating costs here."
          action={
            canManage ? (
              <Button render={<Link href="/expenses/new" />}>
                <Receipt className="size-4" />
                Record expense
              </Button>
            ) : null
          }
        />
      ) : (
        <Card>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((expense) => (
                  <TableRow key={expense.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDate(expense.expenseDate)}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/expenses/${expense.id}`}
                        className="font-mono text-xs font-medium hover:underline"
                      >
                        {expense.reference}
                      </Link>
                    </TableCell>
                    <TableCell>{expense.expenseCategory.name}</TableCell>
                    <TableCell className="max-w-[280px] truncate text-sm">
                      {expense.description}
                    </TableCell>
                    <TableCell className="text-sm">{expense.financialAccount.name}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatMoney(expense.amount.toString())}
                    </TableCell>
                    <TableCell>
                      <Badge variant={expense.status === "COMPLETED" ? "secondary" : "outline"}>
                        {expense.status === "COMPLETED" ? "Completed" : "Reversed"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
