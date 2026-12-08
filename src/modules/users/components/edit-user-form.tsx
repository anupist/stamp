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
import { updateUserAction } from "@/modules/users/actions";
import { updateUserSchema, type UpdateUserInput } from "@/modules/users/schemas";

type RoleOption = { id: string; name: string; label: string };

export function EditUserForm({
  user,
  roles,
  isSelf,
}: {
  user: {
    id: string;
    name: string;
    email: string;
    roleId: string;
    isActive: boolean;
  };
  roles: RoleOption[];
  isSelf: boolean;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdateUserInput>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      id: user.id,
      name: user.name,
      email: user.email,
      roleId: user.roleId,
      isActive: user.isActive,
    },
  });

  async function onSubmit(values: UpdateUserInput) {
    setFormError(null);
    const result = await updateUserAction(values);
    if (!result.ok) {
      setFormError(result.error);
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof UpdateUserInput, { message: messages[0] });
        }
      }
      return;
    }
    toast.success(result.message ?? "User updated");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {formError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {formError}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" error={errors.name?.message} required>
          <Input {...register("name")} />
        </Field>
        <Field label="Email" error={errors.email?.message} required>
          <Input type="email" {...register("email")} />
        </Field>
        <Field
          label="Role"
          error={errors.roleId?.message}
          hint={isSelf ? "You cannot change your own role." : undefined}
          required
        >
          <NativeSelect disabled={isSelf} {...register("roleId")}>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 rounded border-input"
          disabled={isSelf}
          {...register("isActive")}
        />
        Account is active
      </label>
      {isSelf ? (
        <p className="text-xs text-muted-foreground">
          You cannot deactivate your own account. Another administrator can do that.
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Save changes
        </Button>
      </div>
    </form>
  );
}
