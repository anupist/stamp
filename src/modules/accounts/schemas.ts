import { z } from "zod";
import {
  dateInputSchema,
  optionalTextSchema,
  positiveMoneyStringSchema,
  requiredTextSchema,
  moneyStringSchema,
} from "@/lib/validations/common";

export const accountTypeSchema = z.enum(["CASH", "BANK", "MOBILE_BANKING"]);

export const accountCodeSchema = z
  .string()
  .trim()
  .min(2, "Code must be at least 2 characters")
  .max(24, "Code is too long")
  .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers and hyphens only")
  .transform((value) => value.toUpperCase());

export const createAccountSchema = z.object({
  name: requiredTextSchema("Account name", 100),
  code: accountCodeSchema,
  type: accountTypeSchema,
  openingBalance: moneyStringSchema,
  accountNumber: optionalTextSchema(60),
  bankName: optionalTextSchema(100),
  notes: optionalTextSchema(500),
});

export const updateAccountSchema = z.object({
  id: z.string().min(1),
  name: requiredTextSchema("Account name", 100),
  type: accountTypeSchema,
  accountNumber: optionalTextSchema(60),
  bankName: optionalTextSchema(100),
  notes: optionalTextSchema(500),
  isActive: z.boolean(),
});

export const transferSchema = z
  .object({
    fromAccountId: z.string().min(1, "Select the source account"),
    toAccountId: z.string().min(1, "Select the destination account"),
    amount: positiveMoneyStringSchema,
    transactionDate: dateInputSchema,
    description: requiredTextSchema("Description", 200),
  })
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    message: "Source and destination accounts must be different",
    path: ["toAccountId"],
  });

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type TransferInput = z.infer<typeof transferSchema>;
