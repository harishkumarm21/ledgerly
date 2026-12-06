import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const ZERO = new Prisma.Decimal(0);

// All accounts of one user + computed balance
// balance = opening + income − expense − transfers out + transfers in
export async function getAccountsWithBalances(userId: string) {
  const [accounts, byAccountAndType, transfersIn] = await Promise.all([
    prisma.account.findMany({
      where: { userId },
      orderBy: [{ isArchived: "asc" }, { createdAt: "asc" }],
    }),
    // One row per (account, type) with the summed amount → SQL GROUP BY
    prisma.transaction.groupBy({
      by: ["accountId", "type"],
      where: { userId },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ["toAccountId"],
      where: { userId, type: "TRANSFER", toAccountId: { not: null } },
      _sum: { amount: true },
    }),
  ]);

  return accounts.map((account) => {
    let balance = account.openingBalance;

    for (const row of byAccountAndType) {
      if (row.accountId !== account.id) continue;
      const sum = row._sum.amount ?? ZERO;
      balance = row.type === "INCOME" ? balance.plus(sum) : balance.minus(sum); // EXPENSE + TRANSFER out
    }
    for (const row of transfersIn) {
      if (row.toAccountId === account.id) balance = balance.plus(row._sum.amount ?? ZERO);
    }

    return { ...account, balance };
  });
}

// One account, ONLY if it belongs to this user (ownership check in the query)
export function getAccount(userId: string, id: string) {
  return prisma.account.findFirst({ where: { id, userId } });
}
