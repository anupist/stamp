import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/lib/auth";
import { LoginForm } from "@/modules/auth/components/login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  await connection();
  const session = await auth();
  if (session?.user) redirect("/dashboard");
  return <LoginForm />;
}
