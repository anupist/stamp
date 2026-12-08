import {
  BarChart3,
  BookOpen,
  Boxes,
  LayoutDashboard,
  Receipt,
  ScrollText,
  Settings,
  ShoppingCart,
  Stamp,
  TrendingUp,
  Users,
  Wallet,
  BadgeDollarSign,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  permission: string;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "dashboard.view" },
    ],
  },
  {
    label: "Capital",
    items: [
      { label: "Investors", href: "/investors", icon: Users, permission: "investors.view" },
      { label: "Investments", href: "/investments", icon: TrendingUp, permission: "investments.view" },
    ],
  },
  {
    label: "Finance",
    items: [
      { label: "Accounts", href: "/accounts", icon: Wallet, permission: "accounts.view" },
      { label: "Expenses", href: "/expenses", icon: Receipt, permission: "expenses.view" },
      { label: "Ledger", href: "/ledger", icon: BookOpen, permission: "ledger.view" },
    ],
  },
  {
    label: "Inventory & Trading",
    items: [
      { label: "Stamp Categories", href: "/stamps", icon: Stamp, permission: "stamps.view" },
      { label: "Inventory", href: "/inventory", icon: Boxes, permission: "inventory.view" },
      { label: "Purchases", href: "/purchases", icon: ShoppingCart, permission: "purchases.view" },
      { label: "Sales", href: "/sales", icon: BadgeDollarSign, permission: "sales.view" },
    ],
  },
  {
    label: "Insights",
    items: [
      { label: "Reports", href: "/reports", icon: BarChart3, permission: "reports.view" },
      { label: "Audit Logs", href: "/audit", icon: ScrollText, permission: "audit.view" },
    ],
  },
  {
    label: "Administration",
    items: [
      { label: "Users", href: "/users", icon: Settings, permission: "users.manage" },
    ],
  },
];

export function visibleNavGroups(permissions: string[]): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => permissions.includes(item.permission)),
  })).filter((group) => group.items.length > 0);
}

export function pageTitleFor(pathname: string): string {
  if (pathname === "/profile") return "My profile";
  const allItems = NAV_GROUPS.flatMap((group) => group.items);
  const exact = allItems.find((item) => item.href === pathname);
  if (exact) return exact.label;
  const prefix = allItems
    .filter((item) => pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return prefix?.label ?? "Stamp Business";
}
