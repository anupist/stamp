import { Prisma } from "@prisma/client";
import { round2 } from "@/lib/decimal";
import { DomainError } from "@/lib/errors";
import { nextReference } from "@/lib/references";
import { writeAuditLog } from "@/lib/audit";
import { lockAccount } from "@/services/transaction";
import { calculatePurchase } from "@/services/costing.service";
import {
  applyPurchase,
  applyReversalMovement,
  lockInventoryBalances,
} from "@/services/inventory.service";
import { postEntry, reverseEntry } from "@/services/financial.service";

export type PurchaseLineInput = {
  stampCategoryId: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
};

export type PurchaseChargeInput = {
  chargeTypeId: string;
  description?: string | null;
  amount: Prisma.Decimal;
  allocationMethod: "BY_VALUE" | "BY_QUANTITY";
};

export type PostPurchaseInput = {
  supplierName: string;
  supplierContact?: string | null;
  purchaseDate: Date;
  financialAccountId: string;
  notes?: string | null;
  items: PurchaseLineInput[];
  charges: PurchaseChargeInput[];
  createdById: string;
};

export async function postPurchase(tx: Prisma.TransactionClient, input: PostPurchaseInput) {
  const account = await lockAccount(tx, input.financialAccountId);
  if (!account.isActive) throw new DomainError("The selected payment account is inactive");

  const categoryIds = input.items.map((item) => item.stampCategoryId);
  const categories = await tx.stampCategory.findMany({
    where: { id: { in: categoryIds } },
    select: { id: true, name: true, isActive: true },
  });
  const categoryMap = new Map(categories.map((category) => [category.id, category]));
  for (const id of categoryIds) {
    const category = categoryMap.get(id);
    if (!category) throw new DomainError("A selected stamp category no longer exists");
    if (!category.isActive) throw new DomainError(`Stamp category ${category.name} is inactive`);
  }

  const chargeTypeIds = [...new Set(input.charges.map((charge) => charge.chargeTypeId))];
  if (chargeTypeIds.length > 0) {
    const chargeTypes = await tx.purchaseChargeType.findMany({
      where: { id: { in: chargeTypeIds } },
      select: { id: true, name: true, isActive: true },
    });
    const chargeTypeMap = new Map(chargeTypes.map((type) => [type.id, type]));
    for (const id of chargeTypeIds) {
      const type = chargeTypeMap.get(id);
      if (!type) throw new DomainError("A selected charge type no longer exists");
      if (!type.isActive) throw new DomainError(`Charge type ${type.name} is inactive`);
    }
  }

  const calculation = calculatePurchase(
    input.items.map((item) => ({
      stampCategoryId: item.stampCategoryId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
    input.charges.map((charge) => ({
      amount: charge.amount,
      allocationMethod: charge.allocationMethod,
    })),
  );

  if (!round2(calculation.totalCost).greaterThan(0)) {
    throw new DomainError("The purchase total must be greater than zero");
  }

  const balances = await lockInventoryBalances(tx, categoryIds);
  const reference = await nextReference(tx, "PUR", input.purchaseDate);

  const purchase = await tx.purchase.create({
    data: {
      reference,
      supplierName: input.supplierName,
      supplierContact: input.supplierContact ?? null,
      purchaseDate: input.purchaseDate,
      financialAccountId: account.id,
      subtotal: calculation.subtotal,
      chargesTotal: calculation.chargesTotal,
      totalCost: calculation.totalCost,
      notes: input.notes ?? null,
      createdById: input.createdById,
      items: {
        create: calculation.lines.map((line) => ({
          stampCategoryId: line.stampCategoryId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          lineSubtotal: line.lineSubtotal,
          allocatedCharges: line.allocatedCharges,
          totalCost: line.totalCost,
          unitCost: line.unitCost,
        })),
      },
      charges: {
        create: input.charges.map((charge) => ({
          chargeTypeId: charge.chargeTypeId,
          description: charge.description ?? null,
          amount: round2(charge.amount),
          allocationMethod: charge.allocationMethod,
        })),
      },
    },
  });

  const payment = await postEntry(tx, {
    account,
    type: "PURCHASE_PAYMENT",
    amount: calculation.totalCost.negated(),
    transactionDate: input.purchaseDate,
    description: `Purchase ${reference} — ${input.supplierName}`,
    createdById: input.createdById,
    sourceType: "PURCHASE",
    sourceId: purchase.id,
  });

  await applyPurchase(tx, {
    reference,
    purchaseId: purchase.id,
    transactionDate: input.purchaseDate,
    createdById: input.createdById,
    lines: calculation.lines.map((line) => ({
      stampCategoryId: line.stampCategoryId,
      quantity: line.quantity,
      unitCost: line.unitCost,
      totalCost: line.totalCost,
    })),
    balances,
  });

  await writeAuditLog(tx, {
    userId: input.createdById,
    action: "CREATE",
    entityType: "Purchase",
    entityId: purchase.id,
    description: `Recorded purchase ${reference} from ${input.supplierName}`,
    after: {
      reference,
      supplier: input.supplierName,
      subtotal: calculation.subtotal.toString(),
      chargesTotal: calculation.chargesTotal.toString(),
      totalCost: calculation.totalCost.toString(),
      accountId: account.id,
      paymentReference: payment.reference,
      items: calculation.lines.map((line) => ({
        stampCategoryId: line.stampCategoryId,
        quantity: line.quantity,
        totalCost: line.totalCost.toString(),
        unitCost: line.unitCost.toString(),
      })),
    },
  });

  return { purchase, calculation, payment };
}

export async function reversePurchase(
  tx: Prisma.TransactionClient,
  input: { purchaseId: string; reason?: string; reversedById: string },
) {
  const original = await tx.purchase.findUnique({
    where: { id: input.purchaseId },
    include: {
      items: true,
      movements: true,
      reversalEntry: { select: { id: true } },
    },
  });
  if (!original) throw new DomainError("Purchase not found");
  if (original.status === "REVERSED" || original.reversalEntry) {
    throw new DomainError("This purchase has already been reversed");
  }

  const payment = await tx.financialTransaction.findFirst({
    where: { sourceType: "PURCHASE", sourceId: original.id, type: "PURCHASE_PAYMENT" },
  });
  if (!payment) throw new DomainError("The original purchase payment was not found");

  const account = await lockAccount(tx, original.financialAccountId);
  const balances = await lockInventoryBalances(
    tx,
    original.items.map((item) => item.stampCategoryId),
  );

  const reference = await nextReference(tx, "REV", new Date());
  const movementByCategory = new Map(
    original.movements
      .filter((movement) => movement.type === "PURCHASE")
      .map((movement) => [movement.stampCategoryId, movement]),
  );

  for (const item of original.items) {
    const stock = balances.get(item.stampCategoryId);
    if (!stock || stock.quantity < item.quantity) {
      throw new DomainError(
        "Cannot reverse this purchase because one or more categories no longer have enough stock. Reverse later sales first.",
      );
    }
    const movement = movementByCategory.get(item.stampCategoryId);
    if (!movement) {
      throw new DomainError("The original inventory movement for this purchase is missing");
    }

    await applyReversalMovement(tx, {
      reference,
      stampCategoryId: item.stampCategoryId,
      quantityDelta: -item.quantity,
      unitCost: item.unitCost,
      valueDelta: item.totalCost.negated(),
      reversesId: movement.id,
      purchaseId: original.id,
      description: `Reversal of purchase ${original.reference}${input.reason ? ` — ${input.reason}` : ""}`,
      createdById: input.reversedById,
      balances,
    });
  }

  const refund = await reverseEntry(tx, payment, account, {
    transactionDate: new Date(),
    description: `Reversal of purchase ${original.reference}${input.reason ? ` — ${input.reason}` : ""}`,
    createdById: input.reversedById,
    sourceType: "PURCHASE",
    sourceId: original.id,
  });

  await tx.purchase.update({
    where: { id: original.id },
    data: {
      status: "REVERSED",
      reversedAt: new Date(),
      reversedById: input.reversedById,
    },
  });

  await writeAuditLog(tx, {
    userId: input.reversedById,
    action: "REVERSE",
    entityType: "Purchase",
    entityId: original.id,
    description: `Reversed purchase ${original.reference}`,
    before: {
      reference: original.reference,
      totalCost: original.totalCost.toString(),
      status: original.status,
    },
    after: {
      status: "REVERSED",
      refundReference: refund.reference,
      reason: input.reason ?? null,
    },
  });

  return { refund };
}
