"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "@/components/shared/form-field";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createSaleAction } from "@/modules/sales/actions";
import { createSaleSchema, type CreateSaleInput } from "@/modules/sales/schemas";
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
type AccountOption = { id: string; name: string; currentBalance: string };

export function SaleForm({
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
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateSaleInput>({
    resolver: zodResolver(createSaleSchema),
    defaultValues: {
      customerName: "",
      customerPhone: "",
      saleDate: todayInput(),
      financialAccountId: accounts[0]?.id ?? "",
      notes: "",
      items: [
        {
          stampCategoryId: categories[0]?.id ?? "",
          quantity: 1,
          unitPrice: "",
        },
      ],
    },
  });

  const {
    fields: itemFields,
    append: appendItem,
    remove: removeItem,
  } = useFieldArray({ control, name: "items" });

  const watchedValues = useWatch({ control, name: "items" });
  const watchedItems = useMemo(() => watchedValues ?? [], [watchedValues]);

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );

  const totals = useMemo(() => {
    let revenue = 0;
    let cost = 0;
    for (const item of watchedItems) {
      const category = item?.stampCategoryId ? categoryById.get(item.stampCategoryId) : undefined;
      const quantity = Number(item?.quantity) || 0;
      const price = Number(item?.unitPrice) || 0;
      revenue += quantity * price;
      cost += quantity * Number(category?.averageCost ?? 0);
    }
    return { revenue, cost, profit: revenue - cost };
  }, [watchedItems, categoryById]);

  async function onSubmit(values: CreateSaleInput) {
    setFormError(null);

    for (const [index, item] of values.items.entries()) {
      const category = categoryById.get(item.stampCategoryId);
      if (category && item.quantity > category.quantity) {
        setError(`items.${index}.quantity`, {
          message: `Only ${category.quantity} ${category.unit} in stock`,
        });
        return;
      }
    }

    const result = await createSaleAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as Parameters<typeof setError>[0], { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Sale recorded");
    router.push(`/sales/${result.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {formError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {formError}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Sale details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer name" error={errors.customerName?.message} required>
            <Input placeholder="Customer or collector" {...register("customerName")} />
          </Field>
          <Field label="Customer phone" error={errors.customerPhone?.message}>
            <Input placeholder="Optional" {...register("customerPhone")} />
          </Field>
          <Field label="Sale date" error={errors.saleDate?.message} required>
            <Input type="date" {...register("saleDate")} />
          </Field>
          <Field
            label="Deposit to account"
            error={errors.financialAccountId?.message}
            hint="Cash is received immediately."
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Items</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              appendItem({
                stampCategoryId: categories[0]?.id ?? "",
                quantity: 1,
                unitPrice: "",
              })
            }
          >
            <Plus className="size-4" />
            Add item
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {itemFields.map((field, index) => {
            const selectedId = watchedItems[index]?.stampCategoryId;
            const category = selectedId ? categoryById.get(selectedId) : undefined;
            return (
              <div
                key={field.id}
                className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_110px_150px_40px]"
              >
                <Field
                  label="Stamp category"
                  error={errors.items?.[index]?.stampCategoryId?.message}
                  hint={
                    category
                      ? `${formatQty(category.quantity)} ${category.unit} in stock at ${formatMoney(category.averageCost)}`
                      : undefined
                  }
                  required
                >
                  <NativeSelect {...register(`items.${index}.stampCategoryId`)}>
                    {categories.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name} ({option.code})
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Quantity" error={errors.items?.[index]?.quantity?.message} required>
                  <Input
                    type="number"
                    min={1}
                    max={category?.quantity ?? undefined}
                    step={1}
                    {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                  />
                </Field>
                <Field
                  label="Unit price (৳)"
                  error={errors.items?.[index]?.unitPrice?.message}
                  required
                >
                  <Input
                    inputMode="decimal"
                    placeholder="0.00"
                    {...register(`items.${index}.unitPrice`)}
                  />
                </Field>
                <div className="flex items-end pb-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={itemFields.length === 1}
                    onClick={() => removeItem(index)}
                    title="Remove item"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            );
          })}
          {errors.items?.message ? (
            <p className="text-xs text-destructive">{errors.items.message}</p>
          ) : null}

          <div className="grid gap-3 rounded-lg bg-muted/40 p-4 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground">Estimated revenue</p>
              <p className="font-semibold tabular-nums">{formatMoney(totals.revenue)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Estimated COGS</p>
              <p className="font-semibold tabular-nums">{formatMoney(totals.cost)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Estimated gross profit</p>
              <p className="font-semibold tabular-nums">{formatMoney(totals.profit)}</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Figures are estimates. The authoritative revenue, weighted-average COGS, and profit are
            calculated on the server under inventory locks.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notes</CardTitle>
        </CardHeader>
        <CardContent>
          <Field label="Internal notes" error={errors.notes?.message}>
            <Textarea rows={3} placeholder="Optional" {...register("notes")} />
          </Field>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Record sale
        </Button>
      </div>
    </form>
  );
}
