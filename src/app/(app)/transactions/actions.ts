"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createAction } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { requireUser } from "@/lib/auth/current-user";
import { parseDay } from "@/lib/dates";
import { transactionSchema, updateTransactionSchema, type TransactionInput } from "@/lib/validations/transaction";
import { Routes } from "@/lib/routes";
import { checkReferences } from "@/lib/data/references";

// Form input → DB columns (transfers never have a category; others never have a target)
function toData(input: TransactionInput) {
  const isTransfer = input.type === "TRANSFER";
  return {
    type: input.type,
    amount: input.amount,
    date: parseDay(input.date),
    accountId: input.accountId,
    toAccountId: isTransfer ? input.toAccountId! : null,
    categoryId: isTransfer ? null : input.categoryId!,
    note: input.note ?? null,
  };
}

function refresh() {
  revalidatePath(Routes.transactions);
  revalidatePath(Routes.accounts);   // balances changed
  revalidatePath(Routes.dashboard);
}

export const createTransaction = createAction({
  name: "createTransaction",
  schema: transactionSchema,
  handler: async (input) => {
    const user = await requireUser();
    await checkReferences(user.id, input);
    await prisma.transaction.create({ data: { ...toData(input), userId: user.id } });
    refresh();
    redirect(Routes.transactions);
  },
});

export const updateTransaction = createAction({
  name: "updateTransaction",
  schema: updateTransactionSchema,
  handler: async ({ id, ...input }) => {
    const user = await requireUser();
    await checkReferences(user.id, input);
    const { count } = await prisma.transaction.updateMany({
      where: { id, userId: user.id },
      data: toData(input),
    });
    if (count === 0) throw new AppError("NOT_FOUND", "Transaction not found");
    refresh();
    redirect(Routes.transactions);
  },
});

export async function deleteTransaction(id: string): Promise<{ ok: boolean; message: string }> {
  const user = await requireUser();
  const { count } = await prisma.transaction.deleteMany({ where: { id, userId: user.id } });
  if (count === 0) return { ok: false, message: "Transaction not found" };
  logger.info("transaction deleted", { userId: user.id, id });
  refresh();
  return { ok: true, message: "Deleted" };
}
