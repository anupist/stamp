import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email is required")
  .email("Enter a valid email address")
  .max(254);

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long");

export const personNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(120, "Name is too long");

export const phoneSchema = z
  .string()
  .trim()
  .min(6, "Enter a valid phone number")
  .max(30, "Phone number is too long");

/** A non-negative money string with at most two decimal places. */
export const moneyStringSchema = z
  .string()
  .trim()
  .min(1, "Amount is required")
  .regex(/^\d+(\.\d{1,2})?$/, "Enter an amount with at most 2 decimal places")
  .refine((value) => Number(value) >= 0, "Amount cannot be negative");

export const positiveMoneyStringSchema = moneyStringSchema.refine(
  (value) => Number(value) > 0,
  "Amount must be greater than zero",
);

/** A non-negative unit-cost string with at most four decimal places. */
export const unitCostStringSchema = z
  .string()
  .trim()
  .min(1, "Unit cost is required")
  .regex(/^\d+(\.\d{1,4})?$/, "Enter a unit cost with at most 4 decimal places")
  .refine((value) => Number(value) >= 0, "Unit cost cannot be negative");

export const quantitySchema = z
  .number()
  .int("Quantity must be a whole number")
  .positive("Quantity must be greater than zero")
  .max(100_000_000, "Quantity is too large");

export const dateInputSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Use a valid date");

export const optionalTextSchema = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    .optional();

export const requiredTextSchema = (label: string, max = 200) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

export const idSchema = z.string().trim().min(1, "A selection is required");

export const paginationSchema = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(20),
};
