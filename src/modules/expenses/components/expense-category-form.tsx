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
import { Field } from "@/components/shared/form-field";
import { createExpenseCategoryAction } from "@/modules/expenses/actions";
import {
  expenseCategorySchema,
  type ExpenseCategoryInput,
} from "@/modules/expenses/schemas";

export function CreateExpenseCategoryForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseCategoryInput>({
    resolver: zodResolver(expenseCategorySchema),
    defaultValues: { name: "", description: "" },
  });

  async function onSubmit(values: ExpenseCategoryInput) {
    setFormError(null);
    const result = await createExpenseCategoryAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof ExpenseCategoryInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Category created");
    reset({ name: "", description: "" });
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {formError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {formError}
        </div>
      ) : null}
      <Field label="Category name" error={errors.name?.message} required>
        <Input placeholder="e.g. Utilities" {...register("name")} />
      </Field>
      <Field label="Description" error={errors.description?.message}>
        <Textarea rows={2} placeholder="Optional" {...register("description")} />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Add category
        </Button>
      </div>
    </form>
  );
}
