import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { getUser, listRoles } from "@/modules/users/queries";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/dates";
import { EditUserForm } from "@/modules/users/components/edit-user-form";
import { ResetPasswordButton } from "@/modules/users/components/reset-password-button";

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requirePermission("users.manage");
  const { id } = await params;
  const [user, roles] = await Promise.all([getUser(id), listRoles()]);
  if (!user) notFound();

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={user.name}
        description={`${user.email} · ${user.role.label}`}
        actions={
          <>
            <Button variant="outline" render={<Link href="/users" />}>
              <ArrowLeft className="size-4" />
              All users
            </Button>
            <ResetPasswordButton userId={user.id} email={user.email} />
          </>
        }
      />

      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader>
            <CardTitle>User settings</CardTitle>
          </CardHeader>
          <CardContent>
            <EditUserForm
              user={{
                id: user.id,
                name: user.name,
                email: user.email,
                roleId: user.roleId,
                isActive: user.isActive,
              }}
              roles={roles.map((role) => ({ id: role.id, name: role.name, label: role.label }))}
              isSelf={user.id === actor.id}
            />
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Access summary</CardTitle>
            <CardDescription>Role permissions are enforced on the server.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Status</span>
              <Badge variant={user.isActive ? "secondary" : "outline"}>
                {user.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Role</span>
              <span>{user.role.label}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Last login</span>
              <span>{user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never"}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Created</span>
              <span>{formatDateTime(user.createdAt)}</span>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3 text-xs">
              <p className="font-medium">Effective permissions</p>
              <p className="mt-1 text-muted-foreground">
                {roles.find((role) => role.id === user.roleId)?.permissions.length ?? 0} permissions
                granted by the {user.role.label} role.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
