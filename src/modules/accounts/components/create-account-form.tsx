"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "@/components/shared/form-field";
import { createAccountAction } from "@/modules/accounts/actions";
import {
  createAccountSchema,
  type CreateAccountInput,
} from "@/modules/accounts/schemas";

export function CreateAccountForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateAccountInput>({
    resolver: zodResolver(createAccountSchema),
    defaultValues: {
      name: "",
      code: "",
      type: "CASH",
      openingBalance: "0",
      accountNumber: "",
      bankName: "",
      notes: "",
    },
  });

  const type = useWatch({ control, name: "type" });

  async function onSubmit(values: CreateAccountInput) {
    setFormError(null);
    const result = await createAccountAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof CreateAccountInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Account created");
    router.push(`/accounts/${result.id}`);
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
        <Field label="Account name" htmlFor="name" error={errors.name?.message} required>
          <Input id="name" placeholder="Main Cash" {...register("name")} />
        </Field>
        <Field
          label="Account code"
          htmlFor="code"
          error={errors.code?.message}
          hint="Unique, e.g. CASH-MAIN"
          required
        >
          <Input id="code" placeholder="CASH-MAIN" {...register("code")} />
        </Field>
        <Field label="Account type" htmlFor="type" error={errors.type?.message} required>
          <NativeSelect id="type" {...register("type")}>
            <option value="CASH">Cash</option>
            <option value="BANK">Bank</option>
            <option value="MOBILE_BANKING">Mobile banking</option>
          </NativeSelect>
        </Field>
        <Field
          label="Opening balance (৳)"
          htmlFor="openingBalance"
          error={errors.openingBalance?.message}
          hint="Opening balances cannot be changed later."
          required
        >
          <Input
            id="openingBalance"
            inputMode="decimal"
            placeholder="0.00"
            {...register("openingBalance")}
          />
        </Field>

        {type !== "CASH" ? (
          <>
            <Field label="Bank / provider name" htmlFor="bankName" error={errors.bankName?.message}>
              <Input id="bankName" placeholder="e.g. Dutch-Bangla Bank" {...register("bankName")} />
            </Field>
            <Field
              label="Account / mobile number"
              htmlFor="accountNumber"
              error={errors.accountNumber?.message}
            >
              <Input id="accountNumber" placeholder="Optional" {...register("accountNumber")} />
            </Field>
          </>
        ) : null}
      </div>

      <Field label="Notes" htmlFor="notes" error={errors.notes?.message}>
        <Textarea id="notes" rows={3} placeholder="Optional internal note" {...register("notes")} />
      </Field>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Create account
        </Button>
      </div>
    </form>
  );
}
