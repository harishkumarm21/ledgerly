import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { addMonths, monthStart } from "@/lib/dates";

export type BudgetStatus = "ok" | "warning" | "over";

// Budgets of one month + how much was spent in each category that month
export async function getBudgetsForMonth(userId: string, month: string) {
  const from = monthStart(month);
  const to = monthStart(addMonths(month, 1)); // exclusive upper bound

  const budgets = await prisma.budget.findMany({
    where: { userId, month: from },
    include: { category: { select: { name: true, color: true, icon: true } } },
    orderBy: { category: { name: "asc" } },
  });

  const spentRows = budgets.length
    ? await prisma.transaction.groupBy({
        by: ["categoryId"],
        where: {
          userId,
          type: "EXPENSE",
          categoryId: { in: budgets.map((b) => b.categoryId) },
          date: { gte: from, lt: to },
        },
        _sum: { amount: true },
      })
    : [];

  const rows = budgets.map((b) => {
    const spent = spentRows.find((r) => r.categoryId === b.categoryId)?._sum.amount ?? new Prisma.Decimal(0);
    const percent = b.amount.isZero() ? 0 : spent.div(b.amount).times(100).toNumber();
    const status: BudgetStatus = percent > 100 ? "over" : percent >= 80 ? "warning" : "ok";
    return { ...b, spent, remaining: b.amount.minus(spent), percent, status };
  });

  const totalBudget = rows.reduce((s, r) => s.plus(r.amount), new Prisma.Decimal(0));
  const totalSpent = rows.reduce((s, r) => s.plus(r.spent), new Prisma.Decimal(0));

  return { rows, totalBudget, totalSpent };
}

// Expense categories that don't have a budget yet in this month (for the "add" form)
export function getUnbudgetedCategories(userId: string, month: string) {
  return prisma.category.findMany({
    where: {
      userId,
      type: "EXPENSE",
      budgets: { none: { month: monthStart(month) } }, // relation filter
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}
