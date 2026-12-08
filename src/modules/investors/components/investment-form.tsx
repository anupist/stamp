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
import { postInvestmentAction } from "@/modules/investors/actions";
import {
  investorTransactionSchema,
  type InvestorTransactionInput,
} from "@/modules/investors/schemas";
import { todayInput } from "@/lib/dates";
import { formatMoney } from "@/lib/format";

type InvestorOption = { id: string; name: string; code: string };
type AccountOption = { id: string; name: string; currentBalance: string };

export function InvestmentForm({
  investors,
  accounts,
  defaultInvestorId,
  defaultKind,
}: {
  investors: InvestorOption[];
  accounts: AccountOption[];
  defaultInvestorId?: string;
  defaultKind?: "INVESTMENT" | "WITHDRAWAL";
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InvestorTransactionInput>({
    resolver: zodResolver(investorTransactionSchema),
    defaultValues: {
      investorId: defaultInvestorId ?? investors[0]?.id ?? "",
      financialAccountId: accounts[0]?.id ?? "",
      kind: defaultKind ?? "INVESTMENT",
      amount: "",
      transactionDate: todayInput(),
      description: "",
    },
  });

  const kind = useWatch({ control, name: "kind" });

  async function onSubmit(values: InvestorTransactionInput) {
    setFormError(null);
    const result = await postInvestmentAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof InvestorTransactionInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "Transaction recorded");
    router.push("/investments");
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
        <Field label="Investor" error={errors.investorId?.message} required>
          <NativeSelect {...register("investorId")}>
            {investors.map((investor) => (
              <option key={investor.id} value={investor.id}>
                {investor.name} ({investor.code})
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Transaction type" error={errors.kind?.message} required>
          <NativeSelect {...register("kind")}>
            <option value="INVESTMENT">Investment (cash in)</option>
            <option value="WITHDRAWAL">Withdrawal (cash out)</option>
          </NativeSelect>
        </Field>
        <Field
          label="Financial account"
          error={errors.financialAccountId?.message}
          hint="The cash or bank account that receives/pays the money."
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
        <Field label="Amount (৳)" error={errors.amount?.message} required>
          <Input inputMode="decimal" placeholder="0.00" {...register("amount")} />
        </Field>
        <Field label="Business date" error={errors.transactionDate?.message} required>
          <Input type="date" {...register("transactionDate")} />
        </Field>
      </div>

      <Field label="Description" error={errors.description?.message}>
        <Textarea rows={3} placeholder="Optional reference or note" {...register("description")} />
      </Field>

      <p className="text-xs text-muted-foreground">
        {kind === "INVESTMENT"
          ? "Investment increases the selected account balance and the investor's capital."
          : "Withdrawal decreases both the account balance and the investor's capital. It cannot exceed either balance."}
      </p>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Record {kind === "INVESTMENT" ? "investment" : "withdrawal"}
        </Button>
      </div>
    </form>
  );
}
