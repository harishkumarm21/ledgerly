import Link from "next/link";
import { Prisma } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth/current-user";
import { getAccountsWithBalances } from "@/lib/data/accounts";
import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/money";
import { Routes } from "@/lib/routes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Dashboard · Ledgerly" };

export default async function DashboardPage() {
  const user = await requireUser();

  const [accounts, categories, transactions] = await Promise.all([
    getAccountsWithBalances(user.id),
    prisma.category.count({ where: { userId: user.id } }),
    prisma.transaction.count({ where: { userId: user.id } }),
  ]);

  const active = accounts.filter((a) => !a.isArchived);
  const netWorth = active.reduce((sum, a) => sum.plus(a.balance), new Prisma.Decimal(0));

  const stats = [
    { label: "Net worth", value: formatMoney(netWorth, user.currency), href: Routes.accounts },
    { label: "Accounts", value: String(active.length), href: Routes.accounts },
    { label: "Categories", value: String(categories), href: Routes.categories },
    { label: "Transactions", value: String(transactions), href: Routes.transactions },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Hi, {user.name} 👋</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href}>
            <Card className="transition-colors hover:bg-muted/50">
              <CardHeader>
                <CardTitle className="text-sm font-normal text-muted-foreground">{s.label}</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">{s.value}</CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
