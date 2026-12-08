import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors";
import type { PermissionKey } from "@/lib/permissions";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  permissions: string[];
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      role: {
        include: {
          permissions: { include: { permission: true } },
        },
      },
    },
  });

  if (!user || !user.isActive) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.name,
    roleLabel: user.role.label,
    permissions: user.role.permissions.map((entry) => entry.permission.key),
  };
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requirePermission(permission: PermissionKey | string): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.permissions.includes(permission)) redirect("/forbidden");
  return user;
}

/** Throwing variant for Server Actions. */
export async function assertUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new DomainError("Your session has expired. Please sign in again.", {
      code: "UNAUTHENTICATED",
    });
  }
  return user;
}

export async function assertPermission(permission: PermissionKey | string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new DomainError("Your session has expired. Please sign in again.", {
      code: "UNAUTHENTICATED",
    });
  }
  if (!user.permissions.includes(permission)) {
    throw new DomainError("You do not have permission to perform this action.", {
      code: "FORBIDDEN",
    });
  }
  return user;
}
