import { Repeat } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { getTransactionOptions } from "@/lib/data/transactions";
import { formatDay, todayString } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { FREQUENCY_LABELS } from "@/lib/validations/recurring";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RecurringForm } from "./recurring-form";
import { RuleActions, RunNowButton } from "./rule-actions";

export const metadata = { title: "Recurring · Ledgerly" };

export default async function RecurringPage() {
  const user = await requireUser();
  const [rules, { accounts, categories }] = await Promise.all([
    prisma.recurringRule.findMany({
      where: { userId: user.id },
      orderBy: [{ isActive: "desc" }, { nextDate: "asc" }],
      include: {
        account: { select: { name: true } },
        toAccount: { select: { name: true } },
        category: { select: { name: true } },
        _count: { select: { transactions: true } },
      },
    }),
    getTransactionOptions(user.id),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Recurring</h1>
        <p className="text-sm text-muted-foreground">Rent, salary, subscriptions: added automatically every day at 6:00 AM IST.</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Your rules</CardTitle>
          <RunNowButton />
        </CardHeader>
        <CardContent>
          {rules.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No recurring transactions yet.</p>
          ) : (
            <ul className="divide-y">
              {rules.map((r) => (
                <li key={r.id} className={`flex flex-wrap items-center justify-between gap-3 py-3 ${r.isActive ? "" : "opacity-60"}`}>
                  <div className="flex min-w-0 items-center gap-3">
                    <Repeat className="size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {r.type === "TRANSFER" ? `${r.account.name} → ${r.toAccount?.name}` : (r.category?.name ?? "Uncategorised")}
                        {r.note && <span className="font-normal text-muted-foreground"> · {r.note}</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatMoney(r.amount, user.currency)} · {FREQUENCY_LABELS[r.frequency].toLowerCase()} ·{" "}
                        {r.isActive ? `next ${formatDay(r.nextDate)}` : "paused"}
                        {r.endDate && ` · until ${formatDay(r.endDate)}`} · created {r._count.transactions}
                      </p>
                    </div>
                  </div>
                  <RuleActions id={r.id} isActive={r.isActive} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="text-base">New recurring transaction</CardTitle>
          <CardDescription>A first date today or in the past creates the missed transactions immediately.</CardDescription>
        </CardHeader>
        <CardContent>
          <RecurringForm
            accounts={accounts.filter((a) => !a.isArchived)}
            categories={categories}
            defaultDate={todayString()}
          />
        </CardContent>
      </Card>
    </div>
  );
}
