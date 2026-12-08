import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type AuditEntry = {
  userId?: string | null;
  action: "CREATE" | "UPDATE" | "DELETE" | "REVERSE" | "LOGIN" | "LOGOUT" | "PASSWORD_CHANGE";
  entityType: string;
  entityId?: string | null;
  description: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
};

function jsonSafe(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function writeAuditLog(
  tx: Prisma.TransactionClient,
  entry: AuditEntry,
): Promise<void> {
  await tx.auditLog.create({
    data: {
      userId: entry.userId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      description: entry.description,
      before: jsonSafe(entry.before),
      after: jsonSafe(entry.after),
      ipAddress: entry.ipAddress ?? null,
      userAgent: entry.userAgent ?? null,
    },
  });
}

export async function writeAuditLogStandalone(entry: AuditEntry): Promise<void> {
  await prisma.auditLog.create({
    data: {
      userId: entry.userId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      description: entry.description,
      before: jsonSafe(entry.before),
      after: jsonSafe(entry.after),
      ipAddress: entry.ipAddress ?? null,
      userAgent: entry.userAgent ?? null,
    },
  });
}
