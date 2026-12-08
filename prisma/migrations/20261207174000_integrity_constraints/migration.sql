-- Integrity constraints and append-only guards.
-- These are intentionally enforced in PostgreSQL in addition to application checks.

ALTER TABLE "FinancialAccount"
  ADD CONSTRAINT "financial_account_opening_non_negative" CHECK ("openingBalance" >= 0),
  ADD CONSTRAINT "financial_account_balance_non_negative" CHECK ("currentBalance" >= 0);

ALTER TABLE "InventoryBalance"
  ADD CONSTRAINT "inventory_quantity_non_negative" CHECK ("quantity" >= 0),
  ADD CONSTRAINT "inventory_average_cost_non_negative" CHECK ("averageCost" >= 0),
  ADD CONSTRAINT "inventory_value_non_negative" CHECK ("inventoryValue" >= 0);

ALTER TABLE "InvestorTransaction"
  ADD CONSTRAINT "investor_transaction_amount_non_zero" CHECK ("amount" <> 0),
  ADD CONSTRAINT "investor_transaction_direction" CHECK (
    ("type" = 'INVESTMENT' AND "amount" > 0)
    OR ("type" = 'WITHDRAWAL' AND "amount" < 0)
    OR ("type" = 'REVERSAL')
  );

ALTER TABLE "Purchase"
  ADD CONSTRAINT "purchase_totals_consistent" CHECK ("totalCost" = "subtotal" + "chargesTotal"),
  ADD CONSTRAINT "purchase_amounts_non_negative" CHECK ("subtotal" >= 0 AND "chargesTotal" >= 0 AND "totalCost" >= 0);

ALTER TABLE "PurchaseItem"
  ADD CONSTRAINT "purchase_item_quantity_positive" CHECK ("quantity" > 0),
  ADD CONSTRAINT "purchase_item_amounts_non_negative" CHECK (
    "unitPrice" >= 0 AND "lineSubtotal" >= 0 AND "allocatedCharges" >= 0
    AND "totalCost" >= 0 AND "unitCost" >= 0
  );

ALTER TABLE "PurchaseCharge"
  ADD CONSTRAINT "purchase_charge_amount_positive" CHECK ("amount" > 0);

ALTER TABLE "Sale"
  ADD CONSTRAINT "sale_profit_consistent" CHECK ("grossProfit" = "subtotal" - "totalCost"),
  ADD CONSTRAINT "sale_amounts_non_negative" CHECK ("subtotal" >= 0 AND "totalCost" >= 0);

ALTER TABLE "SaleItem"
  ADD CONSTRAINT "sale_item_quantity_positive" CHECK ("quantity" > 0),
  ADD CONSTRAINT "sale_item_amounts_non_negative" CHECK (
    "unitPrice" >= 0 AND "lineTotal" >= 0 AND "unitCost" >= 0 AND "totalCost" >= 0
  );

ALTER TABLE "StockAdjustment"
  ADD CONSTRAINT "stock_adjustment_quantity_positive" CHECK ("quantity" > 0),
  ADD CONSTRAINT "stock_adjustment_amounts_non_negative" CHECK ("unitCost" >= 0 AND "totalCost" >= 0);

ALTER TABLE "Expense"
  ADD CONSTRAINT "expense_amount_positive" CHECK ("amount" > 0);

-- Append-only tables: no updates or deletes once written.
CREATE OR REPLACE FUNCTION prevent_append_only_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only; use a reversal entry instead of %', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "financial_transaction_append_only"
  BEFORE UPDATE OR DELETE ON "FinancialTransaction"
  FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

CREATE TRIGGER "inventory_movement_append_only"
  BEFORE UPDATE OR DELETE ON "InventoryMovement"
  FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

CREATE TRIGGER "audit_log_append_only"
  BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();
