import { z } from "zod";
import {
  dateInputSchema,
  moneyStringSchema,
  optionalTextSchema,
  quantitySchema,
  requiredTextSchema,
} from "@/lib/validations/common";

export const saleItemSchema = z.object({
  stampCategoryId: z.string().min(1, "Select a stamp category"),
  quantity: quantitySchema,
  unitPrice: moneyStringSchema,
});

export const createSaleSchema = z
  .object({
    customerName: requiredTextSchema("Customer name", 150),
    customerPhone: optionalTextSchema(40),
    saleDate: dateInputSchema,
    financialAccountId: z.string().min(1, "Select a receipt account"),
    notes: optionalTextSchema(500),
    items: z.array(saleItemSchema).min(1, "Add at least one sale item"),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    data.items.forEach((item, index) => {
      if (seen.has(item.stampCategoryId)) {
        ctx.addIssue({
          code: "custom",
          message: "Each stamp category may appear only once",
          path: ["items", index, "stampCategoryId"],
        });
      }
      seen.add(item.stampCategoryId);
    });

    const total = data.items.reduce(
      (sum, item) => sum + item.quantity * Number(item.unitPrice),
      0,
    );
    if (total <= 0) {
      ctx.addIssue({
        code: "custom",
        message: "The sale total must be greater than zero",
        path: ["items"],
      });
    }
  });

export const reverseSaleSchema = z.object({
  saleId: z.string().min(1),
  reason: optionalTextSchema(300),
});

export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type SaleItemInput = z.infer<typeof saleItemSchema>;
