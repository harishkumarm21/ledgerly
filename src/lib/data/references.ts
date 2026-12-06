import "server-only";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";

type Refs = { type: string; accountId: string; toAccountId?: string; categoryId?: string };

// Ids in a form came from the browser → prove they belong to this user (and the category matches the type)
export async function checkReferences(userId: string, input: Refs) {
  const accountIds = [input.accountId, input.toAccountId].filter((id): id is string => !!id);

  const [ownedAccounts, category] = await Promise.all([
    prisma.account.count({ where: { userId, id: { in: accountIds } } }),
    input.categoryId
      ? prisma.category.findFirst({ where: { userId, id: input.categoryId }, select: { type: true } })
      : null,
  ]);

  if (ownedAccounts !== accountIds.length) {
    throw new AppError("BAD_ACCOUNT", "Choose one of your accounts", "accountId");
  }
  if (input.type !== "TRANSFER") {
    if (!category) throw new AppError("BAD_CATEGORY", "Choose one of your categories", "categoryId");
    if (category.type !== input.type) {
      throw new AppError("CATEGORY_TYPE", `Pick an ${input.type.toLowerCase()} category`, "categoryId");
    }
  }
}
