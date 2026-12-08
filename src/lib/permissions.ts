export const PERMISSIONS = [
  { key: "dashboard.view", label: "View dashboard", group: "Dashboard" },
  { key: "investors.view", label: "View investors", group: "Investors" },
  { key: "investors.manage", label: "Manage investors", group: "Investors" },
  { key: "investments.view", label: "View investments", group: "Investments" },
  { key: "investments.manage", label: "Manage investments", group: "Investments" },
  { key: "accounts.view", label: "View accounts", group: "Accounts" },
  { key: "accounts.manage", label: "Manage accounts", group: "Accounts" },
  { key: "stamps.view", label: "View stamp categories", group: "Inventory" },
  { key: "stamps.manage", label: "Manage stamp categories", group: "Inventory" },
  { key: "inventory.view", label: "View inventory", group: "Inventory" },
  { key: "inventory.manage", label: "Manage inventory adjustments", group: "Inventory" },
  { key: "purchases.view", label: "View purchases", group: "Purchases" },
  { key: "purchases.manage", label: "Manage purchases", group: "Purchases" },
  { key: "sales.view", label: "View sales", group: "Sales" },
  { key: "sales.manage", label: "Manage sales", group: "Sales" },
  { key: "expenses.view", label: "View expenses", group: "Expenses" },
  { key: "expenses.manage", label: "Manage expenses", group: "Expenses" },
  { key: "ledger.view", label: "View financial ledger", group: "Accounting" },
  { key: "reports.view", label: "View reports", group: "Reports" },
  { key: "audit.view", label: "View audit logs", group: "Administration" },
  { key: "users.manage", label: "Manage users and roles", group: "Administration" },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

const ALL = PERMISSIONS.map((permission) => permission.key);
const VIEW_ONLY = PERMISSIONS.filter((permission) => permission.key.endsWith(".view")).map(
  (permission) => permission.key,
);

const ACCOUNTANT: PermissionKey[] = [
  "dashboard.view",
  "investors.view",
  "investors.manage",
  "investments.view",
  "investments.manage",
  "accounts.view",
  "accounts.manage",
  "stamps.view",
  "stamps.manage",
  "inventory.view",
  "inventory.manage",
  "purchases.view",
  "purchases.manage",
  "sales.view",
  "sales.manage",
  "expenses.view",
  "expenses.manage",
  "ledger.view",
  "reports.view",
  "audit.view",
];

const MANAGER: PermissionKey[] = [
  ...ACCOUNTANT,
];

export const ROLE_DEFINITIONS = [
  {
    name: "ADMIN",
    label: "Administrator",
    description: "Full access including user management.",
    permissions: ALL,
    isSystem: true,
  },
  {
    name: "MANAGER",
    label: "Manager",
    description: "Full operational access, reports, and audit review.",
    permissions: MANAGER,
    isSystem: true,
  },
  {
    name: "ACCOUNTANT",
    label: "Accountant",
    description: "Day-to-day bookkeeping and reporting.",
    permissions: ACCOUNTANT,
    isSystem: true,
  },
  {
    name: "VIEWER",
    label: "Viewer",
    description: "Read-only access to business data.",
    permissions: VIEW_ONLY,
    isSystem: true,
  },
] as const;

export function can(permissionKeys: string[], permission: PermissionKey | string): boolean {
  return permissionKeys.includes(permission);
}
