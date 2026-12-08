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
import { createInvestorAction } from "@/modules/investors/actions";
import { createInvestorSchema, type CreateInvestorInput } from "@/modules/investors/schemas";

export function CreateInvestorForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateInvestorInput>({
    resolver: zodResolver(createInvestorSchema),
    defaultValues: {
      name: "",
      phone: "",
      email: "",
      address: "",
      notes: "",
      status: "ACTIVE",
    },
  });

  async function onSubmit(values: CreateInvestorInput) {
    setFormError(null);
    const result = await createInvestorAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof CreateInvestorInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Investor created");
    router.push(`/investors/${result.id}`);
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
        <Field label="Investor name" error={errors.name?.message} required>
          <Input placeholder="e.g. Md. Rafiqul Islam" {...register("name")} />
        </Field>
        <Field label="Phone" error={errors.phone?.message} required>
          <Input placeholder="01711-000000" {...register("phone")} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" placeholder="Optional" {...register("email")} />
        </Field>
        <Field label="Status" error={errors.status?.message}>
          <NativeSelect {...register("status")}>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </NativeSelect>
        </Field>
      </div>

      <Field label="Address" error={errors.address?.message}>
        <Input placeholder="Optional" {...register("address")} />
      </Field>

      <Field label="Notes" error={errors.notes?.message}>
        <Textarea rows={3} placeholder="Optional internal note" {...register("notes")} />
      </Field>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Create investor
        </Button>
      </div>
    </form>
  );
}
