import { z } from "zod";
import { resolveDatabaseUrls } from "@/lib/database-url";

// Vercel injects its own variable names when a Postgres store is connected, so
// resolve the URL here instead of requiring a hand-written DATABASE_URL.
const { pooled } = resolveDatabaseUrls();

if (!pooled) {
  throw new Error(
    "Invalid environment configuration — no Postgres connection string found. " +
      "Connect a database in Vercel (or set DATABASE_URL / POSTGRES_PRISMA_URL / POSTGRES_URL).",
  );
}

const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .refine(
      (value) => value.startsWith("postgresql://") || value.startsWith("postgres://"),
      "DATABASE_URL must be a PostgreSQL connection string",
    ),
  AUTH_SECRET: z
    .string()
    .min(16, "AUTH_SECRET must be at least 16 characters")
    .max(512, "AUTH_SECRET is too long"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

const parsed = envSchema.safeParse({ ...process.env, DATABASE_URL: pooled });

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration — ${details}`);
}

export const env = parsed.data;
