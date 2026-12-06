import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { parseDay } from "@/lib/dates";
import { PAGE_SIZE, type TransactionFilters } from "@/lib/validations/transaction";

// Filters → Prisma where. Always starts from userId.
export function buildWhere(userId: string, f: TransactionFilters): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = { userId };

  if (f.type) where.type = f.type;
  if (f.accountId) where.OR = [{ accountId: f.accountId }, { toAccountId: f.accountId }];
  if (f.categoryId) where.categoryId = f.categoryId === "none" ? null : f.categoryId;
  if (f.q) where.note = { contains: f.q, mode: "insensitive" };
  if (f.from || f.to) {
    where.date = {
      ...(f.from && { gte: parseDay(f.from) }),
      ...(f.to && { lte: parseDay(f.to) }),
    };
  }
  return where;
}

export async function listTransactions(userId: string, filters: TransactionFilters) {
  const where = buildWhere(userId, filters);

  const [items, total, sums] = await Promise.all([
    prisma.transaction.findMany({
      where,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (filters.page - 1) * PAGE_SIZE, // offset pagination
      take: PAGE_SIZE,
      include: {
        account: { select: { name: true } },
        toAccount: { select: { name: true } },
        category: { select: { name: true, color: true, icon: true } },
      },
    }),
    prisma.transaction.count({ where }),
    prisma.transaction.groupBy({ by: ["type"], where, _sum: { amount: true } }),
  ]);

  const sumOf = (type: string) => sums.find((s) => s.type === type)?._sum.amount ?? new Prisma.Decimal(0);

  return {
    items,
    total,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    income: sumOf("INCOME"),
    expense: sumOf("EXPENSE"),
  };
}

export function getTransaction(userId: string, id: string) {
  return prisma.transaction.findFirst({ where: { id, userId } });
}

// Dropdown data for forms and filters
export async function getTransactionOptions(userId: string) {
  const [accounts, categories] = await Promise.all([
    prisma.account.findMany({
      where: { userId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, isArchived: true },
    }),
    prisma.category.findMany({
      where: { userId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, type: true },
    }),
  ]);
  return { accounts, categories };
}

// Every matching row (no pagination) for CSV export, capped for safety
export function listForExport(userId: string, filters: TransactionFilters, limit = 10_000) {
  return prisma.transaction.findMany({
    where: buildWhere(userId, filters),
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: limit,
    include: {
      account: { select: { name: true } },
      toAccount: { select: { name: true } },
      category: { select: { name: true } },
    },
  });
}
