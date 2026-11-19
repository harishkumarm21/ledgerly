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
  searchParams: Promise<{ registered?: string }>;
}) {
  if (await getCurrentUser()) redirect(Routes.dashboard);
  const { registered } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Welcome Back</CardTitle>
          <CardDescription>Log in to your ledger account</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {registered && (
            <p className="rounded-md bg-green-50 p-2 text-green-700">
              ✅ Account created. Please log in.
            </p>
          )}
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
