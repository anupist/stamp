"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/shared/form-field";
import { createUserAction } from "@/modules/users/actions";
import { createUserSchema, type CreateUserInput } from "@/modules/users/schemas";

type RoleOption = { id: string; name: string; label: string };

export function CreateUserForm({ roles }: { roles: RoleOption[] }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      roleId: roles.find((role) => role.name === "ACCOUNTANT")?.id ?? roles[0]?.id ?? "",
    },
  });

  async function onSubmit(values: CreateUserInput) {
    setFormError(null);
    const result = await createUserAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof CreateUserInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "User created");
    reset({ name: "", email: "", password: "", roleId: values.roleId });
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {formError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {formError}
        </div>
      ) : null}

      <Field label="Full name" error={errors.name?.message} required>
        <Input placeholder="e.g. Nusrat Jahan" {...register("name")} />
      </Field>
      <Field label="Email" error={errors.email?.message} required>
        <Input type="email" placeholder="name@business.local" {...register("email")} />
      </Field>
      <Field
        label="Temporary password"
        error={errors.password?.message}
        hint="At least 8 characters. Share it securely; the user can change it later."
        required
      >
        <Input type="password" autoComplete="new-password" {...register("password")} />
      </Field>
      <Field label="Role" error={errors.roleId?.message} required>
        <NativeSelect {...register("roleId")}>
          {roles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.label}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Create user
        </Button>
      </div>
    </form>
  );
}
