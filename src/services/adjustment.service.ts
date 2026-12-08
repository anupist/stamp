import { Prisma } from "@prisma/client";
import { round2, round4 } from "@/lib/decimal";
import { DomainError } from "@/lib/errors";
import { nextReference } from "@/lib/references";
import { writeAuditLog } from "@/lib/audit";
import {
  applyAdjustment,
  applyReversalMovement,
  lockInventoryBalances,
} from "@/services/inventory.service";
import { applyDecreaseToBalance, applyIncreaseToBalance } from "@/services/costing.service";

export type PostAdjustmentInput = {
  stampCategoryId: string;
  type: "OPENING" | "INCREASE" | "DECREASE";
  quantity: number;
  unitCost: Prisma.Decimal;
  reason: string;
  adjustmentDate: Date;
  createdById: string;
};

export async function postStockAdjustment(
  tx: Prisma.TransactionClient,
  input: PostAdjustmentInput,
) {
  const category = await tx.stampCategory.findUnique({
    where: { id: input.stampCategoryId },
  });
  if (!category) throw new DomainError("Stamp category not found");
  if (!category.isActive) throw new DomainError("This stamp category is inactive");

  const quantities = await lockInventoryBalances(tx, [input.stampCategoryId]);
  const balance = quantities.get(input.stampCategoryId)!;

  let appliedUnitCost = round4(input.unitCost);
  let totalCost = round2(appliedUnitCost.times(input.quantity));

  if (input.type === "DECREASE") {
    const projection = applyDecreaseToBalance(
      balance.quantity,
      balance.inventoryValue,
      balance.averageCost,
      input.quantity,
    );
    appliedUnitCost = projection.unitCost;
    totalCost = projection.valueDelta;
  } else {
    const projection = applyIncreaseToBalance(
      balance.quantity,
      balance.inventoryValue,
      input.quantity,
      appliedUnitCost,
    );
    appliedUnitCost = projection.unitCost;
    totalCost = projection.valueDelta;
  }

  if (input.type !== "DECREASE" && totalCost.isZero() && input.quantity > 0) {
    throw new DomainError("A stock increase must have a positive total cost");
  }

  const reference = await nextReference(tx, "ADJ", input.adjustmentDate);
  const adjustment = await tx.stockAdjustment.create({
    data: {
      reference,
      stampCategoryId: input.stampCategoryId,
      type: input.type,
      quantity: input.quantity,
      unitCost: appliedUnitCost,
      totalCost,
      reason: input.reason,
      adjustmentDate: input.adjustmentDate,
      createdById: input.createdById,
    },
  });

  await applyAdjustment(tx, {
    reference,
    adjustmentId: adjustment.id,
    stampCategoryId: input.stampCategoryId,
    type: input.type,
    quantity: input.quantity,
    unitCost: appliedUnitCost,
    transactionDate: input.adjustmentDate,
    createdById: input.createdById,
    balances: quantities,
  });

  await writeAuditLog(tx, {
    userId: input.createdById,
    action: "CREATE",
    entityType: "StockAdjustment",
    entityId: adjustment.id,
    description: `Stock ${input.type.toLowerCase()} of ${input.quantity} ${category.unit} — ${category.name}`,
    after: {
      reference,
      type: input.type,
      quantity: input.quantity,
      unitCost: appliedUnitCost.toString(),
      totalCost: totalCost.toString(),
      reason: input.reason,
    },
  });

  return adjustment;
}

export async function reverseStockAdjustment(
  tx: Prisma.TransactionClient,
  input: { adjustmentId: string; reversedById: string },
) {
  const original = await tx.stockAdjustment.findUnique({
    where: { id: input.adjustmentId },
    include: {
      stampCategory: true,
      movements: true,
      reversalEntry: { select: { id: true } },
    },
  });
  if (!original) throw new DomainError("Stock adjustment not found");
  if (original.status === "REVERSED" || original.reversalEntry) {
    throw new DomainError("This adjustment has already been reversed");
  }
  const movement = original.movements[0];
  if (!movement) throw new DomainError("The original inventory movement is missing");

  const balances = await lockInventoryBalances(tx, [original.stampCategoryId]);
  const reference = await nextReference(tx, "ADJ", new Date());

  const reversesIncrease = original.type !== "DECREASE";
  const quantityDelta = reversesIncrease ? -original.quantity : original.quantity;
  const valueDelta = reversesIncrease ? original.totalCost.negated() : original.totalCost;

  await applyReversalMovement(tx, {
    reference,
    stampCategoryId: original.stampCategoryId,
    quantityDelta,
    unitCost: original.unitCost,
    valueDelta,
    reversesId: movement.id,
    stockAdjustmentId: original.id,
    description: `Reversal of stock adjustment ${original.reference}`,
    createdById: input.reversedById,
    balances,
  });

  await tx.stockAdjustment.update({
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
    entityType: "StockAdjustment",
    entityId: original.id,
    description: `Reversed stock adjustment ${original.reference}`,
    before: {
      reference: original.reference,
      type: original.type,
      quantity: original.quantity,
      totalCost: original.totalCost.toString(),
    },
    after: { status: "REVERSED", reversalReference: reference },
  });

  return { reference };
}
