"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createAction } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { isPrismaError } from "@/lib/prisma-errors";
import { requireUser } from "@/lib/auth/current-user";
import { categorySchema, updateCategorySchema } from "@/lib/validations/category";
import { Routes } from "@/lib/routes";

const DUPLICATE = () =>
  new AppError("DUPLICATE_NAME", "You already have a category with this name and type", "name");

export const createCategory = createAction({
  name: "createCategory",
  schema: categorySchema,
  handler: async (input) => {
    const user = await requireUser();
    try {
      await prisma.category.create({ data: { ...input, userId: user.id } });
    } catch (err) {
      if (isPrismaError(err, "P2002")) throw DUPLICATE();
      throw err;
    }
    revalidatePath(Routes.categories);
    redirect(Routes.categories);
  },
});

export const updateCategory = createAction({
  name: "updateCategory",
  schema: updateCategorySchema,
  handler: async ({ id, ...data }) => {
    const user = await requireUser();
    let count = 0;
    try {
      ({ count } = await prisma.category.updateMany({ where: { id, userId: user.id }, data }));
    } catch (err) {
      if (isPrismaError(err, "P2002")) throw DUPLICATE();
      throw err;
    }
    if (count === 0) throw new AppError("NOT_FOUND", "Category not found");
    revalidatePath(Routes.categories);
    redirect(Routes.categories);
  },
});

// Transactions keep existing (categoryId → null, SetNull); budgets for it are removed (Cascade)
export async function deleteCategory(id: string): Promise<{ ok: boolean; message: string }> {
  const user = await requireUser();
  const { count } = await prisma.category.deleteMany({ where: { id, userId: user.id } });
  if (count === 0) return { ok: false, message: "Category not found" };
  logger.info("category deleted", { userId: user.id, id });
  revalidatePath(Routes.categories);
  return { ok: true, message: "Deleted" };
}
