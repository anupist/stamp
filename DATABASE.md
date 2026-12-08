# Database Schema

PostgreSQL only. Prisma schema: `prisma/schema.prisma`. Migrations: `prisma/migrations/`.

## 1. Conventions

- Primary keys: `cuid()` strings.
- Money: `Decimal @db.Decimal(18, 2)`.
- Unit costs / weighted averages: `Decimal @db.Decimal(18, 4)`.
- Quantities: `Int` (positive for source documents; signed only in movement/ledger deltas).
- Business dates: `DateTime` stored at UTC midnight.
- Timestamps: `createdAt`, `updatedAt` where records are mutable.
- Completed financial documents are immutable except for `status`, reversal metadata,
  and audit timestamps.
- All foreign keys use explicit `onDelete: Restrict` for financial history.
- Unique references on every document and ledger entry.

## 2. Enumerations

| Enum | Values |
| --- | --- |
| `InvestorStatus` | `ACTIVE`, `INACTIVE` |
| `InvestorTransactionType` | `INVESTMENT`, `WITHDRAWAL`, `REVERSAL` |
| `FinancialAccountType` | `CASH`, `BANK`, `MOBILE_BANKING` |
| `FinancialTransactionType` | `INVESTOR_INVESTMENT`, `INVESTOR_WITHDRAWAL`, `PURCHASE_PAYMENT`, `SALE_RECEIPT`, `EXPENSE_PAYMENT`, `TRANSFER_IN`, `TRANSFER_OUT`, `ADJUSTMENT`, `REVERSAL` |
| `FinancialTransactionStatus` | `COMPLETED`, `REVERSED` |
| `DocumentStatus` | `COMPLETED`, `REVERSED` |
| `InventoryMovementType` | `OPENING`, `PURCHASE`, `SALE`, `ADJUSTMENT_IN`, `ADJUSTMENT_OUT`, `REVERSAL` |
| `StockAdjustmentType` | `OPENING`, `INCREASE`, `DECREASE` |
| `ChargeAllocationMethod` | `BY_VALUE`, `BY_QUANTITY` |
| `AuditAction` | `CREATE`, `UPDATE`, `DELETE`, `REVERSE`, `LOGIN`, `LOGOUT`, `PASSWORD_CHANGE` |

## 3. Auth and access control

### User
| Column | Type | Notes |
| --- | --- | --- |
| id | text PK | cuid |
| name | text | required |
| email | text unique | lower-cased at application layer |
| passwordHash | text | bcrypt cost 12 |
| roleId | text FK → Role | restrict |
| isActive | boolean | default true |
| lastLoginAt | timestamptz? | updated on login |
| createdAt / updatedAt | timestamptz | |

Indexes: `roleId`, `isActive`.

### Role / Permission / RolePermission
- `Role`: `id`, `name` (unique, e.g. `ADMIN`), `label`, `description`, `isSystem`.
- `Permission`: `id`, `key` (unique, e.g. `purchases.manage`), `label`, `group`.
- `RolePermission`: composite PK `(roleId, permissionId)`, both FKs `Restrict`.

## 4. Investors

### Investor
`id`, `code` unique (`INV-0001`), `name`, `phone`, `email?`, `address?`,
`status` (`ACTIVE`), `notes?`, `createdAt`, `updatedAt`.
Indexes: `status`, `name`.

### InvestorTransaction (immutable signed ledger)
| Column | Type | Notes |
| --- | --- | --- |
| id | text PK | |
| reference | text unique | `ITX-YYYYMMDD-00001` |
| investorId | text FK → Investor | restrict |
| type | enum | INVESTMENT / WITHDRAWAL / REVERSAL |
| amount | decimal(18,2) | signed: investment `+`, withdrawal `-` |
| transactionDate | date | UTC midnight |
| financialTransactionId | text? unique FK → FinancialTransaction | the cash leg |
| status | DocumentStatus | COMPLETED / REVERSED |
| reversesId | text? unique FK → InvestorTransaction | set on reversal entry |
| reversedAt / reversedById | | set on original |
| description | text? | |
| createdById | text FK → User | |
| createdAt | timestamptz | |

Indexes: `(investorId, transactionDate)`, `type`, `status`.
Invariant: normal investment amount > 0; normal withdrawal amount < 0; reversal amount is
the exact negation of the original. Enforced in service + DB CHECK constraints.

Investor capital balance = `SUM(amount)` across all rows for the investor. Because
reversals are explicit signed rows, the balance remains correct without deleting history.

## 5. Accounts and financial ledger

### FinancialAccount
`id`, `code` unique, `name`, `type`, `accountNumber?`, `bankName?`,
`openingBalance` decimal(18,2) ≥ 0, `currentBalance` decimal(18,2) ≥ 0,
`isActive`, `notes?`, `createdAt`, `updatedAt`.
Indexes: `isActive`.

### FinancialTransaction (append-only)
| Column | Type | Notes |
| --- | --- | --- |
| id | text PK | |
| reference | text unique | `FTX-...` / transfer leg references |
| accountId | text FK → FinancialAccount | restrict |
| type | enum | see enum table |
| amount | decimal(18,2) | signed: credit `+`, debit `-` |
| balanceAfter | decimal(18,2) | snapshot after posting |
| transactionDate | date | UTC midnight |
| description | text | |
| status | FinancialTransactionStatus | COMPLETED |
| reversesId | text? unique FK → FinancialTransaction | reversal link |
| sourceType | text? | PURCHASE / SALE / EXPENSE / INVESTOR_TRANSACTION / TRANSFER / ADJUSTMENT |
| sourceId | text? | source document id |
| transferGroupId | text? | shared by the two legs of a transfer |
| createdById | text? FK → User | |
| createdAt | timestamptz | |

Indexes: `(accountId, transactionDate)`, `(sourceType, sourceId)`, `transferGroupId`,
`transactionDate`.

Account balance invariant:
`currentBalance = openingBalance + SUM(FinancialTransaction.amount)` and is always ≥ 0.
The balance is updated under `SELECT ... FOR UPDATE` on the account row.

## 6. Stamp inventory

### StampCategory
`id`, `code` unique, `name`, `description?`, `unit` default `piece`,
`reorderLevel` int ≥ 0, `isActive`, `createdAt`, `updatedAt`.
Indexes: `isActive`, `name`.

### InventoryBalance (one row per category, current state)
`id`, `stampCategoryId` unique FK, `quantity` int ≥ 0,
`averageCost` decimal(18,4) ≥ 0, `inventoryValue` decimal(18,2) ≥ 0, `updatedAt`.
This row is locked during every stock mutation.

### InventoryMovement (append-only history)
| Column | Type | Notes |
| --- | --- | --- |
| id | text PK | |
| reference | text? | human-readable |
| stampCategoryId | text FK | restrict |
| type | enum | OPENING / PURCHASE / SALE / ADJUSTMENT_IN / ADJUSTMENT_OUT / REVERSAL |
| quantityDelta | int | signed |
| unitCost | decimal(18,4) | cost per unit applied |
| valueDelta | decimal(18,2) | signed inventory value change |
| quantityBefore / quantityAfter | int | snapshot |
| averageCostAfter | decimal(18,4) | snapshot |
| inventoryValueAfter | decimal(18,2) | snapshot |
| purchaseId / saleId / stockAdjustmentId | text? FK | source |
| reversesId | text? unique FK | reversal link |
| description | text? | |
| createdById | text FK → User | |
| createdAt | timestamptz | |

Indexes: `(stampCategoryId, createdAt)`, each source FK.

### StockAdjustment
`id`, `reference` unique, `stampCategoryId` FK, `type` enum, `quantity` int > 0,
`unitCost` decimal(18,4), `totalCost` decimal(18,2), `reason`, `adjustmentDate`,
`status` DocumentStatus, reversal metadata, `createdById`, `createdAt`.
Used for opening stock, increases, and decreases. Corrections are opposite adjustments
or reversals; records are never deleted.

## 7. Purchases

### Purchase
`id`, `reference` unique, `supplierName`, `supplierContact?`, `purchaseDate`,
`financialAccountId` FK, `subtotal` decimal(18,2), `chargesTotal` decimal(18,2),
`totalCost` decimal(18,2), `status` DocumentStatus, `notes?`, `createdById`, `createdAt`,
`reversedAt?`, `reversedById?`, `reversalOfId?` unique self-FK.
Indexes: `purchaseDate`, `status`, `financialAccountId`.
Invariant: `totalCost = subtotal + chargesTotal = SUM(items.totalCost)`.

### PurchaseItem
`id`, `purchaseId` FK, `stampCategoryId` FK, `quantity` int > 0,
`unitPrice` decimal(18,2), `lineSubtotal` decimal(18,2),
`allocatedCharges` decimal(18,2), `totalCost` decimal(18,2),
`unitCost` decimal(18,4).
Unique: `(purchaseId, stampCategoryId)`. Index: `stampCategoryId`.

### PurchaseChargeType
`id`, `name` unique, `description?`, `isActive`, `createdAt`.
Examples seeded: Transport, Customs/Duty, Clearing, Commission, Packaging, Other.

### PurchaseCharge
`id`, `purchaseId` FK, `chargeTypeId` FK, `description?`, `amount` decimal(18,2) > 0,
`allocationMethod` enum default `BY_VALUE`.
Indexes: `purchaseId`, `chargeTypeId`.

## 8. Sales

### Sale
`id`, `reference` unique, `customerName`, `customerPhone?`, `saleDate`,
`financialAccountId` FK, `subtotal` (revenue) decimal(18,2),
`totalCost` (COGS) decimal(18,2), `grossProfit` decimal(18,2),
`status` DocumentStatus, `notes?`, `createdById`, `createdAt`,
`reversedAt?`, `reversedById?`, `reversalOfId?` unique self-FK.
Indexes: `saleDate`, `status`, `financialAccountId`.
Invariant: `grossProfit = subtotal - totalCost`.

### SaleItem
`id`, `saleId` FK, `stampCategoryId` FK, `quantity` int > 0,
`unitPrice` decimal(18,2), `lineTotal` decimal(18,2),
`unitCost` decimal(18,4) (historical snapshot), `totalCost` decimal(18,2),
`grossProfit` decimal(18,2).
Unique: `(saleId, stampCategoryId)`. Index: `stampCategoryId`.

## 9. Expenses

### ExpenseCategory
`id`, `name` unique, `description?`, `isActive`.

### Expense
`id`, `reference` unique, `expenseCategoryId` FK, `description`,
`amount` decimal(18,2) > 0, `expenseDate`, `financialAccountId` FK,
`status` DocumentStatus, reversal metadata, `createdById`, `createdAt`.
Indexes: `expenseDate`, `status`, `financialAccountId`, `expenseCategoryId`.

## 10. Supporting tables

### DocumentSequence
`key` text PK (e.g. `PUR-20261207`), `value` int, `updatedAt`.
Incremented atomically in PostgreSQL with `INSERT ... ON CONFLICT ... DO UPDATE ...
RETURNING value`.

### AuditLog
`id`, `userId?` FK → User, `action` enum, `entityType`, `entityId?`, `description`,
`before` jsonb?, `after` jsonb?, `ipAddress?`, `userAgent?`, `createdAt`.
Indexes: `(entityType, entityId)`, `createdAt`, `userId`.

## 11. Referential and data integrity rules

- `onDelete: Restrict` for all financial references; no cascading deletes.
- `onUpdate: Cascade` only for stable identifiers (default).
- DB CHECK constraints added by migration:
  - money/quantity positive on source lines and charges;
  - `currentBalance >= 0`, `openingBalance >= 0`;
  - `inventory.quantity >= 0`, `inventoryValue >= 0`, `averageCost >= 0`;
  - signed direction rules for investor transactions;
  - `totalCost = subtotal + chargesTotal` for purchases (where feasible);
  - `grossProfit = subtotal - totalCost` for sales.
- Unique document references and unique reversal links prevent duplicates.
- Partial unique index on `InvestorTransaction.financialTransactionId` and
  `FinancialTransaction.reversesId` via Prisma unique fields.
- PostgreSQL triggers reject `UPDATE`/`DELETE` on `FinancialTransaction`,
  `InventoryMovement`, and `AuditLog`; corrections must be posted as reversal entries.
- Use UTF-8 databases (the embedded local cluster is initialised with `--encoding=UTF8`)
  so Bengali names and the taka sign are stored correctly.

## 12. Seed data

- Roles, permissions, and one admin user from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.
- Default accounts: `CASH-MAIN` (Cash), `BANK-MAIN` (Bank), `MOBILE-BKASH` (bKash).
- Purchase charge types listed above.
- Expense categories: Rent, Salary, Utilities, Transport, Office, Marketing, Other.
- Three sample stamp categories with zero stock (sample transactions only in the
  optional demo seed, never in production seed).
