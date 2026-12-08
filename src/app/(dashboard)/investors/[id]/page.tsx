import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { getInvestor } from "@/modules/investors/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { EditInvestorForm } from "@/modules/investors/components/edit-investor-form";
import { ReverseInvestorTransactionButton } from "@/modules/investors/components/reverse-investor-button";

export default async function InvestorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("investors.view");
  const { id } = await params;
  const investor = await getInvestor(id);
  if (!investor) notFound();

  const canManage = user.permissions.includes("investors.manage");
  const canInvest = user.permissions.includes("investments.manage");

  return (
    <div>
      <PageHeader
        title={investor.name}
        description={`${investor.code} · ${investor.phone}${investor.email ? ` · ${investor.email}` : ""}`}
        actions={
          <>
            <Button variant="outline" render={<Link href="/investors" />}>
              <ArrowLeft className="size-4" />
              All investors
            </Button>
            {canInvest ? (
              <>
                <Button
                  variant="outline"
                  render={<Link href={`/investments/new?investorId=${investor.id}&type=WITHDRAWAL`} />}
                >
                  <ArrowUpFromLine className="size-4" />
                  Withdrawal
                </Button>
                <Button
                  render={<Link href={`/investments/new?investorId=${investor.id}&type=INVESTMENT`} />}
                >
                  <ArrowDownToLine className="size-4" />
                  Investment
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Capital balance</p>
            <p className="mt-1 text-2xl font-semibold">{formatMoney(investor.capital.toString())}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Total invested</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(investor.contributed.toString())}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Total withdrawn</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(investor.withdrawn.toString())}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Status</p>
            <p className="mt-2">
              <Badge variant={investor.status === "ACTIVE" ? "secondary" : "outline"}>
                {investor.status === "ACTIVE" ? "Active" : "Inactive"}
              </Badge>
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Investment & withdrawal history</CardTitle>
          </CardHeader>
          <CardContent>
            {investor.transactions.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No capital transactions yet.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {investor.transactions.map((transaction) => (
                    <TableRow key={transaction.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDate(transaction.transactionDate)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{transaction.reference}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="text-sm">{titleCase(transaction.type)}</span>
                          {transaction.status === "REVERSED" ? (
                            <span className="text-xs text-muted-foreground">Reversed</span>
                          ) : null}
                          {transaction.reversalEntry ? (
                            <span className="text-xs text-muted-foreground">
                              Reversal: {transaction.reversalEntry.reference}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell
                        className={`text-right font-medium tabular-nums ${Number(transaction.amount) < 0 ? "text-red-600" : "text-emerald-600"}`}
                      >
                        {Number(transaction.amount) > 0 ? "+" : ""}
                        {formatMoney(transaction.amount.toString())}
                      </TableCell>
                      <TableCell className="text-sm">
                        {transaction.financialTransaction?.account.name ?? "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {canInvest &&
                        transaction.status === "COMPLETED" &&
                        transaction.type !== "REVERSAL" &&
                        !transaction.reversalEntry ? (
                          <ReverseInvestorTransactionButton
                            transactionId={transaction.id}
                            reference={transaction.reference}
                          />
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {canManage ? (
          <Card>
            <CardHeader>
              <CardTitle>Investor details</CardTitle>
            </CardHeader>
            <CardContent>
              <EditInvestorForm
                investor={{
                  id: investor.id,
                  name: investor.name,
                  phone: investor.phone,
                  email: investor.email,
                  address: investor.address,
                  notes: investor.notes,
                  status: investor.status,
                }}
              />
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
