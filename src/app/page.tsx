import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";

export default async function Home({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  if (await getCurrentUser()) redirect(Routes.dashboard);
  const { deleted } = await searchParams;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-muted/40 px-4 text-center">
      {deleted && (
        <p className="rounded-md bg-muted px-4 py-2 text-sm text-muted-foreground" role="status">
          Your account and all its data have been deleted.
        </p>
      )}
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
