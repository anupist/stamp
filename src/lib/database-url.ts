/**
 * Resolves the Postgres connection strings from whichever environment
 * variables the hosting provider injected.
 *
 * Locally we use a hand-written `DATABASE_URL`. On Vercel, connecting a
 * Postgres store (Neon-backed) injects its own names, so the app must accept
 * those too and never depend on a manually copied URL.
 */

/** Runtime connection. Pooled endpoints are strongly preferred on serverless. */
const POOLED_VARIABLES = ["DATABASE_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL"] as const;

/** Migration connection. Poolers (PgBouncer) break `prisma migrate deploy`. */
const DIRECT_VARIABLES = [
  "DIRECT_URL",
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL_NON_POOLING",
] as const;

export type DatabaseUrls = {
  pooled: string | undefined;
  direct: string | undefined;
};

function firstValue(
  source: Record<string, string | undefined>,
  names: readonly string[],
): string | undefined {
  for (const name of names) {
    const value = source[name]?.trim();
    if (value) {
      return value;
    }
  }
  return undefined;
}

export function resolveDatabaseUrls(
  source: Record<string, string | undefined> = process.env,
): DatabaseUrls {
  const pooled = firstValue(source, POOLED_VARIABLES);
  const direct = firstValue(source, DIRECT_VARIABLES) ?? pooled;

  return { pooled, direct };
}
