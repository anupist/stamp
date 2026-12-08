"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reverseExpenseAction } from "@/modules/expenses/actions";

export function ReverseExpenseButton({
  expenseId,
  reference,
}: {
  expenseId: string;
  reference: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function reverse() {
    const reason = window.prompt(
      `Reverse expense ${reference}? This returns the cash to the account. Enter a reason (optional):`,
      "Correction",
    );
    if (reason === null) return;

    setBusy(true);
    const result = await reverseExpenseAction({ expenseId, reason: reason || undefined });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(result.message ?? "Expense reversed");
    router.refresh();
  }

  return (
    <Button variant="outline" size="sm" disabled={busy} onClick={reverse}>
      <RotateCcw className="size-4" />
      Reverse expense
    </Button>
  );
}
