import Link from "next/link";
import { ShieldCheck, UserPlus } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { listRoles, listUsers } from "@/modules/users/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { CreateUserForm } from "@/modules/users/components/create-user-form";
import { ResetPasswordButton } from "@/modules/users/components/reset-password-button";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  const actor = await requirePermission("users.manage");
  const [users, roles] = await Promise.all([listUsers(), listRoles()]);

  return (
    <div>
      <PageHeader
        title="Users & roles"
        description="Access is role-based. Every user action is audited; deactivation keeps history intact."
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Team members</CardTitle>
              <CardDescription>{users.length} user accounts</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last login</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <Link href={`/users/${user.id}`} className="font-medium hover:underline">
                          {user.name}
                          {user.id === actor.id ? (
                            <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                          ) : null}
                        </Link>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{user.role.label}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={user.isActive ? "secondary" : "outline"}>
                          {user.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never"}
                      </TableCell>
                      <TableCell className="text-right">
                        <ResetPasswordButton userId={user.id} email={user.email} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Roles & permissions</CardTitle>
              <CardDescription>
                Permissions are loaded from the database on every request.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {roles.map((role) => (
                <div key={role.id} className="rounded-lg border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="size-4 text-muted-foreground" />
                      <span className="font-medium">{role.label}</span>
                      <span className="font-mono text-xs text-muted-foreground">{role.name}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {role.permissions.length} permissions · {role._count.users} users
                    </span>
                  </div>
                  {role.description ? (
                    <p className="mt-1 text-xs text-muted-foreground">{role.description}</p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {role.permissions
                      .map((entry) => entry.permission.key)
                      .sort()
                      .map((key) => (
                        <Badge key={key} variant="outline" className="font-mono text-[10px]">
                          {key}
                        </Badge>
                      ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="size-4" />
              Add user
            </CardTitle>
            <CardDescription>Create a login and assign a role.</CardDescription>
          </CardHeader>
          <CardContent>
            <CreateUserForm
              roles={roles.map((role) => ({ id: role.id, name: role.name, label: role.label }))}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
