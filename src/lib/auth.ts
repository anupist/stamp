import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { writeAuditLog, writeAuditLogStandalone } from "@/lib/audit";

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, "Password is required"),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: env.AUTH_SECRET,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 8,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const { email, password } = parsed.data;

        const user = await prisma.user.findUnique({
          where: { email },
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        });

        if (!user || !user.isActive) {
          await writeAuditLogStandalone({
            action: "LOGIN",
            entityType: "User",
            entityId: user?.id ?? null,
            description: user
              ? `Login blocked for inactive user ${email}`
              : `Failed login attempt for ${email}`,
          }).catch(() => undefined);
          return null;
        }

        const passwordValid = await bcrypt.compare(password, user.passwordHash);
        if (!passwordValid) {
          await writeAuditLogStandalone({
            userId: user.id,
            action: "LOGIN",
            entityType: "User",
            entityId: user.id,
            description: `Failed password attempt for ${email}`,
          }).catch(() => undefined);
          return null;
        }

        await prisma.$transaction(async (tx) => {
          await tx.user.update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
          });
          await writeAuditLog(tx, {
            userId: user.id,
            action: "LOGIN",
            entityType: "User",
            entityId: user.id,
            description: `User ${email} signed in`,
          });
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role.name,
          permissions: user.role.permissions.map((entry) => entry.permission.key),
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.permissions = user.permissions;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string | undefined) ?? token.sub ?? "";
        session.user.role = (token.role as string | undefined) ?? "VIEWER";
        session.user.permissions = (token.permissions as string[] | undefined) ?? [];
      }
      return session;
    },
  },
  events: {
    async signOut(message) {
      const token = "token" in message ? message.token : null;
      const userId = (token?.id as string | undefined) ?? token?.sub ?? null;
      await writeAuditLogStandalone({
        userId,
        action: "LOGOUT",
        entityType: "User",
        entityId: userId,
        description: "User signed out",
      }).catch(() => undefined);
    },
  },
});
