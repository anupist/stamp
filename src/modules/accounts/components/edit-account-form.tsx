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
import { updateAccountAction } from "@/modules/accounts/actions";
import { updateAccountSchema, type UpdateAccountInput } from "@/modules/accounts/schemas";

export function EditAccountForm({
  account,
}: {
  account: {
    id: string;
    name: string;
    type: "CASH" | "BANK" | "MOBILE_BANKING";
    accountNumber: string | null;
    bankName: string | null;
    notes: string | null;
    isActive: boolean;
  };
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdateAccountInput>({
    resolver: zodResolver(updateAccountSchema),
    defaultValues: {
      id: account.id,
      name: account.name,
      type: account.type,
      accountNumber: account.accountNumber ?? "",
      bankName: account.bankName ?? "",
      notes: account.notes ?? "",
      isActive: account.isActive,
    },
  });

  async function onSubmit(values: UpdateAccountInput) {
    setFormError(null);
    const result = await updateAccountAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof UpdateAccountInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Account updated");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {formError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {formError}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Account name" error={errors.name?.message} required>
          <Input {...register("name")} />
        </Field>
        <Field label="Account type" error={errors.type?.message} required>
          <NativeSelect {...register("type")}>
            <option value="CASH">Cash</option>
            <option value="BANK">Bank</option>
            <option value="MOBILE_BANKING">Mobile banking</option>
          </NativeSelect>
        </Field>
        <Field label="Bank / provider name" error={errors.bankName?.message}>
          <Input {...register("bankName")} />
        </Field>
        <Field label="Account / mobile number" error={errors.accountNumber?.message}>
          <Input {...register("accountNumber")} />
        </Field>
      </div>

      <Field label="Notes" error={errors.notes?.message}>
        <Textarea rows={3} {...register("notes")} />
      </Field>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 rounded border-input" {...register("isActive")} />
        Account is active
      </label>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Save changes
        </Button>
      </div>
    </form>
  );
}
