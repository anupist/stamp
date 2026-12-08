import { requireUser } from "@/lib/session";
import { AppShell } from "@/components/dashboard/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  return (
    <AppShell
      user={{
        name: user.name,
        email: user.email,
        roleLabel: user.roleLabel,
        permissions: user.permissions,
      }}
    >
      {children}
    </AppShell>
  );
}
