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
import {
  createStampCategoryAction,
  updateStampCategoryAction,
} from "@/modules/stamps/actions";
import {
  createStampCategorySchema,
  updateStampCategorySchema,
  type StampCategoryInput,
  type UpdateStampCategoryInput,
} from "@/modules/stamps/schemas";

const unitOptions = ["piece", "sheet", "packet", "box", "set", "album"];

export function CreateStampCategoryForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<StampCategoryInput>({
    resolver: zodResolver(createStampCategorySchema),
    defaultValues: {
      name: "",
      code: "",
      description: "",
      unit: "piece",
      reorderLevel: 0,
      isActive: true,
    },
  });

  async function onSubmit(values: StampCategoryInput) {
    setFormError(null);
    const result = await createStampCategoryAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof StampCategoryInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Category created");
    router.push(`/stamps/${result.id}`);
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
        <Field label="Category name" error={errors.name?.message} required>
          <Input placeholder="Commemorative Stamps" {...register("name")} />
        </Field>
        <Field label="Category code" error={errors.code?.message} hint="Unique, e.g. STP-001" required>
          <Input placeholder="STP-001" {...register("code")} />
        </Field>
        <Field label="Unit" error={errors.unit?.message} required>
          <NativeSelect {...register("unit")}>
            {unitOptions.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          label="Reorder level"
          error={errors.reorderLevel?.message}
          hint="Used for low-stock warnings."
        >
          <Input type="number" min={0} step={1} {...register("reorderLevel", { valueAsNumber: true })} />
        </Field>
      </div>

      <Field label="Description" error={errors.description?.message}>
        <Textarea rows={3} placeholder="Optional description" {...register("description")} />
      </Field>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 rounded border-input" {...register("isActive")} />
        Category is active
      </label>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Create category
        </Button>
      </div>
    </form>
  );
}

export function EditStampCategoryForm({
  category,
}: {
  category: {
    id: string;
    name: string;
    code: string;
    description: string | null;
    unit: string;
    reorderLevel: number;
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
  } = useForm<UpdateStampCategoryInput>({
    resolver: zodResolver(updateStampCategorySchema),
    defaultValues: {
      id: category.id,
      name: category.name,
      code: category.code,
      description: category.description ?? "",
      unit: category.unit,
      reorderLevel: category.reorderLevel,
      isActive: category.isActive,
    },
  });

  async function onSubmit(values: UpdateStampCategoryInput) {
    setFormError(null);
    const result = await updateStampCategoryAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof UpdateStampCategoryInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Category updated");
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
        <Field label="Category name" error={errors.name?.message} required>
          <Input {...register("name")} />
        </Field>
        <Field label="Code" hint="Codes are immutable.">
          <Input disabled {...register("code")} />
        </Field>
        <Field label="Unit" error={errors.unit?.message} required>
          <NativeSelect {...register("unit")}>
            {unitOptions.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Reorder level" error={errors.reorderLevel?.message}>
          <Input type="number" min={0} step={1} {...register("reorderLevel", { valueAsNumber: true })} />
        </Field>
      </div>

      <Field label="Description" error={errors.description?.message}>
        <Textarea rows={3} {...register("description")} />
      </Field>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 rounded border-input" {...register("isActive")} />
        Category is active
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
