import { prisma } from "@/lib/prisma";
import { businessDateRange } from "@/lib/dates";

export type AuditFilter = {
  action?: string;
  entityType?: string;
  userId?: string;
  from?: string;
  to?: string;
  search?: string;
};

const ACTIONS = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "REVERSE",
  "LOGIN",
  "LOGOUT",
  "PASSWORD_CHANGE",
] as const;

export async function listAuditLogs(filters: AuditFilter) {
  const dateFilter =
    filters.from && filters.to ? businessDateRange(filters.from, filters.to) : undefined;
  const action = ACTIONS.find((value) => value === filters.action);

  return prisma.auditLog.findMany({
    where: {
      action,
      entityType: filters.entityType || undefined,
      userId: filters.userId || undefined,
      createdAt: dateFilter,
      OR: filters.search
        ? [
            { description: { contains: filters.search, mode: "insensitive" } },
            { entityType: { contains: filters.search, mode: "insensitive" } },
            { entityId: { contains: filters.search, mode: "insensitive" } },
          ]
        : undefined,
    },
    orderBy: { createdAt: "desc" },
    take: 300,
    include: { user: { select: { name: true, email: true } } },
  });
}

export async function listAuditFilterOptions() {
  const [users, entityTypes] = await Promise.all([
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.auditLog.findMany({
      distinct: ["entityType"],
      select: { entityType: true },
      orderBy: { entityType: "asc" },
    }),
  ]);
  return { users, entityTypes: entityTypes.map((row) => row.entityType) };
}
