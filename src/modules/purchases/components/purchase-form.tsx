"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "@/components/shared/form-field";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createPurchaseAction } from "@/modules/purchases/actions";
import {
  createPurchaseSchema,
  type CreatePurchaseInput,
} from "@/modules/purchases/schemas";
import { todayInput } from "@/lib/dates";
import { formatMoney } from "@/lib/format";

type CategoryOption = { id: string; name: string; code: string; unit: string };
type AccountOption = { id: string; name: string; currentBalance: string };
type ChargeTypeOption = { id: string; name: string };

export function PurchaseForm({
  categories,
  accounts,
  chargeTypes,
}: {
  categories: CategoryOption[];
  accounts: AccountOption[];
  chargeTypes: ChargeTypeOption[];
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreatePurchaseInput>({
    resolver: zodResolver(createPurchaseSchema),
    defaultValues: {
      supplierName: "",
      supplierContact: "",
      purchaseDate: todayInput(),
      financialAccountId: accounts[0]?.id ?? "",
      notes: "",
      items: [
        {
          stampCategoryId: categories[0]?.id ?? "",
          quantity: 1,
          unitPrice: "",
        },
      ],
      charges: [],
    },
  });

  const {
    fields: itemFields,
    append: appendItem,
    remove: removeItem,
  } = useFieldArray({ control, name: "items" });
  const {
    fields: chargeFields,
    append: appendCharge,
    remove: removeCharge,
  } = useFieldArray({ control, name: "charges" });

  async function onSubmit(values: CreatePurchaseInput) {
    setFormError(null);
    const result = await createPurchaseAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as Parameters<typeof setError>[0], { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Purchase recorded");
    router.push(`/purchases/${result.id}`);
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
          <CardTitle>Purchase details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Supplier name" error={errors.supplierName?.message} required>
            <Input placeholder="Supplier or auction house" {...register("supplierName")} />
          </Field>
          <Field label="Supplier contact" error={errors.supplierContact?.message}>
            <Input placeholder="Phone, email or reference" {...register("supplierContact")} />
          </Field>
          <Field label="Purchase date" error={errors.purchaseDate?.message} required>
            <Input type="date" {...register("purchaseDate")} />
          </Field>
          <Field
            label="Pay from account"
            error={errors.financialAccountId?.message}
            hint="The full purchase cost is paid immediately."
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
          {itemFields.map((field, index) => (
            <div
              key={field.id}
              className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_110px_150px_40px]"
            >
              <Field
                label="Stamp category"
                error={errors.items?.[index]?.stampCategoryId?.message}
                required
              >
                <NativeSelect {...register(`items.${index}.stampCategoryId`)}>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name} ({category.code})
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Quantity" error={errors.items?.[index]?.quantity?.message} required>
                <Input
                  type="number"
                  min={1}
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
          ))}
          {errors.items?.message ? (
            <p className="text-xs text-destructive">{errors.items.message}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Additional charges</CardTitle>
            <p className="text-xs text-muted-foreground">
              Charges are capitalised into inventory cost using the selected allocation method.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={chargeTypes.length === 0}
            onClick={() =>
              appendCharge({
                chargeTypeId: chargeTypes[0]?.id ?? "",
                description: "",
                amount: "",
                allocationMethod: "BY_VALUE",
              })
            }
          >
            <Plus className="size-4" />
            Add charge
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {chargeFields.length === 0 ? (
            <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
              No additional charges.
            </p>
          ) : null}
          {chargeFields.map((field, index) => (
            <div
              key={field.id}
              className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_1fr_140px_170px_40px]"
            >
              <Field
                label="Charge type"
                error={errors.charges?.[index]?.chargeTypeId?.message}
                required
              >
                <NativeSelect {...register(`charges.${index}.chargeTypeId`)}>
                  {chargeTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Description" error={errors.charges?.[index]?.description?.message}>
                <Input placeholder="Optional" {...register(`charges.${index}.description`)} />
              </Field>
              <Field label="Amount (৳)" error={errors.charges?.[index]?.amount?.message} required>
                <Input
                  inputMode="decimal"
                  placeholder="0.00"
                  {...register(`charges.${index}.amount`)}
                />
              </Field>
              <Field
                label="Allocate by"
                error={errors.charges?.[index]?.allocationMethod?.message}
                required
              >
                <NativeSelect {...register(`charges.${index}.allocationMethod`)}>
                  <option value="BY_VALUE">Line value</option>
                  <option value="BY_QUANTITY">Quantity</option>
                </NativeSelect>
              </Field>
              <div className="flex items-end pb-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeCharge(index)}
                  title="Remove charge"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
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
          <p className="mt-3 text-xs text-muted-foreground">
            Final totals, charge allocation, weighted average cost, and cash movement are
            calculated on the server inside one database transaction.
          </p>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Record purchase
        </Button>
      </div>
    </form>
  );
}
