import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { getBudgetsForMonth, getUnbudgetedCategories } from "@/lib/data/budgets";
import { parseMonth } from "@/lib/validations/budget";
import { addMonths, formatMonth } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BudgetForm } from "./budget-form";
import { BudgetRow } from "./budget-row";
import { CopyPreviousButton } from "./copy-button";

export const metadata = { title: "Budgets · Ledgerly" };

type Props = { searchParams: Promise<{ month?: string | string[] }> };

export default async function BudgetsPage({ searchParams }: Props) {
  const user = await requireUser();
  const month = parseMonth((await searchParams).month);

  const [{ rows, totalBudget, totalSpent }, unbudgeted] = await Promise.all([
    getBudgetsForMonth(user.id, month),
    getUnbudgetedCategories(user.id, month),
  ]);

  const money = (n: Parameters<typeof formatMoney>[0]) => formatMoney(n, user.currency);
  const overCount = rows.filter((r) => r.status === "over").length;
  const totalPercent = totalBudget.isZero() ? 0 : Math.min(totalSpent.div(totalBudget).times(100).toNumber(), 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Budgets</h1>
          <p className="text-sm text-muted-foreground">Monthly spending limits per expense category.</p>
        </div>
        <div className="flex items-center gap-1">
          <Button asChild size="icon-sm" variant="outline" aria-label="Previous month">
            <Link href={`${Routes.budgets}?month=${addMonths(month, -1)}`}><ChevronLeft /></Link>
          </Button>
          <span className="w-36 text-center font-medium">{formatMonth(month)}</span>
          <Button asChild size="icon-sm" variant="outline" aria-label="Next month">
            <Link href={`${Routes.budgets}?month=${addMonths(month, 1)}`}><ChevronRight /></Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-2 pt-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm text-muted-foreground">Spent this month</p>
              <p className="text-2xl font-bold">
                {money(totalSpent)} <span className="text-base font-normal text-muted-foreground">of {money(totalBudget)}</span>
              </p>
            </div>
            {overCount > 0 && (
              <p className="rounded-full bg-destructive/10 px-3 py-1 text-sm text-destructive">
                {overCount} categor{overCount === 1 ? "y" : "ies"} over budget
              </p>
            )}
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary" style={{ width: `${totalPercent}%` }} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Categories</CardTitle>
          <CopyPreviousButton month={month} />
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No budgets for {formatMonth(month)}. Add one below or copy last month&apos;s.
            </p>
          ) : (
            <ul className="divide-y">
              {rows.map((r) => (
                <BudgetRow
                  key={r.id}
                  id={r.id}
                  category={r.category}
                  amount={r.amount.toString()}
                  amountLabel={money(r.amount)}
                  spentLabel={money(r.spent)}
                  remainingLabel={money(r.status === "over" ? r.spent.minus(r.amount) : r.remaining)}
                  percent={r.percent}
                  status={r.status}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Add a budget</CardTitle></CardHeader>
        <CardContent>
          <BudgetForm key={month} month={month} categories={unbudgeted} />
        </CardContent>
      </Card>
    </div>
  );
}
