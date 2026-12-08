"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "@/components/shared/form-field";
import { createExpenseAction } from "@/modules/expenses/actions";
import { createExpenseSchema, type CreateExpenseInput } from "@/modules/expenses/schemas";
import { todayInput } from "@/lib/dates";
import { formatMoney } from "@/lib/format";

type CategoryOption = { id: string; name: string };
type AccountOption = { id: string; name: string; currentBalance: string };

export function ExpenseForm({
  categories,
  accounts,
}: {
  categories: CategoryOption[];
  accounts: AccountOption[];
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateExpenseInput>({
    resolver: zodResolver(createExpenseSchema),
    defaultValues: {
      expenseCategoryId: categories[0]?.id ?? "",
      description: "",
      amount: "",
      expenseDate: todayInput(),
      financialAccountId: accounts[0]?.id ?? "",
    },
  });

  async function onSubmit(values: CreateExpenseInput) {
    setFormError(null);
    const result = await createExpenseAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof CreateExpenseInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Expense recorded");
    router.push(`/expenses/${result.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {formError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {formError}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Expense category" error={errors.expenseCategoryId?.message} required>
          <NativeSelect {...register("expenseCategoryId")}>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Expense date" error={errors.expenseDate?.message} required>
          <Input type="date" {...register("expenseDate")} />
        </Field>
        <Field label="Amount (৳)" error={errors.amount?.message} required>
          <Input inputMode="decimal" placeholder="0.00" {...register("amount")} />
        </Field>
        <Field
          label="Pay from account"
          error={errors.financialAccountId?.message}
          hint="Cash leaves the account immediately."
          required
        >
          <NativeSelect {...register("financialAccountId")}>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name} — {formatMoney(account.currentBalance)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <Field label="Description" error={errors.description?.message} required>
        <Textarea rows={3} placeholder="e.g. Office rent for December" {...register("description")} />
      </Field>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Record expense
        </Button>
      </div>
    </form>
  );
}
