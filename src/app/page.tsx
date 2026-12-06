import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";

export default async function Home() {
  if (await getCurrentUser()) redirect(Routes.dashboard);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-muted/40 px-4 text-center">
      <h1 className="text-4xl font-bold tracking-tight">Ledgerly</h1>
      <p className="max-w-md text-muted-foreground">
        Track accounts, spending and budgets in one place. Your data stays private to your account.
      </p>
      <div className="flex gap-3">
        <Button asChild size="lg"><Link href={Routes.register}>Get started</Link></Button>
        <Button asChild size="lg" variant="outline"><Link href={Routes.login}>Log in</Link></Button>
      </div>
    </main>
  );
}
