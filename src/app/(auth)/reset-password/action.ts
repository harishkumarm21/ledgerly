"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createAction } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { hashPassword } from "@/lib/auth/password";
import { consumeOneTimeToken } from "@/lib/auth/tokens";
import { resetPasswordSchema } from "@/lib/validations/auth";
import { Routes } from "@/lib/routes";

export const resetPassword = createAction({
  name: "resetPassword",
  schema: resetPasswordSchema,
  handler: async ({ token, password }) => {
    // 1. Single-use claim: only one request can ever get the userId
    const userId = await consumeOneTimeToken(token, "RESET_PASSWORD");
    if (!userId) {
      throw new AppError("INVALID_TOKEN", "This reset link is invalid or has expired. Please request a new one.");
    }

    // 2. Hash first (slow), so the transaction stays short
    const passwordHash = await hashPassword(password);

    // 3. All-or-nothing: new password + verified + every device logged out
    const [user, { count }] = await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
        select: { emailVerified: true },
      }),
      prisma.session.deleteMany({ where: { userId } }),
    ]);

    // Clicking the reset email proved they own the inbox
    if (!user.emailVerified) {
      await prisma.user.update({ where: { id: userId }, data: { emailVerified: new Date() } });
    }

    logger.info("password reset", { userId, sessionsRevoked: count });
    redirect(`${Routes.login}?reset=1`);
  },
});