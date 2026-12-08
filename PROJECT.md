# Stamp Business Management System

## 1. Purpose

A production-oriented, single-tenant business management system for a stamp trading
business. It tracks investor capital, cash/bank accounts, stamp inventory, purchases
with additional charges, weighted-average cost, sales, realized profit, expenses,
reporting, and a complete audit trail.

All money is Bangladesh Taka (BDT / ৳). All financial and inventory mutations are
server-side, atomic, and built on PostgreSQL `NUMERIC` values through Prisma Decimal.

## 2. Confirmed technology stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router) |
| UI runtime | React 19 |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4 |
| Components | shadcn/ui + Lucide icons |
| Database | PostgreSQL |
| ORM | Prisma 6 |
| Authentication | Auth.js (NextAuth v5) with credentials + JWT sessions |
| Forms | React Hook Form + Zod |
| Charts | Recharts |
| Unit/integration tests | Vitest |
| End-to-end tests | Playwright |

## 3. Scope

### Included modules

1. Authentication, users, roles and permissions.
2. Multiple investor management.
3. Investment and withdrawal management.
4. Financial accounts and cash management (cash, bank, mobile banking, transfers).
5. Stamp category management.
6. Inventory management with opening stock and adjustments.
7. Purchase management.
8. Additional purchase charges with allocation.
9. Weighted-average cost engine (per stamp category).
10. Sales management with historical cost snapshots.
11. Profit and loss management (realized gross profit + operating expenses).
12. Financial transaction ledger (immutable, signed entries).
13. Dashboard and analytics.
14. Reports (profit, sales, purchases, inventory, investor capital, cash).
15. Audit logs.

### Deliberately excluded (not in the confirmed requirements)

- Credit sales, receivables, payables, and supplier ledgers.
- Partial payments or multi-account split payments.
- Investor profit-sharing or ownership-percentage distribution.
- Multi-currency.
- Purchase/sales returns separate from reversal corrections.
- Tax/VAT calculation.
- Multi-tenant organisations.

These are not implemented so that unapproved business rules cannot affect financial data.

## 4. Users and roles

| Role | Intended use |
| --- | --- |
| ADMIN | Full access, including user management and audit logs. |
| MANAGER | Operational access (investors, accounts, inventory, purchases, sales, expenses, reports, audit). |
| ACCOUNTANT | Day-to-day bookkeeping (investors, investments, accounts, inventory, purchases, sales, expenses, reports, audit view). |
| VIEWER | Read-only access. Cannot mutate financial data. |

Permissions are stored in the database and enforced on every Server Action and
dashboard page. Hiding a button is never the only access control.

## 5. Key business assumptions

These assumptions fill gaps in the supplied specification. They are intentionally
conservative and must not be changed without explicit approval.

1. The business operates on a cash basis. Purchases, expenses, and withdrawals are
   paid immediately from one financial account; sales are received immediately into
   one financial account.
2. A financial account may never have a negative balance. Opening balances must be
   non-negative.
3. Investor withdrawals may not exceed that investor's current capital balance and
   may not drive a financial account negative. Capital is tracked per investor; the
   system does not distribute profit shares.
4. Inventory cost is weighted average per stamp category. Purchase charges are
   capitalised into inventory cost.
5. Sale COGS uses the weighted-average cost at the moment of sale and is stored as a
   permanent snapshot on the sale line.
6. Completed documents are immutable. Corrections are performed by reversal entries
   that create opposite ledger and inventory movements and mark the original as
   `REVERSED`. Nothing is hard-deleted.
7. Reversal of a purchase is only allowed when the category currently has enough stock
   to remove the originally purchased quantity. Reversal of a sale requires enough
   cash in the original receipt account to refund the customer.
8. Quantities are positive integers. Monetary values are stored with 2 decimal places;
   unit costs with 4 decimal places. Rounding is half-up.
9. Business dates are date-only values (UTC midnight) to avoid timezone drift in
   reports. Timestamps are UTC.
10. Document references are generated atomically per day, e.g.
    `PUR-20261207-00001`, `SAL-20261207-00001`.

## 6. Non-functional requirements

- Server Components by default; Client Components only for interactive forms/charts.
- All money arithmetic uses `Prisma.Decimal` (decimal.js); never JS floating point.
- All multi-table mutations run in a Prisma interactive transaction with row locking
  and retry on serialization/deadlock failures.
- Zod validates every input on the server, in addition to client-side validation.
- Passwords hashed with bcrypt (cost 12). Sessions use signed JWT cookies.
- Audit logs are written in the same transaction as the business mutation.
- Unique references and database constraints protect financial integrity.
- Responsive, accessible UI with clear empty, loading, and error states.
- Realistic BDT examples in tests and seed data.

## 7. Success criteria

- A complete purchase → inventory → sale → profit flow can be performed through the UI.
- Historical sale profit never changes when later purchases change average cost.
- Parallel purchases/sales cannot overdraw cash or oversell stock.
- Every completed financial record can be traced in the ledger and audit log.
- Dashboard and reports reconcile with ledger and inventory values.
- `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` pass.
- Core Playwright flows pass against a migrated PostgreSQL database.
