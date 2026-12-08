"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resetPasswordAction } from "@/modules/users/actions";

export function ResetPasswordButton({
  userId,
  email,
}: {
  userId: string;
  email: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function resetPassword() {
    const password = window.prompt(`Set a new temporary password for ${email}:`);
    if (password === null) return;
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    const confirm = window.prompt("Repeat the new password:");
    if (confirm === null) return;
    if (confirm !== password) {
      toast.error("Passwords do not match");
      return;
    }

    setBusy(true);
    const result = await resetPasswordAction({ id: userId, password });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(result.message ?? "Password reset");
    router.refresh();
  }

  return (
    <Button variant="outline" size="sm" disabled={busy} onClick={resetPassword}>
      <KeyRound className="size-3.5" />
      Reset password
    </Button>
  );
}
