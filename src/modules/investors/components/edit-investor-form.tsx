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
import { updateInvestorAction } from "@/modules/investors/actions";
import { updateInvestorSchema, type UpdateInvestorInput } from "@/modules/investors/schemas";

export function EditInvestorForm({
  investor,
}: {
  investor: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    address: string | null;
    notes: string | null;
    status: "ACTIVE" | "INACTIVE";
  };
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdateInvestorInput>({
    resolver: zodResolver(updateInvestorSchema),
    defaultValues: {
      id: investor.id,
      name: investor.name,
      phone: investor.phone,
      email: investor.email ?? "",
      address: investor.address ?? "",
      notes: investor.notes ?? "",
      status: investor.status,
    },
  });

  async function onSubmit(values: UpdateInvestorInput) {
    setFormError(null);
    const result = await updateInvestorAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof UpdateInvestorInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Investor updated");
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
        <Field label="Investor name" error={errors.name?.message} required>
          <Input {...register("name")} />
        </Field>
        <Field label="Phone" error={errors.phone?.message} required>
          <Input {...register("phone")} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" {...register("email")} />
        </Field>
        <Field label="Status" error={errors.status?.message}>
          <NativeSelect {...register("status")}>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </NativeSelect>
        </Field>
      </div>

      <Field label="Address" error={errors.address?.message}>
        <Input {...register("address")} />
      </Field>
      <Field label="Notes" error={errors.notes?.message}>
        <Textarea rows={3} {...register("notes")} />
      </Field>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Save changes
        </Button>
      </div>
    </form>
  );
}
