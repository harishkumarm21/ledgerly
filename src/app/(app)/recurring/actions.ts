"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createAction } from "@/lib/action";
import { logger } from "@/lib/logger";
import { requireUser } from "@/lib/auth/current-user";
import { checkReferences } from "@/lib/data/references";
import { processDueRules } from "@/lib/recurring";
import { parseDay } from "@/lib/dates";
import { recurringSchema } from "@/lib/validations/recurring";
import { Routes } from "@/lib/routes";

type Result = { ok: boolean; message: string };

function refresh() {
  revalidatePath(Routes.recurring);
  revalidatePath(Routes.transactions);
  revalidatePath(Routes.accounts);
  revalidatePath(Routes.dashboard);
}

export const createRecurring = createAction({
  name: "createRecurring",
  schema: recurringSchema,
  handler: async (input) => {
    const user = await requireUser();
    await checkReferences(user.id, input);

    const start = parseDay(input.startDate);
    const isTransfer = input.type === "TRANSFER";
    await prisma.recurringRule.create({
      data: {
        userId: user.id,
        type: input.type,
        amount: input.amount,
        note: input.note ?? null,
        frequency: input.frequency,
        anchorDay: start.getUTCDate(),
        nextDate: start,
        endDate: input.endDate ? parseDay(input.endDate) : null,
        accountId: input.accountId,
        toAccountId: isTransfer ? input.toAccountId! : null,
        categoryId: isTransfer ? null : input.categoryId!,
      },
    });

    await processDueRules(user.id); // a start date today/in the past creates its first transaction(s) now
    refresh();
    redirect(Routes.recurring);
  },
});

export async function setRecurringActive(id: string, isActive: boolean): Promise<Result> {
  const user = await requireUser();
  const { count } = await prisma.recurringRule.updateMany({ where: { id, userId: user.id }, data: { isActive } });
  if (count === 0) return { ok: false, message: "Not found" };
  revalidatePath(Routes.recurring);
  return { ok: true, message: isActive ? "Resumed" : "Paused" };
}

// Already-created transactions stay (recurringRuleId → null)
export async function deleteRecurring(id: string): Promise<Result> {
  const user = await requireUser();
  const { count } = await prisma.recurringRule.deleteMany({ where: { id, userId: user.id } });
  if (count === 0) return { ok: false, message: "Not found" };
  logger.info("recurring deleted", { userId: user.id, id });
  revalidatePath(Routes.recurring);
  return { ok: true, message: "Deleted" };
}

export async function runRecurringNow(): Promise<Result> {
  const user = await requireUser();
  const { created } = await processDueRules(user.id);
  refresh();
  return { ok: true, message: created ? `Created ${created} transaction(s).` : "Nothing due right now." };
}
