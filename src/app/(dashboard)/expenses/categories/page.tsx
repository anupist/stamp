import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { listExpenseCategories } from "@/modules/expenses/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreateExpenseCategoryForm } from "@/modules/expenses/components/expense-category-form";

export const metadata = { title: "Expense categories" };

export default async function ExpenseCategoriesPage() {
  await requirePermission("expenses.manage");
  const categories = await listExpenseCategories();

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Expense categories"
        description="Categories group operating costs for reporting."
        actions={
          <Button variant="outline" render={<Link href="/expenses" />}>
            <ArrowLeft className="size-4" />
            All expenses
          </Button>
        }
      />

      <div className="grid gap-6 md:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Categories</CardTitle>
          </CardHeader>
          <CardContent>
            {categories.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No expense categories yet.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categories.map((category) => (
                    <TableRow key={category.id}>
                      <TableCell className="font-medium">{category.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {category.description ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={category.isActive ? "secondary" : "outline"}>
                          {category.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Add category</CardTitle>
          </CardHeader>
          <CardContent>
            <CreateExpenseCategoryForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
