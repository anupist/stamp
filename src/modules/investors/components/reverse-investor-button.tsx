"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reverseInvestorTransactionAction } from "@/modules/investors/actions";
import { todayInput } from "@/lib/dates";

export function ReverseInvestorTransactionButton({
  transactionId,
  reference,
}: {
  transactionId: string;
  reference: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);

  async function reverse() {
    const reason = window.prompt(
      `Reverse investor transaction ${reference}?\n\nEnter a reason (optional):`,
      "Correction",
    );
    if (reason === null) return;

    setBusy(true);
    const result = await reverseInvestorTransactionAction({
      transactionId,
      transactionDate: todayInput(),
      reason: reason || undefined,
    });
    setBusy(false);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(result.message ?? "Transaction reversed");
    startTransition(() => router.refresh());
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={busy || isPending}
      onClick={reverse}
      title="Reverse this transaction"
    >
      <RotateCcw className="size-3.5" />
      Reverse
    </Button>
  );
}
