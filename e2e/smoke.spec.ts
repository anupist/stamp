import { expect, test } from "@playwright/test";

const email = process.env.E2E_EMAIL ?? "admin@stampbusiness.local";
const password = process.env.E2E_PASSWORD ?? "Admin@12345";

test("administrator signs in and opens every module", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: /welcome/i })).toBeVisible();

  const routes: Array<{ path: string; heading: RegExp }> = [
    { path: "/investors", heading: /investors/i },
    { path: "/investments", heading: /investments/i },
    { path: "/accounts", heading: /accounts/i },
    { path: "/stamps", heading: /stamp/i },
    { path: "/inventory", heading: /inventory/i },
    { path: "/purchases", heading: /purchase/i },
    { path: "/sales", heading: /sales/i },
    { path: "/expenses", heading: /expense/i },
    { path: "/ledger", heading: /ledger/i },
    { path: "/reports", heading: /reports/i },
    { path: "/audit", heading: /audit/i },
    { path: "/users", heading: /users/i },
    { path: "/profile", heading: /my profile/i },
  ];

  for (const route of routes) {
    const response = await page.goto(route.path);
    expect(response?.status(), `${route.path} should respond with 200`).toBe(200);
    await expect(page.getByRole("heading", { name: route.heading }).first()).toBeVisible();
  }
});

test("signed-out visitors are redirected to the login page", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText("Sign in to your workspace")).toBeVisible();
});
