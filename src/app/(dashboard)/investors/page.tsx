import Link from "next/link";
import { Plus, Search, TrendingUp, Users } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { listInvestorsWithCapital, getCapitalSummary } from "@/modules/investors/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { formatMoney } from "@/lib/format";

export const metadata = { title: "Investors" };

export default async function InvestorsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const user = await requirePermission("investors.view");
  const { search } = await searchParams;
  const [investors, summary] = await Promise.all([
    listInvestorsWithCapital(search),
    getCapitalSummary(),
  ]);
  const canManage = user.permissions.includes("investors.manage");
  const canInvest = user.permissions.includes("investments.manage");

  return (
    <div>
      <PageHeader
        title="Investors"
        description="Track each investor's contributed capital and withdrawals separately."
        actions={
          canManage || canInvest ? (
            <>
              {canInvest ? (
                <Button variant="outline" render={<Link href="/investments/new" />}>
                  <TrendingUp className="size-4" />
                  Record investment
                </Button>
              ) : null}
              {canManage ? (
                <Button render={<Link href="/investors/new" />}>
                  <Plus className="size-4" />
                  New investor
                </Button>
              ) : null}
            </>
          ) : null
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Net investor capital</p>
            <p className="mt-1 text-2xl font-semibold">{formatMoney(summary.netCapital.toString())}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Lifetime investments</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(summary.contributions.toString())}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Lifetime withdrawals</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatMoney(summary.withdrawals.toString())}
            </p>
          </CardContent>
        </Card>
      </div>

      <form className="mb-4 flex max-w-sm items-center gap-2" action="/investors">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="search"
            defaultValue={search ?? ""}
            placeholder="Search name, code or phone"
            className="pl-8"
          />
        </div>
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {investors.length === 0 ? (
        <EmptyState
          title={search ? "No investors match your search" : "No investors yet"}
          description={
            search
              ? "Try a different name, code, or phone number."
              : "Add investors before recording capital contributions."
          }
          action={
            canManage ? (
              <Button render={<Link href="/investors/new" />}>
                <Users className="size-4" />
                Add investor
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
                  <TableHead>Investor</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead className="text-right">Capital balance</TableHead>
                  <TableHead className="text-right">Entries</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {investors.map((investor) => (
                  <TableRow key={investor.id}>
                    <TableCell>
                      <Link
                        href={`/investors/${investor.id}`}
                        className="font-medium hover:underline"
                      >
                        {investor.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{investor.code}</p>
                    </TableCell>
                    <TableCell>{investor.phone}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatMoney(investor.capital.toString())}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {investor._count.transactions}
                    </TableCell>
                    <TableCell>
                      <Badge variant={investor.status === "ACTIVE" ? "secondary" : "outline"}>
                        {investor.status === "ACTIVE" ? "Active" : "Inactive"}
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
