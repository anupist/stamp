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

export type ResolvedUrl = {
  value: string | undefined;
  /** Name of the environment variable the value came from, for diagnostics. */
  variable: string | undefined;
};

export type DatabaseUrls = {
  pooled: string | undefined;
  direct: string | undefined;
  pooledVariable: string | undefined;
  directVariable: string | undefined;
};

/** Strip surrounding whitespace and the quotes people paste from dashboards. */
export function normalizeConnectionValue(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  const trimmed = value.trim().replace(/^["']|["']$/g, "").trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function firstValue(
  source: Record<string, string | undefined>,
  names: readonly string[],
): ResolvedUrl {
  for (const name of names) {
    const value = normalizeConnectionValue(source[name]);
    if (value) {
      return { value, variable: name };
    }
  }
  return { value: undefined, variable: undefined };
}

/**
 * Some integrations only expose the discrete PG* parts instead of a full URL.
 * Rebuild a connection string from them so the deployment still works.
 */
function buildUrlFromParts(
  source: Record<string, string | undefined>,
  hostVariable: "PGHOST" | "PGHOST_UNPOOLED",
): ResolvedUrl {
  const host = normalizeConnectionValue(source[hostVariable]);
  const user = normalizeConnectionValue(source.PGUSER);
  const database = normalizeConnectionValue(source.PGDATABASE);

  if (!host || !user || !database) {
    return { value: undefined, variable: undefined };
  }

  const password = normalizeConnectionValue(source.PGPASSWORD) ?? "";
  const port = normalizeConnectionValue(source.PGPORT) ?? "5432";
  const auth = `${encodeURIComponent(user)}:${encodeURIComponent(password)}`;

  return {
    value: `postgresql://${auth}@${host}:${port}/${database}?sslmode=require`,
    variable: hostVariable,
  };
}

export function resolveDatabaseUrls(
  source: Record<string, string | undefined> = process.env,
): DatabaseUrls {
  const pooled = firstValue(source, POOLED_VARIABLES);
  const pooledFromParts = pooled.value ? pooled : buildUrlFromParts(source, "PGHOST");

  const direct = firstValue(source, DIRECT_VARIABLES);
  const directFromParts = direct.value
    ? direct
    : buildUrlFromParts(source, "PGHOST_UNPOOLED");

  return {
    pooled: pooledFromParts.value,
    direct: directFromParts.value ?? pooledFromParts.value,
    pooledVariable: pooledFromParts.variable,
    directVariable: directFromParts.variable ?? pooledFromParts.variable,
  };
}
