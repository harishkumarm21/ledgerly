import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "./login-form";
import { getCurrentUser } from "@/lib/auth/current-user";
import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    registered?: string;
    verified?: string;
    verify?: string;
    reset?: string;
  }>;
}) {
  if (await getCurrentUser()) redirect(Routes.dashboard);
  const { registered, verified, verify, reset } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Welcome Back</CardTitle>
          <CardDescription>Log in to your ledger account</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {registered && (
            <p className="rounded-md bg-green-500/10 p-2 text-sm text-green-700">
              Account created. Check your email to verify it, then log in.
            </p>
          )}
          {verified && (
            <p className="rounded-md bg-green-500/10 p-2 text-sm text-green-700">
              Email verified. You can log in.
            </p>
          )}
          {verify === "invalid" && (
            <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">
              That verification link is invalid or expired. Log in to request a
              new one.
            </p>
          )}
          {reset && (
            <p className="rounded-md bg-green-500/10 p-2 text-sm text-green-700">
              Password updated. Log in with your new password.
            </p>
          )}
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
