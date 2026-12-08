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
import { createStockAdjustmentAction } from "@/modules/stamps/actions";
import {
  stockAdjustmentSchema,
  type StockAdjustmentInput,
} from "@/modules/stamps/schemas";
import { todayInput } from "@/lib/dates";
import { formatMoney, formatQty } from "@/lib/format";

type CategoryOption = {
  id: string;
  name: string;
  code: string;
  unit: string;
  quantity: number;
  averageCost: string;
};

export function StockAdjustmentForm({
  categories,
  defaultCategoryId,
}: {
  categories: CategoryOption[];
  defaultCategoryId?: string;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<StockAdjustmentInput>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: {
      stampCategoryId: defaultCategoryId ?? categories[0]?.id ?? "",
      type: "OPENING",
      quantity: 1,
      unitCost: "0",
      reason: "",
      adjustmentDate: todayInput(),
    },
  });

  const type = useWatch({ control, name: "type" });
  const selectedId = useWatch({ control, name: "stampCategoryId" });
  const selected = categories.find((category) => category.id === selectedId);

  async function onSubmit(values: StockAdjustmentInput) {
    setFormError(null);
    const result = await createStockAdjustmentAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof StockAdjustmentInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Stock adjustment recorded");
    router.push("/inventory");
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
        <Field label="Stamp category" error={errors.stampCategoryId?.message} required>
          <NativeSelect {...register("stampCategoryId")}>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name} — {formatQty(category.quantity)} {category.unit} on hand
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Adjustment type" error={errors.type?.message} required>
          <NativeSelect {...register("type")}>
            <option value="OPENING">Opening stock</option>
            <option value="INCREASE">Increase stock</option>
            <option value="DECREASE">Decrease stock</option>
          </NativeSelect>
        </Field>
        <Field label="Quantity" error={errors.quantity?.message} required>
          <Input type="number" min={1} step={1} {...register("quantity", { valueAsNumber: true })} />
        </Field>
        <Field
          label="Unit cost (৳)"
          error={errors.unitCost?.message}
          hint={
            type === "DECREASE"
              ? "Ignored for decreases; current weighted average is used."
              : "Cost per unit for opening/increase."
          }
          required={type !== "DECREASE"}
        >
          <Input
            inputMode="decimal"
            readOnly={type === "DECREASE"}
            className={type === "DECREASE" ? "bg-muted/50" : undefined}
            {...register("unitCost")}
          />
        </Field>
        <Field label="Adjustment date" error={errors.adjustmentDate?.message} required>
          <Input type="date" {...register("adjustmentDate")} />
        </Field>
      </div>

      {selected ? (
        <p className="text-xs text-muted-foreground">
          Current balance: {formatQty(selected.quantity)} {selected.unit} at{" "}
          {formatMoney(selected.averageCost)} average cost.
        </p>
      ) : null}

      <Field label="Reason" error={errors.reason?.message} required>
        <Textarea
          rows={3}
          placeholder="e.g. Opening stock counted at business start"
          {...register("reason")}
        />
      </Field>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Record adjustment
        </Button>
      </div>
    </form>
  );
}
