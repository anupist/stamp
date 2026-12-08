import { describe, expect, it } from "vitest";
import { D } from "@/lib/decimal";
import {
  allocateCharge,
  applyDecreaseToBalance,
  applyPurchaseToBalance,
  applySaleToBalance,
  calculatePurchase,
  calculateSale,
} from "@/services/costing.service";

describe("charge allocation", () => {
  it("allocates by line value and reconciles rounding to the largest line", () => {
    const lines = [
      { stampCategoryId: "a", quantity: 1, unitPrice: D("10"), lineSubtotal: D("10") },
      { stampCategoryId: "b", quantity: 1, unitPrice: D("20"), lineSubtotal: D("20") },
      { stampCategoryId: "c", quantity: 1, unitPrice: D("30"), lineSubtotal: D("30") },
    ];
    const allocations = allocateCharge(D("100"), lines, "BY_VALUE");
    expect(allocations.map((value) => value.toFixed(2))).toEqual(["16.67", "33.33", "50.00"]);
    expect(allocations.reduce((sum, value) => sum.plus(value), D(0)).toFixed(2)).toBe("100.00");
  });

  it("allocates by quantity including paisa remainder", () => {
    const lines = [
      { stampCategoryId: "a", quantity: 1, unitPrice: D("0"), lineSubtotal: D("0") },
      { stampCategoryId: "b", quantity: 1, unitPrice: D("0"), lineSubtotal: D("0") },
      { stampCategoryId: "c", quantity: 1, unitPrice: D("0"), lineSubtotal: D("0") },
    ];
    const allocations = allocateCharge(D("10"), lines, "BY_QUANTITY");
    expect(allocations.map((value) => value.toFixed(2))).toEqual(["3.34", "3.33", "3.33"]);
    expect(allocations.reduce((sum, value) => sum.plus(value), D(0)).toFixed(2)).toBe("10.00");
  });
});

describe("purchase costing", () => {
  it("capitalises charges and rounds unit cost to four decimals", () => {
    const calculation = calculatePurchase(
      [
        { stampCategoryId: "a", quantity: 10, unitPrice: "100" },
        { stampCategoryId: "b", quantity: 5, unitPrice: "200" },
      ],
      [
        { amount: "100", allocationMethod: "BY_VALUE" },
        { amount: "50", allocationMethod: "BY_QUANTITY" },
      ],
    );

    expect(calculation.subtotal.toFixed(2)).toBe("2000.00");
    expect(calculation.chargesTotal.toFixed(2)).toBe("150.00");
    expect(calculation.totalCost.toFixed(2)).toBe("2150.00");

    const lineA = calculation.lines.find((line) => line.stampCategoryId === "a")!;
    const lineB = calculation.lines.find((line) => line.stampCategoryId === "b")!;
    expect(lineA.allocatedCharges.toFixed(2)).toBe("83.33");
    expect(lineA.totalCost.toFixed(2)).toBe("1083.33");
    expect(lineA.unitCost.toFixed(4)).toBe("108.3330");
    expect(lineB.allocatedCharges.toFixed(2)).toBe("66.67");
    expect(lineB.totalCost.toFixed(2)).toBe("1066.67");
    expect(lineB.unitCost.toFixed(4)).toBe("213.3340");
    expect(lineA.totalCost.plus(lineB.totalCost).toFixed(2)).toBe("2150.00");
  });

  it("rejects duplicate categories", () => {
    expect(() =>
      calculatePurchase(
        [
          { stampCategoryId: "a", quantity: 1, unitPrice: "10" },
          { stampCategoryId: "a", quantity: 2, unitPrice: "10" },
        ],
        [],
      ),
    ).toThrow(/only once/);
  });
});

describe("weighted-average balances", () => {
  it("blends a purchase into the weighted average", () => {
    const result = applyPurchaseToBalance(10, "1000.00", 10, "2000.00");
    expect(result.newQuantity).toBe(20);
    expect(result.newValue.toFixed(2)).toBe("3000.00");
    expect(result.newAverageCost.toFixed(4)).toBe("150.0000");
  });

  it("keeps the average cost on a sale and snapshots COGS", () => {
    const result = applySaleToBalance(20, "3000.00", "150.0000", 5);
    expect(result.unitCost.toFixed(4)).toBe("150.0000");
    expect(result.cogs.toFixed(2)).toBe("750.00");
    expect(result.newQuantity).toBe(15);
    expect(result.newValue.toFixed(2)).toBe("2250.00");
    expect(result.newAverageCost.toFixed(4)).toBe("150.0000");
  });

  it("writes the remaining value down when stock reaches zero on a decrease", () => {
    const result = applyDecreaseToBalance(4, "1000.00", "250.0000", 4);
    expect(result.newQuantity).toBe(0);
    expect(result.valueDelta.toFixed(2)).toBe("1000.00");
    expect(result.newValue.toFixed(2)).toBe("0.00");
    expect(result.newAverageCost.toFixed(4)).toBe("0.0000");
  });

  it("prices sale lines from an explicit cost snapshot", () => {
    const calculation = calculateSale([
      { stampCategoryId: "a", quantity: 3, unitPrice: "180", unitCost: "150.1234" },
    ]);
    expect(calculation.lines[0].lineTotal.toFixed(2)).toBe("540.00");
    expect(calculation.lines[0].totalCost.toFixed(2)).toBe("450.37");
    expect(calculation.lines[0].grossProfit.toFixed(2)).toBe("89.63");
    expect(calculation.grossProfit.toFixed(2)).toBe("89.63");
  });
});
