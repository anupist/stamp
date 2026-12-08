"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, LockKeyhole, Mail, Stamp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";

export function LoginForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    const result = await signIn("credentials", {
      email: values.email,
      password: values.password,
      redirect: false,
    });

    if (result?.error) {
      setServerError("Invalid email or password, or the account is disabled.");
      return;
    }

    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
        <div className="absolute inset-0 opacity-20 [background:radial-gradient(circle_at_20%_20%,white,transparent_35%),radial-gradient(circle_at_80%_60%,white,transparent_30%)]" />
        <div className="relative flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary-foreground/10 ring-1 ring-primary-foreground/20">
            <Stamp className="size-6" />
          </div>
          <div>
            <p className="text-sm font-semibold">Stamp Business</p>
            <p className="text-xs text-primary-foreground/70">Management System</p>
          </div>
        </div>

        <div className="relative max-w-lg space-y-4">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Know exactly where your capital, stock, and profit stand.
          </h1>
          <p className="text-sm leading-relaxed text-primary-foreground/70">
            Investor capital, weighted-average inventory costing, purchases with charges,
            sales profitability, cash control, and a complete audit trail — in one system.
          </p>
        </div>

        <div className="relative grid grid-cols-3 gap-4 text-xs text-primary-foreground/70">
          <div>
            <p className="text-lg font-semibold text-primary-foreground">Decimal-safe</p>
            <p>Server-side financial math</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-primary-foreground">Auditable</p>
            <p>Reversal-based corrections</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-primary-foreground">Atomic</p>
            <p>Locked stock and cash updates</p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center bg-muted/30 p-4 sm:p-8">
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground lg:hidden">
              <Stamp className="size-5" />
            </div>
            <CardTitle className="text-xl">Sign in to your workspace</CardTitle>
            <CardDescription>
              Use the account provided by your administrator.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
              {serverError ? (
                <Alert variant="destructive">
                  <AlertDescription>{serverError}</AlertDescription>
                </Alert>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="admin@stampbusiness.local"
                    className="h-10 pl-8"
                    aria-invalid={Boolean(errors.email)}
                    {...register("email")}
                  />
                </div>
                {errors.email ? (
                  <p className="text-xs text-destructive">{errors.email.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="h-10 pl-8"
                    aria-invalid={Boolean(errors.password)}
                    {...register("password")}
                  />
                </div>
                {errors.password ? (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                ) : null}
              </div>

              <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
