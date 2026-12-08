import { Prisma } from "@prisma/client";
import type { InventoryBalance } from "@prisma/client";
import { D, round2, round4 } from "@/lib/decimal";
import { DomainError } from "@/lib/errors";
import {
  applyDecreaseToBalance,
  applyIncreaseToBalance,
  applyPurchaseToBalance,
  applySaleToBalance,
} from "@/services/costing.service";

export type LockedInventory = Map<string, InventoryBalance>;

/**
 * Lock all inventory rows used by an operation, in sorted category-id order.
 * Locking is always performed before any balance calculation.
 */
export async function lockInventoryBalances(
  tx: Prisma.TransactionClient,
  stampCategoryIds: string[],
): Promise<LockedInventory> {
  const ids = [...new Set(stampCategoryIds)].sort();
  for (const id of ids) {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "InventoryBalance"
      WHERE "stampCategoryId" = ${id}
      FOR UPDATE
    `;
    if (!rows[0]) {
      throw new DomainError(
        "Inventory balance is missing for a selected stamp category. Recreate the category balance and try again.",
      );
    }
  }

  const balances = await tx.inventoryBalance.findMany({
    where: { stampCategoryId: { in: ids } },
  });

  return new Map(balances.map((balance) => [balance.stampCategoryId, balance]));
}

export function getBalance(balances: LockedInventory, stampCategoryId: string): InventoryBalance {
  const balance = balances.get(stampCategoryId);
  if (!balance) {
    throw new DomainError("Inventory balance not found for the selected stamp category");
  }
  return balance;
}

export type MovementInput = {
  reference?: string;
  stampCategoryId: string;
  type: "OPENING" | "PURCHASE" | "SALE" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT" | "REVERSAL";
  quantityDelta: number;
  unitCost: Prisma.Decimal;
  valueDelta: Prisma.Decimal;
  quantityBefore: number;
  quantityAfter: number;
  averageCostAfter: Prisma.Decimal;
  inventoryValueAfter: Prisma.Decimal;
  purchaseId?: string;
  saleId?: string;
  stockAdjustmentId?: string;
  reversesId?: string;
  description?: string;
  createdById: string;
};

export async function writeMovement(
  tx: Prisma.TransactionClient,
  input: MovementInput,
) {
  return tx.inventoryMovement.create({
    data: {
      reference: input.reference,
      stampCategoryId: input.stampCategoryId,
      type: input.type,
      quantityDelta: input.quantityDelta,
      unitCost: round4(input.unitCost),
      valueDelta: round2(input.valueDelta),
      quantityBefore: input.quantityBefore,
      quantityAfter: input.quantityAfter,
      averageCostAfter: round4(input.averageCostAfter),
      inventoryValueAfter: round2(input.inventoryValueAfter),
      purchaseId: input.purchaseId,
      saleId: input.saleId,
      stockAdjustmentId: input.stockAdjustmentId,
      reversesId: input.reversesId,
      description: input.description,
      createdById: input.createdById,
    },
  });
}

export type PurchaseInventoryLine = {
  stampCategoryId: string;
  quantity: number;
  unitCost: Prisma.Decimal;
  totalCost: Prisma.Decimal;
};

export async function applyPurchase(
  tx: Prisma.TransactionClient,
  input: {
    reference: string;
    purchaseId: string;
    transactionDate: Date;
    createdById: string;
    lines: PurchaseInventoryLine[];
    balances: LockedInventory;
  },
) {
  const sorted = [...input.lines].sort((a, b) =>
    a.stampCategoryId.localeCompare(b.stampCategoryId),
  );

  for (const line of sorted) {
    const balance = getBalance(input.balances, line.stampCategoryId);
    const result = applyPurchaseToBalance(
      balance.quantity,
      balance.inventoryValue,
      line.quantity,
      line.totalCost,
    );

    await tx.inventoryBalance.update({
      where: { id: balance.id },
      data: {
        quantity: result.newQuantity,
        averageCost: result.newAverageCost,
        inventoryValue: result.newValue,
      },
    });

    await writeMovement(tx, {
      reference: input.reference,
      stampCategoryId: line.stampCategoryId,
      type: "PURCHASE",
      quantityDelta: line.quantity,
      unitCost: line.unitCost,
      valueDelta: line.totalCost,
      quantityBefore: balance.quantity,
      quantityAfter: result.newQuantity,
      averageCostAfter: result.newAverageCost,
      inventoryValueAfter: result.newValue,
      purchaseId: input.purchaseId,
      description: `Purchase ${input.reference}`,
      createdById: input.createdById,
    });

    // Keep the in-memory snapshot accurate if a category were repeated.
    input.balances.set(line.stampCategoryId, {
      ...balance,
      quantity: result.newQuantity,
      averageCost: result.newAverageCost,
      inventoryValue: result.newValue,
    });
  }
}

export type SaleInventoryLine = {
  stampCategoryId: string;
  quantity: number;
  unitCost: Prisma.Decimal;
  totalCost: Prisma.Decimal;
};

export async function applySale(
  tx: Prisma.TransactionClient,
  input: {
    reference: string;
    saleId: string;
    transactionDate: Date;
    createdById: string;
    lines: SaleInventoryLine[];
    balances: LockedInventory;
  },
) {
  const sorted = [...input.lines].sort((a, b) =>
    a.stampCategoryId.localeCompare(b.stampCategoryId),
  );

  for (const line of sorted) {
    const balance = getBalance(input.balances, line.stampCategoryId);
    const result = applySaleToBalance(
      balance.quantity,
      balance.inventoryValue,
      balance.averageCost,
      line.quantity,
    );

    if (!result.cogs.equals(round2(line.totalCost))) {
      throw new DomainError("Sale cost changed while the transaction was in progress");
    }

    await tx.inventoryBalance.update({
      where: { id: balance.id },
      data: {
        quantity: result.newQuantity,
        averageCost: result.newAverageCost,
        inventoryValue: result.newValue,
      },
    });

    await writeMovement(tx, {
      reference: input.reference,
      stampCategoryId: line.stampCategoryId,
      type: "SALE",
      quantityDelta: -line.quantity,
      unitCost: result.unitCost,
      valueDelta: result.cogs.negated(),
      quantityBefore: balance.quantity,
      quantityAfter: result.newQuantity,
      averageCostAfter: result.newAverageCost,
      inventoryValueAfter: result.newValue,
      saleId: input.saleId,
      description: `Sale ${input.reference}`,
      createdById: input.createdById,
    });

    input.balances.set(line.stampCategoryId, {
      ...balance,
      quantity: result.newQuantity,
      averageCost: result.newAverageCost,
      inventoryValue: result.newValue,
    });
  }
}

export async function applyAdjustment(
  tx: Prisma.TransactionClient,
  input: {
    reference: string;
    adjustmentId: string;
    stampCategoryId: string;
    type: "OPENING" | "INCREASE" | "DECREASE";
    quantity: number;
    unitCost: Prisma.Decimal;
    transactionDate: Date;
    createdById: string;
    balances: LockedInventory;
  },
) {
  const balance = getBalance(input.balances, input.stampCategoryId);

  const result =
    input.type === "DECREASE"
      ? applyDecreaseToBalance(
          balance.quantity,
          balance.inventoryValue,
          balance.averageCost,
          input.quantity,
        )
      : applyIncreaseToBalance(
          balance.quantity,
          balance.inventoryValue,
          input.quantity,
          input.unitCost,
        );

  await tx.inventoryBalance.update({
    where: { id: balance.id },
    data: {
      quantity: result.newQuantity,
      averageCost: result.newAverageCost,
      inventoryValue: result.newValue,
    },
  });

  await writeMovement(tx, {
    reference: input.reference,
    stampCategoryId: input.stampCategoryId,
    type:
      input.type === "DECREASE"
        ? "ADJUSTMENT_OUT"
        : input.type === "OPENING"
          ? "OPENING"
          : "ADJUSTMENT_IN",
    quantityDelta: input.type === "DECREASE" ? -input.quantity : input.quantity,
    unitCost: result.unitCost,
    valueDelta: input.type === "DECREASE" ? result.valueDelta.negated() : result.valueDelta,
    quantityBefore: balance.quantity,
    quantityAfter: result.newQuantity,
    averageCostAfter: result.newAverageCost,
    inventoryValueAfter: result.newValue,
    stockAdjustmentId: input.adjustmentId,
    description: `Stock adjustment ${input.reference}`,
    createdById: input.createdById,
  });

  input.balances.set(input.stampCategoryId, {
    ...balance,
    quantity: result.newQuantity,
    averageCost: result.newAverageCost,
    inventoryValue: result.newValue,
  });

  return result;
}

/**
 * Apply a reversal movement against a locked balance. The caller supplies the
 * signed quantity and value deltas derived from the original document.
 */
export async function applyReversalMovement(
  tx: Prisma.TransactionClient,
  input: {
    reference: string;
    stampCategoryId: string;
    quantityDelta: number;
    unitCost: Prisma.Decimal;
    valueDelta: Prisma.Decimal;
    reversesId: string;
    purchaseId?: string;
    saleId?: string;
    stockAdjustmentId?: string;
    description: string;
    createdById: string;
    balances: LockedInventory;
  },
) {
  const balance = getBalance(input.balances, input.stampCategoryId);
  const newQuantity = balance.quantity + input.quantityDelta;
  if (newQuantity < 0) {
    throw new DomainError("This reversal would make stock negative");
  }

  const newValue = round2(D(balance.inventoryValue).plus(input.valueDelta));
  if (newValue.isNegative()) {
    throw new DomainError(
      "This reversal would make inventory value negative. Reverse later sales first.",
    );
  }

  const newAverageCost =
    newQuantity === 0 ? D(0) : round4(newValue.dividedBy(newQuantity));

  await tx.inventoryBalance.update({
    where: { id: balance.id },
    data: {
      quantity: newQuantity,
      averageCost: newAverageCost,
      inventoryValue: newQuantity === 0 ? D(0) : newValue,
    },
  });

  await writeMovement(tx, {
    reference: input.reference,
    stampCategoryId: input.stampCategoryId,
    type: "REVERSAL",
    quantityDelta: input.quantityDelta,
    unitCost: input.unitCost,
    valueDelta: input.valueDelta,
    quantityBefore: balance.quantity,
    quantityAfter: newQuantity,
    averageCostAfter: newQuantity === 0 ? D(0) : newAverageCost,
    inventoryValueAfter: newQuantity === 0 ? D(0) : newValue,
    purchaseId: input.purchaseId,
    saleId: input.saleId,
    stockAdjustmentId: input.stockAdjustmentId,
    reversesId: input.reversesId,
    description: input.description,
    createdById: input.createdById,
  });

  input.balances.set(input.stampCategoryId, {
    ...balance,
    quantity: newQuantity,
    averageCost: newQuantity === 0 ? D(0) : newAverageCost,
    inventoryValue: newQuantity === 0 ? D(0) : newValue,
  });
}
