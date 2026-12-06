"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createAction } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { isPrismaError } from "@/lib/prisma-errors";
import { requireUser } from "@/lib/auth/current-user";
import { accountSchema, updateAccountSchema } from "@/lib/validations/account";
import { Routes } from "@/lib/routes";

const DUPLICATE = () =>
  new AppError("DUPLICATE_NAME", "You already have an account with this name", "name");

export const createAccount = createAction({
  name: "createAccount",
  schema: accountSchema,
  handler: async (input) => {
    const user = await requireUser();
    try {
      await prisma.account.create({ data: { ...input, userId: user.id } });
    } catch (err) {
      if (isPrismaError(err, "P2002")) throw DUPLICATE();
      throw err;
    }
    revalidatePath(Routes.accounts);
    redirect(Routes.accounts);
  },
});

export const updateAccount = createAction({
  name: "updateAccount",
  schema: updateAccountSchema,
  handler: async ({ id, ...data }) => {
    const user = await requireUser();
    let count = 0;
    try {
      // where { id, userId } → can only ever touch YOUR row
      ({ count } = await prisma.account.updateMany({ where: { id, userId: user.id }, data }));
    } catch (err) {
      if (isPrismaError(err, "P2002")) throw DUPLICATE();
      throw err;
    }
    if (count === 0) throw new AppError("NOT_FOUND", "Account not found");
    revalidatePath(Routes.accounts);
    redirect(Routes.accounts);
  },
});

type Result = { ok: boolean; message: string };

// Buttons (no form fields) → plain Server Actions
export async function setAccountArchived(id: string, archived: boolean): Promise<Result> {
  const user = await requireUser();
  const { count } = await prisma.account.updateMany({
    where: { id, userId: user.id },
    data: { isArchived: archived },
  });
  if (count === 0) return { ok: false, message: "Account not found" };
  logger.info(archived ? "account archived" : "account restored", { userId: user.id, id });
  revalidatePath(Routes.accounts);
  return { ok: true, message: archived ? "Archived" : "Restored" };
}

export async function deleteAccount(id: string): Promise<Result> {
  const user = await requireUser();
  try {
    const { count } = await prisma.account.deleteMany({ where: { id, userId: user.id } });
    if (count === 0) return { ok: false, message: "Account not found" };
  } catch (err) {
    // onDelete: Restrict → the DB refuses while transactions point at it
    if (isPrismaError(err, "P2003")) {
      return { ok: false, message: "This account has transactions. Archive it instead." };
    }
    logger.error("delete account failed", { userId: user.id, id, err });
    return { ok: false, message: "Something went wrong. Please try again." };
  }
  logger.info("account deleted", { userId: user.id, id });
  revalidatePath(Routes.accounts);
  return { ok: true, message: "Deleted" };
}
