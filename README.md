# Stamp Business Management System

A complete, cash-basis management system for a stamp trading business: investor capital,
purchases with landed charges, weighted-average inventory costing, sales and gross profit,
operating expenses, a unified cash ledger, reports, dashboards, and an append-only audit trail.

All money is stored and calculated with `Decimal` on the server. Client-side code never
performs financial arithmetic. Corrections are made with reversal entries; documents are
never deleted.

## Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Actions, Turbopack) |
| UI | React 19, Tailwind CSS 4, shadcn/ui (Base UI), Recharts |
| Data | PostgreSQL, Prisma ORM |
| Auth | Auth.js (NextAuth v5) credentials + JWT sessions |
| Validation | Zod + React Hook Form |
| Tests | Vitest (unit/integration), Playwright (E2E) |

## Modules

- **Dashboard** – cash, inventory value, investor capital, month P&L, six-month trend, low stock.
- **Investors & investments** – capital contributions and withdrawals, per-investor balance, reversals.
- **Financial accounts** – cash/bank accounts, opening balances, internal transfers, ledger.
- **Stamp categories & inventory** – categories, opening stock, stock adjustments, valuation.
- **Purchases** – multi-line purchases, charge types, allocation by value or quantity, landed cost.
- **Sales** – multi-line sales, COGS snapshots, gross profit, receipt into an account.
- **Expenses** – categories, payments, reversals.
- **Ledger** – every cash movement with account, type, date, and stored balance-after.
- **Reports** – P&L, category profitability, inventory valuation, investor capital, CSV exports.
- **Audit logs** – immutable before/after records for every mutation, login, and correction.
- **Users & roles** – role-based permissions, user administration, password reset, own profile.

## Financial rules

- Weighted-average cost per stamp category; purchase charges are capitalised into inventory.
- Sale lines snapshot unit cost and total COGS at the time of sale; history is immutable.
- Cash and stock can never go negative (enforced in services and PostgreSQL constraints).
- Purchase/sale/expense/investor/adjustment postings run in serializable transactions with
  row locks and deterministic retry on deadlocks.
- Financial transactions, inventory movements, and audit logs are append-only at the
  database level; corrections create linked reversal entries.
- Money is BDT with 2 decimals; unit costs use 4 decimals.

## Local setup

Requirements: Node.js 20+, npm, and either Docker/PostgreSQL or the bundled embedded
PostgreSQL runner.

```bash
npm install
cp .env.example .env        # adjust secrets and DATABASE_URL if needed
npm run db:start            # embedded PostgreSQL on localhost:5433 (stamp_dev/stamp_test)
npm run db:deploy           # apply migrations
npm run db:seed             # permissions, roles, admin, sample accounts/categories
npm run dev                 # http://localhost:3000
```

The embedded runner stores data in `.pgdata/` and creates a UTF-8 cluster so Bengali names
and the taka sign can be stored. For a standard PostgreSQL server, point `DATABASE_URL` at
your database and run the same migrate/seed commands.

Seed administrator (change immediately):

```
admin@stampbusiness.local / Admin@12345
```

## Testing

```bash
npm run typecheck
npm run lint
npm run test          # Vitest: costing math + database integration
npm run test:e2e      # Playwright: login and module smoke test
npm run build         # production build
```

Integration tests use `TEST_DATABASE_URL` (defaults in `.env` to `stamp_test`) and truncate
application tables between tests through `tests/helpers/db.ts`. Playwright reuses a running
dev server when available; install browsers once with `npx playwright install chromium`.

## Project documentation

- `PROJECT.md` – scope, users, and confirmed requirements.
- `ARCHITECTURE.md` – module boundaries, request flow, and technical decisions.
- `DATABASE.md` – entities, constraints, indexes, and append-only guarantees.
- `BUSINESS_LOGIC.md` – authoritative financial rules and formulas.
- `IMPLEMENTATION_PLAN.md` – phased build checklist and verification commands.

## Production notes

- Use a managed PostgreSQL instance; set a strong `AUTH_SECRET` and production `DATABASE_URL`.
- Keep `DIRECT_URL` pointing at the non-pooled connection string — `prisma migrate deploy` fails
  through poolers, while the app itself should use the pooled `DATABASE_URL`.
- Run `prisma migrate deploy` during release, not `migrate dev`.
- Serve over HTTPS; credentials are sent to the Auth.js callback endpoint.
- Keep `AUDIT` and ledger tables; never attempt to update or delete their rows.

## Deploying to Vercel

1. Import the repository in Vercel (framework preset: Next.js). `vercel.json` sets the build
   command to `npm run build`, which runs `prisma generate` before `next build`.
2. Create the database in Vercel: **Storage → Create Database → Postgres** (Neon-backed) and
   **Connect** it to the project for Production, Preview and Development.
   Vercel injects the connection strings itself (`DATABASE_URL` and `DATABASE_URL_UNPOOLED`,
   the older `POSTGRES_PRISMA_URL` / `POSTGRES_URL_NON_POOLING`, or the discrete `PG*` parts);
   `src/lib/database-url.ts` resolves whichever set is present, so no URL ever has to be pasted
   by hand.
3. Add `AUTH_SECRET` under Project Settings → Environment Variables (all environments):
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
   `AUTH_URL` is optional — `trustHost: true` is already configured.
4. Apply the schema and seed once, from your machine:
   ```bash
   npm run db:pull      # vercel env pull .env.vercel (connection strings + secrets)
   npm run db:deploy    # prisma migrate deploy
   npm run db:seed      # roles, permissions, admin user
   ```
   `prisma.config.ts` reads `.env.vercel` first, so these commands target the Vercel database
   without any manual URL export.
5. Pick the function region closest to the database (e.g. `sin1`) in Project Settings → Functions,
   then redeploy (environment changes never apply to existing deployments).

`binaryTargets` in `prisma/schema.prisma` includes `rhel-openssl-3.0.x` so the Prisma query engine
loads inside Vercel's AWS Lambda functions. A missing engine at runtime is reported as
"Query engine library not found".
