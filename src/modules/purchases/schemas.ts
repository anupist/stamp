import { z } from "zod";
import {
  dateInputSchema,
  moneyStringSchema,
  optionalTextSchema,
  positiveMoneyStringSchema,
  quantitySchema,
  requiredTextSchema,
} from "@/lib/validations/common";

export const purchaseItemSchema = z.object({
  stampCategoryId: z.string().min(1, "Select a stamp category"),
  quantity: quantitySchema,
  unitPrice: moneyStringSchema,
});

export const purchaseChargeSchema = z.object({
  chargeTypeId: z.string().min(1, "Select a charge type"),
  description: optionalTextSchema(200),
  amount: positiveMoneyStringSchema,
  allocationMethod: z.enum(["BY_VALUE", "BY_QUANTITY"]),
});

export const createPurchaseSchema = z
  .object({
    supplierName: requiredTextSchema("Supplier name", 150),
    supplierContact: optionalTextSchema(100),
    purchaseDate: dateInputSchema,
    financialAccountId: z.string().min(1, "Select a payment account"),
    notes: optionalTextSchema(500),
    items: z.array(purchaseItemSchema).min(1, "Add at least one purchase item"),
    charges: z.array(purchaseChargeSchema),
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

    const subtotal = data.items.reduce(
      (total, item) => total + item.quantity * Number(item.unitPrice),
      0,
    );
    const charges = data.charges.reduce((total, charge) => total + Number(charge.amount), 0);
    if (subtotal + charges <= 0) {
      ctx.addIssue({
        code: "custom",
        message: "The purchase total must be greater than zero",
        path: ["items"],
      });
    }
  });

export type CreatePurchaseInput = z.infer<typeof createPurchaseSchema>;
export type PurchaseItemInput = z.infer<typeof purchaseItemSchema>;
export type PurchaseChargeInput = z.infer<typeof purchaseChargeSchema>;
