import { z } from "zod";
import { emailSchema, passwordSchema, personNameSchema } from "@/lib/validations/common";

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const createUserSchema = z.object({
  name: personNameSchema,
  email: emailSchema,
  password: passwordSchema,
  roleId: z.string().min(1, "Select a role"),
  isActive: z.coerce.boolean().default(true),
});

export const updateUserSchema = z.object({
  id: z.string().min(1),
  name: personNameSchema,
  email: emailSchema,
  roleId: z.string().min(1, "Select a role"),
  isActive: z.coerce.boolean().default(true),
});

export const resetPasswordSchema = z.object({
  id: z.string().min(1),
  password: passwordSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type LoginInput = z.infer<typeof loginSchema>;
