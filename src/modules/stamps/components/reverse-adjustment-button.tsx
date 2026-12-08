"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reverseStockAdjustmentAction } from "@/modules/stamps/actions";

export function ReverseStockAdjustmentButton({
  adjustmentId,
  reference,
}: {
  adjustmentId: string;
  reference: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function reverse() {
    if (!window.confirm(`Reverse stock adjustment ${reference}? This creates an opposite inventory movement.`)) {
      return;
    }
    setBusy(true);
    const result = await reverseStockAdjustmentAction({ adjustmentId });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(result.message ?? "Adjustment reversed");
    router.refresh();
  }

  return (
    <Button variant="ghost" size="sm" disabled={busy} onClick={reverse}>
      <RotateCcw className="size-3.5" />
      Reverse
    </Button>
  );
}
