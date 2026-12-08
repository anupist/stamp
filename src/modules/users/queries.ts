import { prisma } from "@/lib/prisma";

export async function listUsers() {
  return prisma.user.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: {
      role: {
        include: {
          permissions: { include: { permission: { select: { key: true } } } },
        },
      },
      _count: { select: { auditLogs: true } },
    },
  });
}

export async function getUser(id: string) {
  return prisma.user.findUnique({
    where: { id },
    include: { role: true },
  });
}

export async function listRoles() {
  return prisma.role.findMany({
    orderBy: { label: "asc" },
    include: {
      permissions: { include: { permission: { select: { key: true, label: true } } } },
      _count: { select: { users: true } },
    },
  });
}
