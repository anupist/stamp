import { Prisma } from "@prisma/client";
import { round2 } from "@/lib/decimal";
import { DomainError } from "@/lib/errors";
import { nextReference } from "@/lib/references";
import { writeAuditLog } from "@/lib/audit";
import { lockAccount } from "@/services/transaction";
import { postEntry, reverseEntry } from "@/services/financial.service";
import { calculateSale } from "@/services/costing.service";
import {
  applyReversalMovement,
  applySale,
  lockInventoryBalances,
} from "@/services/inventory.service";

export type SaleLineInput = {
  stampCategoryId: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
};

export type PostSaleInput = {
  customerName: string;
  customerPhone?: string | null;
  saleDate: Date;
  financialAccountId: string;
  notes?: string | null;
  items: SaleLineInput[];
  createdById: string;
};

export async function postSale(tx: Prisma.TransactionClient, input: PostSaleInput) {
  const account = await lockAccount(tx, input.financialAccountId);
  if (!account.isActive) throw new DomainError("The selected receipt account is inactive");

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

  const balances = await lockInventoryBalances(tx, categoryIds);

  for (const item of input.items) {
    const balance = balances.get(item.stampCategoryId);
    if (!balance) throw new DomainError("Inventory balance is missing for a selected category");
    if (item.quantity > balance.quantity) {
      const category = categoryMap.get(item.stampCategoryId);
      throw new DomainError(
        `Insufficient stock for ${category?.name ?? "the selected category"}. On hand: ${balance.quantity}.`,
        { code: "INSUFFICIENT_STOCK" },
      );
    }
  }

  const calculation = calculateSale(
    input.items.map((item) => ({
      stampCategoryId: item.stampCategoryId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      unitCost: balances.get(item.stampCategoryId)!.averageCost,
    })),
  );

  if (!round2(calculation.subtotal).greaterThan(0)) {
    throw new DomainError("The sale total must be greater than zero");
  }

  const reference = await nextReference(tx, "SAL", input.saleDate);

  const sale = await tx.sale.create({
    data: {
      reference,
      customerName: input.customerName,
      customerPhone: input.customerPhone ?? null,
      saleDate: input.saleDate,
      financialAccountId: account.id,
      subtotal: calculation.subtotal,
      totalCost: calculation.totalCost,
      grossProfit: calculation.grossProfit,
      notes: input.notes ?? null,
      createdById: input.createdById,
      items: {
        create: calculation.lines.map((line) => ({
          stampCategoryId: line.stampCategoryId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          lineTotal: line.lineTotal,
          unitCost: line.unitCost,
          totalCost: line.totalCost,
          grossProfit: line.grossProfit,
        })),
      },
    },
  });

  const receipt = await postEntry(tx, {
    account,
    type: "SALE_RECEIPT",
    amount: calculation.subtotal,
    transactionDate: input.saleDate,
    description: `Sale ${reference} — ${input.customerName}`,
    createdById: input.createdById,
    sourceType: "SALE",
    sourceId: sale.id,
  });

  await applySale(tx, {
    reference,
    saleId: sale.id,
    transactionDate: input.saleDate,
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
    entityType: "Sale",
    entityId: sale.id,
    description: `Recorded sale ${reference} to ${input.customerName}`,
    after: {
      reference,
      customer: input.customerName,
      subtotal: calculation.subtotal.toString(),
      totalCost: calculation.totalCost.toString(),
      grossProfit: calculation.grossProfit.toString(),
      accountId: account.id,
      receiptReference: receipt.reference,
      items: calculation.lines.map((line) => ({
        stampCategoryId: line.stampCategoryId,
        quantity: line.quantity,
        revenue: line.lineTotal.toString(),
        unitCost: line.unitCost.toString(),
        cogs: line.totalCost.toString(),
      })),
    },
  });

  return { sale, calculation, receipt };
}

export async function reverseSale(
  tx: Prisma.TransactionClient,
  input: { saleId: string; reason?: string; reversedById: string },
) {
  const original = await tx.sale.findUnique({
    where: { id: input.saleId },
    include: {
      items: true,
      movements: true,
      reversalEntry: { select: { id: true } },
    },
  });
  if (!original) throw new DomainError("Sale not found");
  if (original.status === "REVERSED" || original.reversalEntry) {
    throw new DomainError("This sale has already been reversed");
  }

  const receipt = await tx.financialTransaction.findFirst({
    where: { sourceType: "SALE", sourceId: original.id, type: "SALE_RECEIPT" },
  });
  if (!receipt) throw new DomainError("The original sale receipt was not found");

  const account = await lockAccount(tx, original.financialAccountId);
  const balances = await lockInventoryBalances(
    tx,
    original.items.map((item) => item.stampCategoryId),
  );

  if (account.currentBalance.lessThan(original.subtotal)) {
    throw new DomainError(
      `Reversing this sale requires ৳${original.subtotal.toFixed(2)} in ${account.name}, but the balance is ৳${account.currentBalance.toFixed(2)}.`,
      { code: "INSUFFICIENT_CASH" },
    );
  }

  const reference = await nextReference(tx, "REV", new Date());
  const movementByCategory = new Map(
    original.movements
      .filter((movement) => movement.type === "SALE")
      .map((movement) => [movement.stampCategoryId, movement]),
  );

  for (const item of original.items) {
    const movement = movementByCategory.get(item.stampCategoryId);
    if (!movement) {
      throw new DomainError("The original inventory movement for this sale is missing");
    }
    await applyReversalMovement(tx, {
      reference,
      stampCategoryId: item.stampCategoryId,
      quantityDelta: item.quantity,
      unitCost: item.unitCost,
      valueDelta: item.totalCost,
      reversesId: movement.id,
      saleId: original.id,
      description: `Reversal of sale ${original.reference}${input.reason ? ` — ${input.reason}` : ""}`,
      createdById: input.reversedById,
      balances,
    });
  }

  const refund = await reverseEntry(tx, receipt, account, {
    transactionDate: new Date(),
    description: `Reversal of sale ${original.reference}${input.reason ? ` — ${input.reason}` : ""}`,
    createdById: input.reversedById,
    sourceType: "SALE",
    sourceId: original.id,
  });

  await tx.sale.update({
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
    entityType: "Sale",
    entityId: original.id,
    description: `Reversed sale ${original.reference}`,
    before: {
      reference: original.reference,
      subtotal: original.subtotal.toString(),
      totalCost: original.totalCost.toString(),
      grossProfit: original.grossProfit.toString(),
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
