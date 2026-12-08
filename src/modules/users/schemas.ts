import { z } from "zod";
import { emailSchema, passwordSchema, personNameSchema } from "@/lib/validations/common";

export const createUserSchema = z.object({
  name: personNameSchema,
  email: emailSchema,
  password: passwordSchema,
  roleId: z.string().min(1, "Select a role"),
});

export const updateUserSchema = z.object({
  id: z.string().min(1),
  name: personNameSchema,
  email: emailSchema,
  roleId: z.string().min(1, "Select a role"),
  isActive: z.boolean(),
});

export const resetPasswordSchema = z.object({
  id: z.string().min(1),
  password: passwordSchema,
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
