import { z } from "zod";
import {
  dateInputSchema,
  optionalTextSchema,
  quantitySchema,
  requiredTextSchema,
  unitCostStringSchema,
} from "@/lib/validations/common";

export const stampCategorySchema = z.object({
  name: requiredTextSchema("Category name", 120),
  code: z
    .string()
    .trim()
    .min(2, "Code must be at least 2 characters")
    .max(24, "Code is too long")
    .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers and hyphens only")
    .transform((value) => value.toUpperCase()),
  description: optionalTextSchema(500),
  unit: requiredTextSchema("Unit", 30),
  reorderLevel: z.number().int().min(0, "Reorder level cannot be negative").max(1_000_000),
  isActive: z.boolean(),
});

export const createStampCategorySchema = stampCategorySchema;

export const updateStampCategorySchema = stampCategorySchema.extend({
  id: z.string().min(1),
});

export const stockAdjustmentSchema = z.object({
  stampCategoryId: z.string().min(1, "Select a stamp category"),
  type: z.enum(["OPENING", "INCREASE", "DECREASE"]),
  quantity: quantitySchema,
  unitCost: unitCostStringSchema,
  reason: requiredTextSchema("Reason", 300),
  adjustmentDate: dateInputSchema,
});

export type StampCategoryInput = z.infer<typeof stampCategorySchema>;
export type UpdateStampCategoryInput = z.infer<typeof updateStampCategorySchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
