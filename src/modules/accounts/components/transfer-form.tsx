"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/shared/form-field";
import { transferAction } from "@/modules/accounts/actions";
import { transferSchema, type TransferInput } from "@/modules/accounts/schemas";
import { todayInput } from "@/lib/dates";
import { formatMoney } from "@/lib/format";

type AccountOption = {
  id: string;
  name: string;
  code: string;
  currentBalance: string;
};

export function TransferForm({ accounts }: { accounts: AccountOption[] }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TransferInput>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      fromAccountId: accounts[0]?.id ?? "",
      toAccountId: accounts[1]?.id ?? "",
      amount: "",
      transactionDate: todayInput(),
      description: "Internal transfer",
    },
  });

  async function onSubmit(values: TransferInput) {
    setFormError(null);
    const result = await transferAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof TransferInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Transfer completed");
    router.push("/accounts");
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
        <Field label="From account" error={errors.fromAccountId?.message} required>
          <NativeSelect {...register("fromAccountId")}>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name} — {formatMoney(account.currentBalance)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="To account" error={errors.toAccountId?.message} required>
          <NativeSelect {...register("toAccountId")}>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name} — {formatMoney(account.currentBalance)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Amount (৳)" error={errors.amount?.message} required>
          <Input inputMode="decimal" placeholder="0.00" {...register("amount")} />
        </Field>
        <Field label="Transfer date" error={errors.transactionDate?.message} required>
          <Input type="date" {...register("transactionDate")} />
        </Field>
      </div>

      <Field label="Description" error={errors.description?.message} required>
        <Input {...register("description")} />
      </Field>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting || accounts.length < 2}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Complete transfer
        </Button>
      </div>
    </form>
  );
}
