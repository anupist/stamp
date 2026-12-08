import type { Prisma } from "@prisma/client";

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10).replaceAll("-", "");
}

/**
 * Atomically allocate the next daily document reference.
 * Uses PostgreSQL's INSERT ... ON CONFLICT ... RETURNING so concurrent
 * transactions can never receive the same number.
 */
export async function nextReference(
  tx: Prisma.TransactionClient,
  prefix: string,
  date: Date,
): Promise<string> {
  const key = `${prefix}-${dateKey(date)}`;
  const rows = await tx.$queryRaw<Array<{ value: number }>>`
    INSERT INTO "DocumentSequence" ("key", "value", "updatedAt")
    VALUES (${key}, 1, NOW())
    ON CONFLICT ("key")
    DO UPDATE SET "value" = "DocumentSequence"."value" + 1, "updatedAt" = NOW()
    RETURNING "value"
  `;
  const value = rows[0]?.value;
  if (!value) throw new Error("Failed to allocate a document reference");
  return `${key}-${String(value).padStart(5, "0")}`;
}

export async function nextInvestorCode(tx: Prisma.TransactionClient): Promise<string> {
  const key = "INVESTOR-CODE";
  const rows = await tx.$queryRaw<Array<{ value: number }>>`
    INSERT INTO "DocumentSequence" ("key", "value", "updatedAt")
    VALUES (${key}, 1, NOW())
    ON CONFLICT ("key")
    DO UPDATE SET "value" = "DocumentSequence"."value" + 1, "updatedAt" = NOW()
    RETURNING "value"
  `;
  const value = rows[0]?.value;
  if (!value) throw new Error("Failed to allocate an investor code");
  return `INV-${String(value).padStart(4, "0")}`;
}
