import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";
import { resolveDatabaseUrls } from "./src/lib/database-url";

// `.env.vercel` is produced by `npm run db:pull` (vercel env pull) and takes
// precedence over `.env`. dotenv never overwrites variables that are already
// set in the shell, so local overrides still win.
loadEnv({ path: [".env.vercel", ".env"], quiet: true });

const { pooled, direct } = resolveDatabaseUrls();

if (!pooled) {
  throw new Error(
    "No Postgres connection string found. Set DATABASE_URL, or connect a Postgres database " +
      "in Vercel so POSTGRES_PRISMA_URL / POSTGRES_URL is injected.",
  );
}

// The schema refers to DATABASE_URL / DIRECT_URL. Vercel injects its own names,
// so map them before Prisma reads the datasource block. Existing values (local
// development) are never overwritten.
process.env.DATABASE_URL ??= pooled;
process.env.DIRECT_URL ??= direct ?? pooled;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
});
