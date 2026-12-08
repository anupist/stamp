import Link from "next/link";
import { BookOpen, Search } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { listAccountOptions, listLedgerEntries } from "@/modules/ledger/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/shared/form-field";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney, titleCase } from "@/lib/format";
import { formatDate } from "@/lib/dates";

export const metadata = { title: "Ledger" };

export default async function LedgerPage({
  searchParams,
}: {
  searchParams: Promise<{
    accountId?: string;
    type?: string;
    from?: string;
    to?: string;
    search?: string;
  }>;
}) {
  await requirePermission("ledger.view");
  const filters = await searchParams;
  const [result, accounts] = await Promise.all([
    listLedgerEntries(filters),
    listAccountOptions(),
  ]);

  return (
    <div>
      <PageHeader
        title="Cash ledger"
        description="The authoritative record of every cash movement. Entries are append-only and linked to source documents."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Credits (in)" value={formatMoney(result.credits.toString())} />
        <StatCard label="Debits (out)" value={formatMoney(result.debits.toString())} />
        <StatCard
          label="Net movement"
          value={formatMoney(result.net.toString())}
          tone={result.net.isNegative() ? "warning" : "default"}
        />
      </div>

      <form className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-7" action="/ledger">
        <NativeSelect name="accountId" defaultValue={filters.accountId ?? ""}>
          <option value="">All accounts</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name} ({account.code})
            </option>
          ))}
        </NativeSelect>
        <NativeSelect name="type" defaultValue={filters.type ?? ""}>
          <option value="">All types</option>
          <option value="INVESTOR_INVESTMENT">Investor investment</option>
          <option value="INVESTOR_WITHDRAWAL">Investor withdrawal</option>
          <option value="PURCHASE_PAYMENT">Purchase payment</option>
          <option value="SALE_RECEIPT">Sale receipt</option>
          <option value="EXPENSE_PAYMENT">Expense payment</option>
          <option value="TRANSFER_IN">Transfer in</option>
          <option value="TRANSFER_OUT">Transfer out</option>
          <option value="ADJUSTMENT">Adjustment</option>
          <option value="REVERSAL">Reversal</option>
        </NativeSelect>
        <Input type="date" name="from" defaultValue={filters.from ?? ""} />
        <Input type="date" name="to" defaultValue={filters.to ?? ""} />
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="search"
            defaultValue={filters.search ?? ""}
            placeholder="Reference or description"
            className="pl-8"
          />
        </div>
        <Button type="submit" variant="outline">
          Filter
        </Button>
        <Button variant="ghost" render={<Link href="/ledger" />}>
          Reset
        </Button>
      </form>

      {result.entries.length === 0 ? (
        <EmptyState
          title="No ledger entries found"
          description="Investments, purchases, sales, transfers, and expenses all appear here."
          action={<Button render={<Link href="/accounts" />}>View accounts</Button>}
        />
      ) : (
        <Card>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Balance after</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.entries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDate(entry.transactionDate)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{entry.reference}</TableCell>
                    <TableCell>
                      <span className="text-sm">{entry.account.name}</span>
                      <p className="text-xs text-muted-foreground">{entry.account.code}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{titleCase(entry.type)}</Badge>
                    </TableCell>
                    <TableCell className="max-w-[320px] text-sm">
                      <p className="truncate">{entry.description}</p>
                      {entry.createdBy ? (
                        <p className="text-xs text-muted-foreground">by {entry.createdBy.name}</p>
                      ) : null}
                    </TableCell>
                    <TableCell
                      className={`text-right font-medium tabular-nums ${Number(entry.amount) < 0 ? "text-red-600" : "text-emerald-600"}`}
                    >
                      {Number(entry.amount) > 0 ? "+" : ""}
                      {formatMoney(entry.amount.toString())}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(entry.balanceAfter.toString())}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        Showing up to 500 entries for the selected filters.{" "}
        <BookOpen className="inline size-3" /> Balances are the stored balance after each entry.
      </p>
    </div>
  );
}
