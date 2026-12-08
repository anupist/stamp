import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";
import { resolveDatabaseUrls } from "./src/lib/database-url";

// `.env.vercel` is produced by `npm run db:pull` (vercel env pull) and takes
// precedence over `.env`. dotenv never overwrites variables that are already
// set in the shell, so local overrides still win.
loadEnv({ path: [".env.vercel", ".env"], quiet: true });

const { pooled, direct } = resolveDatabaseUrls();

// Never throw here: `prisma generate` runs from `postinstall` during the
// install step, where a connection string may not be available yet. Only
// commands that actually talk to the database (migrate, db push, studio) need
// one, and they report a clear error on their own.
if (pooled) {
  // The schema refers to DATABASE_URL / DIRECT_URL. Vercel injects its own
  // names, so map them before Prisma reads the datasource block. Existing
  // values (local development) are never overwritten.
  process.env.DATABASE_URL ??= pooled;
  process.env.DIRECT_URL ??= direct ?? pooled;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
});
