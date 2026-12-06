import Link from "next/link";
import { Plus } from "lucide-react";
import { Prisma } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth/current-user";
import { getAccountsWithBalances } from "@/lib/data/accounts";
import { formatMoney } from "@/lib/money";
import { ACCOUNT_TYPE_LABELS } from "@/lib/validations/account";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AccountRowActions } from "./account-row-actions";

export const metadata = { title: "Accounts · Ledgerly" };

export default async function AccountsPage() {
  const user = await requireUser();
  const accounts = await getAccountsWithBalances(user.id);

  const active = accounts.filter((a) => !a.isArchived);
  const archived = accounts.filter((a) => a.isArchived);
  const netWorth = active.reduce((sum, a) => sum.plus(a.balance), new Prisma.Decimal(0));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Accounts</h1>
          <p className="text-sm text-muted-foreground">
            Net worth: <span className="font-semibold text-foreground">{formatMoney(netWorth, user.currency)}</span>
          </p>
        </div>
        <Button asChild>
          <Link href={Routes.newAccount}><Plus /> New account</Link>
        </Button>
      </div>

      {active.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No accounts yet. Add your bank account, cash or credit card to start tracking.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((a) => (
            <Card key={a.id}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2 text-base">
                  <span className="truncate">{a.name}</span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                    {ACCOUNT_TYPE_LABELS[a.type]}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className={`text-2xl font-bold ${a.balance.isNegative() ? "text-destructive" : ""}`}>
                  {formatMoney(a.balance, user.currency)}
                </p>
                <AccountRowActions id={a.id} isArchived={false} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {archived.length > 0 && (
        <details className="rounded-lg border bg-background p-4">
          <summary className="cursor-pointer text-sm font-medium">Archived ({archived.length})</summary>
          <ul className="mt-3 divide-y">
            {archived.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium">{a.name}</p>
                  <p className="text-sm text-muted-foreground">{formatMoney(a.balance, user.currency)}</p>
                </div>
                <AccountRowActions id={a.id} isArchived />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
