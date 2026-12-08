import Link from "next/link";
import { ScrollText, Search } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { listAuditFilterOptions, listAuditLogs } from "@/modules/audit/queries";
import { PageHeader } from "@/components/dashboard/page-header";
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
import { formatDateTime } from "@/lib/dates";
import { titleCase } from "@/lib/format";

const actionTone: Record<string, "secondary" | "outline" | "destructive"> = {
  CREATE: "secondary",
  UPDATE: "outline",
  DELETE: "destructive",
  REVERSE: "destructive",
  LOGIN: "outline",
  LOGOUT: "outline",
  PASSWORD_CHANGE: "outline",
};

export const metadata = { title: "Audit logs" };

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    action?: string;
    entityType?: string;
    userId?: string;
    from?: string;
    to?: string;
    search?: string;
  }>;
}) {
  await requirePermission("audit.view");
  const filters = await searchParams;
  const [logs, options] = await Promise.all([
    listAuditLogs(filters),
    listAuditFilterOptions(),
  ]);

  return (
    <div>
      <PageHeader
        title="Audit trail"
        description="Append-only record of every mutation, login, and correction. Entries cannot be edited or deleted."
      />

      <form className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-7" action="/audit">
        <NativeSelect name="action" defaultValue={filters.action ?? ""}>
          <option value="">All actions</option>
          <option value="CREATE">Create</option>
          <option value="UPDATE">Update</option>
          <option value="REVERSE">Reverse</option>
          <option value="LOGIN">Login</option>
          <option value="LOGOUT">Logout</option>
          <option value="PASSWORD_CHANGE">Password change</option>
        </NativeSelect>
        <NativeSelect name="entityType" defaultValue={filters.entityType ?? ""}>
          <option value="">All entities</option>
          {options.entityTypes.map((type) => (
            <option key={type} value={type}>
              {titleCase(type)}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect name="userId" defaultValue={filters.userId ?? ""}>
          <option value="">All users</option>
          {options.users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </NativeSelect>
        <Input type="date" name="from" defaultValue={filters.from ?? ""} />
        <Input type="date" name="to" defaultValue={filters.to ?? ""} />
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="search"
            defaultValue={filters.search ?? ""}
            placeholder="Description or ID"
            className="pl-8"
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" variant="outline" className="flex-1">
            Filter
          </Button>
          <Button variant="ghost" render={<Link href="/audit" />}>
            Reset
          </Button>
        </div>
      </form>

      {logs.length === 0 ? (
        <EmptyState
          title="No audit entries found"
          description="Actions appear here as users record and correct business documents."
          action={<Button render={<Link href="/dashboard" />}>Back to dashboard</Button>}
        />
      ) : (
        <Card>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDateTime(log.createdAt)}
                    </TableCell>
                    <TableCell className="text-sm">
                      {log.user ? (
                        <>
                          <span>{log.user.name}</span>
                          <p className="text-xs text-muted-foreground">{log.user.email}</p>
                        </>
                      ) : (
                        <span className="text-muted-foreground">System</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={actionTone[log.action] ?? "outline"}>
                        {titleCase(log.action)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {titleCase(log.entityType)}
                      {log.entityId ? (
                        <p className="font-mono text-xs text-muted-foreground">
                          {log.entityId.slice(0, 12)}…
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="max-w-[320px] text-sm">{log.description}</TableCell>
                    <TableCell>
                      {log.before || log.after ? (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                            View
                          </summary>
                          <pre className="mt-2 max-w-[360px] overflow-auto rounded-md bg-muted p-2 text-[10px] leading-relaxed">
                            {JSON.stringify({ before: log.before, after: log.after }, null, 2)}
                          </pre>
                        </details>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <ScrollText className="size-3" />
        Showing the latest 300 entries for the selected filters.
      </p>
    </div>
  );
}
