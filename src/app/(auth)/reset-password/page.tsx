import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isOneTimeTokenValid } from "@/lib/auth/tokens";
import { Routes } from "@/lib/routes";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata = {
  title: "Reset password · Ledgerly",
  referrer: "no-referrer" as const,   // never leak ?token=... to other sites
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const valid = token ? await isOneTimeTokenValid(token, "RESET_PASSWORD") : false;

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Set a new password</CardTitle>
          <CardDescription>
            {valid ? "Choose a strong password you don't use anywhere else." : "This link can't be used."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {valid && token ? (
            <ResetPasswordForm token={token} />
          ) : (
            <div className="space-y-4 text-sm">
              <p className="rounded-md bg-destructive/10 p-3 text-destructive">
                This reset link is invalid or has expired. Links work once and last 1 hour.
              </p>
              <Link href={Routes.forgotPassword} className="block text-center underline">
                Request a new link
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}