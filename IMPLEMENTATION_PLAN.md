# Implementation Plan

Status legend: `[ ]` pending, `[~]` in progress, `[x]` complete.

## Phase 1 — Foundation, architecture, authentication

- [x] Initialize Next.js App Router project, Tailwind, shadcn/ui, TypeScript strict.
- [x] Configure environment validation (`DATABASE_URL`, `AUTH_SECRET`).
- [x] Prisma schema: User, Role, Permission, RolePermission, AuditLog base.
- [x] Prisma client singleton, Decimal helpers, date helpers, domain errors.
- [x] Auth.js credentials provider, JWT session, login page, logout.
- [x] RBAC permission catalogue, seed roles/permissions/admin.
- [x] Dashboard shell (sidebar, header, user menu, responsive).
- [x] User management: list/create/edit status/reset password.
- [x] Profile/password change.
- [x] Verification: migrate, seed, login, guard test, lint/typecheck/build.

## Phase 2 — Investors and investment tracking

- [~] Investor CRUD (no hard delete; deactivate) and search. Cursor pagination
      is deferred; lists are bounded to the most recent records.
- [x] Investment/withdrawal Server Actions with account selection.
- [x] Signed investor ledger, capital balance, transaction history.
- [x] Reversal of investor transactions.
- [x] Validation: withdrawal ≤ capital, sufficient cash, atomic posting.
- [x] Unit + integration tests for contributions, withdrawals, reversals.

## Phase 3 — Financial accounts and cash management

- [x] Account CRUD with opening balances.
- [x] Account ledger, current balances, active/inactive.
- [x] Internal transfers (atomic, two legs).
- [x] Cash sufficiency guards and non-negative constraints.
- [x] Integration tests for balances, transfers, insufficient cash.

## Phase 4 — Stamp categories and inventory foundation

- [x] Stamp category CRUD.
- [x] Inventory balance rows created transactionally with categories.
- [x] Opening stock and stock adjustments (increase/decrease).
- [x] Inventory movement history and valuation display.
- [x] Tests for opening stock, adjustments, zero-stock valuation.

## Phase 5 — Purchases and additional charges

- [x] Charge type management/seed.
- [x] Multi-line purchase form with dynamic charges and allocation method.
- [x] Server-side calculation of line totals, allocation, total cost, unit cost.
- [x] Atomic cash debit + inventory increase + movements.
- [x] Purchase list/detail with audit metadata.
- [x] Tests for multiple charges, allocation methods, rounding, insufficient cash.

## Phase 6 — Weighted average cost engine

- [x] Pure costing service with Decimal-only math.
- [x] Per-category weighted average updates and snapshots.
- [x] Recalculation checks and invariant tests with realistic BDT data.
- [x] Tests: charges included, multiple purchases, zero-stock reset, rounding.

## Phase 7 — Sales and profit/loss

- [x] Multi-line sale form with stock and price validation.
- [x] COGS snapshot per line, revenue, gross profit.
- [x] Atomic cash credit + inventory decrease + movements.
- [x] Sale list/detail, historical snapshot display.
- [x] Expense management (categories, CRUD, reversal).
- [x] Profit & loss report.
- [x] Tests: revenue, COGS, historical accuracy, insufficient stock, profit.

## Phase 8 — Transaction ledger and audit logs

- [x] Unified financial ledger with filters (account, type, date, source).
- [x] Investor ledger view.
- [x] Inventory movement ledger.
- [x] Reversal flows for purchases, sales, expenses, adjustments.
- [x] Audit log viewer with before/after metadata and filters.
- [x] Tests: reversal effects, ledger reconciliation, audit entries.

## Phase 9 — Dashboard and reports

- [x] Dashboard KPIs: cash, inventory value, investor capital, revenue, COGS,
      gross/net profit, low stock.
- [x] Recharts: monthly sales/profit, account balances, category stock value.
- [x] Reports: P&L, sales register, purchase register, inventory valuation,
      investor capital, cash book, expense summary.
- [x] Date range filters and CSV exports.
- [x] Tests: dashboard/report reconciliation.

## Phase 10 — Testing, security, performance, deployment

- [x] Vitest unit + integration suites with embedded PostgreSQL.
- [x] Playwright E2E: login, module smoke test, and signed-out guard. Document
      flows (purchase→sale→profit, reversal, reports) are covered by Vitest
      integration tests against PostgreSQL.
- [x] Concurrency tests (parallel purchases/sales/withdrawals).
- [x] Security review: authorization on every action, headers, secrets, audit.
- [~] Performance: indexes, query review, pagination, no N+1 in lists.
      Indexes and bounded list queries are in place; cursor pagination is the
      remaining follow-up for very large datasets.
- [x] Production build, README/deployment docs, env example.
- [x] Final documentation update and checklist.

## Dependencies / sequencing

- Phase 1 gates everything (auth, Prisma, layout).
- Phase 3 is required before Phase 2 transactions (cash account).
- Phase 4 is required before Phase 5 (inventory balances).
- Phase 6 depends on Phase 5 calculations.
- Phase 7 depends on Phase 4 and 6.
- Phase 8 depends on all document modules.
- Phase 9 depends on completed ledgers.
- Phase 10 runs continuously and closes the project.

## Verification commands

```bash
npm run db:start       # embedded PostgreSQL for local development
npm run db:migrate     # prisma migrate dev
npm run db:seed
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

## Assumption log

| # | Assumption | Status |
| --- | --- | --- |
| A1 | Cash-basis operations only (no credit sales/payables). | Confirmed in plan |
| A2 | Investor capital is tracked per investor; no profit distribution. | Confirmed in plan |
| A3 | Purchase charges are capitalised into inventory cost. | Confirmed in plan |
| A4 | Corrections via reversal entries; no hard deletes. | Confirmed in plan |
| A5 | Roles: ADMIN, MANAGER, ACCOUNTANT, VIEWER. | Confirmed in plan |
| A6 | BDT only, 2 dp money / 4 dp unit cost. | Confirmed in plan |
