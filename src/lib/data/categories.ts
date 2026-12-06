import "server-only";
import { prisma } from "@/lib/prisma";

// All categories with how many transactions + budgets use each one
export function getCategoriesWithCounts(userId: string) {
  return prisma.category.findMany({
    where: { userId },
    orderBy: [{ type: "asc" }, { name: "asc" }],
    include: { _count: { select: { transactions: true, budgets: true } } },
  });
}

export function getCategory(userId: string, id: string) {
  return prisma.category.findFirst({ where: { id, userId } });
}
