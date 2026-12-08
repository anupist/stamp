import { z } from "zod";
import {
  dateInputSchema,
  optionalTextSchema,
  positiveMoneyStringSchema,
  requiredTextSchema,
} from "@/lib/validations/common";

export const createExpenseSchema = z.object({
  expenseCategoryId: z.string().min(1, "Select an expense category"),
  description: requiredTextSchema("Description", 200),
  amount: positiveMoneyStringSchema,
  expenseDate: dateInputSchema,
  financialAccountId: z.string().min(1, "Select a payment account"),
});

export const reverseExpenseSchema = z.object({
  expenseId: z.string().min(1),
  reason: optionalTextSchema(300),
});

export const expenseCategorySchema = z.object({
  name: requiredTextSchema("Category name", 100),
  description: optionalTextSchema(300),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type ExpenseCategoryInput = z.infer<typeof expenseCategorySchema>;
