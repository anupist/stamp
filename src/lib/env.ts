import { z } from "zod";
import { normalizeConnectionValue, resolveDatabaseUrls } from "@/lib/database-url";

// Vercel injects its own variable names when a Postgres store is connected, so
// resolve the URL here instead of requiring a hand-written DATABASE_URL.
const { pooled, pooledVariable } = resolveDatabaseUrls();

if (!pooled) {
  throw new Error(
    "Invalid environment configuration — no Postgres connection string found. " +
      "Connect a Postgres database to this project in Vercel (Storage → Connect Project) " +
      "for the environment being built, or set DATABASE_URL / POSTGRES_PRISMA_URL / POSTGRES_URL.",
  );
}

const resolvedFrom =
  pooledVariable && pooledVariable !== "DATABASE_URL" ? ` (resolved from ${pooledVariable})` : "";

const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .refine(
      (value) => value.startsWith("postgresql://") || value.startsWith("postgres://"),
      `DATABASE_URL${resolvedFrom} must be a PostgreSQL connection string`,
    ),
  AUTH_SECRET: z
    .string()
    .min(16, "AUTH_SECRET is missing or shorter than 16 characters")
    .max(512, "AUTH_SECRET is too long"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

const parsed = envSchema.safeParse({
  ...process.env,
  DATABASE_URL: pooled,
  AUTH_SECRET: normalizeConnectionValue(process.env.AUTH_SECRET) ?? "",
});

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");

  // Printed separately so the message stays readable in build logs, where the
  // surrounding stack trace is truncated.
  console.error(`[env] ${details}`);

  throw new Error(`Invalid environment configuration — ${details}`);
}

export const env = parsed.data;
