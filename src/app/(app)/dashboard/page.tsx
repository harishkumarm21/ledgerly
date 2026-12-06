import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { Prisma } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth/current-user";
import { getAccountsWithBalances } from "@/lib/data/accounts";
import { getBudgetsForMonth } from "@/lib/data/budgets";
import { getMonthlyTotals, getRecentTransactions, getSpendingByCategory } from "@/lib/data/dashboard";
import { currentMonthString, formatDay, formatMonth, monthStart } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { CategoryIcon } from "@/lib/category-icons";
import { Routes } from "@/lib/routes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MonthlyChart } from "@/components/charts/monthly-chart";

export const metadata = { title: "Dashboard · Ledgerly" };

// Round up to a readable axis top: 63,200 → 80,000
function niceMax(n: number) {
  if (n <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 2.5, 4, 5, 10].map((m) => m * p).find((v) => v >= n)!;
}

export default async function DashboardPage() {
  const user = await requireUser();
  const month = currentMonthString();
  const money = (n: Prisma.Decimal | number) => formatMoney(n, user.currency);
  const compact = (n: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: user.currency, notation: "compact", maximumFractionDigits: 1 }).format(n);

  // Everything in parallel
  const [accounts, monthly, spending, recent, budgets] = await Promise.all([
    getAccountsWithBalances(user.id),
    getMonthlyTotals(user.id, 6),
    getSpendingByCategory(user.id),
    getRecentTransactions(user.id),
    getBudgetsForMonth(user.id, month),
  ]);

  const netWorth = accounts.filter((a) => !a.isArchived).reduce((s, a) => s.plus(a.balance), new Prisma.Decimal(0));
  const thisMonth = monthly[monthly.length - 1];
  const saved = thisMonth.income.minus(thisMonth.expense);
  const savingsRate = thisMonth.income.isZero() ? null : saved.div(thisMonth.income).times(100).toNumber();
  const alerts = budgets.rows.filter((b) => b.status !== "ok");

  const axisMax = niceMax(Math.max(...monthly.flatMap((m) => [m.income.toNumber(), m.expense.toNumber()])));
  const chartData = monthly.map((m) => ({
    label: new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(monthStart(m.month)),
    fullLabel: formatMonth(m.month),
    income: m.income.toNumber(),
    expense: m.expense.toNumber(),
    incomeText: money(m.income),
    expenseText: money(m.expense),
  }));

  const stats = [
    { label: "Net worth", value: money(netWorth), hint: `${accounts.filter((a) => !a.isArchived).length} accounts` },
    { label: `Income · ${formatMonth(month)}`, value: money(thisMonth.income), hint: "this month" },
    { label: `Spent · ${formatMonth(month)}`, value: money(thisMonth.expense), hint: "this month" },
    {
      label: "Saved this month",
      value: money(saved),
      hint: savingsRate === null ? "no income yet" : `${Math.round(savingsRate)}% of income`,
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Hi, {user.name} 👋</h1>

      {/* Headline numbers: stat tiles, not charts */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader><CardTitle className="text-sm font-normal text-muted-foreground">{s.label}</CardTitle></CardHeader>
            <CardContent>
              <p className="text-2xl font-bold tabular-nums">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {alerts.length > 0 && (
        <Card className="border-amber-300">
          <CardContent className="space-y-2 pt-6">
            {alerts.map((b) => (
              <p key={b.id} className="flex items-center gap-2 text-sm">
                <AlertTriangle className={`size-4 shrink-0 ${b.status === "over" ? "text-destructive" : "text-amber-600"}`} />
                <span>
                  <b>{b.category.name}</b>{" "}
                  {b.status === "over"
                    ? `is over budget by ${money(b.spent.minus(b.amount))}`
                    : `has used ${Math.round(b.percent)}% of its budget`}
                </span>
              </p>
            ))}
            <Link href={Routes.budgets} className="inline-flex items-center gap-1 text-sm underline">View budgets <ArrowRight className="size-3" /></Link>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle className="text-base">Income vs expense · last 6 months</CardTitle></CardHeader>
          <CardContent>
            <MonthlyChart
              data={chartData}
              axisMax={axisMax}
              axisLabels={[1, 0.75, 0.5, 0.25, 0].map((f) => compact(axisMax * f))}
            />
          </CardContent>
        </Card>

        {/* Ranked magnitudes → sorted horizontal bars, one hue; category colour only as an identity dot */}
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Spending by category · {formatMonth(month)}</CardTitle></CardHeader>
          <CardContent>
            {spending.rows.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No spending this month yet.</p>
            ) : (
              <ul className="space-y-3">
                {spending.rows.map((r) => {
                  const share = spending.total.isZero() ? 0 : r.total.div(spending.total).times(100).toNumber();
                  return (
                    <li key={r.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: r.color }}>
                            <CategoryIcon name={r.icon} className="size-3" />
                          </span>
                          <span className="truncate">{r.name}</span>
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {money(r.total)} <span className="text-xs text-muted-foreground">{Math.round(share)}%</span>
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-[#257de0] dark:bg-[#338ced]" style={{ width: `${share}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent transactions</CardTitle>
          <Link href={Routes.transactions} className="text-sm underline">View all</Link>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No transactions yet. <Link href={Routes.newTransaction} className="underline">Add your first one</Link>.
            </p>
          ) : (
            <ul className="divide-y">
              {recent.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-white" style={t.category ? { backgroundColor: t.category.color } : undefined}>
                      {t.type === "TRANSFER" ? <ArrowRight className="size-3.5 text-muted-foreground" /> : <CategoryIcon name={t.category?.icon ?? "tag"} className="size-3.5" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{t.type === "TRANSFER" ? `${t.account.name} → ${t.toAccount?.name}` : (t.category?.name ?? "Uncategorised")}</span>
                      <span className="block text-xs text-muted-foreground">{formatDay(t.date)}{t.note ? ` · ${t.note}` : ""}</span>
                    </span>
                  </span>
                  <span className={`shrink-0 font-semibold tabular-nums ${t.type === "INCOME" ? "text-green-600" : t.type === "EXPENSE" ? "text-destructive" : "text-muted-foreground"}`}>
                    {t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}{money(t.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
