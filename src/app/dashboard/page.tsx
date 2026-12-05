import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { logout } from "../(auth)/logout/action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VerifyEmailBanner } from "@/components/verify-email-banner";

export const metadata = { title: "Dashboard - Ledgerly" };
export default async function DashboardPage() {
  const user = await requireUser();

  const [accounts, categories, transactions] = await Promise.all([
    prisma.account.count({ where: { userId: user.id } }),
    prisma.category.count({ where: { userId: user.id } }),
    prisma.transaction.count({ where: { userId: user.id } }),
  ]);

  return (
    <main className="mx-auto space-y-6 p-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Hii, {user.name} 👋</h1>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
        <form action={logout}>
          <Button type="submit" variant={"outline"}>
            log out
          </Button>
        </form>
      </header>
      {!user.emailVerified && <VerifyEmailBanner email={user.email} />}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Accounts", value: accounts },
          { label: "Category", value: categories },
          { label: "Transaction", value: transactions },
        ].map((stats) => (
          <Card key={stats.label}>
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground">
                {stats.label}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-bold">
              {stats.value}
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
}
