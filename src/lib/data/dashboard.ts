import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { addMonths, currentMonthString, monthStart } from "@/lib/dates";

const ZERO = new Prisma.Decimal(0);

// Income + expense per month for the last `count` months (oldest → newest)
export async function getMonthlyTotals(userId: string, count = 6) {
  const current = currentMonthString();
  const months = Array.from({ length: count }, (_, i) => addMonths(current, i - (count - 1)));
  const from = monthStart(months[0]);

  // Raw SQL because Prisma's groupBy can't group by "month of a date".
  // Tagged template → values become $1, $2 parameters (safe from SQL injection).
  const rows = await prisma.$queryRaw<{ month: string; type: string; total: string }[]>`
    SELECT to_char(date_trunc('month', "date"), 'YYYY-MM') AS month,
           "type"::text AS type,
           SUM("amount")::text AS total
    FROM "transactions"
    WHERE "userId" = ${userId}
      AND "type" IN ('INCOME', 'EXPENSE')
      AND "date" >= ${from}
    GROUP BY 1, 2
  `;

  return months.map((month) => {
    const find = (type: string) => {
      const row = rows.find((r) => r.month === month && r.type === type);
      return row ? new Prisma.Decimal(row.total) : ZERO;
    };
    return { month, income: find("INCOME"), expense: find("EXPENSE") };
  });
}

// This month's spending per category, biggest first; the tail folded into "Other"
export async function getSpendingByCategory(userId: string, top = 6) {
  const month = currentMonthString();
  const grouped = await prisma.transaction.groupBy({
    by: ["categoryId"],
    where: {
      userId,
      type: "EXPENSE",
      date: { gte: monthStart(month), lt: monthStart(addMonths(month, 1)) },
    },
    _sum: { amount: true },
  });

  const categories = await prisma.category.findMany({
    where: { userId, id: { in: grouped.flatMap((g) => (g.categoryId ? [g.categoryId] : [])) } },
    select: { id: true, name: true, color: true, icon: true },
  });

  const rows = grouped
    .map((g) => {
      const c = categories.find((x) => x.id === g.categoryId);
      return {
        id: g.categoryId ?? "none",
        name: c?.name ?? "Uncategorised",
        color: c?.color ?? "#94a3b8",
        icon: c?.icon ?? "tag",
        total: g._sum.amount ?? ZERO,
      };
    })
    .sort((a, b) => b.total.comparedTo(a.total));

  const total = rows.reduce((s, r) => s.plus(r.total), ZERO);
  if (rows.length <= top) return { rows, total };

  const rest = rows.slice(top - 1);
  const other = {
    id: "other", name: `Other (${rest.length})`, color: "#94a3b8", icon: "tag",
    total: rest.reduce((s, r) => s.plus(r.total), ZERO),
  };
  return { rows: [...rows.slice(0, top - 1), other], total };
}

export function getRecentTransactions(userId: string, take = 5) {
  return prisma.transaction.findMany({
    where: { userId },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take,
    include: {
      account: { select: { name: true } },
      toAccount: { select: { name: true } },
      category: { select: { name: true, color: true, icon: true } },
    },
  });
}
