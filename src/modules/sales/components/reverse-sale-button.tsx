"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reverseSaleAction } from "@/modules/sales/actions";

export function ReverseSaleButton({
  saleId,
  reference,
}: {
  saleId: string;
  reference: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function reverse() {
    const reason = window.prompt(
      `Reverse sale ${reference}?\n\nThis removes the receipt and restores sold stock. Enter a reason (optional):`,
      "Correction",
    );
    if (reason === null) return;

    setBusy(true);
    const result = await reverseSaleAction({ saleId, reason: reason || undefined });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(result.message ?? "Sale reversed");
    router.refresh();
  }

  return (
    <Button variant="outline" size="sm" disabled={busy} onClick={reverse}>
      <RotateCcw className="size-4" />
      Reverse sale
    </Button>
  );
}
