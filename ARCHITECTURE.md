# Architecture

## 1. Style

Modular monolith on Next.js App Router. Modules are vertical slices that own their
validation, Server Actions, queries, and UI. Cross-cutting financial rules live in
dedicated services so they are reusable and testable without HTTP or React.

```text
src/
├── app/
│   ├── (auth)/login
│   ├── (dashboard)/
│   │   ├── dashboard
│   │   ├── investors
│   │   ├── investments
│   │   ├── accounts
│   │   ├── stamps
│   │   ├── inventory
│   │   ├── purchases
│   │   ├── sales
│   │   ├── expenses
│   │   ├── ledger
│   │   ├── reports
│   │   ├── audit
│   │   └── users
│   └── api/auth/[...nextauth]
├── components/{ui,dashboard,shared}
├── modules/
│   ├── auth
│   ├── investors
│   ├── investments
│   ├── accounts
│   ├── stamps
│   ├── inventory
│   ├── purchases
│   ├── sales
│   ├── expenses
│   ├── ledger
│   ├── reports
│   ├── audit
│   └── users
├── services/
│   ├── financial.service.ts
│   ├── inventory.service.ts
│   ├── costing.service.ts
│   ├── reporting.service.ts
│   └── transaction.ts
├── lib/
│   ├── prisma.ts
│   ├── auth.ts
│   ├── permissions.ts
│   ├── decimal.ts
│   ├── references.ts
│   ├── dates.ts
│   └── validations/
└── types/
```

Each module typically contains:

```text
modules/purchases/
├── actions.ts        # "use server" entry points, auth + validation + service call
├── queries.ts        # read models for Server Components
├── schemas.ts        # Zod input contracts
├── types.ts
└── components/       # module-specific forms/tables
```

## 2. Rendering and data flow

- **Reads:** Server Components call `queries.ts` directly through Prisma. No internal
  HTTP round-trips.
- **Writes:** forms use React Hook Form + Zod on the client, then call Server Actions.
  The action re-validates with the same Zod schema, checks permission, and calls a
  domain service.
- **Route Handlers:** only for Auth.js (`/api/auth/[...nextauth]`), health checks, and
  CSV report downloads where a file response is required.
- **Client Components:** confined to interactive form fields, dialogs, navigation
  toggles, and Recharts visualisations. Financial calculations are never performed
  there.

## 3. Layering rules

1. UI never imports Prisma directly for mutations.
2. Server Actions never contain multi-step financial logic; they delegate to services.
3. Services receive a `Prisma.TransactionClient` for operations that must be atomic.
4. Read queries may use the global Prisma client and select only what the UI needs.
5. Zod schemas are the only source of input shape/validation.
6. Authorization is checked at the action boundary and at page/layout boundaries.

## 4. Financial engine

`services/transaction.ts`
- `runFinancialTransaction(fn)` wraps `prisma.$transaction` with `Serializable`
  isolation and retries on Prisma `P2034` (deadlock/serialization failure).
- `lockAccount(tx, id)` executes `SELECT ... FOR UPDATE` and returns the account.
- Locks are always acquired in a deterministic order: sorted account IDs, then sorted
  stamp category IDs.

`services/costing.service.ts`
- Pure decimal functions with no database access:
  - `allocateCharge`
  - `calculatePurchase`
  - `applyPurchaseToBalance`
  - `calculateSale`
  - `applySaleToBalance`
  - `applyIncreaseToBalance` / `applyDecreaseToBalance`
- Unit-tested independently.

`services/inventory.service.ts`
- Locks `InventoryBalance` rows, applies purchase/sale/adjustment/reversal movements,
  and writes `InventoryMovement` history.

`services/adjustment.service.ts`
- Posts and reverses stock adjustments (opening/increase/decrease) with locked
  inventory balances and audit entries.

`services/financial.service.ts`
- Posts signed ledger entries, updates account balances, enforces non-negative cash,
  creates transfers, and reverses entries.

`src/modules/reports/queries.ts`
- Aggregations for the dashboard and reports using Prisma queries and Decimal sums.
- Reports only count documents with `status = COMPLETED`. Reversed originals are
  excluded; their ledger and inventory reversal entries remain visible for audit.

## 5. Authentication and authorization

- Auth.js v5 Credentials provider (`src/lib/auth.ts`).
- Passwords verified with bcrypt; users without `isActive` cannot sign in.
- JWT session includes `user.id`, role name, and permission keys.
- `auth()` is used in the dashboard layout; `requirePermission()` is used in every
  mutating action and sensitive page.
- Route protection is also enforced in `src/proxy.ts` (Next.js 16 proxy convention)
  for fast redirects; server checks remain authoritative.
- Login failures and successful logins are audited.

## 6. Error handling

- Domain errors use a typed `DomainError` with a safe message and optional field map.
- Server Actions return `{ ok: true, ... } | { ok: false, error, fieldErrors? }` for
  form handling; unexpected errors are logged server-side and return a generic message.
- Database constraints are a final safety net; user-facing validation catches the
  common cases first.
- No stack traces or SQL is exposed to the browser.

## 7. Money and date conventions

- `Prisma.Decimal` everywhere in server code.
- DB: `DECIMAL(18,2)` money, `DECIMAL(18,4)` unit cost, `INTEGER` quantity.
- Formatting with `Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" })`
  in a shared client-safe helper (display only).
- Inputs accept decimal strings; Zod validates precision and positivity.
- Business dates are `YYYY-MM-DD`; stored as `new Date(`${value}T00:00:00.000Z`)`.
- Report ranges are inclusive of `from` and exclusive of `to + 1 day`.

## 8. Security

- No secrets in client bundles; `DATABASE_URL`, `AUTH_SECRET`, and seed credentials are
  server-only environment variables.
- `src/lib/env.ts` validates `DATABASE_URL` and `AUTH_SECRET` at startup and fails fast
  with a clear message when configuration is missing or malformed.
- CSRF protection provided by Auth.js and Next.js Server Actions.
- All mutations require an authenticated, permitted session.
- Zod schemas enforce length/format limits; Prisma parameterises queries.
- Audit metadata is JSON-serialisable and size-limited.
- Security headers configured in `next.config.ts`.
- `npm audit` reviewed; high-severity issues addressed or documented.

## 9. Testing strategy

| Layer | Tool | Focus |
| --- | --- | --- |
| Pure financial math | Vitest | allocation, weighted average, COGS, profit, rounding |
| Validation | Vitest | Zod schemas, date/money inputs |
| Service integration | Vitest + PostgreSQL | atomic purchases/sales, reversals, ledger, adjustments, concurrency |
| UI/E2E | Playwright | login, module smoke test, signed-out guard |

Tests use a dedicated database (`stamp_test`) and truncate application tables between
tests. The local development database is provided by `embedded-postgres` and is initialised
with UTF-8 so Bengali names and the taka sign are stored correctly; any PostgreSQL 15+
instance can be used by setting `DATABASE_URL`.

## 10. Deployment

- Build: `npm run build`.
- Runtime: Node.js 22/24; `npm start`.
- Production database: managed PostgreSQL (Neon, Supabase, RDS, etc.).
- Run `npx prisma migrate deploy` during release.
- Required environment variables: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST`,
  optional `SEED_ADMIN_*`.
- Scheduled backups and point-in-time recovery are a deployment responsibility.
