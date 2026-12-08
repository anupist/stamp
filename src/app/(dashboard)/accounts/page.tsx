import Link from "next/link";
import { ArrowLeftRight, Plus, Wallet } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { listAccounts } from "@/modules/accounts/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

export const metadata = { title: "Accounts" };

export default async function AccountsPage() {
  const user = await requirePermission("accounts.view");
  const accounts = await listAccounts();
  const canManage = user.permissions.includes("accounts.manage");

  const total = accounts
    .filter((account) => account.isActive)
    .reduce((sum, account) => sum + Number(account.currentBalance), 0);

  return (
    <div>
      <PageHeader
        title="Financial accounts"
        description="Cash, bank, and mobile banking balances. Every ledger posting is atomic and audited."
        actions={
          canManage ? (
            <>
              <Button variant="outline" render={<Link href="/accounts/transfer" />}>
                <ArrowLeftRight className="size-4" />
                Transfer
              </Button>
              <Button render={<Link href="/accounts/new" />}>
                <Plus className="size-4" />
                New account
              </Button>
            </>
          ) : null
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Total active balance</p>
            <p className="mt-1 text-2xl font-semibold">{formatMoney(total)}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Active accounts</p>
            <p className="mt-1 text-2xl font-semibold">
              {accounts.filter((account) => account.isActive).length}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Ledger entries</p>
            <p className="mt-1 text-2xl font-semibold">
              {accounts.reduce((sum, account) => sum + account._count.transactions, 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {accounts.length === 0 ? (
        <EmptyState
          title="No financial accounts yet"
          description="Create a cash or bank account before recording investor capital or purchases."
          action={
            canManage ? (
              <Button render={<Link href="/accounts/new" />}>
                <Wallet className="size-4" />
                Create account
              </Button>
            ) : null
          }
        />
      ) : (
        <Card>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Account</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Opening</TableHead>
                  <TableHead className="text-right">Current</TableHead>
                  <TableHead className="text-right">Entries</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((account) => (
                  <TableRow key={account.id}>
                    <TableCell>
                      <Link href={`/accounts/${account.id}`} className="font-medium hover:underline">
                        {account.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{account.code}</p>
                    </TableCell>
                    <TableCell>{titleCase(account.type)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(account.openingBalance.toString())}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatMoney(account.currentBalance.toString())}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {account._count.transactions}
                    </TableCell>
                    <TableCell>
                      <Badge variant={account.isActive ? "secondary" : "outline"}>
                        {account.isActive ? "Active" : "Inactive"}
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
