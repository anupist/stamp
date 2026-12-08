"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reversePurchaseAction } from "@/modules/purchases/actions";

export function ReversePurchaseButton({
  purchaseId,
  reference,
}: {
  purchaseId: string;
  reference: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function reverse() {
    const reason = window.prompt(
      `Reverse purchase ${reference}?\n\nThis restores cash and removes the purchased stock. Enter a reason (optional):`,
      "Correction",
    );
    if (reason === null) return;

    setBusy(true);
    const result = await reversePurchaseAction({ purchaseId, reason: reason || undefined });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(result.message ?? "Purchase reversed");
    router.refresh();
  }

  return (
    <Button variant="outline" size="sm" disabled={busy} onClick={reverse}>
      <RotateCcw className="size-4" />
      Reverse purchase
    </Button>
  );
}
