import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <ShieldAlert className="size-7" />
      </div>
      <h1 className="mt-4 text-2xl font-semibold">Access denied</h1>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Your role does not include permission for this area. Contact an administrator if
        you believe you need access.
      </p>
      <Button className="mt-5" render={<Link href="/dashboard" />}>
        Back to dashboard
      </Button>
    </div>
  );
}
