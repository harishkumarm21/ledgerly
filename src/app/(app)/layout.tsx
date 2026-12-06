import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { logout } from "@/app/(auth)/logout/action";
import { AppNav } from "@/components/app-nav";
import { VerifyEmailBanner } from "@/components/verify-email-banner";
import { Button } from "@/components/ui/button";
import { Routes } from "@/lib/routes";

// Wraps every page inside (app)/: one auth check + shared sidebar and header
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="min-h-screen bg-muted/30 md:grid md:grid-cols-[220px_1fr]">
      <aside className="border-b bg-background p-4 md:min-h-screen md:border-r md:border-b-0">
        <Link href={Routes.dashboard} className="mb-4 block text-lg font-bold">
          Ledgerly
        </Link>
        <AppNav />
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between border-b bg-background px-6 py-3">
          <div className="text-sm">
            <p className="font-medium">{user.name}</p>
            <p className="text-muted-foreground">{user.email}</p>
          </div>
          <form action={logout}>
            <Button type="submit" variant="outline" size="sm">
              Log out
            </Button>
          </form>
        </header>

        <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
          {!user.emailVerified && <VerifyEmailBanner email={user.email} />}
          {children}
        </main>
      </div>
    </div>
  );
}
