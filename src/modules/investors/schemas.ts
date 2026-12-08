import { z } from "zod";
import {
  dateInputSchema,
  optionalTextSchema,
  personNameSchema,
  phoneSchema,
  positiveMoneyStringSchema,
} from "@/lib/validations/common";

const optionalEmailSchema = z
  .union([z.string().trim().toLowerCase().email("Enter a valid email address").max(254), z.literal("")])
  .optional();

export const createInvestorSchema = z.object({
  name: personNameSchema,
  phone: phoneSchema,
  email: optionalEmailSchema,
  address: optionalTextSchema(300),
  notes: optionalTextSchema(500),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export const updateInvestorSchema = createInvestorSchema.extend({
  id: z.string().min(1),
});

export const investorTransactionSchema = z.object({
  investorId: z.string().min(1, "Select an investor"),
  financialAccountId: z.string().min(1, "Select a financial account"),
  kind: z.enum(["INVESTMENT", "WITHDRAWAL"]),
  amount: positiveMoneyStringSchema,
  transactionDate: dateInputSchema,
  description: optionalTextSchema(300),
});

export const reverseInvestorTransactionSchema = z.object({
  transactionId: z.string().min(1),
  transactionDate: dateInputSchema,
  reason: optionalTextSchema(300),
});

export type CreateInvestorInput = z.infer<typeof createInvestorSchema>;
export type UpdateInvestorInput = z.infer<typeof updateInvestorSchema>;
export type InvestorTransactionInput = z.infer<typeof investorTransactionSchema>;
