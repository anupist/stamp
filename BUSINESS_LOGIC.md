# Business Logic and Financial Rules

All rules below are implemented server-side with `Prisma.Decimal` and PostgreSQL
transactions. JavaScript floating-point arithmetic is never used for money.

## 1. Decimal conventions

- Money: 2 decimal places, `ROUND_HALF_UP`.
- Unit cost / weighted average: 4 decimal places, `ROUND_HALF_UP`.
- Quantity: positive integer.
- Helper functions live in `src/lib/decimal.ts` and `src/services/costing.service.ts`.
- `round2(x)`, `round4(x)`, `mulRound2(qty, price)`, `sumDecimals(list)`.

## 2. Purchase calculation

Inputs: items `(category, quantity, unitPrice)` and charges
`(type, amount, allocationMethod)`.

1. `lineSubtotal = round2(quantity × unitPrice)`.
2. `subtotal = Σ lineSubtotal`.
3. `chargesTotal = Σ round2(charge.amount)`.
4. Allocate each charge:
   - `BY_VALUE`: `lineSubtotal / subtotal`.
   - `BY_QUANTITY`: `quantity / totalQuantity`.
   - If the chosen base is zero, fall back to the other base; if both are zero, split
     equally.
   - Allocate `round2(charge.amount × share)` to each line, then add the rounding
     remainder (in paisa) to the line with the largest base (tie: lowest category id).
5. `itemAllocatedCharges = Σ allocations for that item`.
6. `itemTotalCost = lineSubtotal + itemAllocatedCharges`.
7. `itemUnitCost = round4(itemTotalCost / quantity)`.
8. `purchaseTotalCost = subtotal + chargesTotal`.
   Assert `purchaseTotalCost = Σ itemTotalCost`.

Example:
- 100 stamps @ ৳50 = ৳5,000; 50 stamps @ ৳100 = ৳5,000; subtotal ৳10,000.
- Transport ৳500 (BY_VALUE) → ৳250 + ৳250.
- Commission ৳200 (BY_QUANTITY) → ৳133.33 + ৳66.67 (remainder applied).
- Item 1 total ৳5,250 → unit cost ৳52.50.
- Item 2 total ৳5,200 → unit cost ৳104.00.

## 3. Weighted average cost

Per stamp category, where `V` = current inventory value and `Q` = current quantity:

```text
On purchase:
  newQty   = Q + purchaseQty
  newValue = V + purchaseItemTotalCost
  newAvg   = round4(newValue / newQty)          (0 when newQty = 0)

On sale:
  unitCost = current averageCost (4 dp)
  cogs     = round2(saleQty × unitCost)
  newQty   = Q - saleQty
  newValue = newQty === 0 ? 0 : round2(V - cogs)
  newAvg   = newQty === 0 ? 0 : current averageCost
```

The current average cost is stored on `InventoryBalance.averageCost`; the current
inventory value is authoritative for the balance sheet. Small rounding differences
between `value` and `qty × averageCost` are expected and are corrected to zero when
stock reaches zero.

Purchase charges are included in `purchaseItemTotalCost`, therefore they increase the
weighted average cost and future COGS.

## 4. Sales and profit

For each line:
1. `lineTotal = round2(quantity × unitPrice)`.
2. `unitCostSnapshot = current weighted average cost (4 dp)`.
3. `cogs = round2(quantity × unitCostSnapshot)`.
4. `lineProfit = lineTotal - cogs`.
5. Sale `subtotal = Σ lineTotal`, `totalCost = Σ cogs`,
   `grossProfit = subtotal - totalCost`.

The `unitCostSnapshot` is persisted on `SaleItem` forever. Later purchases change the
category average cost but never alter historical sale COGS or profit.

Sale validation:
- quantity ≤ current stock for each category;
- revenue > 0;
- account exists and is active.

## 5. Investor capital

Signed investor transaction ledger:
- Investment: `amount = +input`, cash account `+input`.
- Withdrawal: `amount = -input`, cash account `-input`.
- Capital balance per investor: `SUM(amount)`.
- Total investor capital: `SUM(amount)` across all investors.
- Withdrawal validation: `amount ≤ investor capital balance` **and**
  `amount ≤ account current balance`.
- Reversal: create a new `REVERSAL` row equal to `-original.amount`, reverse the cash
  leg, and mark the original `REVERSED`. The investor balance returns to its prior value.

Investor capital is not reduced by purchases or expenses; it is a financing ledger.
Cash and capital are separate views of the business.

## 6. Financial accounts and cash

- `currentBalance = openingBalance + Σ signed FinancialTransaction.amount`.
- Debits (purchases, expenses, withdrawals, transfers out) are negative.
- Credits (sales, investments, reversals, transfers in) are positive.
- Every posting locks the account row (`SELECT ... FOR UPDATE`), recalculates, rejects
  a negative result, writes the transaction with `balanceAfter`, and updates the account.
- Transfers create two entries with a shared `transferGroupId`: one negative source leg
  and one positive destination leg. Both accounts are locked in sorted ID order.
- No operation may create a negative account balance. Reversals that would require more
  cash than available are rejected.

Example:
- Cash opening ৳1,000,000.
- Investor A invests ৳500,000 → ৳1,500,000.
- Purchase ৳400,000 → ৳1,100,000.
- Sale revenue ৳150,000 → ৳1,250,000.
- Expense ৳20,000 → ৳1,230,000.

## 7. Inventory adjustments and opening stock

- `OPENING` and `INCREASE`: require quantity > 0 and unit cost ≥ 0.
  `newValue = V + round2(qty × unitCost)`;
  `newAvg = round4(newValue / (Q + qty))`.
- `DECREASE`: quantity ≤ Q. Value removed = `round2(qty × current avg)`;
  if resulting quantity is 0, remaining value is written down to zero and the difference
  is recorded in the movement.
- Adjustments are auditable documents; corrections use an opposite adjustment or a
  reversal, never deletion.

## 8. Reversals (corrections)

Completed documents are never edited or deleted.

### Purchase reversal
Preconditions: purchase `COMPLETED`, each category has at least the purchased quantity.
Effects:
1. Decrease inventory by each item quantity at the original `unitCost` and original
   `totalCost`.
2. Credit the original payment account by the purchase `totalCost`.
3. Mark purchase `REVERSED`, set `reversedAt` / `reversedById`.
4. Write REVERSAL inventory movements and a REVERSAL financial transaction linked to
   the original ledger entry.
5. Audit `REVERSE`.

Because weighted average cost is a moving average, the resulting average is recalculated
from the remaining value and quantity. Historical sale snapshots are untouched.

### Sale reversal
Preconditions: sale `COMPLETED`; receipt account has at least the sale revenue.
Effects:
1. Increase inventory by each sold quantity at the original sale `unitCost` snapshot and
   original COGS.
2. Debit the receipt account by the sale revenue.
3. Mark sale `REVERSED`.
4. Write REVERSAL inventory/financial entries and audit.
5. The sale no longer counts in realized profit; the original remains visible.

### Expense reversal
Credit the expense account by the amount; mark expense `REVERSED`; write reversal ledger
entry and audit.

### Investor transaction reversal
Preconditions: original `COMPLETED`.
- Reverse investment: debit cash by amount (requires balance), create negative
  `REVERSAL` investor row.
- Reverse withdrawal: credit cash by amount, create positive `REVERSAL` investor row.
- Mark original `REVERSED`; link both reversal records.

### Stock adjustment reversal
Allowed when the resulting stock would remain non-negative. Creates an opposite
adjustment/movement and marks the original `REVERSED`.

## 9. Profit and loss

For a date range (business dates):
- Sales revenue = `Σ Sale.subtotal` where `status = COMPLETED` and date in range.
- COGS = `Σ Sale.totalCost` for the same sales.
- Gross profit = revenue − COGS (must equal Σ sale grossProfit).
- Operating expenses = `Σ Expense.amount` where `status = COMPLETED` and date in range.
- Net profit = gross profit − operating expenses.
- Reversed sales/expenses are excluded; their reversal ledger entries remain in the
  cash ledger.

Dashboard and reports use the same aggregation helpers to avoid divergent numbers.

## 10. Concurrency and atomicity

Every mutation that touches cash and/or stock:

```text
BEGIN (SERIALIZABLE)
  acquire account locks in sorted id order      -- SELECT ... FOR UPDATE
  acquire inventory locks in sorted id order    -- SELECT ... FOR UPDATE
  validate balances, stock, references
  create document + items/charges
  post financial transaction(s)
  post inventory movement(s)
  update balances
  write audit log
COMMIT
```

- Prisma interactive transaction, `isolationLevel: Serializable`.
- Retry up to 3 times on `P2034` (write conflict/deadlock) with a small backoff.
- Reference generation uses an atomic PostgreSQL upsert on `DocumentSequence`.
- Unique constraints are a final guard against double submission.
- Any thrown error rolls back the entire operation: no partial cash or stock movement.

## 11. Validation summary

| Rule | Where enforced |
| --- | --- |
| Authenticated + permission | Server Action / page guard |
| Input shape, lengths, positive amounts | Zod |
| Account active and sufficient cash | Financial service (locked) |
| Stock sufficient | Inventory service (locked) |
| Investor withdrawal ≤ capital | Investment service (locked) |
| Unique references | DocumentSequence + unique DB index |
| No negative balances / stock | DB CHECK + service checks |
| Completed record immutability | No update/delete actions; reversal only |
| Audit completeness | Same transaction audit insert |

## 12. Display and reporting notes

- Currency formatting: `৳1,23,456.78` using `en-BD` grouping where supported; the
  numeric value is always the source of truth.
- Dates are displayed as `DD MMM YYYY` but stored as UTC date-only values.
- Reports default to the current month; all report queries accept inclusive `from` and
  `to` dates.
- CSV exports use raw decimal strings to avoid rounding in spreadsheets.
