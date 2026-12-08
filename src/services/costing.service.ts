import { Prisma } from "@prisma/client";
import {
  D,
  round2,
  round4,
  sum,
  type DecimalInput,
} from "@/lib/decimal";

export type PurchaseCostInput = {
  stampCategoryId: string;
  quantity: number;
  unitPrice: Prisma.Decimal | string;
};

export type PurchaseChargeInput = {
  amount: Prisma.Decimal | string;
  allocationMethod: "BY_VALUE" | "BY_QUANTITY";
};

export type PricedPurchaseLine = {
  stampCategoryId: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  lineSubtotal: Prisma.Decimal;
  allocatedCharges: Prisma.Decimal;
  totalCost: Prisma.Decimal;
  unitCost: Prisma.Decimal;
};

export type PurchaseCalculation = {
  lines: PricedPurchaseLine[];
  subtotal: Prisma.Decimal;
  chargesTotal: Prisma.Decimal;
  totalCost: Prisma.Decimal;
};

type BaseLine = {
  stampCategoryId: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  lineSubtotal: Prisma.Decimal;
};

/**
 * Allocate one charge across purchase lines. Rounding paisa are assigned to the
 * largest-base line so the sum of allocations always equals the charge exactly.
 */
export function allocateCharge(
  amount: Prisma.Decimal | string,
  lines: BaseLine[],
  method: "BY_VALUE" | "BY_QUANTITY",
): Prisma.Decimal[] {
  if (lines.length === 0) return [];

  const charge = round2(amount);
  const valueBases = lines.map((line) => line.lineSubtotal);
  const quantityBases = lines.map((line) => D(line.quantity));

  let bases = method === "BY_QUANTITY" ? quantityBases : valueBases;
  let totalBase = sum(bases);

  if (totalBase.isZero()) {
    bases = method === "BY_QUANTITY" ? valueBases : quantityBases;
    totalBase = sum(bases);
  }

  if (totalBase.isZero()) {
    bases = lines.map(() => D(1));
    totalBase = D(lines.length);
  }

  const allocations = bases.map((base) =>
    round2(charge.times(base).dividedBy(totalBase)),
  );

  const allocated = sum(allocations);
  const remainder = charge.minus(allocated);

  if (!remainder.isZero()) {
    let largestIndex = 0;
    for (let index = 1; index < bases.length; index += 1) {
      if (bases[index].greaterThan(bases[largestIndex])) largestIndex = index;
    }
    allocations[largestIndex] = allocations[largestIndex].plus(remainder);
  }

  return allocations;
}

/**
 * Full purchase pricing:
 * subtotal -> charge allocation -> line total cost -> 4dp unit cost.
 */
export function calculatePurchase(
  items: PurchaseCostInput[],
  charges: PurchaseChargeInput[],
): PurchaseCalculation {
  if (items.length === 0) {
    throw new Error("A purchase must contain at least one item");
  }

  const seen = new Set<string>();
  const baseLines: BaseLine[] = items.map((item) => {
    if (seen.has(item.stampCategoryId)) {
      throw new Error("Each stamp category may appear only once in a purchase");
    }
    seen.add(item.stampCategoryId);
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error("Purchase quantities must be positive whole numbers");
    }
    const unitPrice = round2(item.unitPrice);
    const lineSubtotal = round2(unitPrice.times(item.quantity));
    return {
      stampCategoryId: item.stampCategoryId,
      quantity: item.quantity,
      unitPrice,
      lineSubtotal,
    };
  });

  const subtotal = round2(sum(baseLines.map((line) => line.lineSubtotal)));
  const chargesTotal = round2(sum(charges.map((charge) => round2(charge.amount))));

  const allocatedByLine = baseLines.map(() => D(0));

  for (const charge of charges) {
    const allocations = allocateCharge(charge.amount, baseLines, charge.allocationMethod);
    allocations.forEach((allocation, index) => {
      allocatedByLine[index] = allocatedByLine[index].plus(allocation);
    });
  }

  const lines: PricedPurchaseLine[] = baseLines.map((line, index) => {
    const allocatedCharges = round2(allocatedByLine[index]);
    const totalCost = round2(line.lineSubtotal.plus(allocatedCharges));
    const unitCost = round4(totalCost.dividedBy(line.quantity));
    return {
      ...line,
      allocatedCharges,
      totalCost,
      unitCost,
    };
  });

  const totalCost = round2(subtotal.plus(chargesTotal));
  const lineTotal = sum(lines.map((line) => line.totalCost));

  if (!lineTotal.equals(totalCost)) {
    throw new Error("Purchase allocation did not reconcile to the purchase total");
  }

  return { lines, subtotal, chargesTotal, totalCost };
}

export type PurchaseBalanceResult = {
  newQuantity: number;
  newValue: Prisma.Decimal;
  newAverageCost: Prisma.Decimal;
};

/** Weighted average after a purchase/opening increase. */
export function applyPurchaseToBalance(
  currentQuantity: number,
  currentValue: Prisma.Decimal | string,
  purchaseQuantity: number,
  purchaseTotalCost: Prisma.Decimal | string,
): PurchaseBalanceResult {
  const newQuantity = currentQuantity + purchaseQuantity;
  const newValue = round2(D(currentValue).plus(D(purchaseTotalCost)));
  const newAverageCost = newQuantity === 0 ? D(0) : round4(newValue.dividedBy(newQuantity));
  return { newQuantity, newValue, newAverageCost };
}

export type SaleCostInput = {
  stampCategoryId: string;
  quantity: number;
  unitPrice: Prisma.Decimal | string;
};

export type PricedSaleLine = {
  stampCategoryId: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
  unitCost: Prisma.Decimal;
  totalCost: Prisma.Decimal;
  grossProfit: Prisma.Decimal;
};

export type SaleCalculation = {
  lines: PricedSaleLine[];
  subtotal: Prisma.Decimal;
  totalCost: Prisma.Decimal;
  grossProfit: Prisma.Decimal;
};

/**
 * Price sale lines using the current weighted-average cost snapshot.
 * The snapshot is supplied by the caller under a database lock.
 */
export function calculateSale(
  items: Array<SaleCostInput & { unitCost: Prisma.Decimal | string }>,
): SaleCalculation {
  if (items.length === 0) {
    throw new Error("A sale must contain at least one item");
  }

  const seen = new Set<string>();
  const lines: PricedSaleLine[] = items.map((item) => {
    if (seen.has(item.stampCategoryId)) {
      throw new Error("Each stamp category may appear only once in a sale");
    }
    seen.add(item.stampCategoryId);
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error("Sale quantities must be positive whole numbers");
    }
    const unitPrice = round2(item.unitPrice);
    const unitCost = round4(item.unitCost);
    const lineTotal = round2(unitPrice.times(item.quantity));
    const totalCost = round2(unitCost.times(item.quantity));
    return {
      stampCategoryId: item.stampCategoryId,
      quantity: item.quantity,
      unitPrice,
      lineTotal,
      unitCost,
      totalCost,
      grossProfit: round2(lineTotal.minus(totalCost)),
    };
  });

  const subtotal = round2(sum(lines.map((line) => line.lineTotal)));
  const totalCost = round2(sum(lines.map((line) => line.totalCost)));
  const grossProfit = round2(subtotal.minus(totalCost));

  return { lines, subtotal, totalCost, grossProfit };
}

export type SaleBalanceResult = {
  unitCost: Prisma.Decimal;
  cogs: Prisma.Decimal;
  newQuantity: number;
  newValue: Prisma.Decimal;
  newAverageCost: Prisma.Decimal;
};

/** Weighted average after a sale (average cost remains unchanged). */
export function applySaleToBalance(
  currentQuantity: number,
  currentValue: Prisma.Decimal | string,
  currentAverageCost: Prisma.Decimal | string,
  saleQuantity: number,
): SaleBalanceResult {
  const unitCost = round4(currentAverageCost);
  const cogs = round2(unitCost.times(saleQuantity));
  const newQuantity = currentQuantity - saleQuantity;
  if (newQuantity < 0) {
    throw new Error("Insufficient stock");
  }
  const newValue = newQuantity === 0 ? D(0) : round2(D(currentValue).minus(cogs));
  const newAverageCost = newQuantity === 0 ? D(0) : unitCost;
  return { unitCost, cogs, newQuantity, newValue, newAverageCost };
}

export type AdjustmentBalanceResult = {
  newQuantity: number;
  newValue: Prisma.Decimal;
  newAverageCost: Prisma.Decimal;
  valueDelta: Prisma.Decimal;
  unitCost: Prisma.Decimal;
};

export function applyIncreaseToBalance(
  currentQuantity: number,
  currentValue: Prisma.Decimal | string,
  quantity: number,
  unitCost: Prisma.Decimal | string,
): AdjustmentBalanceResult {
  const cost = round4(unitCost);
  const valueDelta = round2(cost.times(quantity));
  const result = applyPurchaseToBalance(currentQuantity, currentValue, quantity, valueDelta);
  return {
    newQuantity: result.newQuantity,
    newValue: result.newValue,
    newAverageCost: result.newAverageCost,
    valueDelta,
    unitCost: cost,
  };
}

export function applyDecreaseToBalance(
  currentQuantity: number,
  currentValue: Prisma.Decimal | string,
  currentAverageCost: Prisma.Decimal | string,
  quantity: number,
): AdjustmentBalanceResult {
  if (quantity > currentQuantity) {
    throw new Error("Insufficient stock for this adjustment");
  }
  const unitCost = round4(currentAverageCost);
  const newQuantity = currentQuantity - quantity;
  let valueDelta = round2(unitCost.times(quantity));
  if (newQuantity === 0) {
    valueDelta = round2(currentValue);
  }
  const newValue = round2(D(currentValue).minus(valueDelta));
  return {
    newQuantity,
    newValue,
    newAverageCost: newQuantity === 0 ? D(0) : unitCost,
    valueDelta,
    unitCost,
  };
}

/** Recalculate average cost from authoritative quantity and value. */
export function recalculateAverageCost(
  quantity: number,
  value: DecimalInput,
): Prisma.Decimal {
  if (quantity <= 0) return D(0);
  return round4(D(value).dividedBy(quantity));
}
