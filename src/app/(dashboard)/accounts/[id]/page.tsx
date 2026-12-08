import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { getAccount } from "@/modules/accounts/queries";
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
import { EditAccountForm } from "@/modules/accounts/components/edit-account-form";

export default async function AccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("accounts.view");
  const { id } = await params;
  const account = await getAccount(id);
  if (!account) notFound();

  const canManage = user.permissions.includes("accounts.manage");

  return (
    <div>
      <PageHeader
        title={account.name}
        description={`${account.code} · ${titleCase(account.type)}${account.bankName ? ` · ${account.bankName}` : ""}`}
        actions={
          <Button variant="outline" render={<Link href="/accounts" />}>
            <ArrowLeft className="size-4" />
            All accounts
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Opening balance</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(account.openingBalance.toString())}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Current balance</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(account.currentBalance.toString())}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Status</p>
            <p className="mt-2">
              <Badge variant={account.isActive ? "secondary" : "outline"}>
                {account.isActive ? "Active" : "Inactive"}
              </Badge>
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Recent ledger entries</CardTitle>
          </CardHeader>
          <CardContent>
            {account.transactions.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No ledger entries for this account yet.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {account.transactions.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDate(entry.transactionDate)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{entry.reference}</TableCell>
                      <TableCell>
                        <p className="text-sm">{entry.description}</p>
                        <p className="text-xs text-muted-foreground">{titleCase(entry.type)}</p>
                      </TableCell>
                      <TableCell
                        className={`text-right tabular-nums ${Number(entry.amount) < 0 ? "text-red-600" : "text-emerald-600"}`}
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
            )}
          </CardContent>
        </Card>

        {canManage ? (
          <Card>
            <CardHeader>
              <CardTitle>Account settings</CardTitle>
            </CardHeader>
            <CardContent>
              <EditAccountForm
                account={{
                  id: account.id,
                  name: account.name,
                  type: account.type,
                  accountNumber: account.accountNumber,
                  bankName: account.bankName,
                  notes: account.notes,
                  isActive: account.isActive,
                }}
              />
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
