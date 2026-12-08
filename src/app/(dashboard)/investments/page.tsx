import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePermission } from "@/lib/session";
import {
  getCapitalSummary,
  getInvestorOptions,
  listInvestorTransactions,
} from "@/modules/investors/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { NativeSelect } from "@/components/shared/form-field";
import { formatMoney, titleCase } from "@/lib/format";
import { formatDate } from "@/lib/dates";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata = { title: "Investments" };

export default async function InvestmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ investorId?: string; type?: string; from?: string; to?: string }>;
}) {
  const user = await requirePermission("investments.view");
  const filters = await searchParams;
  const [transactions, investors, summary] = await Promise.all([
    listInvestorTransactions({
      investorId: filters.investorId,
      type:
        filters.type === "INVESTMENT" ||
        filters.type === "WITHDRAWAL" ||
        filters.type === "REVERSAL"
          ? filters.type
          : undefined,
      from: filters.from,
      to: filters.to,
    }),
    getInvestorOptions(),
    getCapitalSummary(),
  ]);
  const canManage = user.permissions.includes("investments.manage");

  return (
    <div>
      <PageHeader
        title="Investments & withdrawals"
        description="Signed capital ledger. Withdrawals are validated against both investor capital and available cash."
        actions={
          canManage ? (
            <Button render={<Link href="/investments/new" />}>
              <Plus className="size-4" />
              New transaction
            </Button>
          ) : null
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Net capital</p>
            <p className="mt-1 text-2xl font-semibold">{formatMoney(summary.netCapital.toString())}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Investments</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(summary.contributions.toString())}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Withdrawals</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(summary.withdrawals.toString())}
            </p>
          </CardContent>
        </Card>
      </div>

      <form className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5" action="/investments">
        <NativeSelect name="investorId" defaultValue={filters.investorId ?? ""}>
          <option value="">All investors</option>
          {investors.map((investor) => (
            <option key={investor.id} value={investor.id}>
              {investor.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect name="type" defaultValue={filters.type ?? ""}>
          <option value="">All types</option>
          <option value="INVESTMENT">Investment</option>
          <option value="WITHDRAWAL">Withdrawal</option>
          <option value="REVERSAL">Reversal</option>
        </NativeSelect>
        <Input type="date" name="from" defaultValue={filters.from ?? ""} />
        <Input type="date" name="to" defaultValue={filters.to ?? ""} />
        <div className="flex gap-2">
          <Button type="submit" variant="outline" className="flex-1">
            Filter
          </Button>
          <Button variant="ghost" render={<Link href="/investments" />}>
            Reset
          </Button>
        </div>
      </form>

      {transactions.length === 0 ? (
        <EmptyState
          title="No investment transactions found"
          description="Record an investor contribution to start building capital."
          action={
            canManage ? (
              <Button render={<Link href="/investments/new" />}>Record investment</Button>
            ) : null
          }
        />
      ) : (
        <Card>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Investor</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((transaction) => (
                  <TableRow key={transaction.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDate(transaction.transactionDate)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{transaction.reference}</TableCell>
                    <TableCell>
                      <span className="text-sm">{transaction.investorName}</span>
                      <p className="text-xs text-muted-foreground">{transaction.investorCode}</p>
                    </TableCell>
                    <TableCell>{titleCase(transaction.type)}</TableCell>
                    <TableCell className="text-sm">{transaction.accountName ?? "—"}</TableCell>
                    <TableCell
                      className={`text-right font-medium tabular-nums ${Number(transaction.amount) < 0 ? "text-red-600" : "text-emerald-600"}`}
                    >
                      {Number(transaction.amount) > 0 ? "+" : ""}
                      {formatMoney(transaction.amount)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={transaction.status === "COMPLETED" ? "secondary" : "outline"}>
                        {transaction.status === "COMPLETED" ? "Completed" : "Reversed"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
