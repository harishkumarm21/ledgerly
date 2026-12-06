"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createAction } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { isPrismaError } from "@/lib/prisma-errors";
import { requireUser } from "@/lib/auth/current-user";
import { addMonths, monthStart } from "@/lib/dates";
import { budgetAmountSchema, createBudgetSchema, monthString } from "@/lib/validations/budget";
import { Routes } from "@/lib/routes";

type Result = { ok: boolean; message: string };

export const createBudget = createAction({
  name: "createBudget",
  schema: createBudgetSchema,
  handler: async ({ categoryId, amount, month }) => {
    const user = await requireUser();

    // Only YOUR expense categories can have budgets
    const category = await prisma.category.findFirst({
      where: { id: categoryId, userId: user.id, type: "EXPENSE" },
      select: { id: true },
    });
    if (!category) throw new AppError("BAD_CATEGORY", "Choose one of your expense categories", "categoryId");

    try {
      await prisma.budget.create({
        data: { userId: user.id, categoryId, amount, month: monthStart(month) },
      });
    } catch (err) {
      // @@unique([userId, categoryId, month])
      if (isPrismaError(err, "P2002")) {
        throw new AppError("DUPLICATE", "This category already has a budget this month", "categoryId");
      }
      throw err;
    }

    revalidatePath(Routes.budgets);
    redirect(`${Routes.budgets}?month=${month}`);
  },
});

export async function updateBudgetAmount(id: string, rawAmount: string): Promise<Result> {
  const user = await requireUser();
  const parsed = budgetAmountSchema.safeParse(rawAmount);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const { count } = await prisma.budget.updateMany({
    where: { id, userId: user.id },
    data: { amount: parsed.data },
  });
  if (count === 0) return { ok: false, message: "Budget not found" };
  revalidatePath(Routes.budgets);
  return { ok: true, message: "Saved" };
}

export async function deleteBudget(id: string): Promise<Result> {
  const user = await requireUser();
  const { count } = await prisma.budget.deleteMany({ where: { id, userId: user.id } });
  if (count === 0) return { ok: false, message: "Budget not found" };
  revalidatePath(Routes.budgets);
  return { ok: true, message: "Deleted" };
}

// Copy last month's budgets into this month (skips categories that already have one)
export async function copyPreviousMonth(month: string): Promise<Result> {
  const user = await requireUser();
  if (!monthString.safeParse(month).success) return { ok: false, message: "Invalid month" };

  const previous = await prisma.budget.findMany({
    where: { userId: user.id, month: monthStart(addMonths(month, -1)) },
    select: { categoryId: true, amount: true },
  });
  if (previous.length === 0) return { ok: false, message: "No budgets last month to copy." };

  const { count } = await prisma.budget.createMany({
    data: previous.map((b) => ({ ...b, userId: user.id, month: monthStart(month) })),
    skipDuplicates: true, // ON CONFLICT DO NOTHING → unique constraint decides
  });

  logger.info("budgets copied", { userId: user.id, month, count });
  revalidatePath(Routes.budgets);
  return { ok: true, message: count ? `Copied ${count} budget(s).` : "All of them already exist." };
}
